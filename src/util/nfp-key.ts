import { Point, Polygon } from '../types.js';

export interface CanonicalMeta {
  shapeIds: number[];
  origins: Point[];
  hasHoles: boolean[];
}

export interface CanonicalPair {
  key: string;
  cA: number;
  cB: number;
  cRot: number;
  rot: number;
  sign: number;
}

const sinCosCache = new Map<number, { sin: number; cos: number }>();

export function normAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function getSinCos(degrees: number): { sin: number; cos: number } {
  const norm = normAngle(degrees);
  let cached = sinCosCache.get(norm);
  if (!cached) {
    if (norm === 0) cached = { sin: 0, cos: 1 };
    else if (norm === 90) cached = { sin: 1, cos: 0 };
    else if (norm === 180) cached = { sin: 0, cos: -1 };
    else if (norm === 270) cached = { sin: -1, cos: 0 };
    else {
      const rad = norm * Math.PI / 180;
      cached = { sin: Math.sin(rad), cos: Math.cos(rad) };
    }
    sinCosCache.set(norm, cached);
  }
  return cached;
}

export function rotatePolygon(polygon: Polygon, degrees: number): Polygon {
  const len = polygon.length;
  const rotated = new Array(len) as unknown as Polygon;
  if (normAngle(degrees) === 0) {
    for (let i = 0; i < len; i++) {
      rotated[i] = { X: polygon[i].X, Y: polygon[i].Y };
    }
  } else {
    const { sin, cos } = getSinCos(degrees);
    for (let i = 0; i < len; i++) {
      const x = polygon[i].X;
      const y = polygon[i].Y;
      rotated[i] = { X: x * cos - y * sin, Y: x * sin + y * cos };
    }
  }

  if (polygon.children && polygon.children.length > 0) {
    rotated.children = polygon.children.map(child => rotatePolygon(child, degrees));
  }

  return rotated;
}

export function makeNfpKey(A: number, B: number, inside: boolean, Arotation: number, Brotation: number): string {
  return `${A}|${B}|${inside ? 1 : 0}|${Arotation}|${Brotation}`;
}

export function resolveCanonicalPair(
  meta: CanonicalMeta,
  idA: number,
  rA: number,
  idB: number,
  rB: number,
  useHoles: boolean
): CanonicalPair {
  const sA = meta.shapeIds[idA];
  const sB = meta.shapeIds[idB];
  const canFlip = !useHoles || (!meta.hasHoles[sA] && !meta.hasHoles[sB]);
  const relRot = normAngle(rB - rA);
  const revRot = normAngle(rA - rB);
  const flipped = canFlip && (sB < sA || (sA === sB && revRot < relRot));
  const cA = flipped ? sB : sA;
  const cB = flipped ? sA : sB;
  const cRot = flipped ? revRot : relRot;
  return {
    key: makeNfpKey(cA, cB, false, 0, cRot),
    cA,
    cB,
    cRot,
    rot: flipped ? rB : rA,
    sign: flipped ? -1 : 1
  };
}
