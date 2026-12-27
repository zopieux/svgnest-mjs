use i_float::int::point::IntPoint;
use i_overlay::core::fill_rule::FillRule;
use i_overlay::core::simplify::Simplify;

pub const TOL: f64 = 1e-9;

#[inline(always)]
pub fn almost_equal(a: f64, b: f64) -> bool {
    (a - b).abs() < TOL
}

#[inline(always)]
pub fn cross_pts(a: IntPoint, b: IntPoint, c: IntPoint) -> i128 {
    let abx = (b.x as i128) - (a.x as i128);
    let aby = (b.y as i128) - (a.y as i128);
    let bcx = (c.x as i128) - (b.x as i128);
    let bcy = (c.y as i128) - (b.y as i128);
    abx * bcy - aby * bcx
}

#[inline(always)]
pub fn cross_vecs(ax: i64, ay: i64, bx: i64, by: i64) -> i128 {
    (ax as i128) * (by as i128) - (ay as i128) * (bx as i128)
}

#[inline(always)]
pub fn dot_pts(a: IntPoint, b: IntPoint, c: IntPoint) -> i128 {
    let abx = (b.x as i128) - (a.x as i128);
    let aby = (b.y as i128) - (a.y as i128);
    let bcx = (c.x as i128) - (b.x as i128);
    let bcy = (c.y as i128) - (b.y as i128);
    abx * bcx + aby * bcy
}

/// Positive for i_overlay outer (CW in math Y-up), negative for hole (CCW in math Y-up).
pub fn signed_area_2x(pts: &[IntPoint]) -> i128 {
    let n = pts.len();
    if n < 3 {
        return 0;
    }
    let mut sum: i128 = 0;
    let mut j = n - 1;
    for i in 0..n {
        sum += (pts[j].x as i128 + pts[i].x as i128) * (pts[j].y as i128 - pts[i].y as i128);
        j = i;
    }
    sum
}

pub fn ensure_ccw(mut pts: Vec<IntPoint>) -> Vec<IntPoint> {
    if signed_area_2x(&pts) > 0 {
        pts.reverse();
    }
    pts
}

pub fn ensure_cw(mut pts: Vec<IntPoint>) -> Vec<IntPoint> {
    if signed_area_2x(&pts) < 0 {
        pts.reverse();
    }
    pts
}

pub fn clean_int_ring(pts: &[IntPoint]) -> Vec<IntPoint> {
    let mut out: Vec<IntPoint> = Vec::with_capacity(pts.len());
    for &p in pts {
        if out.last() != Some(&p) {
            out.push(p);
        }
    }
    while out.len() > 1 && out[0] == *out.last().unwrap() {
        out.pop();
    }
    let mut changed = true;
    while changed && out.len() >= 3 {
        changed = false;
        let mut next: Vec<IntPoint> = Vec::with_capacity(out.len());
        let n = out.len();
        for i in 0..n {
            let prev = out[(i + n - 1) % n];
            let curr = out[i];
            let nxt = out[(i + 1) % n];
            if prev == curr || (cross_pts(prev, curr, nxt) == 0 && dot_pts(prev, curr, nxt) >= 0) {
                changed = true;
            } else {
                next.push(curr);
            }
        }
        out = next;
    }
    out
}

#[inline(always)]
fn dist_sq_f64(a: IntPoint, b: IntPoint) -> f64 {
    let dx = (a.x as f64) - (b.x as f64);
    let dy = (a.y as f64) - (b.y as f64);
    dx * dx + dy * dy
}

#[inline(always)]
fn dist_to_seg_sq_f64(pt: IntPoint, a: IntPoint, b: IntPoint) -> f64 {
    let dx = (b.x as f64) - (a.x as f64);
    let dy = (b.y as f64) - (a.y as f64);
    let len_sq = dx * dx + dy * dy;
    if len_sq == 0.0 {
        return dist_sq_f64(pt, a);
    }
    let t = (((pt.x as f64) - (a.x as f64)) * dx + ((pt.y as f64) - (a.y as f64)) * dy) / len_sq;
    let t = t.clamp(0.0, 1.0);
    let px = (a.x as f64) + t * dx;
    let py = (a.y as f64) + t * dy;
    let ex = (pt.x as f64) - px;
    let ey = (pt.y as f64) - py;
    ex * ex + ey * ey
}

