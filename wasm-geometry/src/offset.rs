use crate::geom::*;
use crate::nfp::*;
use i_float::int::point::IntPoint;
use i_overlay::core::fill_rule::FillRule;
use i_overlay::core::overlay::{Overlay, ShapeType};
use i_overlay::core::overlay_rule::OverlayRule;
use std::f64::consts::PI;

fn compute_scale(coords: &[f64], pad: f64) -> f64 {
    let mut max_coord = 1.0f64;
    for &v in coords {
        let av = v.abs();
        if av > max_coord {
            max_coord = av;
        }
    }
    // Keep coordinates safely under i32::MAX / 20 so Minkowski sums cannot overflow i32.
    (1.0e8_f64 / ((max_coord + pad) * 2.0)).clamp(1.0, 100_000.0)
}

fn f64_to_int_ring(coords: &[f64], scale: f64) -> Vec<IntPoint> {
    coords
        .chunks_exact(2)
        .map(|c| IntPoint::new((c[0] * scale).round() as i32, (c[1] * scale).round() as i32))
        .collect()
}

fn int_ring_to_f64(ring: &[IntPoint], inv_scale: f64, out: &mut Vec<f64>) {
    for p in ring {
        out.push(p.x as f64 * inv_scale);
        out.push(p.y as f64 * inv_scale);
    }
}

pub fn clean_polygon_f64(coords: &[f64], tolerance: f64, outward: bool) -> Vec<f64> {
    if coords.len() < 6 {
        return vec![];
    }
    let scale = compute_scale(coords, 0.0);
    let inv_scale = 1.0 / scale;
    let raw = clean_int_ring(&f64_to_int_ring(coords, scale));
    if raw.len() < 3 {
        return vec![];
    }

    let first_pt = raw[0];
    let mut overlay = Overlay::new(raw.len() * 2);
    overlay.add_contour(&ensure_cw(raw), ShapeType::Subject);
    let shapes = overlay.overlay_with_min_area_and_solver(
        OverlayRule::Subject,
        FillRule::NonZero,
        0,
        overlay_solver(),
    );
    let best = shapes
        .iter()
        .filter_map(|s| s.first())
        .filter(|c| c.len() >= 3)
        .max_by_key(|c| signed_area_2x(c).abs());
    let Some(biggest) = best else {
        return vec![];
    };

    let mut ring = ensure_ccw(biggest.clone());
    if let Some(pos) = ring.iter().position(|&p| p == first_pt) {
        ring.rotate_left(pos);
    }
    let cleaned = if tolerance <= 0.0 {
        clean_int_ring(&ring)
    } else {
        let clean_tol = match bounds_int(&ring) {
            Some((xmin, xmax, ymin, ymax)) => {
                let min_dim = ((xmax - xmin).min(ymax - ymin)) as f64;
                (tolerance * scale).min(0.05 * min_dim)
            }
            None => return vec![],
        };
        simplify_conservative(&ring, clean_tol, outward)
    };
    if cleaned.len() < 3 {
        return vec![];
    }
    let mut out = Vec::with_capacity(cleaned.len() * 2);
    int_ring_to_f64(&cleaned, inv_scale, &mut out);
    out
}

fn make_circumscribed_disk_ccw(radius: f64, arc_tol: f64, scale: f64) -> Vec<IntPoint> {
    let ratio = (arc_tol.max(1e-6) / radius).min(0.99);
    let step_angle = (1.0 - ratio).acos();
    let steps = if step_angle > 0.0 {
        (PI / step_angle).ceil() as usize
    } else {
        48
    }
    .clamp(16, 48);
    // Circumscribe the true Euclidean disk so rounded inflate/deflate never under-offsets.
    let r_scaled = (radius / (PI / steps as f64).cos()) * scale;
    let mut disk = Vec::with_capacity(steps);
    for i in 0..steps {
        let a = (i as f64) * (2.0 * PI / steps as f64);
        disk.push(IntPoint::new((r_scaled * a.cos()).round() as i32, (r_scaled * a.sin()).round() as i32));
    }
    ensure_ccw(clean_int_ring(&disk))
}

