use wasm_bindgen::prelude::*;
use i_float::int::point::IntPoint;
use std::collections::HashMap;

mod ga;
mod geom;
mod nfp;
mod offset;
mod placement;

pub use ga::WasmGa;
use geom::*;
use nfp::*;
use placement::*;

#[wasm_bindgen]
pub fn clean_polygon_wasm(coords: &[f64], tolerance: f64, outward: bool) -> Vec<f64> {
    offset::clean_polygon_f64(coords, tolerance, outward)
}

#[wasm_bindgen]
pub fn offset_polygon_wasm(coords: &[f64], delta: f64, curve_tolerance: f64) -> Vec<f64> {
    offset::offset_polygon_f64(coords, delta, curve_tolerance)
}

#[wasm_bindgen]
pub fn init_panic_hook() {
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();
}

struct RotatedCanon {
    b0: IntPoint,
    outer_cw: Vec<IntPoint>,
    outer_pieces_ccw: Vec<Vec<IntPoint>>,
    neg_pieces_ccw: Vec<Vec<IntPoint>>,
    holes_cw: Vec<Vec<IntPoint>>,
    area_abs: i128,
}

#[wasm_bindgen]
pub struct WasmEngine {
    bin_cw: Vec<IntPoint>,
    bin_area: f64,
    bin_w: f64,
    int_scale: f64,
    inv_scale: f64,
    area_threshold_2x: i128,
    rect_tol: i32,
    num_rot: usize,
    use_holes: bool,
    explore_concave: bool,
    shape_ids: Vec<u32>,
    origins: Vec<(f64, f64)>,
    has_holes: Vec<bool>,
    canon_shapes: Vec<CanonShape>,
    rot_meta: Vec<Vec<RotatedPartMeta>>,
    rot_canon_cache: HashMap<u64, RotatedCanon>,
    nfp_cache: NfpCache,
    scaled_cache: HashMap<ScaledKey, Option<ScaledNfpEntry>>,
    bin_scaled_cache: HashMap<u64, ScaledNfpEntry>,
}

fn polygon_area_f64(pts: &[(f64, f64)]) -> f64 {
    let n = pts.len();
    if n < 3 {
        return 0.0;
    }
    let mut sum = 0.0;
    let mut j = n - 1;
    for i in 0..n {
        sum += (pts[j].0 + pts[i].0) * (pts[j].1 - pts[i].1);
        j = i;
    }
    0.5 * sum
}

fn bounds_f64(pts: &[(f64, f64)]) -> (f64, f64, f64, f64) {
    let (mut xmin, mut xmax, mut ymin, mut ymax) = (pts[0].0, pts[0].0, pts[0].1, pts[0].1);
    for &(x, y) in &pts[1..] {
        if x < xmin {
            xmin = x;
        } else if x > xmax {
            xmax = x;
        }
        if y < ymin {
            ymin = y;
        } else if y > ymax {
            ymax = y;
        }
    }
    (xmin, xmax, ymin, ymax)
}

fn rotate_f64(pts: &[(f64, f64)], rot_idx: usize, num_rot: usize) -> Vec<(f64, f64)> {
    let (sin, cos) = sin_cos_for_rot(rot_idx, num_rot);
    pts.iter().map(|&(x, y)| (x * cos - y * sin, x * sin + y * cos)).collect()
}

fn read_ring(coords: &[f64], off: &mut usize, len: usize) -> Vec<(f64, f64)> {
    let mut ring = Vec::with_capacity(len);
    for _ in 0..len {
        let x = coords[*off];
        let y = coords[*off + 1];
        *off += 2;
        ring.push((x, y));
    }
    ring
}

