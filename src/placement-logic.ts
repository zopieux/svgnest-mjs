import * as clipper from './util/clipper.js';
import type { LowerPoint } from './util/clipper.js';
import GeometryUtil from './util/geometry.js';
import { CanonicalMeta, makeNfpKey, getSinCos, rotatePolygon, resolveCanonicalPair } from './util/nfp-key.js';
import { Point, Polygon, Config, Placement, Result } from './types.js';

interface ScaledNfpEntry {
  paths: LowerPoint[][];
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
}

function computeRawBounds(paths: LowerPoint[][]): { xmin: number; xmax: number; ymin: number; ymax: number } {
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (let i = 0; i < paths.length; i++) {
    const p = paths[i];
    for (let j = 0; j < p.length; j++) {
      const x = p[j].x;
      const y = p[j].y;
      if (x < xmin) xmin = x;
      if (x > xmax) xmax = x;
      if (y < ymin) ymin = y;
      if (y > ymax) ymax = y;
    }
  }
  return { xmin, xmax, ymin, ymax };
}

function buildScaledNfp(
  polys: Point[][],
  rot: number,
  sign: number,
  scale: number,
  cleanTol: number,
  areaThreshold: number
): ScaledNfpEntry | null {
  const { sin, cos } = getSinCos(rot);
  const paths: LowerPoint[][] = [];
  for (let k = 0; k < polys.length; k++) {
    const nfpPart = polys[k];
    const len = nfpPart.length;
    const raw: LowerPoint[] = new Array(len);
    for (let m = 0; m < len; m++) {
      const x = nfpPart[m].X;
      const y = nfpPart[m].Y;
      raw[m] = {
        x: Math.round(sign * (x * cos - y * sin) * scale),
        y: Math.round(sign * (x * sin + y * cos) * scale)
      };
    }
    const cleaned = clipper.cleanPolygonRaw(raw, cleanTol);
    if (cleaned && cleaned.length > 2 && Math.abs(clipper.jsAreaLower(cleaned)) > areaThreshold) {
      paths.push(cleaned);
    }
  }
  if (paths.length === 0) return null;
  const b = computeRawBounds(paths);
  return { paths, ...b };
}

function translateRawPath(path: LowerPoint[], tx: number, ty: number): LowerPoint[] {
  const len = path.length;
  const out: LowerPoint[] = new Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = { x: path[i].x + tx, y: path[i].y + ty };
  }
  return out;
}

interface PlacePathsParams {
  binPolygon: Polygon;
  paths: Polygon[];
  ids: number[];
  rotations: number[];
  config: Config;
  nfpCache: Record<string, Point[][]>;
  canonical?: CanonicalMeta;
  scaledCache?: Map<string, ScaledNfpEntry | null>;
  binScaledCache?: Map<string, ScaledNfpEntry | null>;
}

