//! No-Fit Polygon calculation

use crate::geometry::*;
use crate::{Point, Polygon};
use std::collections::HashMap;

/// Calculate Minkowski difference using manual algorithm
/// This computes the NFP for placement (where B can touch A from outside)
pub fn minkowski_difference(a: &[Point], b: &[Point]) -> Option<Vec<Vec<Point>>> {
    if a.len() < 3 || b.len() < 3 {
        return None;
    }
    
    // Negate B
    let b_neg: Vec<Point> = b.iter().map(|p| Point::new(-p.x, -p.y)).collect();
    
    // For convex polygons, we can compute Minkowski sum directly
    let nfp = minkowski_sum_convex(a, &b_neg);
    
    // Translate by B[0] reference point
    let b0 = b[0];
    let result: Vec<Point> = nfp.iter().map(|p| Point::new(p.x + b0.x, p.y + b0.y)).collect();
    
    Some(vec![result])
}

/// Simple Minkowski sum for convex-ish polygons using edge merging
fn minkowski_sum_convex(a: &[Point], b: &[Point]) -> Vec<Point> {
    // Find starting points (bottom-left of each)
    let a_start = a.iter().enumerate()
        .min_by(|(_, p1), (_, p2)| {
            p1.y.partial_cmp(&p2.y).unwrap_or(std::cmp::Ordering::Equal)
                .then(p1.x.partial_cmp(&p2.x).unwrap_or(std::cmp::Ordering::Equal))
        }).map(|(i, _)| i).unwrap_or(0);
    
    let b_start = b.iter().enumerate()
        .min_by(|(_, p1), (_, p2)| {
            p1.y.partial_cmp(&p2.y).unwrap_or(std::cmp::Ordering::Equal)
                .then(p1.x.partial_cmp(&p2.x).unwrap_or(std::cmp::Ordering::Equal))
        }).map(|(i, _)| i).unwrap_or(0);
    
    // Edge vectors from A
    fn get_edge_vectors(poly: &[Point], start: usize) -> Vec<(Point, f64)> {
        let n = poly.len();
        let mut edges = Vec::with_capacity(n);
        for i in 0..n {
            let idx = (start + i) % n;
            let next = (start + i + 1) % n;
            let dx = poly[next].x - poly[idx].x;
            let dy = poly[next].y - poly[idx].y;
            let angle = dy.atan2(dx);
            edges.push((Point::new(dx, dy), angle));
        }
        edges
    }
    
    let a_edges = get_edge_vectors(a, a_start);
    let b_edges = get_edge_vectors(b, b_start);
    
    // Merge edges by angle
    let mut all_edges: Vec<(Point, f64)> = a_edges.into_iter().chain(b_edges.into_iter()).collect();
    all_edges.sort_by(|e1, e2| e1.1.partial_cmp(&e2.1).unwrap_or(std::cmp::Ordering::Equal));
    
    // Build result polygon
    let start_point = Point::new(
        a[a_start].x + b[b_start].x,
        a[a_start].y + b[b_start].y,
    );
    
    let mut result = vec![start_point];
    let mut current = start_point;
    
    for (edge, _) in all_edges {
        current = Point::new(current.x + edge.x, current.y + edge.y);
        result.push(current);
    }
    
    // Remove last point if it's same as first (closed polygon)
    if result.len() > 1 {
        let first = result[0];
        let last = result[result.len() - 1];
        if almost_equal(first.x, last.x) && almost_equal(first.y, last.y) {
            result.pop();
        }
    }
    
    result
}

/// Fast NFP for two axis-aligned rectangles (inside case)
pub fn nfp_rect_inside(a: &[Point], b: &[Point]) -> Option<Vec<Vec<Point>>> {
    let (a_xmin, a_ymin, a_w, a_h) = get_bounds(a)?;
    let (b_xmin, b_ymin, b_w, b_h) = get_bounds(b)?;
    
    // B must fit inside A
    if b_w > a_w || b_h > a_h {
        return None;
    }
    
    let b0 = b[0];
    let nfp = vec![
        Point::new(a_xmin - b_xmin + b0.x, a_ymin - b_ymin + b0.y),
        Point::new(a_xmin + a_w - b_w - b_xmin + b0.x, a_ymin - b_ymin + b0.y),
        Point::new(a_xmin + a_w - b_w - b_xmin + b0.x, a_ymin + a_h - b_h - b_ymin + b0.y),
        Point::new(a_xmin - b_xmin + b0.x, a_ymin + a_h - b_h - b_ymin + b0.y),
    ];
    
    Some(vec![nfp])
}

/// Fast NFP for two axis-aligned rectangles (outside case)
pub fn nfp_rect_outside(a: &[Point], b: &[Point]) -> Option<Vec<Vec<Point>>> {
    let (a_xmin, a_ymin, a_w, a_h) = get_bounds(a)?;
    let (b_xmin, b_ymin, b_w, b_h) = get_bounds(b)?;
    
    let b0 = b[0];
    let nfp = vec![
        Point::new(a_xmin - b_w + b0.x - b_xmin, a_ymin - b_h + b0.y - b_ymin),
        Point::new(a_xmin + a_w + b0.x - b_xmin, a_ymin - b_h + b0.y - b_ymin),
        Point::new(a_xmin + a_w + b0.x - b_xmin, a_ymin + a_h + b0.y - b_ymin),
        Point::new(a_xmin - b_w + b0.x - b_xmin, a_ymin + a_h + b0.y - b_ymin),
    ];
    
    Some(vec![nfp])
}

