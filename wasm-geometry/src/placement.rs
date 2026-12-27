use crate::geom::*;
use crate::nfp::*;
use i_float::int::point::IntPoint;
use i_overlay::core::fill_rule::FillRule;
use i_overlay::core::overlay::{Overlay, ShapeType};
use i_overlay::core::overlay_rule::OverlayRule;
use std::collections::{HashMap, HashSet};

#[derive(Clone)]
pub struct ScaledNfpEntry {
    pub paths: Vec<Vec<IntPoint>>,
    pub xmin: i32,
    pub xmax: i32,
    pub ymin: i32,
    pub ymax: i32,
}

#[derive(Clone, Copy, Hash, Eq, PartialEq)]
pub struct ScaledKey {
    pub nfp_key: u64,
    pub rot_idx: u16,
    pub sign: i8,
}

#[derive(Clone)]
pub struct CanonShape {
    pub outer: Vec<(f64, f64)>,
    pub holes: Vec<Vec<(f64, f64)>>,
}

#[derive(Clone)]
pub struct RotatedPartMeta {
    pub p0: (f64, f64),
    pub xmin: f64,
    pub xmax: f64,
    pub ymin: f64,
    pub ymax: f64,
    pub solid_area: f64,
    pub hole_sizes: Vec<(f64, f64)>,
}

pub struct PlacementContext<'a> {
    pub bin_area: f64,
    pub bin_w: f64,
    pub int_scale: f64,
    pub inv_scale: f64,
    pub area_threshold_2x: i128,
    pub num_rot: usize,
    pub use_holes: bool,
    pub shape_ids: &'a [u32],
    pub origins: &'a [(f64, f64)],
    pub has_holes: &'a [bool],
    pub rot_meta: &'a [Vec<RotatedPartMeta>],
    pub nfp_cache: &'a NfpCache,
    pub scaled_cache: &'a mut HashMap<ScaledKey, Option<ScaledNfpEntry>>,
    pub bin_scaled_cache: &'a mut HashMap<u64, ScaledNfpEntry>,
}

fn build_scaled_nfp(
    polys: &[Vec<IntPoint>],
    rot_idx: u16,
    num_rot: usize,
    sign: i32,
    area_threshold_2x: i128,
) -> Option<ScaledNfpEntry> {
    let mut paths = Vec::with_capacity(polys.len());
    for poly in polys {
        let rotated = rotate_int_contour(poly, rot_idx as usize, num_rot, sign);
        let cleaned = clean_int_ring(&rotated);
        if cleaned.len() > 2 && signed_area_2x(&cleaned).abs() > area_threshold_2x {
            paths.push(cleaned);
        }
    }
    if paths.is_empty() {
        return None;
    }
    let (xmin, xmax, ymin, ymax) = bounds_paths(&paths);
    Some(ScaledNfpEntry { paths, xmin, xmax, ymin, ymax })
}

#[inline(always)]
fn translate_path(path: &[IntPoint], dx: i32, dy: i32) -> Vec<IntPoint> {
    path.iter().map(|p| IntPoint::new(p.x + dx, p.y + dy)).collect()
}

#[derive(Clone, Copy)]
struct PlacedItem {
    id: usize,
    rot: u16,
    x: f64,
    y: f64,
}

