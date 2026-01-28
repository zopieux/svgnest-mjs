import ClipperLib from 'js-clipper';
import GeometryUtil from './util/geometry.js';
import { Point, Polygon, Config, Placement, Result } from './types.js';

// Pre-computed sin/cos cache for common rotation angles
const sinCosCache = new Map<number, { sin: number; cos: number }>();

function getSinCos(degrees: number): { sin: number; cos: number } {
  let cached = sinCosCache.get(degrees);
  if (!cached) {
    const angle = degrees * Math.PI / 180;
    cached = { sin: Math.sin(angle), cos: Math.cos(angle) };
    sinCosCache.set(degrees, cached);
  }
  return cached;
}

function clonePolygon(polygon: Polygon): Polygon {
  const len = polygon.length;
  const clone = new Array(len) as Polygon;
  for (let i = 0; i < len; i++) {
    clone[i] = { X: polygon[i].X, Y: polygon[i].Y };
  }
  return clone;
}

function scalePolygon(polygon: Point[], scale: number): Point[] {
  const invScale = 1 / scale;
  const len = polygon.length;
  const clone = new Array(len);
  for (let i = 0; i < len; i++) {
    clone[i] = { X: polygon[i].X * invScale, Y: polygon[i].Y * invScale };
  }
  return clone;
}

function rotatePolygon(polygon: Polygon, degrees: number): Polygon {
  if (degrees === 0) {
    // Fast path for no rotation
    const rotated = clonePolygon(polygon);
    if (polygon.children && polygon.children.length > 0) {
      rotated.children = polygon.children.map(c => clonePolygon(c));
    }
    return rotated;
  }

  const { sin, cos } = getSinCos(degrees);
  const len = polygon.length;
  const rotated = new Array(len) as unknown as Polygon;
  
  for (let i = 0; i < len; i++) {
    const x = polygon[i].X;
    const y = polygon[i].Y;
    rotated[i] = { X: x * cos - y * sin, Y: x * sin + y * cos };
  }

  if (polygon.children && polygon.children.length > 0) {
    rotated.children = [];
    for (let j = 0; j < polygon.children.length; j++) {
      rotated.children.push(rotatePolygon(polygon.children[j], degrees));
    }
  }

  return rotated;
}

// Fast NFP cache key generator (avoids JSON.stringify overhead)
function makeNfpKey(A: number, B: number, inside: boolean, Arotation: number, Brotation: number): string {
  return `${A}|${B}|${inside ? 1 : 0}|${Arotation}|${Brotation}`;
}

// Fast bounds calculation for placement evaluation
function getPointsBounds(points: Point[]): { width: number; height: number; x: number; y: number } | null {
  const len = points.length;
  if (len === 0) return null;
  
  let xmin = points[0].X;
  let xmax = xmin;
  let ymin = points[0].Y;
  let ymax = ymin;

  for (let i = 1; i < len; i++) {
    const x = points[i].X;
    const y = points[i].Y;
    if (x < xmin) xmin = x;
    else if (x > xmax) xmax = x;
    if (y < ymin) ymin = y;
    else if (y > ymax) ymax = y;
  }

  return { x: xmin, y: ymin, width: xmax - xmin, height: ymax - ymin };
}

interface PlacePathsParams {
  binPolygon: Polygon;
  paths: Polygon[];
  ids: number[];
  rotations: number[];
  config: Config;
  nfpCache: Record<string, Point[][]>;
}

