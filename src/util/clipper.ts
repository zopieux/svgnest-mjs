/**
 * Clipper adapter module
 * 
 * Provides a unified interface to clipper operations using js-angusj-clipper (WASM)
 * with fallback to js-clipper (pure JS).
 * 
 * The WASM version is significantly faster for polygon operations.
 */

// Use web-specific import to avoid Node.js fs/path dependencies
// @ts-ignore - js-angusj-clipper/web doesn't have type declarations but works at runtime
import * as clipperWasm from 'js-angusj-clipper/web';

// Type definitions since we're using the web build without separate .d.ts
interface ClipperInstance {
  cleanPolygon(path: LowerPoint[], distance?: number): LowerPoint[];
  cleanPolygons(paths: LowerPoint[][], distance?: number): LowerPoint[][];
  area(path: LowerPoint[]): number;
  simplifyPolygon(path: LowerPoint[], fillType?: any): LowerPoint[][];
  minkowskiSumPath(pattern: LowerPoint[], path: LowerPoint[], pathIsClosed: boolean): LowerPoint[][];
  offsetToPaths(params: any): LowerPoint[][] | undefined;
  clipToPaths(params: any): LowerPoint[][];
  scalePath(path: LowerPoint[], scale: number): LowerPoint[];
  scalePaths(paths: LowerPoint[][], scale: number): LowerPoint[][];
}

// Type for lowercase point coordinates (clipper internal format)
export type LowerPoint = { x: number; y: number };

// Type for uppercase point coordinates (our format)
type UpperPoint = { X: number; Y: number };

let clipperInstance: ClipperInstance | null = null;
let initPromise: Promise<ClipperInstance> | null = null;

/**
 * Initialize the clipper library (WASM preferred, asm.js fallback)
 * This must be called before using any clipper operations.
 * Safe to call multiple times - will only initialize once.
 */
export async function initClipper(): Promise<ClipperInstance> {
  if (clipperInstance) {
    return clipperInstance;
  }
  
  if (initPromise) {
    return initPromise;
  }
  
  const promise = clipperWasm.loadNativeClipperLibInstanceAsync(
    clipperWasm.NativeClipperLibRequestedFormat.WasmWithAsmJsFallback
  ).then((instance: ClipperInstance) => {
    clipperInstance = instance;
    return instance;
  });
  initPromise = promise;
  
  return promise;
}

/**
 * Get the initialized clipper instance.
 * Throws if not initialized.
 */
export function getClipper(): ClipperInstance {
  if (!clipperInstance) {
    throw new Error('Clipper not initialized. Call initClipper() first.');
  }
  return clipperInstance;
}

/**
 * Check if clipper is initialized
 */
export function isClipperReady(): boolean {
  return clipperInstance !== null;
}

// Re-export enums for convenience
export const ClipType = clipperWasm.ClipType;
export const PolyFillType = clipperWasm.PolyFillType;
export const JoinType = clipperWasm.JoinType;
export const EndType = clipperWasm.EndType;



/**
 * Convert from our format {X, Y} to clipper format {x, y}
 */
function toLower(points: UpperPoint[]): LowerPoint[] {
  const len = points.length;
  const result = new Array(len);
  for (let i = 0; i < len; i++) {
    result[i] = { x: points[i].X, y: points[i].Y };
  }
  return result;
}

/**
 * Convert from clipper format {x, y} to our format {X, Y}
 */
function toUpper(points: LowerPoint[]): UpperPoint[] {
  const len = points.length;
  const result = new Array(len);
  for (let i = 0; i < len; i++) {
    result[i] = { X: points[i].x, Y: points[i].y };
  }
  return result;
}

/**
 * Scale up a path by a multiplier (modifies in place for compatibility)
 */
export function scaleUpPath(path: UpperPoint[], scale: number): void {
  for (let i = 0; i < path.length; i++) {
    path[i].X = Math.round(path[i].X * scale);
    path[i].Y = Math.round(path[i].Y * scale);
  }
}

/**
 * Scale up multiple paths
 */
export function scaleUpPaths(paths: UpperPoint[][], scale: number): void {
  for (let i = 0; i < paths.length; i++) {
    scaleUpPath(paths[i], scale);
  }
}

export function scaleToLower(
  points: UpperPoint[],
  scale: number,
  negate: boolean = false,
  ox: number = 0,
  oy: number = 0
): LowerPoint[] {
  const len = points.length;
  const result = new Array(len);
  for (let i = 0; i < len; i++) {
    const p = points[i];
    if (negate) {
      result[i] = { x: Math.round((ox - p.X) * scale), y: Math.round((oy - p.Y) * scale) };
    } else {
      result[i] = { x: Math.round((p.X + ox) * scale), y: Math.round((p.Y + oy) * scale) };
    }
  }
  return result;
}

