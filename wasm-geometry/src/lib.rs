use wasm_bindgen::prelude::*;

const TOL: f64 = 1e-9;

#[wasm_bindgen]
pub fn init_panic_hook() {
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();
}

#[inline(always)]
fn almost_equal(a: f64, b: f64) -> bool {
    (a - b).abs() < TOL
}

// ===== Basic Geometry =====

#[wasm_bindgen]
pub fn polygon_area_flat(coords: &[f64]) -> f64 {
    let n = coords.len() / 2;
    if n < 3 { return 0.0; }
    
    let mut area = 0.0;
    let mut j = n - 1;
    for i in 0..n {
        let xi = coords[i * 2];
        let yi = coords[i * 2 + 1];
        let xj = coords[j * 2];
        let yj = coords[j * 2 + 1];
        area += (xj + xi) * (yj - yi);
        j = i;
    }
    0.5 * area
}

#[wasm_bindgen]
pub fn point_in_polygon_flat(px: f64, py: f64, coords: &[f64]) -> i32 {
    let n = coords.len() / 2;
    if n < 3 { return -1; }
    
    let mut inside = false;
    let mut j = n - 1;
    
    for i in 0..n {
        let xi = coords[i * 2];
        let yi = coords[i * 2 + 1];
        let xj = coords[j * 2];
        let yj = coords[j * 2 + 1];
        
        if almost_equal(xi, px) && almost_equal(yi, py) {
            return -1;
        }
        
        if almost_equal(xi, xj) && almost_equal(yi, yj) {
            j = i;
            continue;
        }
        
        let intersect = ((yi > py) != (yj > py))
            && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
        if intersect { inside = !inside; }
        
        j = i;
    }
    
    if inside { 1 } else { 0 }
}

#[wasm_bindgen]
pub fn rotate_polygon_flat(coords: &[f64], degrees: f64) -> Vec<f64> {
    let n = coords.len() / 2;
    let rad = degrees * std::f64::consts::PI / 180.0;
    let cos = rad.cos();
    let sin = rad.sin();
    
    let mut result = Vec::with_capacity(coords.len());
    for i in 0..n {
        let x = coords[i * 2];
        let y = coords[i * 2 + 1];
        result.push(x * cos - y * sin);
        result.push(x * sin + y * cos);
    }
    result
}

#[wasm_bindgen]
pub fn get_bounds_flat(coords: &[f64]) -> Vec<f64> {
    let n = coords.len() / 2;
    if n < 3 { return vec![]; }
    
    let mut xmin = coords[0];
    let mut xmax = coords[0];
    let mut ymin = coords[1];
    let mut ymax = coords[1];
    
    for i in 1..n {
        let x = coords[i * 2];
        let y = coords[i * 2 + 1];
        if x < xmin { xmin = x; }
        if x > xmax { xmax = x; }
        if y < ymin { ymin = y; }
        if y > ymax { ymax = y; }
    }
    
    vec![xmin, ymin, xmax - xmin, ymax - ymin]
}

#[wasm_bindgen]
pub fn is_rectangle_flat(coords: &[f64], tolerance: f64) -> bool {
    let n = coords.len() / 2;
    if n < 3 { return false; }
    
    let bounds = get_bounds_flat(coords);
    if bounds.is_empty() { return false; }
    
    let xmin = bounds[0];
    let ymin = bounds[1];
    let xmax = xmin + bounds[2];
    let ymax = ymin + bounds[3];
    
    let tol = if tolerance > 0.0 { tolerance } else { TOL };
    
    for i in 0..n {
        let x = coords[i * 2];
        let y = coords[i * 2 + 1];
        if (x - xmin).abs() >= tol && (x - xmax).abs() >= tol {
            return false;
        }
        if (y - ymin).abs() >= tol && (y - ymax).abs() >= tol {
            return false;
        }
    }
    
    true
}

/// Batch rotate multiple polygons - more efficient than calling rotate_polygon_flat multiple times
/// Input: packed format [n1, coords1..., n2, coords2..., ...]
/// degrees_list: [deg1, deg2, ...]
/// Output: packed format [n1, rotated1..., n2, rotated2..., ...]
#[wasm_bindgen]
pub fn batch_rotate(packed: &[f64], degrees_list: &[f64]) -> Vec<f64> {
    let mut result = Vec::new();
    let mut offset = 0;
    let mut poly_idx = 0;
    
    while offset < packed.len() && poly_idx < degrees_list.len() {
        let n = packed[offset] as usize;
        offset += 1;
        
        if offset + n * 2 > packed.len() { break; }
        
        let degrees = degrees_list[poly_idx];
        let rad = degrees * std::f64::consts::PI / 180.0;
        let cos = rad.cos();
        let sin = rad.sin();
        
        result.push(n as f64);
        
        for i in 0..n {
            let x = packed[offset + i * 2];
            let y = packed[offset + i * 2 + 1];
            result.push(x * cos - y * sin);
            result.push(x * sin + y * cos);
        }
        
        offset += n * 2;
        poly_idx += 1;
    }
    
    result
}

