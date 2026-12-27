import { Point, Polygon } from '../types.js';

// floating point comparison tolerance
const TOL = 1e-9;

// Optimized almostEqual - avoid function call overhead for the common case
function _almostEqual(a: number, b: number, tolerance?: number): boolean {
  return Math.abs(a - b) < (tolerance ?? TOL);
}

function _withinDistance(p1: Point, p2: Point, distance: number): boolean {
  const dx = p1.X - p2.X;
  const dy = p1.Y - p2.Y;
  return dx * dx + dy * dy < distance * distance;
}

function _degreesToRadians(angle: number): number {
  return angle * (Math.PI / 180);
}

function _radiansToDegrees(angle: number): number {
  return angle * (180 / Math.PI);
}

function _onSegment(A: Point, B: Point, p: Point): boolean {
  if (_almostEqual(A.X, B.X) && _almostEqual(p.X, A.X)) {
    if (!_almostEqual(p.Y, B.Y) && !_almostEqual(p.Y, A.Y) && p.Y < Math.max(B.Y, A.Y) && p.Y > Math.min(B.Y, A.Y)) {
      return true;
    }
    else {
      return false;
    }
  }

  if (_almostEqual(A.Y, B.Y) && _almostEqual(p.Y, A.Y)) {
    if (!_almostEqual(p.X, B.X) && !_almostEqual(p.X, A.X) && p.X < Math.max(B.X, A.X) && p.X > Math.min(B.X, A.X)) {
      return true;
    }
    else {
      return false;
    }
  }

  if ((p.X < A.X && p.X < B.X) || (p.X > A.X && p.X > B.X) || (p.Y < A.Y && p.Y < B.Y) || (p.Y > A.Y && p.Y > B.Y)) {
    return false;
  }

  if ((_almostEqual(p.X, A.X) && _almostEqual(p.Y, A.Y)) || (_almostEqual(p.X, B.X) && _almostEqual(p.Y, B.Y))) {
    return false;
  }

  const cross = (p.Y - A.Y) * (B.X - A.X) - (p.X - A.X) * (B.Y - A.Y);

  if (Math.abs(cross) > TOL) {
    return false;
  }

  const dot = (p.X - A.X) * (B.X - A.X) + (p.Y - A.Y) * (B.Y - A.Y);

  if (dot < 0 || _almostEqual(dot, 0)) {
    return false;
  }

  const len2 = (B.X - A.X) * (B.X - A.X) + (B.Y - A.Y) * (B.Y - A.Y);

  if (dot > len2 || _almostEqual(dot, len2)) {
    return false;
  }

  return true;
}

export const QuadraticBezier = {
  isFlat: function (p1: Point, p2: Point, c1: Point, tol: number): boolean {
    tol = 4 * tol * tol;

    let ux = 2 * c1.X - p1.X - p2.X;
    ux *= ux;

    let uy = 2 * c1.Y - p1.Y - p2.Y;
    uy *= uy;

    return (ux + uy <= tol);
  },

  linearize: function (p1: Point, p2: Point, c1: Point, tol: number): Point[] {
    const finished: Point[] = [p1];
    const todo: { p1: Point; p2: Point; c1: Point }[] = [{ p1: p1, p2: p2, c1: c1 }];

    while (todo.length > 0) {
      const segment = todo[0];

      if (this.isFlat(segment.p1, segment.p2, segment.c1, tol)) {
        finished.push({ X: segment.p2.X, Y: segment.p2.Y });
        todo.shift();
      }
      else {
        const divided = this.subdivide(segment.p1, segment.p2, segment.c1, 0.5);
        todo.splice(0, 1, divided[0], divided[1]);
      }
    }
    return finished;
  },

  subdivide: function (p1: Point, p2: Point, c1: Point, t: number): [{ p1: Point; p2: Point; c1: Point }, { p1: Point; p2: Point; c1: Point }] {
    const mid1 = {
      X: p1.X + (c1.X - p1.X) * t,
      Y: p1.Y + (c1.Y - p1.Y) * t
    };

    const mid2 = {
      X: c1.X + (p2.X - c1.X) * t,
      Y: c1.Y + (p2.Y - c1.Y) * t
    };

    const mid3 = {
      X: mid1.X + (mid2.X - mid1.X) * t,
      Y: mid1.Y + (mid2.Y - mid1.Y) * t
    };

    const seg1 = { p1: p1, p2: mid3, c1: mid1 };
    const seg2 = { p1: mid3, p2: p2, c1: mid2 };

    return [seg1, seg2];
  }
};