/// Returns flat `[count, len0, x0, y0, ..., len1, ...]`.
pub fn offset_polygon_f64(coords: &[f64], delta: f64, curve_tolerance: f64) -> Vec<f64> {
    let v_len = coords.len() / 2;
    if v_len < 3 || delta.abs() < 1e-9 {
        let mut out = Vec::with_capacity(2 + v_len * 2);
        out.push(1.0);
        out.push(v_len as f64);
        out.extend_from_slice(&coords[..v_len * 2]);
        return out;
    }

    let r = delta.abs();
    let scale = compute_scale(coords, r * 1.5);
    let inv_scale = 1.0 / scale;
    let poly_cw = ensure_cw(clean_int_ring(&f64_to_int_ring(coords, scale)));
    if poly_cw.len() < 3 {
        return vec![0.0];
    }

    let disk = make_circumscribed_disk_ccw(r, curve_tolerance, scale);
    if disk.len() < 3 {
        return vec![0.0];
    }

    let is_inflate = delta > 0.0;
    let n = poly_cw.len();
    let mut overlay = Overlay::new(n * disk.len() * 2);
    overlay.add_contour(&poly_cw, ShapeType::Subject);
    let sweep_type = if is_inflate { ShapeType::Subject } else { ShapeType::Clip };

    for i in 0..n {
        let u = poly_cw[i];
        let v = poly_cw[(i + 1) % n];
        if u == v {
            continue;
        }
        let capsule = convex_minkowski_sum_ccw(&disk, &[u, v]);
        if capsule.len() >= 3 && signed_area_2x(&capsule) != 0 {
            overlay.add_contour(&ensure_cw(capsule), sweep_type);
        }
    }

    let rule = if is_inflate {
        OverlayRule::Union
    } else {
        OverlayRule::Difference
    };
    let shapes = overlay.overlay_with_min_area_and_solver(rule, FillRule::NonZero, 0, overlay_solver());

    let clean_tol = (0.15 * r).min(0.5 * curve_tolerance) * scale;
    let mut out_rings = Vec::new();
    for shape in shapes {
        if let Some(outer) = shape.first() {
            if outer.len() < 3 || signed_area_2x(outer) == 0 {
                continue;
            }
            let cleaned = simplify_conservative(outer, clean_tol, is_inflate);
            out_rings.push(if cleaned.len() >= 3 { cleaned } else { outer.clone() });
        }
    }

    let total_floats = 1 + out_rings.iter().map(|r| 1 + r.len() * 2).sum::<usize>();
    let mut out = Vec::with_capacity(total_floats);
    out.push(out_rings.len() as f64);
    for ring in &out_rings {
        out.push(ring.len() as f64);
        int_ring_to_f64(ring, inv_scale, &mut out);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn area_f64(flat: &[f64]) -> f64 {
        let n = flat.len() / 2;
        let mut s = 0.0;
        let mut j = n - 1;
        for i in 0..n {
            s += (flat[j * 2] + flat[i * 2]) * (flat[j * 2 + 1] - flat[i * 2 + 1]);
            j = i;
        }
        (0.5 * s).abs()
    }

    #[test]
    fn clean_removes_collinear_points() {
        let sq = [0.0, 0.0, 5.0, 0.0, 10.0, 0.0, 10.0, 10.0, 0.0, 10.0];
        let cleaned = clean_polygon_f64(&sq, 0.3, true);
        assert_eq!(cleaned.len(), 8);
        assert!((area_f64(&cleaned) - 100.0).abs() < 1e-3);
    }

    #[test]
    fn offset_inflate_and_deflate_square() {
        let sq = [0.0, 0.0, 20.0, 0.0, 20.0, 20.0, 0.0, 20.0];
        let inf = offset_polygon_f64(&sq, 2.0, 0.3);
        assert_eq!(inf[0] as usize, 1);
        let inf_area = area_f64(&inf[2..]);
        let expected_inf = 400.0 + 4.0 * 20.0 * 2.0 + PI * 4.0;
        assert!(inf_area >= expected_inf * 0.99 && inf_area <= expected_inf * 1.06, "inf_area={}", inf_area);

        let def = offset_polygon_f64(&sq, -2.0, 0.3);
        assert_eq!(def[0] as usize, 1);
        let def_area = area_f64(&def[2..]);
        assert!((252.0..=256.0).contains(&def_area), "def_area={}", def_area);
    }

    #[test]
    fn offset_deflate_concave_l_shape() {
        let l = [0.0, 0.0, 40.0, 0.0, 40.0, 20.0, 20.0, 20.0, 20.0, 40.0, 0.0, 40.0];
        let def = offset_polygon_f64(&l, -2.0, 0.3);
        assert_eq!(def[0] as usize, 1);
        let a = area_f64(&def[2..]);
        assert!(a > 800.0 && a < 1100.0, "concave deflate area={}", a);
    }

    fn bounds_f64_flat(flat: &[f64]) -> (f64, f64) {
        let mut xmin = f64::INFINITY;
        let mut xmax = f64::NEG_INFINITY;
        let mut ymin = f64::INFINITY;
        let mut ymax = f64::NEG_INFINITY;
        for c in flat.chunks_exact(2) {
            xmin = xmin.min(c[0]);
            xmax = xmax.max(c[0]);
            ymin = ymin.min(c[1]);
            ymax = ymax.max(c[1]);
        }
        (xmax - xmin, ymax - ymin)
    }

    #[test]
    fn small_circle_does_not_vanish_under_large_tolerance() {
        let n = 32;
        let mut circle = Vec::with_capacity(n * 2);
        for i in 0..n {
            let a = (i as f64) * (2.0 * PI / n as f64);
            circle.push(1.35 * a.cos());
            circle.push(1.35 * a.sin());
        }
        let cleaned = clean_polygon_f64(&circle, 0.3, true);
        assert!(cleaned.len() >= 16, "expected >= 8 verts, got {}", cleaned.len() / 2);
        let (w, h) = bounds_f64_flat(&cleaned);
        assert!(w >= 2.5 && h >= 2.5, "collapsed bbox: {}x{}", w, h);
    }

    #[test]
    fn small_spacing_offset_is_not_eroded_by_curve_tolerance() {
        let n = 32;
        let mut oval = Vec::with_capacity(n * 2);
        for i in 0..n {
            let a = (i as f64) * (2.0 * PI / n as f64);
            oval.push(2.0 * a.cos());
            oval.push(1.8 * a.sin());
        }
        let off = offset_polygon_f64(&oval, 0.1, 0.3);
        assert_eq!(off[0] as usize, 1);
        let (w, h) = bounds_f64_flat(&off[2..]);
        assert!(w >= 4.15 && h >= 3.75, "eroded offset bbox: {}x{}", w, h);
    }

    fn diff_area_f64(subj: &[f64], clip: &[f64]) -> f64 {
        let scale = 10_000.0;
        let s = ensure_cw(clean_int_ring(&f64_to_int_ring(subj, scale)));
        let c = ensure_cw(clean_int_ring(&f64_to_int_ring(clip, scale)));
        let mut ov = Overlay::new(s.len() + c.len());
        ov.add_contour(&s, ShapeType::Subject);
        ov.add_contour(&c, ShapeType::Clip);
        let res = ov.overlay_with_min_area_and_solver(OverlayRule::Difference, FillRule::NonZero, 0, overlay_solver());
        let mut area_2x: i128 = 0;
        for shape in res {
            for (k, ring) in shape.iter().enumerate() {
                let a = signed_area_2x(ring).abs();
                area_2x += if k == 0 { a } else { -a };
            }
        }
        (area_2x as f64) / (2.0 * scale * scale)
    }

    #[test]
    fn outward_and_inward_clean_preserve_strict_containment() {
        let n = 32;
        let mut circle = Vec::with_capacity(n * 2);
        for i in 0..n {
            let a = (i as f64) * (2.0 * PI / n as f64);
            circle.push(1.35 * a.cos());
            circle.push(1.35 * a.sin());
        }
        let concave = [0.0, 0.0, 20.0, 0.0, 20.0, 10.0, 10.0, 10.0, 10.0, 20.0, 0.0, 20.0];
        let mut rounded_l = Vec::new();
        for i in 0..=8 {
            let a = (i as f64) * (PI / 16.0);
            rounded_l.push(20.0 + 3.0 * a.cos());
            rounded_l.push(3.0 * a.sin());
        }
        rounded_l.extend_from_slice(&[20.0, 10.0, 10.0, 10.0, 10.0, 20.0, 0.0, 20.0, 0.0, 0.0]);
        for (name, poly) in [("circle", circle.as_slice()), ("concave", concave.as_slice()), ("rounded_l", rounded_l.as_slice())] {
            let outer = clean_polygon_f64(poly, 0.3, true);
            let inner = clean_polygon_f64(poly, 0.3, false);
            assert!(diff_area_f64(poly, &outer) < 1e-4, "{}: raw leaked outside outward-clean", name);
            assert!(diff_area_f64(&inner, poly) < 1e-4, "{}: inward-clean leaked outside raw", name);
        }
    }
}
