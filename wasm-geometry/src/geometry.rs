//! Geometry utilities

use crate::{Point, Polygon};

pub const TOL: f64 = 1e-9;

#[inline(always)]
pub fn almost_equal(a: f64, b: f64) -> bool {
    (a - b).abs() < TOL
}

#[inline(always)]
pub fn almost_equal_tol(a: f64, b: f64, tol: f64) -> bool {
    (a - b).abs() < tol
}

/// Calculate polygon area using shoelace formula
/// Returns positive for CCW, negative for CW
pub fn polygon_area(points: &[Point]) -> f64 {
    if points.len() < 3 {
        return 0.0;
    }
    let mut area = 0.0;
    let n = points.len();
    let mut j = n - 1;
    for i in 0..n {
        area += (points[j].x + points[i].x) * (points[j].y - points[i].y);
        j = i;
    }
    0.5 * area
}

/// Get bounding box of polygon
pub fn get_bounds(points: &[Point]) -> Option<(f64, f64, f64, f64)> {
    if points.is_empty() {
        return None;
    }
    let mut xmin = points[0].x;
    let mut xmax = points[0].x;
    let mut ymin = points[0].y;
    let mut ymax = points[0].y;
    for p in points.iter().skip(1) {
        if p.x < xmin { xmin = p.x; }
        if p.x > xmax { xmax = p.x; }
        if p.y < ymin { ymin = p.y; }
        if p.y > ymax { ymax = p.y; }
    }
    Some((xmin, ymin, xmax - xmin, ymax - ymin))
}

/// Check if point is in polygon
/// Returns Some(true) if inside, Some(false) if outside, None if on boundary
pub fn point_in_polygon(point: &Point, polygon: &[Point]) -> Option<bool> {
    if polygon.len() < 3 {
        return None;
    }
    let mut inside = false;
    let n = polygon.len();
    let mut j = n - 1;
    
    for i in 0..n {
        let xi = polygon[i].x;
        let yi = polygon[i].y;
        let xj = polygon[j].x;
        let yj = polygon[j].y;
        
        // On vertex
        if almost_equal(xi, point.x) && almost_equal(yi, point.y) {
            return None;
        }
        
        // Skip degenerate edges
        if almost_equal(xi, xj) && almost_equal(yi, yj) {
            j = i;
            continue;
        }
        
        // Check if on segment
        if on_segment(&polygon[i], &polygon[j], point) {
            return None;
        }
        
        let intersect = ((yi > point.y) != (yj > point.y))
            && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
        if intersect {
            inside = !inside;
        }
        j = i;
    }
    Some(inside)
}

/// Check if point p is on segment from a to b
pub fn on_segment(a: &Point, b: &Point, p: &Point) -> bool {
    // Vertical segment
    if almost_equal(a.x, b.x) && almost_equal(p.x, a.x) {
        return !almost_equal(p.y, b.y) && !almost_equal(p.y, a.y)
            && p.y < a.y.max(b.y) && p.y > a.y.min(b.y);
    }
    // Horizontal segment
    if almost_equal(a.y, b.y) && almost_equal(p.y, a.y) {
        return !almost_equal(p.x, b.x) && !almost_equal(p.x, a.x)
            && p.x < a.x.max(b.x) && p.x > a.x.min(b.x);
    }
    // Out of bounds
    if (p.x < a.x && p.x < b.x) || (p.x > a.x && p.x > b.x)
        || (p.y < a.y && p.y < b.y) || (p.y > a.y && p.y > b.y) {
        return false;
    }
    // On endpoint
    if (almost_equal(p.x, a.x) && almost_equal(p.y, a.y))
        || (almost_equal(p.x, b.x) && almost_equal(p.y, b.y)) {
        return false;
    }
    // Cross product check for collinearity
    let cross = (p.y - a.y) * (b.x - a.x) - (p.x - a.x) * (b.y - a.y);
    if cross.abs() > TOL {
        return false;
    }
    // Dot product check for between
    let dot = (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y);
    if dot < 0.0 || almost_equal(dot, 0.0) {
        return false;
    }
    let len2 = (b.x - a.x).powi(2) + (b.y - a.y).powi(2);
    if dot > len2 || almost_equal(dot, len2) {
        return false;
    }
    true
}

