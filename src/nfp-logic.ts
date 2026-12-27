import * as clipper from './util/clipper.js';
import GeometryUtil from './util/geometry.js';
import { rotatePolygon } from './util/nfp-key.js';
import { Point, Polygon, SerializedPolygon } from './types.js';

function deserializePolygon(sp: SerializedPolygon): Polygon {
    const poly = sp.points.map((pt) => ({ X: pt.X, Y: pt.Y })) as Polygon;
    if (sp.children && sp.children.length > 0) {
        poly.children = sp.children.map(deserializePolygon);
    }
    return poly;
}

const MINKOWSKI_SCALE = 1000000;
const INV_MINKOWSKI_SCALE = 1 / MINKOWSKI_SCALE;

function isConvex(poly: Polygon): boolean {
    const n = poly.length;
    if (n < 3) return false;
    let sign = 0;
    for (let i = 0; i < n; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % n];
        const c = poly[(i + 2) % n];
        const cross = (b.X - a.X) * (c.Y - b.Y) - (b.Y - a.Y) * (c.X - b.X);
        if (Math.abs(cross) > 1e-9) {
            const s = cross > 0 ? 1 : -1;
            if (sign === 0) sign = s;
            else if (s !== sign) return false;
        }
    }
    return sign !== 0;
}

function prepareConvex(poly: Polygon, negate: boolean): { pts: Point[]; start: number } {
    const n = poly.length;
    const rev = GeometryUtil.polygonArea(poly) > 0;
    const pts: Point[] = new Array(n);
    let start = 0;
    for (let i = 0; i < n; i++) {
        const p = poly[rev ? n - 1 - i : i];
        pts[i] = negate ? { X: -p.X, Y: -p.Y } : p;
        if (i > 0 && (pts[i].Y < pts[start].Y || (pts[i].Y === pts[start].Y && pts[i].X < pts[start].X))) {
            start = i;
        }
    }
    return { pts, start };
}

function convexMinkowskiDifference(A: Polygon, B: Polygon): Point[][] {
    const { pts: a, start: sA } = prepareConvex(A, false);
    const { pts: b, start: sB } = prepareConvex(B, true);
    const nA = a.length;
    const nB = b.length;

    const out: Point[] = [];
    const b0x = B[0].X;
    const b0y = B[0].Y;
    let ia = 0;
    let ib = 0;
    while (ia < nA || ib < nB) {
        const pA = a[(sA + ia) % nA];
        const pB = b[(sB + ib) % nB];
        const x = pA.X + pB.X + b0x;
        const y = pA.Y + pB.Y + b0y;
        const len = out.length;
        if (len === 0 || Math.abs(x - out[len - 1].X) > 1e-9 || Math.abs(y - out[len - 1].Y) > 1e-9) {
            out.push({ X: x, Y: y });
        }
        if (ia === nA) {
            ib++;
            continue;
        }
        if (ib === nB) {
            ia++;
            continue;
        }
        const pAn = a[(sA + ia + 1) % nA];
        const pBn = b[(sB + ib + 1) % nB];
        const cross = (pAn.X - pA.X) * (pBn.Y - pB.Y) - (pAn.Y - pA.Y) * (pBn.X - pB.X);
        if (cross > 1e-12) ia++;
        else if (cross < -1e-12) ib++;
        else { ia++; ib++; }
    }
    if (out.length > 1 && Math.abs(out[0].X - out[out.length - 1].X) < 1e-9 && Math.abs(out[0].Y - out[out.length - 1].Y) < 1e-9) {
        out.pop();
    }
    return [out];
}

function minkowskiDifference(A: Polygon, B: Polygon): Point[][] {
    const Ac = clipper.scaleToLower(A, MINKOWSKI_SCALE);
    const Bc = clipper.scaleToLower(B, MINKOWSKI_SCALE, true);

    const solution = clipper.minkowskiSumRaw(Ac, Bc, true);
    let bestPoly: clipper.LowerPoint[] | null = null;
    let largestArea = 0;
    for (let i = 0; i < solution.length; i++) {
        const sarea = clipper.jsAreaLower(solution[i]);
        if (bestPoly === null || largestArea > sarea) {
            bestPoly = solution[i];
            largestArea = sarea;
        }
    }

    if (!bestPoly) return [[]];

    return [clipper.scaleToUpper(bestPoly, INV_MINKOWSKI_SCALE, B[0].X, B[0].Y)];
}