/// NFP cache key
#[derive(Clone, Debug, Hash, Eq, PartialEq)]
pub struct NfpKey {
    pub a_id: i32,
    pub b_id: i32,
    pub inside: bool,
    pub a_rotation: i32, // degrees as int for hashing
    pub b_rotation: i32,
}

impl NfpKey {
    pub fn new(a_id: i32, b_id: i32, inside: bool, a_rot: f64, b_rot: f64) -> Self {
        Self {
            a_id,
            b_id,
            inside,
            a_rotation: a_rot as i32,
            b_rotation: b_rot as i32,
        }
    }
    
    pub fn to_string_key(&self) -> String {
        format!("{}|{}|{}|{}|{}", self.a_id, self.b_id, self.inside as i32, self.a_rotation, self.b_rotation)
    }
}

/// Calculate NFP for a pair of polygons
pub fn calculate_nfp(
    a: &[Point],
    b: &[Point],
    inside: bool,
    _explore_concave: bool,
) -> Option<Vec<Vec<Point>>> {
    if a.len() < 3 || b.len() < 3 {
        return None;
    }
    
    if inside {
        // Inside case - where can B be placed inside A?
        if is_rectangle(a, 0.001) {
            let nfp = nfp_rect_inside(a, b)?;
            // Ensure correct winding for inside NFP
            let result: Vec<Vec<Point>> = nfp.into_iter().map(|mut n| {
                if polygon_area(&n) > 0.0 {
                    n.reverse();
                }
                n
            }).collect();
            return Some(result);
        }
        
        // Fallback to rectangle for inside
        nfp_rect_inside(a, b)
    } else {
        // Outside case - where can B be placed touching A from outside?
        if is_rectangle(a, 0.001) && is_rectangle(b, 0.001) {
            let nfp = nfp_rect_outside(a, b)?;
            let result: Vec<Vec<Point>> = nfp.into_iter().map(|mut n| {
                if polygon_area(&n) > 0.0 {
                    n.reverse();
                }
                n
            }).collect();
            return Some(result);
        }
        
        // Use Minkowski difference for general case
        let nfp = minkowski_difference(a, b)?;
        
        // Validate NFP
        let a_area = polygon_area(a).abs();
        let mut valid: Vec<Vec<Point>> = vec![];
        
        for mut n in nfp {
            let n_area = polygon_area(&n).abs();
            if n_area < a_area {
                continue;
            }
            if polygon_area(&n) > 0.0 {
                n.reverse();
            }
            valid.push(n);
        }
        
        if valid.is_empty() {
            None
        } else {
            Some(valid)
        }
    }
}

/// NFP cache type
pub type NfpCache = HashMap<String, Vec<Vec<Point>>>;

/// Build NFP cache for bin-part pairs only (lazy compute part-part NFPs)
pub fn build_nfp_cache(
    bin: &Polygon,
    parts: &[Polygon],
    rotations: &[f64],
    explore_concave: bool,
) -> NfpCache {
    let mut cache = NfpCache::new();
    
    // Bin NFPs (inside) - always needed
    for (i, part) in parts.iter().enumerate() {
        for &rot in rotations {
            let rotated = rotate_polygon(&part.points, rot);
            let key = NfpKey::new(-1, part.id.unwrap_or(i as i32), true, 0.0, rot);
            
            if let Some(nfp) = calculate_nfp(&bin.points, &rotated, true, explore_concave) {
                cache.insert(key.to_string_key(), nfp);
            }
        }
    }
    
    // Part-part NFPs (outside) - compute all since we need them for placement
    // Optimize by only computing unique pairs (a,b) where a <= b
    // and using symmetry for (b,a)
    for (i, part_a) in parts.iter().enumerate() {
        for (j, part_b) in parts.iter().enumerate() {
            for &rot_a in rotations {
                for &rot_b in rotations {
                    let key = NfpKey::new(
                        part_a.id.unwrap_or(i as i32),
                        part_b.id.unwrap_or(j as i32),
                        false,
                        rot_a,
                        rot_b,
                    );
                    
                    // Skip if already computed
                    if cache.contains_key(&key.to_string_key()) {
                        continue;
                    }
                    
                    let a_rotated = rotate_polygon(&part_a.points, rot_a);
                    let b_rotated = rotate_polygon(&part_b.points, rot_b);
                    
                    if let Some(nfp) = calculate_nfp(&a_rotated, &b_rotated, false, explore_concave) {
                        cache.insert(key.to_string_key(), nfp);
                    }
                }
            }
        }
    }
    
    cache
}

/// Pair of polygons for batch NFP calculation
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct NfpPair {
    pub a: Vec<Point>,
    pub b: Vec<Point>,
    pub inside: bool,
    pub key: String,
}

/// Result of batch NFP calculation
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct NfpBatchResult {
    pub key: String,
    pub nfp: Option<Vec<Vec<Point>>>,
}

use serde::{Deserialize, Serialize};

/// Calculate NFPs for a batch of pairs - for use in parallel workers
pub fn calculate_nfp_batch(pairs: &[NfpPair], explore_concave: bool) -> Vec<NfpBatchResult> {
    pairs
        .iter()
        .map(|pair| {
            let nfp = calculate_nfp(&pair.a, &pair.b, pair.inside, explore_concave);
            NfpBatchResult {
                key: pair.key.clone(),
                nfp,
            }
        })
        .collect()
}
