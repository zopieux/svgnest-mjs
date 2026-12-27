use crate::geom::*;
use i_float::int::point::IntPoint;
use i_overlay::core::fill_rule::FillRule;
use i_overlay::core::overlay::{Overlay, ShapeType};
use i_overlay::core::overlay_rule::OverlayRule;
use i_overlay::core::solver::{Precision, Solver, Strategy};
use std::collections::HashMap;

pub type NfpCache = HashMap<u64, Vec<Vec<IntPoint>>>;

#[inline(always)]
pub fn overlay_solver() -> Solver {
    Solver {
        strategy: Strategy::Auto,
        precision: Precision::HIGH,
        multithreading: None,
    }
}

#[inline(always)]
pub fn make_nfp_key(inside: bool, a: u32, b: u32, rot_idx: u16) -> u64 {
    ((inside as u64) << 63) | ((a as u64) << 32) | ((b as u64) << 12) | (rot_idx as u64)
}

#[inline(always)]
pub fn norm_rot(diff: i32, num_rot: i32) -> u16 {
    let n = num_rot.max(1);
    (((diff % n) + n) % n) as u16
}

#[inline(always)]
pub fn resolve_canonical_pair(
    shape_ids: &[u32],
    has_holes: &[bool],
    a: (usize, u16),
    b: (usize, u16),
    num_rot: usize,
    use_holes: bool,
) -> (u64, u32, u32, u16, u16, i32) {
    let (id_a, r_a) = a;
    let (id_b, r_b) = b;
    let s_a = shape_ids[id_a];
    let s_b = shape_ids[id_b];
    let can_flip = !use_holes || (!has_holes[s_a as usize] && !has_holes[s_b as usize]);
    let rel_rot = norm_rot(r_b as i32 - r_a as i32, num_rot as i32);
    let rev_rot = norm_rot(r_a as i32 - r_b as i32, num_rot as i32);
    let flipped = can_flip && (s_b < s_a || (s_a == s_b && rev_rot < rel_rot));
    let (c_a, c_b, c_rot, rot, sign) = if flipped {
        (s_b, s_a, rev_rot, r_b, -1)
    } else {
        (s_a, s_b, rel_rot, r_a, 1)
    };
    (make_nfp_key(false, c_a, c_b, c_rot), c_a, c_b, c_rot, rot, sign)
}

#[inline(always)]
fn lowest_left_idx(pts: &[IntPoint]) -> usize {
    let mut best = 0;
    for i in 1..pts.len() {
        if pts[i].y < pts[best].y || (pts[i].y == pts[best].y && pts[i].x < pts[best].x) {
            best = i;
        }
    }
    best
}

#[inline(always)]
fn upper_half(dx: i64, dy: i64) -> bool {
    dy > 0 || (dy == 0 && dx > 0)
}

/// Exact integer Minkowski sum of two CCW convex polygons (or a 2-vertex segment).
pub fn convex_minkowski_sum_ccw(a: &[IntPoint], b: &[IntPoint]) -> Vec<IntPoint> {
    let na = a.len();
    let nb = b.len();
    if na < 2 || nb < 2 {
        return vec![];
    }
    let sa = lowest_left_idx(a);
    let sb = lowest_left_idx(b);
    let mut out = Vec::with_capacity(na + nb);
    let mut ia = 0usize;
    let mut ib = 0usize;

    while ia < na || ib < nb {
        let pa = a[(sa + ia) % na];
        let pb = b[(sb + ib) % nb];
        let pt = IntPoint::new(pa.x + pb.x, pa.y + pb.y);
        if out.last() != Some(&pt) {
            out.push(pt);
        }
        if ia == na {
            ib += 1;
            continue;
        }
        if ib == nb {
            ia += 1;
            continue;
        }
        let pa_n = a[(sa + ia + 1) % na];
        let pb_n = b[(sb + ib + 1) % nb];
        let eax = pa_n.x as i64 - pa.x as i64;
        let eay = pa_n.y as i64 - pa.y as i64;
        let ebx = pb_n.x as i64 - pb.x as i64;
        let eby = pb_n.y as i64 - pb.y as i64;
        let ua = upper_half(eax, eay);
        let ub = upper_half(ebx, eby);
        if ua != ub {
            if ua {
                ia += 1;
            } else {
                ib += 1;
            }
        } else {
            let cross = cross_vecs(eax, eay, ebx, eby);
            if cross > 0 {
                ia += 1;
            } else if cross < 0 {
                ib += 1;
            } else {
                ia += 1;
                ib += 1;
            }
        }
    }
    clean_int_ring(&out)
}