fn orient_sign(a: IntPoint, b: IntPoint, c: IntPoint) -> i8 {
    let v = cross_pts(a, b, c);
    if v > 0 { 1 } else if v < 0 { -1 } else { 0 }
}

fn on_segment_inclusive(a: IntPoint, b: IntPoint, p: IntPoint) -> bool {
    p.x >= a.x.min(b.x)
        && p.x <= a.x.max(b.x)
        && p.y >= a.y.min(b.y)
        && p.y <= a.y.max(b.y)
}

fn segs_intersect(p1: IntPoint, p2: IntPoint, q1: IntPoint, q2: IntPoint, allow_shared_endpoints: bool) -> bool {
    if p1.x.max(p2.x) < q1.x.min(q2.x)
        || q1.x.max(q2.x) < p1.x.min(p2.x)
        || p1.y.max(p2.y) < q1.y.min(q2.y)
        || q1.y.max(q2.y) < p1.y.min(p2.y)
    {
        return false;
    }
    let o1 = orient_sign(p1, p2, q1);
    let o2 = orient_sign(p1, p2, q2);
    let o3 = orient_sign(q1, q2, p1);
    let o4 = orient_sign(q1, q2, p2);
    if o1 != o2 && o3 != o4 && o1 != 0 && o2 != 0 && o3 != 0 && o4 != 0 {
        return true;
    }
    let check_pt = |a: IntPoint, b: IntPoint, p: IntPoint, o: i8| -> bool {
        if o != 0 || !on_segment_inclusive(a, b, p) {
            return false;
        }
        if allow_shared_endpoints && (p == a || p == b) {
            return false;
        }
        true
    };
    check_pt(p1, p2, q1, o1)
        || check_pt(p1, p2, q2, o2)
        || check_pt(q1, q2, p1, o3)
        || check_pt(q1, q2, p2, o4)
}

fn seg_hits_ring(
    p1: IntPoint,
    p2: IntPoint,
    cur: &[IntPoint],
    skip: &[usize],
    adj: &[usize],
) -> bool {
    let m = cur.len();
    for e in 0..m {
        if skip.contains(&e) {
            continue;
        }
        let allow_shared = adj.contains(&e);
        if segs_intersect(p1, p2, cur[e], cur[(e + 1) % m], allow_shared) {
            return true;
        }
    }
    false
}

fn tri_ccw_contains_other(a: IntPoint, b: IntPoint, c: IntPoint, cur: &[IntPoint], skip: &[usize]) -> bool {
    for (idx, &p) in cur.iter().enumerate() {
        if skip.contains(&idx) {
            continue;
        }
        if cross_pts(a, b, p) >= 0 && cross_pts(b, c, p) >= 0 && cross_pts(c, a, p) >= 0 {
            return true;
        }
    }
    false
}

fn cyclic_verts_within(orig: &[IntPoint], start: usize, end: usize, a: IntPoint, b: IntPoint, tol_sq: f64) -> Option<f64> {
    let n = orig.len();
    let mut max_d = 0.0f64;
    let mut k = start;
    loop {
        let d = dist_to_seg_sq_f64(orig[k], a, b);
        if d > tol_sq {
            return None;
        }
        if d > max_d {
            max_d = d;
        }
        if k == end {
            break;
        }
        k = (k + 1) % n;
    }
    Some(max_d)
}

fn nearest_cyclic_vert(orig: &[IntPoint], start: usize, end: usize, pt: IntPoint) -> usize {
    let n = orig.len();
    let mut best = start;
    let mut best_d = f64::INFINITY;
    let mut k = start;
    loop {
        let d = dist_sq_f64(orig[k], pt);
        if d < best_d {
            best_d = d;
            best = k;
        }
        if k == end {
            break;
        }
        k = (k + 1) % n;
    }
    best
}