export function placePaths({ binPolygon, paths, ids, rotations, config, nfpCache }: PlacePathsParams): Result | null {
  if (!binPolygon) {
    return null;
  }

  const pathCount = paths.length;
  const rotated: Polygon[] = new Array(pathCount);
  for (let i = 0; i < pathCount; i++) {
    const r = rotatePolygon(paths[i], rotations[i]);
    r.rotation = rotations[i];
    r.source = paths[i].source;
    r.id = ids[i];
    rotated[i] = r;
  }

  let pathsToPlace = rotated;

  const allplacements: Placement[][] = [];
  let fitness = 0;
  const binarea = Math.abs(GeometryUtil.polygonArea(binPolygon));
  
  // Pre-compute area threshold
  const areaThreshold = 0.1 * config.clipperScale * config.clipperScale;
  const cleanTolerance = 0.0001 * config.clipperScale;

  while (pathsToPlace.length > 0) {
    const placed: Polygon[] = [];
    const placements: Placement[] = [];
    fitness += 1;
    let minwidth: number | null = null;

    for (let i = 0; i < pathsToPlace.length; i++) {
      const path = pathsToPlace[i];
      const pathId = path.id!;
      const pathRotation = path.rotation!;

      const binKey = makeNfpKey(-1, pathId, true, 0, pathRotation);
      const binNfp = nfpCache[binKey];

      if (!binNfp || binNfp.length === 0) {
        continue;
      }

      // Check if all needed NFPs exist
      let error = false;
      const placedLen = placed.length;
      for (let j = 0; j < placedLen; j++) {
        const placedPart = placed[j];
        const key = makeNfpKey(placedPart.id!, pathId, false, placedPart.rotation!, pathRotation);
        if (!nfpCache[key]) {
          error = true;
          break;
        }
      }

      if (error) {
        continue;
      }

      let position: Placement | null = null;
      
      if (placedLen === 0) {
        // First part - find leftmost position
        const path0X = path[0].X;
        const path0Y = path[0].Y;
        let minX = Infinity;
        
        for (let j = 0; j < binNfp.length; j++) {
          const nfpPart = binNfp[j];
          for (let k = 0; k < nfpPart.length; k++) {
            const candidateX = nfpPart[k].X - path0X;
            if (candidateX < minX) {
              minX = candidateX;
              position = {
                x: candidateX,
                y: nfpPart[k].Y - path0Y,
                id: pathId,
                rotation: pathRotation
              };
            }
          }
        }

        if (position) {
          placements.push(position);
          placed.push(path);
        }
        continue;
      }

      // Clone and scale bin NFP
      const clipperBinNfp: Point[][] = new Array(binNfp.length);
      for (let j = 0; j < binNfp.length; j++) {
        clipperBinNfp[j] = clonePolygon(binNfp[j]);
      }
      ClipperLib.JS.ScaleUpPaths(clipperBinNfp, config.clipperScale);

      let clipper = new ClipperLib.Clipper();
      const combinedNfp = new ClipperLib.Paths();

      // Add all placed parts' NFPs
      for (let j = 0; j < placedLen; j++) {
        const placedPart = placed[j];
        const key = makeNfpKey(placedPart.id!, pathId, false, placedPart.rotation!, pathRotation);
        const nfp = nfpCache[key];

        if (!nfp) continue;

        const px = placements[j].x;
        const py = placements[j].y;

        for (let k = 0; k < nfp.length; k++) {
          const nfpPart = nfp[k];
          const nfpLen = nfpPart.length;
          const clone = new Array(nfpLen) as Polygon;
          
          for (let m = 0; m < nfpLen; m++) {
            clone[m] = { X: nfpPart[m].X + px, Y: nfpPart[m].Y + py };
          }

          ClipperLib.JS.ScaleUpPath(clone, config.clipperScale);
          const cleaned = ClipperLib.Clipper.CleanPolygon(clone, cleanTolerance);
          if (cleaned && cleaned.length > 2) {
            const area = Math.abs(ClipperLib.Clipper.Area(cleaned));
            if (area > areaThreshold) {
              clipper.AddPath(cleaned, ClipperLib.PolyType.ptSubject, true);
            }
          }
        }
      }

      if (!clipper.Execute(ClipperLib.ClipType.ctUnion, combinedNfp, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero)) {
        continue;
      }

      let finalNfp = new ClipperLib.Paths();
      clipper = new ClipperLib.Clipper();

      clipper.AddPaths(combinedNfp, ClipperLib.PolyType.ptClip, true);
      clipper.AddPaths(clipperBinNfp, ClipperLib.PolyType.ptSubject, true);
      if (!clipper.Execute(ClipperLib.ClipType.ctDifference, finalNfp, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero)) {
        continue;
      }

      finalNfp = ClipperLib.Clipper.CleanPolygons(finalNfp, cleanTolerance);

      // Filter invalid polygons
      const validNfp: Point[][] = [];
      for (let j = 0; j < finalNfp.length; j++) {
        if (finalNfp[j].length >= 3) {
          const area = Math.abs(ClipperLib.Clipper.Area(finalNfp[j]));
          if (area >= areaThreshold) {
            validNfp.push(finalNfp[j]);
          }
        }
      }

      if (validNfp.length === 0) {
        continue;
      }

      // Scale down final NFPs
      const f: Point[][] = new Array(validNfp.length);
      for (let j = 0; j < validNfp.length; j++) {
        f[j] = scalePolygon(validNfp[j], config.clipperScale);
      }
      
      let minarea: number | null = null;
      let minx: number | null = null;
      let shiftvector: Placement | null = null;

      const path0X = path[0].X;
      const path0Y = path[0].Y;

      // Pre-compute placed points for bounds calculation
      let totalPlacedPoints = 0;
      for (let m = 0; m < placedLen; m++) {
        totalPlacedPoints += placed[m].length;
      }
      const pathLen = path.length;
      
      // Reusable array for bounds calculation
      const allpoints: Point[] = new Array(totalPlacedPoints + pathLen);

      for (let j = 0; j < f.length; j++) {
        const nf = f[j];
        if (Math.abs(GeometryUtil.polygonArea(nf)) < 2) {
          continue;
        }

        for (let k = 0; k < nf.length; k++) {
          const shiftX = nf[k].X - path0X;
          const shiftY = nf[k].Y - path0Y;

          // Fill allpoints array
          let idx = 0;
          for (let m = 0; m < placedLen; m++) {
            const placedPart = placed[m];
            const px = placements[m].x;
            const py = placements[m].y;
            for (let n = 0; n < placedPart.length; n++) {
              allpoints[idx++] = { X: placedPart[n].X + px, Y: placedPart[n].Y + py };
            }
          }
          for (let m = 0; m < pathLen; m++) {
            allpoints[idx++] = { X: path[m].X + shiftX, Y: path[m].Y + shiftY };
          }

          const rectbounds = getPointsBounds(allpoints);
          if (rectbounds) {
            const area = rectbounds.width * 2 + rectbounds.height;

            if (minarea === null || area < minarea || (GeometryUtil.almostEqual(minarea, area) && (minx === null || shiftX < minx))) {
              minarea = area;
              minwidth = rectbounds.width;
              shiftvector = {
                x: shiftX,
                y: shiftY,
                id: pathId,
                rotation: pathRotation,
                nfp: combinedNfp
              };
              minx = shiftX;
            }
          }
        }
      }
      
      if (shiftvector) {
        placed.push(path);
        placements.push(shiftvector);
      }
    }

    if (minwidth) {
      fitness += minwidth / binarea;
    }

    // Remove placed parts (use filter instead of splice for efficiency)
    const placedSet = new Set(placed);
    pathsToPlace = pathsToPlace.filter(p => !placedSet.has(p));

    if (placements.length > 0) {
      allplacements.push(placements);
    }
    else {
      break;
    }
  }

  fitness += 2 * pathsToPlace.length;

  return { placements: allplacements, fitness: fitness, paths: pathsToPlace, area: binarea };
}