export const CubicBezier = {
  isFlat: function (p1: Point, p2: Point, c1: Point, c2: Point, tol: number): boolean {
    tol = 16 * tol * tol;

    let ux = 3 * c1.X - 2 * p1.X - p2.X;
    ux *= ux;

    let uy = 3 * c1.Y - 2 * p1.Y - p2.Y;
    uy *= uy;

    let vx = 3 * c2.X - 2 * p2.X - p1.X;
    vx *= vx;

    let vy = 3 * c2.Y - 2 * p2.Y - p1.Y;
    vy *= vy;

    if (ux < vx) {
      ux = vx;
    }
    if (uy < vy) {
      uy = vy;
    }

    return (ux + uy <= tol);
  },

  linearize: function (p1: Point, p2: Point, c1: Point, c2: Point, tol: number): Point[] {
    const finished: Point[] = [p1];
    const todo: { p1: Point; p2: Point; c1: Point; c2: Point }[] = [{ p1: p1, p2: p2, c1: c1, c2: c2 }];

    while (todo.length > 0) {
      const segment = todo[0];

      if (this.isFlat(segment.p1, segment.p2, segment.c1, segment.c2, tol)) {
        finished.push({ X: segment.p2.X, Y: segment.p2.Y });
        todo.shift();
      }
      else {
        const divided = this.subdivide(segment.p1, segment.p2, segment.c1, segment.c2, 0.5);
        todo.splice(0, 1, divided[0], divided[1]);
      }
    }
    return finished;
  },

  subdivide: function (p1: Point, p2: Point, c1: Point, c2: Point, t: number): [{ p1: Point; p2: Point; c1: Point; c2: Point }, { p1: Point; p2: Point; c1: Point; c2: Point }] {
    const mid1 = {
      X: p1.X + (c1.X - p1.X) * t,
      Y: p1.Y + (c1.Y - p1.Y) * t
    };

    const mid2 = {
      X: c2.X + (p2.X - c2.X) * t,
      Y: c2.Y + (p2.Y - c2.Y) * t
    };

    const mid3 = {
      X: c1.X + (c2.X - c1.X) * t,
      Y: c1.Y + (c2.Y - c1.Y) * t
    };

    const mida = {
      X: mid1.X + (mid3.X - mid1.X) * t,
      Y: mid1.Y + (mid3.Y - mid1.Y) * t
    };

    const midb = {
      X: mid3.X + (mid2.X - mid3.X) * t,
      Y: mid3.Y + (mid2.Y - mid3.Y) * t
    };

    const midx = {
      X: mida.X + (midb.X - mida.X) * t,
      Y: mida.Y + (midb.Y - mida.Y) * t
    };

    const seg1 = { p1: p1, p2: midx, c1: mid1, c2: mida };
    const seg2 = { p1: midx, p2: p2, c1: midb, c2: mid2 };

    return [seg1, seg2];
  }
};

interface CenterArc {
  center: Point;
  rx: number;
  ry: number;
  theta: number;
  extent: number;
  angle: number;
}

