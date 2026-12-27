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
fn dist_from_line_sq(pt: IntPoint, ln1: IntPoint, ln2: IntPoint) -> f64 {
    let a = (ln1.y as f64) - (ln2.y as f64);
    let b = (ln2.x as f64) - (ln1.x as f64);
    let denom = a * a + b * b;
    if denom == 0.0 {
        return dist_sq_f64(pt, ln1);
    }
    let d = a * ((pt.x as f64) - (ln1.x as f64)) + b * ((pt.y as f64) - (ln1.y as f64));
    (d * d) / denom
}

#[inline(always)]
fn slopes_near_collinear(pt1: IntPoint, pt2: IntPoint, pt3: IntPoint, dist_sq: f64) -> bool {
    if (pt1.x as i64 - pt2.x as i64).abs() > (pt1.y as i64 - pt2.y as i64).abs() {
        if (pt1.x > pt2.x) == (pt1.x < pt3.x) {
            dist_from_line_sq(pt1, pt2, pt3) < dist_sq
        } else if (pt2.x > pt1.x) == (pt2.x < pt3.x) {
            dist_from_line_sq(pt2, pt1, pt3) < dist_sq
        } else {
            dist_from_line_sq(pt3, pt1, pt2) < dist_sq
        }
    } else if (pt1.y > pt2.y) == (pt1.y < pt3.y) {
        dist_from_line_sq(pt1, pt2, pt3) < dist_sq
    } else if (pt2.y > pt1.y) == (pt2.y < pt3.y) {
        dist_from_line_sq(pt2, pt1, pt3) < dist_sq
    } else {
        dist_from_line_sq(pt3, pt1, pt2) < dist_sq
    }
}

pub fn clean_ring_tolerance(pts: &[IntPoint], tol: f64) -> Vec<IntPoint> {
    let out = clean_int_ring(pts);
    if out.len() <= 3 || tol <= 0.0 {
        return out;
    }
    let n = out.len();
    let dist_sq = tol * tol;
    let mut prev: Vec<usize> = (0..n).map(|i| (i + n - 1) % n).collect();
    let mut next: Vec<usize> = (0..n).map(|i| (i + 1) % n).collect();
    let mut visited = vec![false; n];

    let exclude = |op: usize, prev: &mut [usize], next: &mut [usize], visited: &mut [bool]| -> usize {
        let r = prev[op];
        let nx = next[op];
        next[r] = nx;
        prev[nx] = r;
        visited[r] = false;
        r
    };

    let mut cur = 0usize;
    let mut size = n;
    while !visited[cur] && next[cur] != prev[cur] {
        let p = prev[cur];
        let nx = next[cur];
        if dist_sq_f64(out[cur], out[p]) <= dist_sq {
            cur = exclude(cur, &mut prev, &mut next, &mut visited);
            size = size.saturating_sub(1);
        } else if dist_sq_f64(out[p], out[nx]) <= dist_sq {
            exclude(nx, &mut prev, &mut next, &mut visited);
            cur = exclude(cur, &mut prev, &mut next, &mut visited);
            size = size.saturating_sub(2);
        } else if slopes_near_collinear(out[p], out[cur], out[nx], dist_sq) {
            cur = exclude(cur, &mut prev, &mut next, &mut visited);
            size = size.saturating_sub(1);
        } else {
            visited[cur] = true;
            cur = nx;
        }
    }

    if size < 3 {
        return vec![];
    }
    let mut res = Vec::with_capacity(size);
    for _ in 0..size {
        res.push(out[cur]);
        cur = next[cur];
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