export function placePaths({ binPolygon, paths, ids, rotations, config, nfpCache, canonical, scaledCache: extScaledCache, binScaledCache: extBinScaledCache }: PlacePathsParams): Result | null {
  if (!binPolygon) {
    return null;
  }

  const pathCount = paths.length;
  const rotated: Polygon[] = new Array(pathCount);
  const useCanonical = !!canonical;
  const useHoles = config.useHoles;
  const numRot = Math.max(config.rotations || 1, 1);
  const angleList: number[] = new Array(numRot);
  for (let i = 0; i < numRot; i++) {
    angleList[i] = i * (360 / numRot);
  }
  const baseById: Polygon[] = new Array(pathCount);
  const rotatedCache = new Map<string, { poly: Polygon; bounds: { xmin: number; xmax: number; ymin: number; ymax: number; solidArea: number } }>();
  const getRotatedAndBounds = (base: Polygon, angle: number) => {
    const key = `${base.id}|${angle}`;
    let entry = rotatedCache.get(key);
    if (!entry) {
      const r = rotatePolygon(base, angle);
      r.rotation = angle;
      r.source = base.source;
      r.id = base.id;
      const bb = GeometryUtil.getPolygonBounds(r)!;
      let solidArea = Math.abs(GeometryUtil.polygonArea(r));
      if (useHoles && r.children && r.children.length > 0) {
        for (let h = 0; h < r.children.length; h++) {
          solidArea -= Math.abs(GeometryUtil.polygonArea(r.children[h]));
        }
        if (solidArea < 0) solidArea = 0;
      }
      entry = {
        poly: r,
        bounds: { xmin: bb.x, xmax: bb.x + bb.width, ymin: bb.y, ymax: bb.y + bb.height, solidArea }
      };
      rotatedCache.set(key, entry);
    }
    return entry;
  };
  for (let i = 0; i < pathCount; i++) {
    const base = paths[i];
    base.id = ids[i];
    baseById[ids[i]] = base;
    rotated[i] = getRotatedAndBounds(base, rotations[i]).poly;
  }

  let pathsToPlace = rotated;

  const allplacements: Placement[][] = [];
  const binarea = Math.abs(GeometryUtil.polygonArea(binPolygon));
  const binBbox = GeometryUtil.getPolygonBounds(binPolygon);
  const binW = binBbox && binBbox.width > 0 ? binBbox.width : binarea;
  let lastBinWidth = 0;
  let sumAllBinWidths = 0;
  
  const scale = config.clipperScale;
  const invScale = 1 / scale;
  const areaThreshold = 0.1 * scale * scale;
  const cleanTolerance = 0.0001 * scale;
  const scaledCache = extScaledCache ?? new Map<string, ScaledNfpEntry | null>();
  const binScaledCache = extBinScaledCache ?? new Map<string, ScaledNfpEntry | null>();
  const hasPairNfp = (idA: number, rA: number, idB: number, rB: number): boolean => {
    const key = useCanonical
      ? resolveCanonicalPair(canonical!, idA, rA, idB, rB, useHoles).key
      : makeNfpKey(idA, idB, false, rA, rB);
    return !!nfpCache[key];
  };

  while (pathsToPlace.length > 0) {
    const placed: Polygon[] = [];
    const placedIds = new Set<number>();
    const placements: Placement[] = [];
    const shapeFreeSpace = new Map<string, { placedCount: number; paths: LowerPoint[][] }>();
    const placedHoleSizes: { width: number; height: number }[][] = [];
    let remainingArea = binarea;
    let placedXmin = Infinity, placedXmax = -Infinity;
    let minwidth: number | null = null;

    for (let i = 0; i < pathsToPlace.length; i++) {
      const origPath = pathsToPlace[i];
      const pathId = origPath.id!;
      const origRotation = origPath.rotation!;
      const pathShapeId = useCanonical ? canonical!.shapeIds[pathId] : pathId;
      const basePath = baseById[pathId];
      const origEntry = getRotatedAndBounds(basePath, origRotation);
      const placedLen = placed.length;

      if (placedLen > 0 && origEntry.bounds.solidArea > remainingArea + 0.5) {
        continue;
      }

      let bestScore: number | null = null;
      let bestMinX: number | null = null;
      let bestMinY: number | null = null;
      let bestShift: Placement | null = null;
      let bestWidth: number | null = null;
      let bestRotEntry = origEntry;

      if (placedLen === 0) {
        const binNfp = nfpCache[makeNfpKey(-1, pathShapeId, true, 0, origRotation)];
        if (binNfp && binNfp.length > 0) {
          const path0X = origEntry.poly[0].X;
          const path0Y = origEntry.poly[0].Y;
          let minX = Infinity;
          let minY = Infinity;
          for (let j = 0; j < binNfp.length; j++) {
            const nfpPart = binNfp[j];
            for (let k = 0; k < nfpPart.length; k++) {
              const candidateX = nfpPart[k].X - path0X;
              const candidateY = nfpPart[k].Y - path0Y;
              if (candidateX < minX || (GeometryUtil.almostEqual(candidateX, minX) && candidateY < minY)) {
                minX = candidateX;
                minY = candidateY;
                bestShift = { x: candidateX, y: candidateY, id: pathId, rotation: origRotation };
              }
            }
          }
          if (bestShift) {
            bestWidth = origEntry.bounds.xmax - origEntry.bounds.xmin;
          }
        }
      } else {
        const candidateRots: number[] = [origRotation];
        for (let rIdx = 0; rIdx < angleList.length; rIdx++) {
          if (angleList[rIdx] !== origRotation) candidateRots.push(angleList[rIdx]);
        }

        for (let cr = 0; cr < candidateRots.length; cr++) {
          const pathRotation = candidateRots[cr];
          const binKey = makeNfpKey(-1, pathShapeId, true, 0, pathRotation);
          const binNfp = nfpCache[binKey];

          if (!binNfp || binNfp.length === 0) {
            continue;
          }

          let missingNfp = false;
          for (let j = 0; j < placedLen; j++) {
            if (!hasPairNfp(placed[j].id!, placed[j].rotation!, pathId, pathRotation)) {
              missingNfp = true;
              break;
            }
          }
          if (missingNfp) continue;

          if (pathRotation !== origRotation) {
            let breaksLater = false;
            for (let m = i + 1; m < pathsToPlace.length; m++) {
              const later = pathsToPlace[m];
              if (!placedIds.has(later.id!) && !hasPairNfp(pathId, pathRotation, later.id!, later.rotation!)) {
                breaksLater = true;
                break;
              }
            }
            if (breaksLater) continue;
          }

          const rotEntry = pathRotation === origRotation ? origEntry : getRotatedAndBounds(basePath, pathRotation);
          const path = rotEntry.poly;
          const pb = rotEntry.bounds;

          let binScaled = binScaledCache.get(binKey);
          if (!binScaled) {
            const rawBin = binNfp.map(src => clipper.scaleToLower(src, scale));
            binScaled = { paths: rawBin, ...computeRawBounds(rawBin) };
            binScaledCache.set(binKey, binScaled);
          }
          const binEntry = binScaled;

          const shapeRotKey = `${pathShapeId}|${pathRotation}`;
          const prevFree = shapeFreeSpace.get(shapeRotKey);
          let startIdx = 0;
          let subjectPaths: LowerPoint[][] = binEntry.paths;
          if (prevFree) {
            const partW = pb.xmax - pb.xmin;
            const partH = pb.ymax - pb.ymin;
            let canReuse = true;
            if (useHoles) {
              for (let j = prevFree.placedCount; j < placedLen && canReuse; j++) {
                const sizes = placedHoleSizes[j];
                for (let h = 0; h < sizes.length; h++) {
                  if (sizes[h].width > partW && sizes[h].height > partH) {
                    canReuse = false;
                    break;
                  }
                }
              }
            }
            if (canReuse) {
              if (prevFree.paths.length === 0) continue;
              startIdx = prevFree.placedCount;
              subjectPaths = prevFree.paths;
            }
          }

          const clipPaths: LowerPoint[][] = [];

          for (let j = startIdx; j < placedLen; j++) {
            const placedPart = placed[j];
            const px = placements[j].x;
            const py = placements[j].y;
            const rA = placedPart.rotation!;
            const resolved = useCanonical ? resolveCanonicalPair(canonical!, placedPart.id!, rA, pathId, pathRotation, useHoles) : null;
            const key = resolved ? resolved.key : makeNfpKey(placedPart.id!, pathId, false, rA, pathRotation);
            const rot = resolved ? resolved.rot : 0;
            const sign = resolved ? resolved.sign : 1;
            const sKey = resolved ? `${key}|${rot}|${sign}` : key;
            let entry = scaledCache.get(sKey);
            if (entry === undefined) {
              const rawPolys = nfpCache[key];
              entry = rawPolys ? buildScaledNfp(rawPolys, rot, sign, scale, cleanTolerance, areaThreshold) : null;
              scaledCache.set(sKey, entry);
            }
            if (!entry) continue;

            let offX: number;
            let offY: number;
            if (useCanonical) {
              const origA = canonical!.origins[placedPart.id!];
              const { sin, cos } = getSinCos(rA);
              offX = Math.round((px + origA.X * cos - origA.Y * sin) * scale);
              offY = Math.round((py + origA.X * sin + origA.Y * cos) * scale);
            } else {
              offX = Math.round(px * scale);
              offY = Math.round(py * scale);
            }

            if (
              entry.xmax + offX <= binEntry.xmin ||
              entry.xmin + offX >= binEntry.xmax ||
              entry.ymax + offY <= binEntry.ymin ||
              entry.ymin + offY >= binEntry.ymax
            ) {
              continue;
            }
            const ePaths = entry.paths;
            for (let k = 0; k < ePaths.length; k++) {
              clipPaths.push(translateRawPath(ePaths[k], offX, offY));
            }
          }

          let finalNfp: LowerPoint[][];
          if (clipPaths.length === 0) {
            finalNfp = subjectPaths;
          } else {
            finalNfp = clipper.clipToPathsRaw(
              clipper.ClipType.Difference,
              subjectPaths,
              clipPaths,
              clipper.PolyFillType.NonZero,
              clipper.PolyFillType.NonZero
            );
            if (finalNfp.length > 0) {
              finalNfp = clipper.cleanPolygonsRaw(finalNfp, cleanTolerance);
            }
          }

          shapeFreeSpace.set(shapeRotKey, { placedCount: placedLen, paths: finalNfp });
          if (finalNfp.length === 0) {
            continue;
          }

          const path0X = path[0].X;
          const path0Y = path[0].Y;

          for (let j = 0; j < finalNfp.length; j++) {
            const nf = finalNfp[j];
            if (nf.length < 3 || Math.abs(clipper.jsAreaLower(nf)) < areaThreshold) {
              continue;
            }

            for (let k = 0; k < nf.length; k++) {
              const shiftX = nf[k].x * invScale - path0X;
              const shiftY = nf[k].y * invScale - path0Y;
              const pLeft = pb.xmin + shiftX;
              const pRight = pb.xmax + shiftX;
              const pTop = pb.ymin + shiftY;
              const xmin = pLeft < placedXmin ? pLeft : placedXmin;
              const xmax = pRight > placedXmax ? pRight : placedXmax;
              const width = xmax - xmin;
              const area = pRight + 0.01 * pTop;

              if (
                bestScore === null ||
                area < bestScore ||
                (GeometryUtil.almostEqual(bestScore, area) && (bestMinX === null || shiftX < bestMinX || (GeometryUtil.almostEqual(bestMinX, shiftX) && (bestMinY === null || shiftY < bestMinY))))
              ) {
                bestScore = area;
                bestWidth = width;
                bestRotEntry = rotEntry;
                bestShift = { x: shiftX, y: shiftY, id: pathId, rotation: pathRotation };
                bestMinX = shiftX;
                bestMinY = shiftY;
              }
            }
          }
        }
      }

      if (bestShift) {
        const pb = bestRotEntry.bounds;
        const path = bestRotEntry.poly;
        const sx = bestShift.x;
        if (pb.xmin + sx < placedXmin) placedXmin = pb.xmin + sx;
        if (pb.xmax + sx > placedXmax) placedXmax = pb.xmax + sx;
        minwidth = bestWidth !== null ? bestWidth : (placedXmax - placedXmin);
        remainingArea -= pb.solidArea;
        if (useHoles && path.children && path.children.length > 0) {
          const sizes: { width: number; height: number }[] = [];
          for (let h = 0; h < path.children.length; h++) {
            const hb = GeometryUtil.getPolygonBounds(path.children[h]);
            if (hb) sizes.push({ width: hb.width, height: hb.height });
          }
          placedHoleSizes.push(sizes);
        } else {
          placedHoleSizes.push([]);
        }
        placed.push(path);
        placedIds.add(pathId);
        placements.push(bestShift);
      }
    }

    if (minwidth !== null) {
      lastBinWidth = minwidth;
      sumAllBinWidths += minwidth;
    }

    pathsToPlace = pathsToPlace.filter(p => !placedIds.has(p.id!));

    if (placements.length > 0) {
      allplacements.push(placements);
    }
    else {
      break;
    }
  }

  const numBins = allplacements.length;
  const otherBinWidths = sumAllBinWidths - lastBinWidth;
  const fitness = numBins
    + (numBins > 0 ? lastBinWidth / binW : 0)
    + (numBins > 1 ? 0.001 * (otherBinWidths / ((numBins - 1) * binW)) : 0)
    + 2 * pathsToPlace.length;

  return { placements: allplacements, fitness, paths: pathsToPlace, area: binarea };
}