fn min_dist_to_cyclic_edges(orig: &[IntPoint], start: usize, end: usize, pt: IntPoint) -> f64 {
    let n = orig.len();
    let mut min_d = f64::INFINITY;
    let mut k = start;
    loop {
        let kn = (k + 1) % n;
        let d = dist_to_seg_sq_f64(pt, orig[k], orig[kn]);
        if d < min_d {
            min_d = d;
        }
        if kn == end {
            break;
        }
        k = kn;
    }
    min_d
}

enum SimplifyOp {
    DropReflex { i: usize, err_sq: f64 },
    CollapseEdge { i: usize, x: IntPoint, k_mid: usize, err_sq: f64 },
}

impl SimplifyOp {
    fn err_sq(&self) -> f64 {
        match *self {
            SimplifyOp::DropReflex { err_sq, .. } | SimplifyOp::CollapseEdge { err_sq, .. } => err_sq,
        }
    }
}

/// Simplifies a simple ring conservatively in exact integer arithmetic:
/// `outward = true` guarantees `raw ⊆ simplified`; `outward = false` guarantees `simplified ⊆ raw`.
pub fn simplify_conservative(pts: &[IntPoint], tol: f64, outward: bool) -> Vec<IntPoint> {
    let cleaned_input = clean_int_ring(pts);
    if cleaned_input.len() <= 3 || tol <= 0.0 {
        return ensure_ccw(cleaned_input);
    }
    let mut orig = ensure_ccw(cleaned_input.clone());
    // Reversing puts the interior on the right so the same expansion moves strictly inward.
    if !outward {
        orig.reverse();
    }
    let n = orig.len();
    let tol_sq = tol * tol;
    let mut cur = orig.clone();
    let mut edge_start: Vec<usize> = (0..n).collect();
    let mut edge_end: Vec<usize> = (0..n).map(|i| (i + 1) % n).collect();

    while cur.len() > 3 {
        let m = cur.len();
        let mut best: Option<SimplifyOp> = None;
        let mut best_err = tol_sq;

        for i in 0..m {
            let prev = (i + m - 1) % m;
            let prev2 = (i + m - 2) % m;
            let next = (i + 1) % m;
            let next2 = (i + 2) % m;
            let a = cur[prev];
            let b = cur[i];
            let c = cur[next];
            let turn = cross_pts(a, b, c);

            if turn <= 0 {
                if let Some(err_sq) = cyclic_verts_within(&orig, edge_start[prev], edge_end[i], a, c, best_err) {
                    let tri_ok = turn == 0 || !tri_ccw_contains_other(a, c, b, &cur, &[prev, i, next]);
                    if tri_ok && !seg_hits_ring(a, c, &cur, &[prev, i], &[prev2, next]) {
                        best_err = err_sq;
                        best = Some(SimplifyOp::DropReflex { i, err_sq });
                    }
                }
            } else if m >= 4 {
                let d = cur[next2];
                if cross_pts(b, c, d) <= 0 {
                    continue;
                }
                let d1x = (b.x as i128) - (a.x as i128);
                let d1y = (b.y as i128) - (a.y as i128);
                let d2x = (d.x as i128) - (c.x as i128);
                let d2y = (d.y as i128) - (c.y as i128);
                let denom = d1x * d2y - d1y * d2x;
                if denom <= 0 {
                    continue;
                }
                let cax = (c.x as i128) - (a.x as i128);
                let cay = (c.y as i128) - (a.y as i128);
                let t = (cax * d2y - cay * d2x) as f64 / denom as f64;
                let u = (cax * d1y - cay * d1x) as f64 / denom as f64;
                if !(t >= 1.0 && u <= 0.0) {
                    continue;
                }
                let xf = (a.x as f64) + t * (d1x as f64);
                let yf = (a.y as f64) + t * (d1y as f64);
                if !xf.is_finite() || !yf.is_finite() || xf.abs() > 1.0e9 || yf.abs() > 1.0e9 {
                    continue;
                }
                let x0 = xf.floor() as i32;
                let y0 = yf.floor() as i32;
                let mut best_cand: Option<(IntPoint, f64, usize)> = None;
                for ox in 0..=1 {
                    for oy in 0..=1 {
                        let x = IntPoint::new(x0 + ox, y0 + oy);
                        if cross_pts(a, x, b) < 0
                            || cross_pts(x, d, c) < 0
                            || cross_pts(a, x, d) <= 0
                            || cross_pts(b, c, x) > 0
                        {
                            continue;
                        }
                        let d_apex = min_dist_to_cyclic_edges(&orig, edge_start[prev], edge_end[next], x);
                        if d_apex > best_err {
                            continue;
                        }
                        let k_mid = nearest_cyclic_vert(&orig, edge_start[i], edge_end[i], x);
                        let Some(e1) = cyclic_verts_within(&orig, edge_start[prev], k_mid, a, x, best_err) else {
                            continue;
                        };
                        let Some(e2) = cyclic_verts_within(&orig, k_mid, edge_end[next], x, d, best_err) else {
                            continue;
                        };
                        let err_sq = d_apex.max(e1).max(e2);
                        if best_cand.is_none_or(|(_, be, _)| err_sq < be) {
                            best_cand = Some((x, err_sq, k_mid));
                        }
                    }
                }
                if let Some((x, err_sq, k_mid)) = best_cand {
                    let tri_ok = cross_pts(b, x, c) <= 0 || !tri_ccw_contains_other(b, x, c, &cur, &[i, next]);
                    if tri_ok
                        && !seg_hits_ring(a, x, &cur, &[prev, i, next], &[prev2])
                        && !seg_hits_ring(x, d, &cur, &[prev, i, next], &[next2])
                    {
                        best_err = err_sq;
                        best = Some(SimplifyOp::CollapseEdge { i, x, k_mid, err_sq });
                    }
                }
            }
        }

        let Some(op) = best else {
            break;
        };
        if op.err_sq() > tol_sq {
            break;
        }
        match op {
            SimplifyOp::DropReflex { i, .. } => {
                let prev = (i + m - 1) % m;
                edge_end[prev] = edge_end[i];
                cur.remove(i);
                edge_start.remove(i);
                edge_end.remove(i);
            }
            SimplifyOp::CollapseEdge { i, x, k_mid, .. } => {
                let prev = (i + m - 1) % m;
                let next = (i + 1) % m;
                edge_end[prev] = k_mid;
                edge_start[i] = k_mid;
                edge_end[i] = edge_end[next];
                cur[i] = x;
                cur.remove(next);
                edge_start.remove(next);
                edge_end.remove(next);
            }
        }
    }

    let mut res = clean_int_ring(&cur);
    let area_ok = if outward {
        signed_area_2x(&res) < 0
    } else {
        signed_area_2x(&res) > 0
    };
    if res.len() < 3 || !area_ok {
        return ensure_ccw(cleaned_input);
    }
    if !outward {
        res.reverse();
    }
    res
}