export function scaleToUpper(
  points: LowerPoint[],
  invScale: number,
  ox: number = 0,
  oy: number = 0
): UpperPoint[] {
  const len = points.length;
  const result = new Array(len);
  for (let i = 0; i < len; i++) {
    result[i] = { X: points[i].x * invScale + ox, Y: points[i].y * invScale + oy };
  }
  return result;
}

/**
 * Clean a polygon by removing redundant points
 */
export function cleanPolygon(path: UpperPoint[], distance?: number): UpperPoint[] {
  const clipper = getClipper();
  const lower = toLower(path);
  const result = clipper.cleanPolygon(lower, distance);
  return toUpper(result);
}

export function jsAreaLower(path: LowerPoint[]): number {
  let area = 0;
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    area += (path[j].x + path[i].x) * (path[j].y - path[i].y);
  }
  return 0.5 * area;
}

export function cleanPolygonRaw(path: LowerPoint[], distance?: number): LowerPoint[] {
  return getClipper().cleanPolygon(path, distance);
}

export function cleanPolygonsRaw(paths: LowerPoint[][], distance?: number): LowerPoint[][] {
  return getClipper().cleanPolygons(paths, distance);
}

export function clipToPathsRaw(
  clipType: clipperWasm.ClipType,
  subjectPaths: LowerPoint[][],
  clipPaths: LowerPoint[][],
  subjectFillType: clipperWasm.PolyFillType = PolyFillType.NonZero,
  clipFillType?: clipperWasm.PolyFillType
): LowerPoint[][] {
  if (subjectPaths.length === 0) {
    return [];
  }
  const params: any = {
    clipType,
    subjectInputs: subjectPaths.map(data => ({ data, closed: true })),
    clipInputs: clipPaths.map(data => ({ data })),
    subjectFillType
  };
  if (clipFillType !== undefined) {
    params.clipFillType = clipFillType;
  }
  try {
    return getClipper().clipToPaths(params);
  } catch {
    return [];
  }
}

/**
 * Calculate the area of a polygon
 */
export function area(path: UpperPoint[]): number {
  const clipper = getClipper();
  const lower = toLower(path);
  return clipper.area(lower);
}

/**
 * Simplify a polygon (remove self-intersections)
 */
export function simplifyPolygon(path: UpperPoint[], fillType?: clipperWasm.PolyFillType): UpperPoint[][] {
  const clipper = getClipper();
  const lower = toLower(path);
  const result = clipper.simplifyPolygon(lower, fillType ?? PolyFillType.NonZero);
  return result.map(p => toUpper(p));
}

export function minkowskiSumRaw(pattern: LowerPoint[], path: LowerPoint[], pathIsClosed: boolean): LowerPoint[][] {
  return getClipper().minkowskiSumPath(pattern, path, pathIsClosed);
}

/**
 * Offset a polygon (inflate/deflate)
 */
export function offsetPolygon(
  path: UpperPoint[], 
  delta: number, 
  joinType: clipperWasm.JoinType = JoinType.Round, 
  endType: clipperWasm.EndType = EndType.ClosedPolygon,
  miterLimit: number = 2,
  arcTolerance: number = 0.25
): UpperPoint[][] {
  const clipper = getClipper();
  const lower = toLower(path);
  const result = clipper.offsetToPaths({
    delta,
    offsetInputs: [{ data: lower, joinType, endType }],
    miterLimit,
    arcTolerance
  });
  return result ? result.map(p => toUpper(p)) : [];
}

/**
 * Clipper boolean operations helper class
 * Provides an API similar to the old js-clipper for easy migration
 */
export class Clipper {
  private subjectPaths: UpperPoint[][] = [];
  private clipPaths: UpperPoint[][] = [];
  
  addPath(path: UpperPoint[], polyType: 'subject' | 'clip', _closed: boolean = true): void {
    if (polyType === 'subject') {
      this.subjectPaths.push(path);
    } else {
      this.clipPaths.push(path);
    }
  }
  
  addPaths(paths: UpperPoint[][], polyType: 'subject' | 'clip', _closed: boolean = true): void {
    for (const path of paths) {
      this.addPath(path, polyType, _closed);
    }
  }
  
  execute(
    clipType: clipperWasm.ClipType,
    fillType: clipperWasm.PolyFillType = PolyFillType.NonZero,
    clipFillType?: clipperWasm.PolyFillType
  ): UpperPoint[][] | null {
    if (this.subjectPaths.length === 0) {
      return null;
    }
    
    const result = clipToPathsRaw(
      clipType,
      this.subjectPaths.map(p => toLower(p)),
      this.clipPaths.map(p => toLower(p)),
      fillType,
      clipFillType
    );
    return result.map(p => toUpper(p));
  }
  
  clear(): void {
    this.subjectPaths = [];
    this.clipPaths = [];
  }
}