export const Arc = {
  linearize: function (p1: Point, p2: Point, rx: number, ry: number, angle: number, largearc: number, sweep: number, tol: number): Point[] {
    const finished: Point[] = [p2];
    let arc = this.svgToCenter(p1, p2, rx, ry, angle, largearc, sweep);
    const todo: CenterArc[] = [arc];

    while (todo.length > 0) {
      const currentArc = todo[0];

      const fullarc = this.centerToSvg(currentArc.center, currentArc.rx, currentArc.ry, currentArc.theta, currentArc.extent, currentArc.angle);
      const subarc = this.centerToSvg(currentArc.center, currentArc.rx, currentArc.ry, currentArc.theta, 0.5 * currentArc.extent, currentArc.angle);
      const arcmid = subarc.p2;

      const mid = {
        X: 0.5 * (fullarc.p1.X + fullarc.p2.X),
        Y: 0.5 * (fullarc.p1.Y + fullarc.p2.Y)
      };

      if (_withinDistance(mid, arcmid, tol)) {
        finished.unshift(fullarc.p2);
        todo.shift();
      }
      else {
        const arc1: CenterArc = {
          center: currentArc.center,
          rx: currentArc.rx,
          ry: currentArc.ry,
          theta: currentArc.theta,
          extent: 0.5 * currentArc.extent,
          angle: currentArc.angle
        };
        const arc2: CenterArc = {
          center: currentArc.center,
          rx: currentArc.rx,
          ry: currentArc.ry,
          theta: currentArc.theta + 0.5 * currentArc.extent,
          extent: 0.5 * currentArc.extent,
          angle: currentArc.angle
        };
        todo.splice(0, 1, arc1, arc2);
      }
    }
    return finished;
  },

  centerToSvg: function (center: Point, rx: number, ry: number, theta1: number, extent: number, angleDegrees: number) {
    const theta2 = theta1 + extent;
    const radTheta1 = _degreesToRadians(theta1);
    const radTheta2 = _degreesToRadians(theta2);
    const angle = _degreesToRadians(angleDegrees);

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const t1cos = Math.cos(radTheta1);
    const t1sin = Math.sin(radTheta1);

    const t2cos = Math.cos(radTheta2);
    const t2sin = Math.sin(radTheta2);

    const x0 = center.X + cos * rx * t1cos + (-sin) * ry * t1sin;
    const y0 = center.Y + sin * rx * t1cos + cos * ry * t1sin;

    const x1 = center.X + cos * rx * t2cos + (-sin) * ry * t2sin;
    const y1 = center.Y + sin * rx * t2cos + cos * ry * t2sin;

    const largearc = (extent > 180) ? 1 : 0;
    const sweep = (extent > 0) ? 1 : 0;

    return {
      p1: { X: x0, Y: y0 },
      p2: { X: x1, Y: y1 },
      rx: rx,
      ry: ry,
      angle: angle,
      largearc: largearc,
      sweep: sweep
    };
  },

  svgToCenter: function (p1: Point, p2: Point, rx: number, ry: number, angleDegrees: number, largearc: number, sweep: number): CenterArc {
    const mid = {
      X: 0.5 * (p1.X + p2.X),
      Y: 0.5 * (p1.Y + p2.Y)
    };

    const diff = {
      X: 0.5 * (p2.X - p1.X),
      Y: 0.5 * (p2.Y - p1.Y)
    };

    const angle = _degreesToRadians(angleDegrees % 360);

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const x1 = cos * diff.X + sin * diff.Y;
    const y1 = -sin * diff.X + cos * diff.Y;

    rx = Math.abs(rx);
    ry = Math.abs(ry);
    let Prx = rx * rx;
    let Pry = ry * ry;
    const Px1 = x1 * x1;
    const Py1 = y1 * y1;

    const radiiCheck = Px1 / Prx + Py1 / Pry;
    if (radiiCheck > 1) {
      const radiiSqrt = Math.sqrt(radiiCheck);
      rx = radiiSqrt * rx;
      ry = radiiSqrt * ry;
      Prx = rx * rx;
      Pry = ry * ry;
    }

    let sign = (largearc != sweep) ? -1 : 1;
    let sq = ((Prx * Pry) - (Prx * Py1) - (Pry * Px1)) / ((Prx * Py1) + (Pry * Px1));

    sq = (sq < 0) ? 0 : sq;

    const coef = sign * Math.sqrt(sq);
    const cx1 = coef * ((rx * y1) / ry);
    const cy1 = coef * -((ry * x1) / rx);

    const cx = mid.X + (cos * cx1 - sin * cy1);
    const cy = mid.Y + (sin * cx1 + cos * cy1);

    const ux = (x1 - cx1) / rx;
    const uy = (y1 - cy1) / ry;
    const vx = (-x1 - cx1) / rx;
    const vy = (-y1 - cy1) / ry;
    let n = Math.sqrt((ux * ux) + (uy * uy));
    let p = ux;
    sign = (uy < 0) ? -1 : 1;

    let theta = sign * Math.acos(p / n);
    theta = _radiansToDegrees(theta);

    n = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    p = ux * vx + uy * vy;
    sign = ((ux * vy - uy * vx) < 0) ? -1 : 1;
    let delta = sign * Math.acos(p / n);
    delta = _radiansToDegrees(delta);

    if (sweep == 1 && delta > 0) {
      delta -= 360;
    }
    else if (sweep == 0 && delta < 0) {
      delta += 360;
    }

    delta %= 360;
    theta %= 360;

    return {
      center: { X: cx, Y: cy },
      rx: rx,
      ry: ry,
      theta: theta,
      extent: delta,
      angle: angleDegrees
    };
  }
};

export const GeometryUtil = {
  almostEqual: _almostEqual,
  QuadraticBezier: QuadraticBezier,
  CubicBezier: CubicBezier,
  Arc: Arc,

  getPolygonBounds: function (polygon: Point[]) {
    if (!polygon || polygon.length < 3) {
      return null;
    }

    let xmin = polygon[0].X;
    let xmax = polygon[0].X;
    let ymin = polygon[0].Y;
    let ymax = polygon[0].Y;

    for (let i = 1; i < polygon.length; i++) {
      if (polygon[i].X > xmax) {
        xmax = polygon[i].X;
      }
      else if (polygon[i].X < xmin) {
        xmin = polygon[i].X;
      }

      if (polygon[i].Y > ymax) {
        ymax = polygon[i].Y;
      }
      else if (polygon[i].Y < ymin) {
        ymin = polygon[i].Y;
      }
    }

    return {
      x: xmin,
      y: ymin,
      width: xmax - xmin,
      height: ymax - ymin
    };
  },

  pointInPolygon: function (point: Point, polygon: Polygon): boolean | null {
    if (!polygon || polygon.length < 3) {
      return null;
    }

    let inside = false;
    
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].X;
      const yi = polygon[i].Y;
      const xj = polygon[j].X;
      const yj = polygon[j].Y;

      if (_almostEqual(xi, point.X) && _almostEqual(yi, point.Y)) {
        return null;
      }

      if (_onSegment({ X: xi, Y: yi }, { X: xj, Y: yj }, point)) {
        return null;
      }

      if (_almostEqual(xi, xj) && _almostEqual(yi, yj)) {
        continue;
      }

      const intersect = ((yi > point.Y) != (yj > point.Y)) && (point.X < (xj - xi) * (point.Y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }

    return inside;
  },

  polygonArea: function (polygon: Point[]): number {
    let area = 0;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      area += (polygon[j].X + polygon[i].X) * (polygon[j].Y - polygon[i].Y);
    }
    return 0.5 * area;
  }
};

export default GeometryUtil;