pub fn bounds_int(pts: &[IntPoint]) -> Option<(i32, i32, i32, i32)> {
    let first = *pts.first()?;
    let (mut xmin, mut xmax, mut ymin, mut ymax) = (first.x, first.x, first.y, first.y);
    for &p in &pts[1..] {
        if p.x < xmin {
            xmin = p.x;
        } else if p.x > xmax {
            xmax = p.x;
        }
        if p.y < ymin {
            ymin = p.y;
        } else if p.y > ymax {
            ymax = p.y;
        }
    }
    Some((xmin, xmax, ymin, ymax))
}

pub fn bounds_paths(paths: &[Vec<IntPoint>]) -> (i32, i32, i32, i32) {
    let mut xmin = i32::MAX;
    let mut xmax = i32::MIN;
    let mut ymin = i32::MAX;
    let mut ymax = i32::MIN;
    for path in paths {
        for &p in path {
            if p.x < xmin {
                xmin = p.x;
            }
            if p.x > xmax {
                xmax = p.x;
            }
            if p.y < ymin {
                ymin = p.y;
            }
            if p.y > ymax {
                ymax = p.y;
            }
        }
    }
    (xmin, xmax, ymin, ymax)
}

pub fn is_rectangle_int(pts: &[IntPoint], tol: i32) -> bool {
    if pts.len() < 4 {
        return false;
    }
    let Some((xmin, xmax, ymin, ymax)) = bounds_int(pts) else {
        return false;
    };
    if xmax <= xmin || ymax <= ymin {
        return false;
    }
    let t = tol as i64;
    for p in pts {
        let on_x = (p.x as i64 - xmin as i64).abs() <= t || (p.x as i64 - xmax as i64).abs() <= t;
        let on_y = (p.y as i64 - ymin as i64).abs() <= t || (p.y as i64 - ymax as i64).abs() <= t;
        if !on_x || !on_y {
            return false;
        }
    }
    true
}

