//! Benchmarking functions for boolean operations

use wasm_bindgen::prelude::*;
use i_overlay::core::fill_rule::FillRule;
use i_overlay::core::overlay_rule::OverlayRule;
use i_overlay::float::single::SingleFloatOverlay;
use std::f64::consts::PI;

/// Generate a polygon with n vertices
fn generate_polygon(n: usize, radius: f64, cx: f64, cy: f64) -> Vec<[f64; 2]> {
    let mut points = Vec::with_capacity(n);
    for i in 0..n {
        let angle = (2.0 * PI * i as f64) / n as f64;
        let r = radius * (0.8 + 0.4 * (i as f64 * 3.0).sin());
        points.push([cx + r * angle.cos(), cy + r * angle.sin()]);
    }
    points
}

/// Generate a rectangle
fn generate_rectangle(w: f64, h: f64, x: f64, y: f64) -> Vec<[f64; 2]> {
    vec![
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
    ]
}

/// Simple pseudo-random for deterministic tests
struct SimpleRng {
    state: u64,
}

impl SimpleRng {
    fn new(seed: u64) -> Self {
        Self { state: seed }
    }
    
    fn next(&mut self) -> f64 {
        self.state = self.state.wrapping_mul(1103515245).wrapping_add(12345);
        ((self.state >> 16) & 0x7FFF) as f64 / 32767.0
    }
}

/// Generate NFP-like shapes
fn generate_nfp_shapes(count: usize, avg_vertices: usize, seed: u64) -> Vec<Vec<[f64; 2]>> {
    let mut rng = SimpleRng::new(seed);
    let mut shapes = Vec::with_capacity(count);
    for _ in 0..count {
        let vertices = avg_vertices + ((rng.next() * 10.0) as usize).saturating_sub(5);
        let vertices = vertices.max(4);
        let radius = 30.0 + rng.next() * 70.0;
        let cx = rng.next() * 200.0;
        let cy = rng.next() * 200.0;
        shapes.push(generate_polygon(vertices, radius, cx, cy));
    }
    shapes
}

#[cfg(target_arch = "wasm32")]
fn now() -> f64 {
    // Use js_sys::Date for Node.js compatibility
    js_sys::Date::now()
}

#[cfg(not(target_arch = "wasm32"))]
fn now() -> f64 {
    0.0
}

/// Benchmark union operation (iterative pairwise)
#[wasm_bindgen]
pub fn bench_ioverlay_union(num_polygons: usize, vertices: usize, iterations: usize) -> Vec<f64> {
    let polygons = generate_nfp_shapes(num_polygons, vertices, 42);
    let mut times = Vec::with_capacity(iterations);
    
    for _ in 0..iterations {
        let start = now();
        
        // Union all polygons iteratively using SingleFloatOverlay
        if polygons.len() >= 2 {
            let mut result = polygons[0].clone();
            for poly in polygons.iter().skip(1) {
                let union = result.overlay(
                    poly,
                    OverlayRule::Union,
                    FillRule::NonZero,
                );
                if !union.is_empty() && !union[0].is_empty() {
                    result = union[0][0].clone();
                }
            }
        }
        
        times.push(now() - start);
    }
    
    times
}

/// Benchmark difference operation
#[wasm_bindgen]
pub fn bench_ioverlay_difference(num_clips: usize, vertices: usize, iterations: usize) -> Vec<f64> {
    let bin = generate_rectangle(300.0, 300.0, 0.0, 0.0);
    let clips = generate_nfp_shapes(num_clips, vertices, 42);
    let mut times = Vec::with_capacity(iterations);
    
    for _ in 0..iterations {
        let start = now();
        
        // First union all clips iteratively
        let mut unioned = clips[0].clone();
        for clip in clips.iter().skip(1) {
            let union = unioned.overlay(
                clip,
                OverlayRule::Union,
                FillRule::NonZero,
            );
            if !union.is_empty() && !union[0].is_empty() {
                unioned = union[0][0].clone();
            }
        }
        
        // Then difference with bin
        let _diff = bin.overlay(
            &unioned,
            OverlayRule::Difference,
            FillRule::NonZero,
        );
        
        times.push(now() - start);
    }
    
    times
}

/// Benchmark full placement loop (union + difference)
#[wasm_bindgen]
pub fn bench_ioverlay_placement_loop(num_nfps: usize, vertices: usize, iterations: usize) -> Vec<f64> {
    let bin_nfp = generate_polygon(8, 200.0, 150.0, 150.0);
    let part_nfps = generate_nfp_shapes(num_nfps, vertices, 42);
    let mut times = Vec::with_capacity(iterations);
    
    for _ in 0..iterations {
        let start = now();
        
        // Union all part NFPs iteratively
        let mut unioned = part_nfps[0].clone();
        for nfp in part_nfps.iter().skip(1) {
            let union = unioned.overlay(
                nfp,
                OverlayRule::Union,
                FillRule::NonZero,
            );
            if !union.is_empty() && !union[0].is_empty() {
                unioned = union[0][0].clone();
            }
        }
        
        // Difference with bin NFP
        let _diff = bin_nfp.overlay(
            &unioned,
            OverlayRule::Difference,
            FillRule::NonZero,
        );
        
        times.push(now() - start);
    }
    
    times
}

/// Simulate full nesting placement
#[wasm_bindgen]
pub fn bench_ioverlay_nesting_sim(num_parts: usize, iterations: usize) -> Vec<f64> {
    let bin = generate_rectangle(300.0, 340.0, 0.0, 0.0);
    let all_nfps = generate_nfp_shapes(num_parts, 15, 42);
    let mut times = Vec::with_capacity(iterations);
    
    for _ in 0..iterations {
        let start = now();
        
        // Simulate placing parts one by one (up to 50)
        for placed in 1..=num_parts.min(50) {
            let part_nfps = &all_nfps[..placed];
            
            // Union all placed NFPs
            let mut unioned = part_nfps[0].clone();
            for nfp in part_nfps.iter().skip(1) {
                let union = unioned.overlay(
                    nfp,
                    OverlayRule::Union,
                    FillRule::NonZero,
                );
                if !union.is_empty() && !union[0].is_empty() {
                    unioned = union[0][0].clone();
                }
            }
            
            // Difference with bin
            let _diff = bin.overlay(
                &unioned,
                OverlayRule::Difference,
                FillRule::NonZero,
            );
        }
        
        times.push(now() - start);
    }
    
    times
}

/// Return all benchmark results at once
#[wasm_bindgen]
pub fn run_all_benchmarks() -> JsValue {
    use serde::Serialize;
    
    #[derive(Serialize)]
    struct BenchResults {
        union_10_20: Vec<f64>,
        union_50_30: Vec<f64>,
        difference_20: Vec<f64>,
        placement_loop: Vec<f64>,
        nesting_sim: Vec<f64>,
    }
    
    let results = BenchResults {
        union_10_20: bench_ioverlay_union(10, 20, 100),
        union_50_30: bench_ioverlay_union(50, 30, 100),
        difference_20: bench_ioverlay_difference(20, 25, 100),
        placement_loop: bench_ioverlay_placement_loop(30, 20, 100),
        nesting_sim: bench_ioverlay_nesting_sim(100, 10),
    };
    
    serde_wasm_bindgen::to_value(&results).unwrap()
}