function innerFitPolygonClipper(hole: Polygon, B: Polygon): Point[][] | null {
    const holeScaled = clipper.scaleToLower(hole, MINKOWSKI_SCALE);
    if (clipper.jsAreaLower(holeScaled) < 0) {
        holeScaled.reverse();
    }

    const negB = clipper.scaleToLower(B, MINKOWSKI_SCALE, true, B[0].X, B[0].Y);
    if (clipper.jsAreaLower(negB) < 0) {
        negB.reverse();
    }

    const swept = clipper.minkowskiSumRaw(negB, holeScaled, true);
    if (!swept || swept.length === 0) {
        return null;
    }

    const diff = clipper.clipToPathsRaw(
        clipper.ClipType.Difference,
        [holeScaled],
        swept,
        clipper.PolyFillType.NonZero,
        clipper.PolyFillType.NonZero
    );
    if (!diff || diff.length === 0) {
        return null;
    }

    const result: Point[][] = [];
    for (let i = 0; i < diff.length; i++) {
        if (diff[i].length < 3) continue;
        result.push(clipper.scaleToUpper(diff[i], INV_MINKOWSKI_SCALE));
    }
    return result.length > 0 ? result : null;
}

interface NfpPair {
    A: Polygon;
    Achildren?: SerializedPolygon[];
    B: Polygon;
    key: {
        Arotation: number;
        Brotation: number;
        inside: boolean;
        A: number;
        B: number;
    };
}

export function calculateNFP({ pair, searchEdges, useHoles }: { pair: NfpPair; searchEdges: boolean; useHoles: boolean }): { key: any; value: Point[][] } | null {
    if (!pair) {
        return null;
    }

    const baseA = (pair.Achildren && pair.Achildren.length > 0)
        ? Object.assign(pair.A.slice() as Polygon, { children: pair.Achildren.map(deserializePolygon) })
        : pair.A;
    const A = rotatePolygon(baseA, pair.key.Arotation);
    const B = rotatePolygon(pair.B, pair.key.Brotation);

    let nfp: Point[][] | null;

    if (pair.key.inside) {
        if (GeometryUtil.isRectangle(A, 0.001)) {
            nfp = GeometryUtil.noFitPolygonRectangle(A, B);
        }
        else {
            nfp = GeometryUtil.noFitPolygon(A, B, true, searchEdges);
        }

        if (nfp && nfp.length > 0) {
            for (let i = 0; i < nfp.length; i++) {
                if (GeometryUtil.polygonArea(nfp[i]) > 0) {
                    nfp[i].reverse();
                }
            }
        }
    }
    else {
        if (searchEdges) {
            nfp = GeometryUtil.noFitPolygon(A, B, false, searchEdges);
        }
        else {
            // Fast paths for rectangles and convex-convex pairs
            if (GeometryUtil.isRectangle(A, 0.001) && GeometryUtil.isRectangle(B, 0.001)) {
                nfp = GeometryUtil.noFitPolygonRectangleOutside(A, B);
            } else if (isConvex(A) && isConvex(B)) {
                nfp = convexMinkowskiDifference(A, B);
            } else {
                nfp = minkowskiDifference(A, B);
            }
        }
        
        if (!nfp || nfp.length === 0) {
            return null;
        }

        const areaA = Math.abs(GeometryUtil.polygonArea(A));
        for (let i = 0; i < nfp.length; i++) {
            if (!searchEdges || i === 0) {
                if (Math.abs(GeometryUtil.polygonArea(nfp[i])) < areaA) {
                    return null;
                }
            }
        }

        for (let i = 0; i < nfp.length; i++) {
            if (GeometryUtil.polygonArea(nfp[i]) > 0) {
                nfp[i].reverse();
            }

            if (i > 0) {
                if (GeometryUtil.pointInPolygon(nfp[i][0], nfp[0])) {
                    if (GeometryUtil.polygonArea(nfp[i]) < 0) {
                        nfp[i].reverse();
                    }
                }
            }
        }

        if (useHoles && A.children && A.children.length > 0) {
            const Bbounds = GeometryUtil.getPolygonBounds(B);
            const bArea = Math.abs(GeometryUtil.polygonArea(B));

            if (Bbounds) {
                for (let i = 0; i < A.children.length; i++) {
                    const hole = A.children[i];
                    if (Math.abs(GeometryUtil.polygonArea(hole)) <= bArea) {
                        continue;
                    }
                    const Abounds = GeometryUtil.getPolygonBounds(hole);

                    if (Abounds && Abounds.width > Bbounds.width && Abounds.height > Bbounds.height) {
                        const cnfp = GeometryUtil.isRectangle(hole, 0.001)
                            ? GeometryUtil.noFitPolygonRectangle(hole, B)
                            : innerFitPolygonClipper(hole, B);
                        if (cnfp && cnfp.length > 0) {
                            for (let j = 0; j < cnfp.length; j++) {
                                if (GeometryUtil.polygonArea(cnfp[j]) < 0) {
                                    cnfp[j].reverse();
                                }
                                nfp!.push(cnfp[j]);
                            }
                        }
                    }
                }
            }
        }
    }

    return { key: pair.key, value: nfp! };
}