pub fn is_convex_ccw(pts: &[IntPoint]) -> bool {
    let n = pts.len();
    if n < 3 {
        return false;
    }
    let mut has_pos = false;
    for i in 0..n {
        let c = cross_pts(pts[i], pts[(i + 1) % n], pts[(i + 2) % n]);
        if c < 0 {
            return false;
        }
        if c > 0 {
            has_pos = true;
        }
    }
    has_pos
}

#[inline(always)]
pub fn quarter_turn(rot_idx: usize, num_rot: usize) -> Option<u8> {
    let n = num_rot.max(1);
    let r = rot_idx % n;
    if (r * 4).is_multiple_of(n) {
        Some(((r * 4) / n) as u8)
    } else {
        None
    }
}

#[inline(always)]
pub fn sin_cos_for_rot(rot_idx: usize, num_rot: usize) -> (f64, f64) {
    match quarter_turn(rot_idx, num_rot) {
        Some(0) => (0.0, 1.0),
        Some(1) => (1.0, 0.0),
        Some(2) => (0.0, -1.0),
        Some(3) => (-1.0, 0.0),
        _ => {
            let rad = (rot_idx as f64) * (2.0 * std::f64::consts::PI / num_rot.max(1) as f64);
            rad.sin_cos()
        }
    }
}

pub fn rotate_f64_to_int(pts: &[(f64, f64)], rot_idx: usize, num_rot: usize, scale: f64) -> Vec<IntPoint> {
    let (sin, cos) = sin_cos_for_rot(rot_idx, num_rot);
    pts.iter()
        .map(|&(x, y)| {
            IntPoint::new(
                ((x * cos - y * sin) * scale).round() as i32,
                ((x * sin + y * cos) * scale).round() as i32,
            )
        })
        .collect()
}

pub fn rotate_int_contour(pts: &[IntPoint], rot_idx: usize, num_rot: usize, sign: i32) -> Vec<IntPoint> {
    if let Some(q) = quarter_turn(rot_idx, num_rot) {
        return pts
            .iter()
            .map(|p| {
                let (rx, ry) = match q {
                    0 => (p.x, p.y),
                    1 => (-p.y, p.x),
                    2 => (-p.x, -p.y),
                    _ => (p.y, -p.x),
                };
                IntPoint::new(rx * sign, ry * sign)
            })
            .collect();
    }
    let (sin, cos) = sin_cos_for_rot(rot_idx, num_rot);
    let sf = sign as f64;
    pts.iter()
        .map(|p| {
            let x = p.x as f64;
            let y = p.y as f64;
            IntPoint::new((sf * (x * cos - y * sin)).round() as i32, (sf * (x * sin + y * cos)).round() as i32)
        })
        .collect()
}

#[cfg(test)]
pub fn negate_ring(pts: &[IntPoint]) -> Vec<IntPoint> {
    pts.iter().map(|p| IntPoint::new(-p.x, -p.y)).collect()
}

#[inline(always)]
fn point_in_or_on_tri_ccw(p: IntPoint, a: IntPoint, b: IntPoint, c: IntPoint) -> bool {
    if p == a || p == b || p == c {
        return false;
    }
    cross_pts(a, b, p) >= 0 && cross_pts(b, c, p) >= 0 && cross_pts(c, a, p) >= 0
}