/// Rotate polygon by angle (degrees)
pub fn rotate_polygon(points: &[Point], degrees: f64) -> Vec<Point> {
    if degrees == 0.0 {
        return points.to_vec();
    }
    let rad = degrees * std::f64::consts::PI / 180.0;
    let cos = rad.cos();
    let sin = rad.sin();
    points.iter().map(|p| Point {
        x: p.x * cos - p.y * sin,
        y: p.x * sin + p.y * cos,
    }).collect()
}

/// Rotate a full polygon struct (with children)
pub fn rotate_polygon_full(poly: &Polygon, degrees: f64) -> Polygon {
    let points = rotate_polygon(&poly.points, degrees);
    let children = poly.children.as_ref().map(|ch| {
        ch.iter().map(|c| rotate_polygon_full(c, degrees)).collect()
    });
    Polygon {
        points,
        id: poly.id,
        source: poly.source,
        rotation: Some(degrees),
        children,
    }
}

/// Check if polygon is a rectangle (axis-aligned)
pub fn is_rectangle(points: &[Point], tolerance: f64) -> bool {
    if points.len() < 3 {
        return false;
    }
    let Some((xmin, ymin, w, h)) = get_bounds(points) else {
        return false;
    };
    let xmax = xmin + w;
    let ymax = ymin + h;
    let tol = if tolerance > 0.0 { tolerance } else { TOL };
    
    for p in points {
        if (p.x - xmin).abs() >= tol && (p.x - xmax).abs() >= tol {
            return false;
        }
        if (p.y - ymin).abs() >= tol && (p.y - ymax).abs() >= tol {
            return false;
        }
    }
    true
}

/// Line intersection
pub fn line_intersect(a1: &Point, a2: &Point, b1: &Point, b2: &Point, infinite: bool) -> Option<Point> {
    let a1_val = a2.y - a1.y;
    let b1_val = a1.x - a2.x;
    let c1 = a2.x * a1.y - a1.x * a2.y;
    let a2_val = b2.y - b1.y;
    let b2_val = b1.x - b2.x;
    let c2 = b2.x * b1.y - b1.x * b2.y;
    
    let denom = a1_val * b2_val - a2_val * b1_val;
    if almost_equal(denom, 0.0) {
        return None;
    }
    
    let x = (b1_val * c2 - b2_val * c1) / denom;
    let y = (a2_val * c1 - a1_val * c2) / denom;
    
    if !x.is_finite() || !y.is_finite() {
        return None;
    }
    
    if !infinite {
        // Check within segment bounds
        if (a1.x - a2.x).abs() > TOL {
            if (a1.x < a2.x && (x < a1.x || x > a2.x)) || (a1.x >= a2.x && (x > a1.x || x < a2.x)) {
                return None;
            }
        }
        if (a1.y - a2.y).abs() > TOL {
            if (a1.y < a2.y && (y < a1.y || y > a2.y)) || (a1.y >= a2.y && (y > a1.y || y < a2.y)) {
                return None;
            }
        }
        if (b1.x - b2.x).abs() > TOL {
            if (b1.x < b2.x && (x < b1.x || x > b2.x)) || (b1.x >= b2.x && (x > b1.x || x < b2.x)) {
                return None;
            }
        }
        if (b1.y - b2.y).abs() > TOL {
            if (b1.y < b2.y && (y < b1.y || y > b2.y)) || (b1.y >= b2.y && (y > b1.y || y < b2.y)) {
                return None;
            }
        }
    }
    
    Some(Point::new(x, y))
}

/// Check if two polygons intersect
pub fn polygons_intersect(a: &[Point], b: &[Point]) -> bool {
    if a.len() < 3 || b.len() < 3 {
        return false;
    }
    
    let a_closed: Vec<Point> = if a.first() != a.last() {
        let mut v = a.to_vec();
        v.push(a[0]);
        v
    } else {
        a.to_vec()
    };
    
    let b_closed: Vec<Point> = if b.first() != b.last() {
        let mut v = b.to_vec();
        v.push(b[0]);
        v
    } else {
        b.to_vec()
    };
    
    for i in 0..a_closed.len() - 1 {
        for j in 0..b_closed.len() - 1 {
            if line_intersect(&a_closed[i], &a_closed[i + 1], &b_closed[j], &b_closed[j + 1], false).is_some() {
                return true;
            }
        }
    }
    false
}