/// Batch compute bounds for rotated polygons
/// Returns [xmin1, ymin1, w1, h1, xmin2, ymin2, w2, h2, ...]
#[wasm_bindgen]
pub fn batch_rotated_bounds(packed: &[f64], degrees_list: &[f64]) -> Vec<f64> {
    let mut result = Vec::new();
    let mut offset = 0;
    let mut poly_idx = 0;
    
    while offset < packed.len() && poly_idx < degrees_list.len() {
        let n = packed[offset] as usize;
        offset += 1;
        
        if offset + n * 2 > packed.len() { break; }
        if n < 3 {
            result.extend_from_slice(&[0.0, 0.0, 0.0, 0.0]);
            offset += n * 2;
            poly_idx += 1;
            continue;
        }
        
        let degrees = degrees_list[poly_idx];
        let rad = degrees * std::f64::consts::PI / 180.0;
        let cos = rad.cos();
        let sin = rad.sin();
        
        let x0 = packed[offset];
        let y0 = packed[offset + 1];
        let rx0 = x0 * cos - y0 * sin;
        let ry0 = x0 * sin + y0 * cos;
        
        let mut xmin = rx0;
        let mut xmax = rx0;
        let mut ymin = ry0;
        let mut ymax = ry0;
        
        for i in 1..n {
            let x = packed[offset + i * 2];
            let y = packed[offset + i * 2 + 1];
            let rx = x * cos - y * sin;
            let ry = x * sin + y * cos;
            if rx < xmin { xmin = rx; }
            if rx > xmax { xmax = rx; }
            if ry < ymin { ymin = ry; }
            if ry > ymax { ymax = ry; }
        }
        
        result.push(xmin);
        result.push(ymin);
        result.push(xmax - xmin);
        result.push(ymax - ymin);
        
        offset += n * 2;
        poly_idx += 1;
    }
    
    result
}

/// Fast NFP for axis-aligned rectangles (inside case)
/// Returns empty if B doesn't fit inside A
#[wasm_bindgen]
pub fn nfp_rect_inside(a_coords: &[f64], b_coords: &[f64]) -> Vec<f64> {
    // Get bounds of A
    let a_bounds = get_bounds_flat(a_coords);
    if a_bounds.is_empty() { return vec![]; }
    let a_xmin = a_bounds[0];
    let a_ymin = a_bounds[1];
    let a_w = a_bounds[2];
    let a_h = a_bounds[3];
    
    // Get bounds of B  
    let b_bounds = get_bounds_flat(b_coords);
    if b_bounds.is_empty() { return vec![]; }
    let b_xmin = b_bounds[0];
    let b_ymin = b_bounds[1];
    let b_w = b_bounds[2];
    let b_h = b_bounds[3];
    
    // Check if B fits
    if b_w > a_w || b_h > a_h { return vec![]; }
    
    // Reference point of B
    let b0x = if b_coords.len() >= 2 { b_coords[0] } else { return vec![]; };
    let b0y = if b_coords.len() >= 2 { b_coords[1] } else { return vec![]; };
    
    // NFP is where B's reference point can be placed
    vec![
        a_xmin - b_xmin + b0x,
        a_ymin - b_ymin + b0y,
        a_xmin + a_w - b_w - b_xmin + b0x,
        a_ymin - b_ymin + b0y,
        a_xmin + a_w - b_w - b_xmin + b0x,
        a_ymin + a_h - b_h - b_ymin + b0y,
        a_xmin - b_xmin + b0x,
        a_ymin + a_h - b_h - b_ymin + b0y,
    ]
}

/// Fast NFP for axis-aligned rectangles (outside case)
#[wasm_bindgen]
pub fn nfp_rect_outside(a_coords: &[f64], b_coords: &[f64]) -> Vec<f64> {
    let a_bounds = get_bounds_flat(a_coords);
    if a_bounds.is_empty() { return vec![]; }
    let a_xmin = a_bounds[0];
    let a_ymin = a_bounds[1];
    let a_w = a_bounds[2];
    let a_h = a_bounds[3];
    
    let b_bounds = get_bounds_flat(b_coords);
    if b_bounds.is_empty() { return vec![]; }
    let b_xmin = b_bounds[0];
    let b_ymin = b_bounds[1];
    let b_w = b_bounds[2];
    let b_h = b_bounds[3];
    
    let b0x = if b_coords.len() >= 2 { b_coords[0] } else { return vec![]; };
    let b0y = if b_coords.len() >= 2 { b_coords[1] } else { return vec![]; };
    
    // NFP is A enlarged by B's dimensions
    vec![
        a_xmin - b_w + b0x - b_xmin,
        a_ymin - b_h + b0y - b_ymin,
        a_xmin + a_w + b0x - b_xmin,
        a_ymin - b_h + b0y - b_ymin,
        a_xmin + a_w + b0x - b_xmin,
        a_ymin + a_h + b0y - b_ymin,
        a_xmin - b_w + b0x - b_xmin,
        a_ymin + a_h + b0y - b_ymin,
    ]
}