fn ear_clip_ccw(poly: &[IntPoint]) -> Option<Vec<Vec<IntPoint>>> {
    let mut ring = clean_int_ring(poly);
    if ring.len() < 3 {
        return Some(vec![]);
    }
    if signed_area_2x(&ring) == 0 {
        return Some(vec![]);
    }
    ring = ensure_ccw(ring);
    let mut tris = Vec::with_capacity(ring.len().saturating_sub(2));
    while ring.len() > 3 {
        let n = ring.len();
        let mut clipped = false;
        for i in 0..n {
            let prev = ring[(i + n - 1) % n];
            let curr = ring[i];
            let next = ring[(i + 1) % n];
            if cross_pts(prev, curr, next) <= 0 {
                continue;
            }
            let mut blocked = false;
            for (j, &pt) in ring.iter().enumerate() {
                if j == i || j == (i + n - 1) % n || j == (i + 1) % n {
                    continue;
                }
                if point_in_or_on_tri_ccw(pt, prev, curr, next) {
                    blocked = true;
                    break;
                }
            }
            if !blocked {
                tris.push(vec![prev, curr, next]);
                ring.remove(i);
                clipped = true;
                break;
            }
        }
        if !clipped {
            return None;
        }
    }
    if ring.len() == 3 && signed_area_2x(&ring) < 0 {
        tris.push(ring);
    }
    Some(tris)
}

fn try_merge_ccw(a: &[IntPoint], b: &[IntPoint]) -> Option<Vec<IntPoint>> {
    let na = a.len();
    let nb = b.len();
    for ia in 0..na {
        let u = a[ia];
        let v = a[(ia + 1) % na];
        for ib in 0..nb {
            if b[ib] == v && b[(ib + 1) % nb] == u {
                let prev_a = a[(ia + na - 1) % na];
                let next_b = b[(ib + 2) % nb];
                let prev_b = b[(ib + nb - 1) % nb];
                let next_a = a[(ia + 2) % na];
                if cross_pts(prev_a, u, next_b) < 0 || cross_pts(prev_b, v, next_a) < 0 {
                    continue;
                }
                let mut merged = Vec::with_capacity(na + nb - 2);
                merged.extend_from_slice(&a[..=ia]);
                for k in 2..nb {
                    merged.push(b[(ib + k) % nb]);
                }
                merged.extend_from_slice(&a[(ia + 1)..]);
                let cleaned = clean_int_ring(&merged);
                if cleaned.len() >= 3 && is_convex_ccw(&cleaned) {
                    return Some(cleaned);
                }
            }
        }
    }
    None
}

fn hertel_mehlhorn_merge(mut pieces: Vec<Vec<IntPoint>>) -> Vec<Vec<IntPoint>> {
    let mut merged_any = true;
    while merged_any && pieces.len() > 1 {
        merged_any = false;
        'outer: for i in 0..pieces.len() {
            for j in (i + 1)..pieces.len() {
                if let Some(m) = try_merge_ccw(&pieces[i], &pieces[j]) {
                    pieces[i] = m;
                    pieces.swap_remove(j);
                    merged_any = true;
                    break 'outer;
                }
            }
        }
    }
    pieces
}

pub fn decompose_convex_ccw(poly: &[IntPoint]) -> Vec<Vec<IntPoint>> {
    let ring = ensure_ccw(clean_int_ring(poly));
    if ring.len() < 3 || signed_area_2x(&ring) == 0 {
        return vec![];
    }
    if is_convex_ccw(&ring) {
        return vec![ring];
    }
    if let Some(tris) = ear_clip_ccw(&ring) {
        return hertel_mehlhorn_merge(tris);
    }
    // Simplify self-touching/degenerate rings before retrying ear clipping.
    let cw = ensure_cw(ring);
    let simplified = cw.simplify(FillRule::NonZero, 0);
    let mut pieces = Vec::new();
    for shape in simplified {
        if let Some(outer) = shape.first() {
            if let Some(tris) = ear_clip_ccw(outer) {
                pieces.extend(hertel_mehlhorn_merge(tris));
            }
        }
    }
    pieces
}
