//! Placement logic for nesting parts

use crate::geometry::*;
use crate::nfp::{NfpCache, NfpKey};
use crate::{NestResult, Placement, Point, Polygon};
use i_overlay::core::fill_rule::FillRule;
use i_overlay::core::overlay_rule::OverlayRule;
use i_overlay::float::single::SingleFloatOverlay;

/// Convert our points to i_overlay format
fn to_overlay_contour(points: &[Point]) -> Vec<[f64; 2]> {
    points.iter().map(|p| [p.x, p.y]).collect()
}

/// Convert i_overlay format back to our points
fn from_overlay_contour(contour: &[[f64; 2]]) -> Vec<Point> {
    contour.iter().map(|p| Point::new(p[0], p[1])).collect()
}

/// Place parts using NFP cache
pub fn place_parts(
    bin: &Polygon,
    parts: &[Polygon],
    rotations: &[f64],
    nfp_cache: &NfpCache,
) -> NestResult {
    let bin_area = polygon_area(&bin.points).abs();
    
    // Prepare rotated parts
    let rotated_parts: Vec<(Polygon, f64)> = parts
        .iter()
        .zip(rotations.iter())
        .map(|(p, &r)| {
            let mut rp = Polygon::new(rotate_polygon(&p.points, r));
            rp.id = p.id;
            rp.source = p.source;
            rp.rotation = Some(r);
            (rp, r)
        })
        .collect();
    
    let mut remaining: Vec<(usize, Polygon, f64)> = rotated_parts
        .into_iter()
        .enumerate()
        .map(|(i, (p, r))| (i, p, r))
        .collect();
    
    let mut all_placements: Vec<Vec<Placement>> = vec![];
    let mut fitness = 0.0;
    
    while !remaining.is_empty() {
        let mut placed: Vec<(Polygon, Placement)> = vec![];
        let mut bin_placements: Vec<Placement> = vec![];
        fitness += 1.0;
        let mut min_width: Option<f64> = None;
        
        let mut i = 0;
        while i < remaining.len() {
            let (orig_idx, ref part, rotation) = remaining[i];
            let part_id = part.id.unwrap_or(orig_idx as i32);
            
            // Get bin NFP
            let bin_key = NfpKey::new(-1, part_id, true, 0.0, rotation).to_string_key();
            let Some(bin_nfp) = nfp_cache.get(&bin_key) else {
                i += 1;
                continue;
            };
            
            if bin_nfp.is_empty() {
                i += 1;
                continue;
            }
            
            // Check all required NFPs exist
            let mut nfps_exist = true;
            for (placed_part, _) in &placed {
                let placed_id = placed_part.id.unwrap_or(0);
                let placed_rot = placed_part.rotation.unwrap_or(0.0);
                let key = NfpKey::new(placed_id, part_id, false, placed_rot, rotation).to_string_key();
                if !nfp_cache.contains_key(&key) {
                    nfps_exist = false;
                    break;
                }
            }
            
            if !nfps_exist {
                i += 1;
                continue;
            }
            
            let position = if placed.is_empty() {
                // First part - leftmost position
                find_first_position(part, bin_nfp)
            } else {
                // Subsequent parts - use NFP intersection
                find_position(part, &placed, &bin_placements, bin_nfp, nfp_cache, rotation)
            };
            
            if let Some(pos) = position {
                min_width = Some(min_width.unwrap_or(f64::MAX).min(
                    compute_placement_width(part, &pos, &placed, &bin_placements)
                ));
                placed.push((part.clone(), pos.clone()));
                bin_placements.push(pos);
                remaining.remove(i);
            } else {
                i += 1;
            }
        }
        
        if let Some(w) = min_width {
            fitness += w / bin_area;
        }
        
        if bin_placements.is_empty() {
            break;
        }
        
        all_placements.push(bin_placements);
    }
    
    fitness += 2.0 * remaining.len() as f64;
    
    let unplaced: Vec<i32> = remaining
        .iter()
        .map(|(_, p, _)| p.id.unwrap_or(0))
        .collect();
    
    NestResult {
        placements: all_placements,
        fitness,
        unplaced,
    }
}

/// Find leftmost position in bin NFP for first part
fn find_first_position(part: &Polygon, bin_nfp: &[Vec<Point>]) -> Option<Placement> {
    let p0 = &part.points[0];
    let mut best: Option<Placement> = None;
    let mut min_x = f64::MAX;
    
    for nfp_part in bin_nfp {
        for p in nfp_part {
            let x = p.x - p0.x;
            if x < min_x {
                min_x = x;
                best = Some(Placement {
                    x,
                    y: p.y - p0.y,
                    id: part.id.unwrap_or(0),
                    rotation: part.rotation.unwrap_or(0.0),
                });
            }
        }
    }
    
    best
}