impl WasmEngine {
    fn get_or_build_rot_canon(&mut self, shape_id: u32, rot_idx: u16) -> &RotatedCanon {
        let key = ((shape_id as u64) << 16) | (rot_idx as u64);
        if !self.rot_canon_cache.contains_key(&key) {
            let cs = &self.canon_shapes[shape_id as usize];
            let outer_raw = rotate_f64_to_int(&cs.outer, rot_idx as usize, self.num_rot, self.int_scale);
            let b0 = outer_raw.first().copied().unwrap_or(IntPoint::ZERO);
            let outer_cw = ensure_cw(clean_int_ring(&outer_raw));
            let area_abs = signed_area_2x(&outer_cw).abs();
            let outer_pieces_ccw = decompose_convex_ccw(&outer_cw);
            let neg_outer = ensure_ccw(
                outer_cw
                    .iter()
                    .map(|p| IntPoint::new(b0.x - p.x, b0.y - p.y))
                    .collect(),
            );
            let neg_pieces_ccw = decompose_convex_ccw(&neg_outer);
            let holes_cw = if self.use_holes {
                cs.holes
                    .iter()
                    .map(|h| {
                        let hr = rotate_f64_to_int(h, rot_idx as usize, self.num_rot, self.int_scale);
                        ensure_cw(clean_int_ring(&hr))
                    })
                    .filter(|h| h.len() >= 3 && signed_area_2x(h) != 0)
                    .collect()
            } else {
                vec![]
            };
            self.rot_canon_cache.insert(
                key,
                RotatedCanon {
                    b0,
                    outer_cw,
                    outer_pieces_ccw,
                    neg_pieces_ccw,
                    holes_cw,
                    area_abs,
                },
            );
        }
        self.rot_canon_cache.get(&key).unwrap()
    }

    fn compute_single_nfp(&mut self, inside: bool, c_a: u32, c_b: u32, rot_idx: u16) -> Option<Vec<Vec<IntPoint>>> {
        if inside {
            let b_rc = self.get_or_build_rot_canon(c_b, rot_idx);
            let b_cw = b_rc.outer_cw.clone();
            let b0 = b_rc.b0;
            let b_neg_pieces = b_rc.neg_pieces_ccw.clone();
            let bin_cw = self.bin_cw.clone();
            let res = inner_fit_polygon_int(&bin_cw, &b_cw, b0, &b_neg_pieces, self.rect_tol, false);
            return if res.is_empty() { None } else { Some(res) };
        }

        self.get_or_build_rot_canon(c_a, 0);
        self.get_or_build_rot_canon(c_b, rot_idx);
        let a_key = (c_a as u64) << 16;
        let b_key = ((c_b as u64) << 16) | (rot_idx as u64);
        let a_rc = self.rot_canon_cache.get(&a_key).unwrap();
        let b_rc = self.rot_canon_cache.get(&b_key).unwrap();

        if a_rc.outer_cw.len() < 3 || b_rc.outer_cw.len() < 3 {
            return None;
        }

        let mut nfp = if is_rectangle_int(&a_rc.outer_cw, self.rect_tol)
            && is_rectangle_int(&b_rc.outer_cw, self.rect_tol)
        {
            match nfp_rect_outside(&a_rc.outer_cw, &b_rc.outer_cw, b_rc.b0) {
                Some(r) => vec![r],
                None => return None,
            }
        } else {
            minkowski_diff_int(
                &a_rc.outer_pieces_ccw,
                &b_rc.neg_pieces_ccw,
                IntPoint::ZERO,
                self.explore_concave,
            )
        };

        if nfp.is_empty() || signed_area_2x(&nfp[0]).abs() < a_rc.area_abs {
            return None;
        }

        if self.use_holes && !a_rc.holes_cw.is_empty() {
            let b_bounds = bounds_int(&b_rc.outer_cw);
            if let Some((bxmin, bxmax, bymin, bymax)) = b_bounds {
                let bw = bxmax as i64 - bxmin as i64;
                let bh = bymax as i64 - bymin as i64;
                for hole in &a_rc.holes_cw {
                    if signed_area_2x(hole).abs() <= b_rc.area_abs {
                        continue;
                    }
                    if let Some((hxmin, hxmax, hymin, hymax)) = bounds_int(hole) {
                        if (hxmax as i64 - hxmin as i64) > bw && (hymax as i64 - hymin as i64) > bh {
                            let ifp = inner_fit_polygon_int(
                                hole,
                                &b_rc.outer_cw,
                                b_rc.b0,
                                &b_rc.neg_pieces_ccw,
                                self.rect_tol,
                                true,
                            );
                            nfp.extend(ifp);
                        }
                    }
                }
            }
        }

        Some(nfp)
    }
}