pub fn nfp_rect_inside(a: &[IntPoint], b: &[IntPoint], b0: IntPoint) -> Option<Vec<IntPoint>> {
    let (axmin, axmax, aymin, aymax) = bounds_int(a)?;
    let (bxmin, bxmax, bymin, bymax) = bounds_int(b)?;
    let aw = axmax as i64 - axmin as i64;
    let ah = aymax as i64 - aymin as i64;
    let bw = bxmax as i64 - bxmin as i64;
    let bh = bymax as i64 - bymin as i64;
    if bw >= aw || bh >= ah {
        return None;
    }
    let x0 = (axmin as i64 - bxmin as i64 + b0.x as i64) as i32;
    let x1 = (axmax as i64 - bw - bxmin as i64 + b0.x as i64) as i32;
    let y0 = (aymin as i64 - bymin as i64 + b0.y as i64) as i32;
    let y1 = (aymax as i64 - bh - bymin as i64 + b0.y as i64) as i32;
    Some(ensure_cw(vec![
        IntPoint::new(x0, y0),
        IntPoint::new(x0, y1),
        IntPoint::new(x1, y1),
        IntPoint::new(x1, y0),
    ]))
}

pub fn nfp_rect_outside(a: &[IntPoint], b: &[IntPoint], b0: IntPoint) -> Option<Vec<IntPoint>> {
    let (axmin, axmax, aymin, aymax) = bounds_int(a)?;
    let (bxmin, bxmax, bymin, bymax) = bounds_int(b)?;
    let x0 = (axmin as i64 - bxmax as i64 + b0.x as i64) as i32;
    let x1 = (axmax as i64 - bxmin as i64 + b0.x as i64) as i32;
    let y0 = (aymin as i64 - bymax as i64 + b0.y as i64) as i32;
    let y1 = (aymax as i64 - bymin as i64 + b0.y as i64) as i32;
    Some(ensure_cw(vec![
        IntPoint::new(x0, y0),
        IntPoint::new(x0, y1),
        IntPoint::new(x1, y1),
        IntPoint::new(x1, y0),
    ]))
}

fn shift_ring(pts: &mut [IntPoint], dx: i32, dy: i32) {
    for p in pts {
        p.x += dx;
        p.y += dy;
    }
}

/// Returns outer NFP contours CW (unsafe_area > 0) and optional internal holes CCW.
pub fn minkowski_diff_int(
    a_pieces_ccw: &[Vec<IntPoint>],
    b_neg_pieces_ccw: &[Vec<IntPoint>],
    b0: IntPoint,
    explore_concave: bool,
) -> Vec<Vec<IntPoint>> {
    if a_pieces_ccw.is_empty() || b_neg_pieces_ccw.is_empty() {
        return vec![];
    }
    if a_pieces_ccw.len() == 1 && b_neg_pieces_ccw.len() == 1 {
        let mut ring = convex_minkowski_sum_ccw(&a_pieces_ccw[0], &b_neg_pieces_ccw[0]);
        if ring.len() < 3 {
            return vec![];
        }
        shift_ring(&mut ring, b0.x, b0.y);
        return vec![ensure_cw(ring)];
    }

    let mut overlay = Overlay::new(a_pieces_ccw.len() * b_neg_pieces_ccw.len() * 8);
    for pa in a_pieces_ccw {
        for pb in b_neg_pieces_ccw {
            let mut sum = convex_minkowski_sum_ccw(pa, pb);
            if sum.len() >= 3 && signed_area_2x(&sum) != 0 {
                shift_ring(&mut sum, b0.x, b0.y);
                let cw = ensure_cw(sum);
                overlay.add_contour(&cw, ShapeType::Subject);
            }
        }
    }

    let shapes = overlay.overlay_with_min_area_and_solver(
        OverlayRule::Union,
        FillRule::NonZero,
        0,
        overlay_solver(),
    );
    if shapes.is_empty() {
        return vec![];
    }

    let mut best_idx = 0;
    let mut best_area = 0i128;
    for (i, shape) in shapes.iter().enumerate() {
        if let Some(outer) = shape.first() {
            let area = signed_area_2x(outer).abs();
            if i == 0 || area > best_area {
                best_idx = i;
                best_area = area;
            }
        }
    }

    let mut result = Vec::new();
    let best = &shapes[best_idx];
    if let Some(outer) = best.first() {
        if outer.len() >= 3 {
            result.push(ensure_cw(outer.clone()));
        }
    }
    if explore_concave {
        for hole in best.iter().skip(1) {
            if hole.len() >= 3 {
                result.push(ensure_ccw(hole.clone()));
            }
        }
    }
    result
}