/// Find position for subsequent parts using NFP intersection
fn find_position(
    part: &Polygon,
    placed: &[(Polygon, Placement)],
    placements: &[Placement],
    bin_nfp: &[Vec<Point>],
    nfp_cache: &NfpCache,
    rotation: f64,
) -> Option<Placement> {
    let part_id = part.id.unwrap_or(0);
    
    // Collect all placed parts' NFPs as overlay shapes
    let mut combined_nfps: Vec<Vec<[f64; 2]>> = vec![];
    
    for (idx, (placed_part, _)) in placed.iter().enumerate() {
        let placed_id = placed_part.id.unwrap_or(0);
        let placed_rot = placed_part.rotation.unwrap_or(0.0);
        let key = NfpKey::new(placed_id, part_id, false, placed_rot, rotation).to_string_key();
        
        let Some(nfp) = nfp_cache.get(&key) else {
            continue;
        };
        
        let px = placements[idx].x;
        let py = placements[idx].y;
        
        for nfp_part in nfp {
            // Translate NFP by placement
            let translated: Vec<[f64; 2]> = nfp_part
                .iter()
                .map(|p| [p.x + px, p.y + py])
                .collect();
            
            if translated.len() >= 3 {
                combined_nfps.push(translated);
            }
        }
    }
    
    if combined_nfps.is_empty() {
        return None;
    }
    
    // Convert bin NFP to overlay format (subject)
    let bin_contours: Vec<Vec<[f64; 2]>> = bin_nfp
        .iter()
        .map(|n| to_overlay_contour(n))
        .collect();
    
    if bin_contours.is_empty() {
        return None;
    }
    
    // Union all combined NFPs first, then difference with bin NFP
    // For simplicity, union them iteratively
    let mut union_result = combined_nfps[0].clone();
    for nfp in combined_nfps.iter().skip(1) {
        let result = union_result.overlay(
            nfp,
            OverlayRule::Union,
            FillRule::NonZero,
        );
        if !result.is_empty() && !result[0].is_empty() {
            union_result = result[0][0].clone();
        }
    }
    
    // Difference: bin_nfp - union_result
    let final_nfp = bin_contours[0].overlay(
        &union_result,
        OverlayRule::Difference,
        FillRule::NonZero,
    );
    
    if final_nfp.is_empty() {
        return None;
    }
    
    // Find best position
    let p0 = &part.points[0];
    let mut best: Option<Placement> = None;
    let mut min_area: Option<f64> = None;
    let mut min_x: Option<f64> = None;
    
    // Pre-compute placed bounds
    let (mut placed_xmin, mut placed_xmax, mut placed_ymin, mut placed_ymax) = (
        f64::MAX, f64::MIN, f64::MAX, f64::MIN
    );
    for (pp, pl) in placed.iter().zip(placements.iter()) {
        for pt in &pp.0.points {
            let x = pt.x + pl.x;
            let y = pt.y + pl.y;
            placed_xmin = placed_xmin.min(x);
            placed_xmax = placed_xmax.max(x);
            placed_ymin = placed_ymin.min(y);
            placed_ymax = placed_ymax.max(y);
        }
    }
    
    for shape in &final_nfp {
        for contour in shape {
            let nf = from_overlay_contour(contour);
            
            if polygon_area(&nf).abs() < 2.0 {
                continue;
            }
            
            for p in &nf {
                let shift_x = p.x - p0.x;
                let shift_y = p.y - p0.y;
                
                // Compute bounds with this placement
                let mut xmin = placed_xmin;
                let mut xmax = placed_xmax;
                let mut ymin = placed_ymin;
                let mut ymax = placed_ymax;
                
                for pt in &part.points {
                    let x = pt.x + shift_x;
                    let y = pt.y + shift_y;
                    xmin = xmin.min(x);
                    xmax = xmax.max(x);
                    ymin = ymin.min(y);
                    ymax = ymax.max(y);
                }
                
                let width = xmax - xmin;
                let height = ymax - ymin;
                let area = width * 2.0 + height;
                
                let better = match min_area {
                    None => true,
                    Some(ma) => {
                        area < ma || (almost_equal_tol(ma, area, TOL) && (min_x.is_none() || shift_x < min_x.unwrap()))
                    }
                };
                
                if better {
                    min_area = Some(area);
                    min_x = Some(shift_x);
                    best = Some(Placement {
                        x: shift_x,
                        y: shift_y,
                        id: part_id,
                        rotation,
                    });
                }
            }
        }
    }
    
    best
}

/// Compute width of current placement configuration
fn compute_placement_width(
    part: &Polygon,
    pos: &Placement,
    placed: &[(Polygon, Placement)],
    placements: &[Placement],
) -> f64 {
    let mut xmin = f64::MAX;
    let mut xmax = f64::MIN;
    
    for pt in &part.points {
        let x = pt.x + pos.x;
        xmin = xmin.min(x);
        xmax = xmax.max(x);
    }
    
    for (pp, pl) in placed.iter().zip(placements.iter()) {
        for pt in &pp.0.points {
            let x = pt.x + pl.x;
            xmin = xmin.min(x);
            xmax = xmax.max(x);
        }
    }
    
    xmax - xmin
}
