import { Point, Polygon } from '../types.js';
declare function _almostEqual(a: number, b: number, tolerance?: number): boolean;
export declare const QuadraticBezier: {
    isFlat: (p1: Point, p2: Point, c1: Point, tol: number) => boolean;
    linearize: (p1: Point, p2: Point, c1: Point, tol: number) => Point[];
    subdivide: (p1: Point, p2: Point, c1: Point, t: number) => [{
        p1: Point;
        p2: Point;
        c1: Point;
    }, {
        p1: Point;
        p2: Point;
        c1: Point;
    }];
};
export declare const CubicBezier: {
    isFlat: (p1: Point, p2: Point, c1: Point, c2: Point, tol: number) => boolean;
    linearize: (p1: Point, p2: Point, c1: Point, c2: Point, tol: number) => Point[];
    subdivide: (p1: Point, p2: Point, c1: Point, c2: Point, t: number) => [{
        p1: Point;
        p2: Point;
        c1: Point;
        c2: Point;
    }, {
        p1: Point;
        p2: Point;
        c1: Point;
        c2: Point;
    }];
};
interface CenterArc {
    center: Point;
    rx: number;
    ry: number;
    theta: number;
    extent: number;
    angle: number;
}
export declare const Arc: {
    linearize: (p1: Point, p2: Point, rx: number, ry: number, angle: number, largearc: number, sweep: number, tol: number) => Point[];
    centerToSvg: (center: Point, rx: number, ry: number, theta1: number, extent: number, angleDegrees: number) => {
        p1: {
            X: number;
            Y: number;
        };
        p2: {
            X: number;
            Y: number;
        };
        rx: number;
        ry: number;
        angle: number;
        largearc: number;
        sweep: number;
    };
    svgToCenter: (p1: Point, p2: Point, rx: number, ry: number, angleDegrees: number, largearc: number, sweep: number) => CenterArc;
};
export declare const GeometryUtil: {
    almostEqual: typeof _almostEqual;
    QuadraticBezier: {
        isFlat: (p1: Point, p2: Point, c1: Point, tol: number) => boolean;
        linearize: (p1: Point, p2: Point, c1: Point, tol: number) => Point[];
        subdivide: (p1: Point, p2: Point, c1: Point, t: number) => [{
            p1: Point;
            p2: Point;
            c1: Point;
        }, {
            p1: Point;
            p2: Point;
            c1: Point;
        }];
    };
    CubicBezier: {
        isFlat: (p1: Point, p2: Point, c1: Point, c2: Point, tol: number) => boolean;
        linearize: (p1: Point, p2: Point, c1: Point, c2: Point, tol: number) => Point[];
        subdivide: (p1: Point, p2: Point, c1: Point, c2: Point, t: number) => [{
            p1: Point;
            p2: Point;
            c1: Point;
            c2: Point;
        }, {
            p1: Point;
            p2: Point;
            c1: Point;
            c2: Point;
        }];
    };
    Arc: {
        linearize: (p1: Point, p2: Point, rx: number, ry: number, angle: number, largearc: number, sweep: number, tol: number) => Point[];
        centerToSvg: (center: Point, rx: number, ry: number, theta1: number, extent: number, angleDegrees: number) => {
            p1: {
                X: number;
                Y: number;
            };
            p2: {
                X: number;
                Y: number;
            };
            rx: number;
            ry: number;
            angle: number;
            largearc: number;
            sweep: number;
        };
        svgToCenter: (p1: Point, p2: Point, rx: number, ry: number, angleDegrees: number, largearc: number, sweep: number) => CenterArc;
    };
    getPolygonBounds: (polygon: Point[]) => {
        x: number;
        y: number;
        width: number;
        height: number;
    } | null;
    pointInPolygon: (point: Point, polygon: Polygon) => boolean | null;
    polygonArea: (polygon: Point[]) => number;
};
export default GeometryUtil;