/// Computes exact IFP for placing B inside `container_ring`.
/// When `as_hole` is true, returns CCW rings to carve allowed space out of a CW outer NFP.
pub fn inner_fit_polygon_int(
    container_ring: &[IntPoint],
    b_ring: &[IntPoint],
    b0: IntPoint,
    b_neg_shifted_pieces_ccw: &[Vec<IntPoint>],
    rect_tol: i32,
    as_hole: bool,
) -> Vec<Vec<IntPoint>> {
    if container_ring.len() < 3 || b_ring.len() < 3 {
        return vec![];
    }
    let container_cw = ensure_cw(clean_int_ring(container_ring));
    if container_cw.len() < 3 {
        return vec![];
    }

    if is_rectangle_int(&container_cw, rect_tol) {
        return match nfp_rect_inside(&container_cw, b_ring, b0) {
            Some(r) => vec![if as_hole { ensure_ccw(r) } else { ensure_cw(r) }],
            None => vec![],
        };
    }

    let Some((cxmin, cxmax, cymin, cymax)) = bounds_int(&container_cw) else {
        return vec![];
    };
    let Some((bxmin, bxmax, bymin, bymax)) = bounds_int(b_ring) else {
        return vec![];
    };
    if (bxmax as i64 - bxmin as i64) >= (cxmax as i64 - cxmin as i64)
        || (bymax as i64 - bymin as i64) >= (cymax as i64 - cymin as i64)
    {
        return vec![];
    }

    let mut overlay = Overlay::new(container_cw.len() * b_neg_shifted_pieces_ccw.len() * 8);
    overlay.add_contour(&container_cw, ShapeType::Subject);
    let n = container_cw.len();
    for i in 0..n {
        let u = container_cw[i];
        let v = container_cw[(i + 1) % n];
        if u == v {
            continue;
        }
        let seg = [u, v];
        for piece in b_neg_shifted_pieces_ccw {
            let swept = convex_minkowski_sum_ccw(piece, &seg);
            if swept.len() >= 3 && signed_area_2x(&swept) != 0 {
                let cw = ensure_cw(swept);
                overlay.add_contour(&cw, ShapeType::Clip);
            }
        }
    }

    let shapes = overlay.overlay_with_min_area_and_solver(
        OverlayRule::Difference,
        FillRule::NonZero,
        0,
        overlay_solver(),
    );
    let mut out = Vec::new();
    for shape in shapes {
        if let Some(outer) = shape.first() {
            if outer.len() >= 3 && signed_area_2x(outer) != 0 {
                out.push(if as_hole {
                    ensure_ccw(outer.clone())
                } else {
                    ensure_cw(outer.clone())
                });
            }
        }
    }
    out
}

pub fn pack_nfp_entries(entries: &[(u64, &[Vec<IntPoint>])]) -> Vec<i32> {
    let mut total = 1usize;
    for (_, polys) in entries {
        total += 3;
        for p in *polys {
            total += 1 + p.len() * 2;
        }
    }
    let mut out = Vec::with_capacity(total);
    out.push(entries.len() as i32);
    for &(key, polys) in entries {
        out.push(key as u32 as i32);
        out.push((key >> 32) as u32 as i32);
        out.push(polys.len() as i32);
        for p in polys {
            out.push(p.len() as i32);
            for pt in p {
                out.push(pt.x);
                out.push(pt.y);
            }
        }
    }
    out
}

pub fn unpack_nfp_entries(packed: &[i32], cache: &mut NfpCache) {
    if packed.is_empty() {
        return;
    }
    let count = packed[0] as usize;
    let mut off = 1usize;
    for _ in 0..count {
        if off + 3 > packed.len() {
            break;
        }
        let lo = packed[off] as u32 as u64;
        let hi = packed[off + 1] as u32 as u64;
        let key = lo | (hi << 32);
        let poly_count = packed[off + 2] as usize;
        off += 3;
        let mut polys = Vec::with_capacity(poly_count);
        for _ in 0..poly_count {
            if off >= packed.len() {
                break;
            }
            let v_len = packed[off] as usize;
            off += 1;
            let mut pts = Vec::with_capacity(v_len);
            for _ in 0..v_len {
                if off + 2 > packed.len() {
                    break;
                }
                pts.push(IntPoint::new(packed[off], packed[off + 1]));
                off += 2;
            }
            polys.push(pts);
        }
        cache.entry(key).or_insert(polys);
    }
}