pub fn place_individual(ctx: &mut PlacementContext<'_>, order: &[i32], rot_indices: &[i32]) -> Vec<f64> {
    let mut remaining: Vec<(usize, u16)> = order
        .iter()
        .zip(rot_indices.iter())
        .map(|(&id, &r)| (id as usize, (r.rem_euclid(ctx.num_rot.max(1) as i32)) as u16))
        .collect();

    let mut all_placements: Vec<Vec<PlacedItem>> = Vec::new();
    let mut last_bin_width = 0.0f64;
    let mut sum_all_bin_widths = 0.0f64;
    let inv_scale = ctx.inv_scale;
    let int_scale = ctx.int_scale;
    let num_rot = ctx.num_rot;
    let use_holes = ctx.use_holes;
    let area_thr_2x = ctx.area_threshold_2x;
    let solver = overlay_solver();

    while !remaining.is_empty() {
        let mut placed: Vec<PlacedItem> = Vec::new();
        let mut placed_ids: HashSet<usize> = HashSet::with_capacity(remaining.len());
        let mut shape_free_space: HashMap<u64, (usize, Vec<Vec<IntPoint>>)> = HashMap::new();
        let mut placed_hole_sizes: Vec<&[(f64, f64)]> = Vec::new();
        let mut remaining_area = ctx.bin_area;
        let mut placed_xmin = f64::INFINITY;
        let mut placed_xmax = f64::NEG_INFINITY;
        let mut min_width: Option<f64> = None;

        for i in 0..remaining.len() {
            let (path_id, orig_rot) = remaining[i];
            let shape_id = ctx.shape_ids[path_id];
            let orig_meta = &ctx.rot_meta[path_id][orig_rot as usize];
            let placed_len = placed.len();

            if placed_len > 0 && orig_meta.solid_area > remaining_area + 0.5 {
                continue;
            }

            let mut best_score: Option<f64> = None;
            let mut best_min_x = f64::INFINITY;
            let mut best_min_y = f64::INFINITY;
            let mut best_item: Option<PlacedItem> = None;
            let mut best_width: Option<f64> = None;
            let mut best_meta = orig_meta;

            if placed_len == 0 {
                let bin_key = make_nfp_key(true, u32::MAX, shape_id, orig_rot);
                if let Some(bin_nfp) = ctx.nfp_cache.get(&bin_key) {
                    if !bin_nfp.is_empty() {
                        let (p0x, p0y) = orig_meta.p0;
                        let mut min_x = f64::INFINITY;
                        let mut min_y = f64::INFINITY;
                        for ring in bin_nfp {
                            for pt in ring {
                                let cx = pt.x as f64 * inv_scale - p0x;
                                let cy = pt.y as f64 * inv_scale - p0y;
                                if cx < min_x || (almost_equal(cx, min_x) && cy < min_y) {
                                    min_x = cx;
                                    min_y = cy;
                                    best_item = Some(PlacedItem { id: path_id, rot: orig_rot, x: cx, y: cy });
                                }
                            }
                        }
                        if best_item.is_some() {
                            best_width = Some(orig_meta.xmax - orig_meta.xmin);
                        }
                    }
                }
            } else {
                for cr in 0..num_rot {
                    let path_rot = ((orig_rot as usize + cr) % num_rot) as u16;
                    let bin_key = make_nfp_key(true, u32::MAX, shape_id, path_rot);
                    let Some(bin_nfp) = ctx.nfp_cache.get(&bin_key) else {
                        continue;
                    };
                    if bin_nfp.is_empty() {
                        continue;
                    }

                    let mut missing_nfp = false;
                    for pp in &placed {
                        let (key, _, _, _, _, _) = resolve_canonical_pair(
                            ctx.shape_ids, ctx.has_holes, (pp.id, pp.rot), (path_id, path_rot), num_rot, use_holes,
                        );
                        if !ctx.nfp_cache.contains_key(&key) {
                            missing_nfp = true;
                            break;
                        }
                    }
                    if missing_nfp {
                        continue;
                    }

                    if path_rot != orig_rot {
                        let mut breaks_later = false;
                        for &(later_id, later_rot) in &remaining[(i + 1)..] {
                            if placed_ids.contains(&later_id) {
                                continue;
                            }
                            let (key, _, _, _, _, _) = resolve_canonical_pair(
                                ctx.shape_ids, ctx.has_holes, (path_id, path_rot), (later_id, later_rot), num_rot, use_holes,
                            );
                            if !ctx.nfp_cache.contains_key(&key) {
                                breaks_later = true;
                                break;
                            }
                        }
                        if breaks_later {
                            continue;
                        }
                    }

                    let meta = &ctx.rot_meta[path_id][path_rot as usize];
                    let bin_entry = ctx.bin_scaled_cache.entry(bin_key).or_insert_with(|| {
                        let (xmin, xmax, ymin, ymax) = bounds_paths(bin_nfp);
                        ScaledNfpEntry { paths: bin_nfp.clone(), xmin, xmax, ymin, ymax }
                    });

                    let shape_rot_key = ((shape_id as u64) << 16) | (path_rot as u64);
                    let mut start_idx = 0usize;
                    let mut reuse_prev = false;
                    if let Some((prev_count, prev_paths)) = shape_free_space.get(&shape_rot_key) {
                        let part_w = meta.xmax - meta.xmin;
                        let part_h = meta.ymax - meta.ymin;
                        let mut can_reuse = true;
                        if use_holes {
                            for sizes in &placed_hole_sizes[*prev_count..placed_len] {
                                for &(hw, hh) in *sizes {
                                    if hw > part_w && hh > part_h {
                                        can_reuse = false;
                                        break;
                                    }
                                }
                                if !can_reuse {
                                    break;
                                }
                            }
                        }
                        if can_reuse {
                            if prev_paths.is_empty() {
                                continue;
                            }
                            start_idx = *prev_count;
                            reuse_prev = true;
                        }
                    }

                    let mut clip_paths: Vec<Vec<IntPoint>> = Vec::new();
                    for pp in &placed[start_idx..placed_len] {
                        let (key, _, _, _, rot, sign) = resolve_canonical_pair(
                            ctx.shape_ids, ctx.has_holes, (pp.id, pp.rot), (path_id, path_rot), num_rot, use_holes,
                        );
                        let s_key = ScaledKey { nfp_key: key, rot_idx: rot, sign: sign as i8 };
                        let entry_opt = ctx.scaled_cache.entry(s_key).or_insert_with(|| {
                            ctx.nfp_cache.get(&key).and_then(|raw| {
                                build_scaled_nfp(raw, rot, num_rot, sign, area_thr_2x)
                            })
                        });
                        let Some(entry) = entry_opt.as_ref() else {
                            continue;
                        };
                        let (ox, oy) = ctx.origins[pp.id];
                        let (sin, cos) = sin_cos_for_rot(pp.rot as usize, num_rot);
                        let off_x = ((pp.x + ox * cos - oy * sin) * int_scale).round() as i32;
                        let off_y = ((pp.y + ox * sin + oy * cos) * int_scale).round() as i32;

                        if entry.xmax as i64 + off_x as i64 <= bin_entry.xmin as i64
                            || entry.xmin as i64 + off_x as i64 >= bin_entry.xmax as i64
                            || entry.ymax as i64 + off_y as i64 <= bin_entry.ymin as i64
                            || entry.ymin as i64 + off_y as i64 >= bin_entry.ymax as i64
                        {
                            continue;
                        }
                        for p in &entry.paths {
                            clip_paths.push(translate_path(p, off_x, off_y));
                        }
                    }

                    let final_nfp: Vec<Vec<IntPoint>> = if clip_paths.is_empty() {
                        if reuse_prev {
                            shape_free_space.get(&shape_rot_key).unwrap().1.clone()
                        } else {
                            bin_entry.paths.clone()
                        }
                    } else {
                        let subj_paths: &[Vec<IntPoint>] = if reuse_prev {
                            &shape_free_space.get(&shape_rot_key).unwrap().1
                        } else {
                            &bin_entry.paths
                        };
                        let mut overlay = Overlay::new(subj_paths.len() * 8 + clip_paths.len() * 8);
                        overlay.add_contours(subj_paths, ShapeType::Subject);
                        overlay.add_contours(&clip_paths, ShapeType::Clip);
                        let shapes = overlay.overlay_with_min_area_and_solver(
                            OverlayRule::Difference,
                            FillRule::NonZero,
                            0,
                            solver,
                        );
                        let mut contours = Vec::new();
                        for shape in shapes {
                            for c in shape {
                                if c.len() >= 3 {
                                    contours.push(c);
                                }
                            }
                        }
                        contours
                    };

                    if final_nfp.is_empty() {
                        shape_free_space.insert(shape_rot_key, (placed_len, final_nfp));
                        continue;
                    }

                    let (p0x, p0y) = meta.p0;
                    for nf in &final_nfp {
                        if nf.len() < 3 || signed_area_2x(nf).abs() < area_thr_2x {
                            continue;
                        }
                        for pt in nf {
                            let shift_x = pt.x as f64 * inv_scale - p0x;
                            let shift_y = pt.y as f64 * inv_scale - p0y;
                            let p_left = meta.xmin + shift_x;
                            let p_right = meta.xmax + shift_x;
                            let p_top = meta.ymin + shift_y;
                            let xmin = p_left.min(placed_xmin);
                            let xmax = p_right.max(placed_xmax);
                            let width = xmax - xmin;
                            let score = p_right + 0.01 * p_top;

                            let better = match best_score {
                                None => true,
                                Some(bs) => {
                                    score < bs
                                        || (almost_equal(bs, score)
                                            && (shift_x < best_min_x
                                                || (almost_equal(best_min_x, shift_x) && shift_y < best_min_y)))
                                }
                            };
                            if better {
                                best_score = Some(score);
                                best_width = Some(width);
                                best_meta = meta;
                                best_item = Some(PlacedItem { id: path_id, rot: path_rot, x: shift_x, y: shift_y });
                                best_min_x = shift_x;
                                best_min_y = shift_y;
                            }
                        }
                    }
                    shape_free_space.insert(shape_rot_key, (placed_len, final_nfp));
                }
            }

            if let Some(item) = best_item {
                let sx = item.x;
                if best_meta.xmin + sx < placed_xmin {
                    placed_xmin = best_meta.xmin + sx;
                }
                if best_meta.xmax + sx > placed_xmax {
                    placed_xmax = best_meta.xmax + sx;
                }
                min_width = Some(best_width.unwrap_or(placed_xmax - placed_xmin));
                remaining_area -= best_meta.solid_area;
                placed_hole_sizes.push(if use_holes { &best_meta.hole_sizes } else { &[] });
                placed.push(item);
                placed_ids.add_if_new(item.id);
            }
        }

        if let Some(w) = min_width {
            last_bin_width = w;
            sum_all_bin_widths += w;
        }
        remaining.retain(|(id, _)| !placed_ids.contains(id));

        if !placed.is_empty() {
            all_placements.push(placed);
        } else {
            break;
        }
    }

    let num_bins = all_placements.len();
    let other_widths = sum_all_bin_widths - last_bin_width;
    let fitness = (num_bins as f64)
        + if num_bins > 0 { last_bin_width / ctx.bin_w } else { 0.0 }
        + if num_bins > 1 {
            0.001 * (other_widths / ((num_bins - 1) as f64 * ctx.bin_w))
        } else {
            0.0
        }
        + 2.0 * (remaining.len() as f64);

    let mut total_len = 3usize;
    for bin in &all_placements {
        total_len += 1 + bin.len() * 4;
    }
    let mut out = Vec::with_capacity(total_len);
    out.push(fitness);
    out.push(remaining.len() as f64);
    out.push(num_bins as f64);
    let deg_step = 360.0 / num_rot.max(1) as f64;
    for bin in &all_placements {
        out.push(bin.len() as f64);
        for item in bin {
            out.push(item.id as f64);
            out.push(item.x);
            out.push(item.y);
            out.push(item.rot as f64 * deg_step);
        }
    }
    out
}

trait SetExt {
    fn add_if_new(&mut self, v: usize);
}
impl SetExt for HashSet<usize> {
    #[inline(always)]
    fn add_if_new(&mut self, v: usize) {
        self.insert(v);
    }
}
