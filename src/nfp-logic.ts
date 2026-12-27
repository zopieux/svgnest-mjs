import * as clipper from './util/clipper.js';
import GeometryUtil from './util/geometry.js';
import { Point, Polygon, SerializedPolygon } from './types.js';

function deserializePolygon(sp: SerializedPolygon): Polygon {
    const poly = sp.points.map((pt) => ({ X: pt.X, Y: pt.Y })) as Polygon;
    if (sp.children && sp.children.length > 0) {
        poly.children = sp.children.map(deserializePolygon);
    }
    return poly;
}

function clonePolygon(polygon: Polygon): Polygon {
    const clone: Point[] = [];
    for (let i = 0; i < polygon.length; i++) {
        clone.push({
            X: polygon[i].X,
            Y: polygon[i].Y
        });
    }
    return clone as Polygon;
}

function rotatePolygon(polygon: Polygon, angle: number): Polygon {
    const rotated = [] as unknown as Polygon;
    const rad = angle * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    for (let i = 0; i < polygon.length; i++) {
        const x = polygon[i].X;
        const y = polygon[i].Y;
        const x1 = x * cos - y * sin;
        const y1 = x * sin + y * cos;

        rotated.push({ X: x1, Y: y1 });
    }
    
    const bounds = GeometryUtil.getPolygonBounds(rotated);
    if (bounds) {
        rotated.x = bounds.x;
        rotated.y = bounds.y;
        rotated.width = bounds.width;
        rotated.height = bounds.height;
    }
    
    if (polygon.children) {
        rotated.children = [];
        for (let i = 0; i < polygon.children.length; i++) {
            rotated.children.push(rotatePolygon(polygon.children[i], angle));
        }
    }

    return rotated;
}

// Scale factor for Minkowski sum
const MINKOWSKI_SCALE = 1000000;

function minkowskiDifference(A: Polygon, B: Polygon): Point[][] {
    const Ac = clonePolygon(A);
    clipper.scaleUpPath(Ac, MINKOWSKI_SCALE);
    const Bc = clonePolygon(B);
    clipper.scaleUpPath(Bc, MINKOWSKI_SCALE);
    
    // Negate B for Minkowski difference
    for (let i = 0; i < Bc.length; i++) {
        Bc[i].X *= -1;
        Bc[i].Y *= -1;
    }
    
    // Use Minkowski sum with negated B
    const solution = clipper.minkowskiSum(Ac, Bc, true);
    let clipperNfp: Point[] = [];

    let largestArea: number | null = null;
    const invScale = 1 / MINKOWSKI_SCALE;
    for (let i = 0; i < solution.length; i++) {
        const slen = solution[i].length;
        const n: Point[] = new Array(slen);
        for (let j = 0; j < slen; j++) {
            n[j] = { X: solution[i][j].X * invScale, Y: solution[i][j].Y * invScale };
        }
        const sarea = GeometryUtil.polygonArea(n);
        if (largestArea === null || largestArea > sarea) {
            clipperNfp = n;
            largestArea = sarea;
        }
    }

    const b0x = B[0].X;
    const b0y = B[0].Y;
    for (let i = 0; i < clipperNfp.length; i++) {
        clipperNfp[i].X += b0x;
        clipperNfp[i].Y += b0y;
    }

    return [clipperNfp];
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
        ? Object.assign(clonePolygon(pair.A), { children: pair.Achildren.map(deserializePolygon) })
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
            // Fast path for two rectangles
            if (GeometryUtil.isRectangle(A, 0.001) && GeometryUtil.isRectangle(B, 0.001)) {
                nfp = GeometryUtil.noFitPolygonRectangleOutside(A, B);
            } else {
                nfp = minkowskiDifference(A, B);
            }
        }
        
        if (!nfp || nfp.length === 0) {
            return null;
        }

        for (let i = 0; i < nfp.length; i++) {
            if (!searchEdges || i === 0) {
                if (Math.abs(GeometryUtil.polygonArea(nfp[i])) < Math.abs(GeometryUtil.polygonArea(A))) {
                    nfp.splice(i, 1);
                    return null;
                }
            }
        }

        if (nfp.length === 0) {
            return null;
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

            if (Bbounds) {
                for (let i = 0; i < A.children.length; i++) {
                    const Abounds = GeometryUtil.getPolygonBounds(A.children[i]);

                    if (Abounds && Abounds.width > Bbounds.width && Abounds.height > Bbounds.height) {
                        const cnfp = GeometryUtil.noFitPolygon(A.children[i], B, true, searchEdges);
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