impl Default for WasmEngine {
    fn default() -> Self {
        Self::new()
    }
}

#[wasm_bindgen]
impl WasmEngine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            bin_cw: vec![],
            bin_area: 0.0,
            bin_w: 1.0,
            int_scale: 10_000.0,
            inv_scale: 1.0 / 10_000.0,
            area_threshold_2x: 0,
            rect_tol: 1,
            num_rot: 4,
            use_holes: false,
            explore_concave: false,
            shape_ids: vec![],
            origins: vec![],
            has_holes: vec![],
            canon_shapes: vec![],
            rot_meta: vec![],
            rot_canon_cache: HashMap::new(),
            nfp_cache: HashMap::new(),
            scaled_cache: HashMap::new(),
            bin_scaled_cache: HashMap::new(),
        }
    }

    /// Initializes problem geometry using canonical shape IDs computed on the host.
    /// `canon_meta`: [canon_count, (outer_len, hole_count, hole0_len, ...)*]
    /// `part_meta`: [part_count, (shape_id)*]
    /// `origins_flat`: [ox0, oy0, ox1, oy1, ...]
    #[allow(clippy::too_many_arguments)]
    pub fn init_problem(
        &mut self,
        bin_coords: &[f64],
        canon_meta: &[i32],
        canon_coords: &[f64],
        part_shape_ids: &[i32],
        origins_flat: &[f64],
        num_rot: i32,
        use_holes: bool,
        explore_concave: bool,
    ) {
        self.clear_nfp_cache();
        self.rot_canon_cache.clear();
        self.num_rot = num_rot.max(1) as usize;
        self.use_holes = use_holes;
        self.explore_concave = explore_concave;

        let mut bin_f64 = Vec::with_capacity(bin_coords.len() / 2);
        for chunk in bin_coords.chunks_exact(2) {
            bin_f64.push((chunk[0], chunk[1]));
        }
        self.bin_area = polygon_area_f64(&bin_f64).abs();
        let (bxmin, bxmax, bymin, bymax) = bounds_f64(&bin_f64);
        let bin_w = bxmax - bxmin;
        let bin_h = bymax - bymin;
        self.bin_w = if bin_w > 0.0 { bin_w } else { self.bin_area };

        let mut max_coord = bin_w.abs().max(bin_h.abs()).max(1.0);
        for &v in canon_coords {
            let av = v.abs();
            if av > max_coord {
                max_coord = av;
            }
        }
        // Keep coordinates well under i32::MAX / 20 so Minkowski sums never overflow i32.
        let int_scale = (1.0e8_f64 / (max_coord * 2.0)).clamp(1.0, 100_000.0);
        self.int_scale = int_scale;
        self.inv_scale = 1.0 / int_scale;
        self.area_threshold_2x = (0.2 * int_scale * int_scale).round() as i128;
        self.rect_tol = (0.001 * int_scale).ceil().max(1.0) as i32;

        self.bin_cw = ensure_cw(clean_int_ring(&rotate_f64_to_int(&bin_f64, 0, self.num_rot, int_scale)));

        let canon_count = if canon_meta.is_empty() { 0 } else { canon_meta[0] as usize };
        let mut m_off = 1usize;
        let mut c_off = 0usize;
        let mut canon_shapes = Vec::with_capacity(canon_count);
        let mut has_holes = Vec::with_capacity(canon_count);

        for _ in 0..canon_count {
            let outer_len = canon_meta[m_off] as usize;
            let hole_count = canon_meta[m_off + 1] as usize;
            m_off += 2;
            let outer = read_ring(canon_coords, &mut c_off, outer_len);
            let mut holes = Vec::with_capacity(hole_count);
            for _ in 0..hole_count {
                let h_len = canon_meta[m_off] as usize;
                m_off += 1;
                holes.push(read_ring(canon_coords, &mut c_off, h_len));
            }
            has_holes.push(!holes.is_empty());
            canon_shapes.push(CanonShape { outer, holes });
        }

        let part_count = part_shape_ids.len();
        let mut shape_ids = Vec::with_capacity(part_count);
        let mut origins = Vec::with_capacity(part_count);
        let mut rot_meta = Vec::with_capacity(part_count);

        for i in 0..part_count {
            let sid = part_shape_ids[i] as u32;
            let ox = origins_flat[i * 2];
            let oy = origins_flat[i * 2 + 1];
            shape_ids.push(sid);
            origins.push((ox, oy));

            let cs = &canon_shapes[sid as usize];
            let mut metas = Vec::with_capacity(self.num_rot);
            for r in 0..self.num_rot {
                let (sin, cos) = sin_cos_for_rot(r, self.num_rot);
                let p0 = (ox * cos - oy * sin, ox * sin + oy * cos);
                let rot_outer: Vec<(f64, f64)> = cs
                    .outer
                    .iter()
                    .map(|&(cx, cy)| {
                        let rx = cx * cos - cy * sin + p0.0;
                        let ry = cx * sin + cy * cos + p0.1;
                        (rx, ry)
                    })
                    .collect();
                let (xmin, xmax, ymin, ymax) = bounds_f64(&rot_outer);
                let mut solid_area = polygon_area_f64(&rot_outer).abs();
                let mut hole_sizes = Vec::new();
                if use_holes && !cs.holes.is_empty() {
                    for h in &cs.holes {
                        let rh = rotate_f64(h, r, self.num_rot);
                        solid_area -= polygon_area_f64(&rh).abs();
                        let (hxmin, hxmax, hymin, hymax) = bounds_f64(&rh);
                        hole_sizes.push((hxmax - hxmin, hymax - hymin));
                    }
                    if solid_area < 0.0 {
                        solid_area = 0.0;
                    }
                }
                metas.push(RotatedPartMeta {
                    p0,
                    xmin,
                    xmax,
                    ymin,
                    ymax,
                    solid_area,
                    hole_sizes,
                });
            }
            rot_meta.push(metas);
        }

        self.shape_ids = shape_ids;
        self.origins = origins;
        self.has_holes = has_holes;
        self.canon_shapes = canon_shapes;
        self.rot_meta = rot_meta;
    }

    /// `tasks`: flat `[inside (0/1), cA, cB, rot_idx, ...]`.
    /// Returns binary-packed entries computed in this call for syncing sibling workers.
    pub fn compute_nfp_batch(&mut self, tasks: &[i32]) -> Vec<i32> {
        let mut computed: Vec<(u64, Vec<Vec<IntPoint>>)> = Vec::new();
        for t in tasks.chunks_exact(4) {
            let inside = t[0] != 0;
            let c_a = if inside { u32::MAX } else { t[1] as u32 };
            let c_b = t[2] as u32;
            let rot_idx = t[3] as u16;
            let key = make_nfp_key(inside, c_a, c_b, rot_idx);
            if self.nfp_cache.contains_key(&key) {
                continue;
            }
            if let Some(polys) = self.compute_single_nfp(inside, c_a, c_b, rot_idx) {
                self.nfp_cache.insert(key, polys.clone());
                computed.push((key, polys));
            }
        }
        let refs: Vec<(u64, &[Vec<IntPoint>])> = computed.iter().map(|(k, v)| (*k, v.as_slice())).collect();
        pack_nfp_entries(&refs)
    }

    pub fn import_nfps(&mut self, packed: &[i32]) {
        unpack_nfp_entries(packed, &mut self.nfp_cache);
    }

    pub fn clear_nfp_cache(&mut self) {
        self.nfp_cache.clear();
        self.scaled_cache.clear();
        self.bin_scaled_cache.clear();
    }

    pub fn place_individual(&mut self, order: &[i32], rot_indices: &[i32]) -> Vec<f64> {
        let mut ctx = PlacementContext {
            bin_area: self.bin_area,
            bin_w: self.bin_w,
            int_scale: self.int_scale,
            inv_scale: self.inv_scale,
            area_threshold_2x: self.area_threshold_2x,
            num_rot: self.num_rot,
            use_holes: self.use_holes,
            shape_ids: &self.shape_ids,
            origins: &self.origins,
            has_holes: &self.has_holes,
            rot_meta: &self.rot_meta,
            nfp_cache: &self.nfp_cache,
            scaled_cache: &mut self.scaled_cache,
            bin_scaled_cache: &mut self.bin_scaled_cache,
        };
        placement::place_individual(&mut ctx, order, rot_indices)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use i_overlay::core::fill_rule::FillRule;
    use i_overlay::core::overlay::{Overlay, ShapeType};
    use i_overlay::core::overlay_rule::OverlayRule;

    fn overlap_area_2x(a: &[IntPoint], b: &[IntPoint]) -> i128 {
        let mut ov = Overlay::new(a.len() + b.len());
        ov.add_contour(&ensure_cw(a.to_vec()), ShapeType::Subject);
        ov.add_contour(&ensure_cw(b.to_vec()), ShapeType::Clip);
        let shapes = ov.overlay_with_min_area_and_solver(
            OverlayRule::Intersect,
            FillRule::NonZero,
            0,
            overlay_solver(),
        );
        let mut area = 0i128;
        for shape in shapes {
            for (i, c) in shape.iter().enumerate() {
                let a = signed_area_2x(c).abs();
                if i == 0 {
                    area += a;
                } else {
                    area -= a;
                }
            }
        }
        area
    }

    #[test]
    fn l_shape_convex_decomp_and_minkowski_no_overlap() {
        let s = 1000i32;
        let l_shape = vec![
            IntPoint::new(0, 0),
            IntPoint::new(20 * s, 0),
            IntPoint::new(20 * s, 10 * s),
            IntPoint::new(10 * s, 10 * s),
            IntPoint::new(10 * s, 20 * s),
            IntPoint::new(0, 20 * s),
        ];
        let pieces = decompose_convex_ccw(&l_shape);
        assert_eq!(pieces.len(), 2);

        let b_neg = negate_ring(&l_shape);
        let b_neg_pieces = decompose_convex_ccw(&b_neg);
        let nfp = minkowski_diff_int(&pieces, &b_neg_pieces, l_shape[0], false);
        assert_eq!(nfp.len(), 1);
        assert!(signed_area_2x(&nfp[0]) > 0);

        for &v in &nfp[0] {
            let shifted: Vec<IntPoint> = l_shape.iter().map(|p| IntPoint::new(p.x + v.x, p.y + v.y)).collect();
            assert_eq!(overlap_area_2x(&l_shape, &shifted), 0, "overlap at NFP vertex {:?}", v);
        }
    }

    #[test]
    fn hole_ifp_allows_nesting_with_zero_overlap() {
        let s = 1000i32;
        let outer = [
            (0.0, 0.0),
            (100.0, 0.0),
            (100.0, 100.0),
            (0.0, 100.0),
        ];
        let hole = [
            (20.0, 20.0),
            (80.0, 20.0),
            (80.0, 80.0),
            (20.0, 80.0),
        ];
        let small = [
            (0.0, 0.0),
            (20.0, 0.0),
            (20.0, 20.0),
            (0.0, 20.0),
        ];
        let mut engine = WasmEngine::new();
        let bin = vec![0.0, 0.0, 110.0, 0.0, 110.0, 110.0, 0.0, 110.0];
        let canon_meta = vec![2, 4, 1, 4, 4, 0];
        let mut canon_coords = Vec::new();
        for &(x, y) in outer.iter().chain(hole.iter()).chain(small.iter()) {
            canon_coords.push(x);
            canon_coords.push(y);
        }
        engine.init_problem(&bin, &canon_meta, &canon_coords, &[0, 1], &[0.0, 0.0, 0.0, 0.0], 4, true, false);
        let tasks = vec![1, -1, 0, 0, 1, -1, 1, 0, 0, 0, 1, 0];
        let _packed = engine.compute_nfp_batch(&tasks);

        let res = engine.place_individual(&[0, 1], &[0, 0]);
        assert_eq!(res[1], 0.0, "expected 0 unplaced parts");
        assert_eq!(res[2], 1.0, "expected 1 bin");
        let nfp = engine.nfp_cache.get(&make_nfp_key(false, 0, 1, 0)).unwrap();
        assert_eq!(nfp.len(), 2, "expected outer NFP + hole IFP");
        assert!(signed_area_2x(&nfp[0]) > 0);
        assert!(signed_area_2x(&nfp[1]) < 0);

        let small_x = res[9];
        let small_y = res[10];
        assert!((20.0 - 1e-3..=60.0 + 1e-3).contains(&small_x), "res={:?} nfp={:?}", res, nfp);
        assert!((20.0 - 1e-3..=60.0 + 1e-3).contains(&small_y), "small_y={}", small_y);
        let _ = s;
    }

    #[test]
    fn concave_hole_ifp_all_vertices_inside() {
        let s = 1000i32;
        let hole = vec![
            IntPoint::new(0, 0),
            IntPoint::new(60 * s, 0),
            IntPoint::new(60 * s, 30 * s),
            IntPoint::new(30 * s, 30 * s),
            IntPoint::new(30 * s, 60 * s),
            IntPoint::new(0, 60 * s),
        ];
        let part = vec![
            IntPoint::new(0, 0),
            IntPoint::new(10 * s, 0),
            IntPoint::new(10 * s, 10 * s),
            IntPoint::new(0, 10 * s),
        ];
        let b_neg = ensure_ccw(negate_ring(&part));
        let b_neg_pieces = decompose_convex_ccw(&b_neg);
        let ifp = inner_fit_polygon_int(&hole, &part, part[0], &b_neg_pieces, 1, true);
        assert_eq!(ifp.len(), 1);
        assert!(signed_area_2x(&ifp[0]) < 0);

        for &v in &ifp[0] {
            let shifted: Vec<IntPoint> = part.iter().map(|p| IntPoint::new(p.x + v.x, p.y + v.y)).collect();
            let part_area = signed_area_2x(&shifted).abs();
            assert_eq!(overlap_area_2x(&hole, &shifted), part_area, "part outside concave hole at {:?}", v);
        }
    }

    #[test]
    fn multi_bin_overflow_works() {
        let bin = vec![0.0, 0.0, 30.0, 0.0, 30.0, 30.0, 0.0, 30.0];
        let rect = vec![0.0, 0.0, 25.0, 0.0, 25.0, 25.0, 0.0, 25.0];
        let mut engine = WasmEngine::new();
        engine.init_problem(&bin, &[1, 4, 0], &rect, &[0, 0], &[0.0, 0.0, 0.0, 0.0], 1, false, false);
        engine.compute_nfp_batch(&[1, -1, 0, 0, 0, 0, 0, 0]);
        let res = engine.place_individual(&[0, 1], &[0, 0]);
        assert_eq!(res[1], 0.0);
        assert_eq!(res[2], 2.0, "expected 2 bins");
    }
}
