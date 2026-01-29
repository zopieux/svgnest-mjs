use wasm_bindgen::prelude::*;
use serde::{Deserialize, Serialize};

mod geometry;
mod nfp;
mod placement;
mod genetic;
mod bench;

pub use geometry::*;
pub use nfp::*;
pub use placement::*;
pub use genetic::*;
pub use bench::*;

#[wasm_bindgen]
pub fn init_panic_hook() {
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();
}

// WASM exports for batch NFP calculation (used by parallel workers)

/// Calculate NFPs for a batch of polygon pairs
/// Input: Array of {a: Point[], b: Point[], inside: boolean, key: string}
/// Output: Array of {key: string, nfp: Point[][] | null}
#[wasm_bindgen]
pub fn calculate_nfp_batch_wasm(pairs_js: JsValue, explore_concave: bool) -> Result<JsValue, JsValue> {
    let pairs: Vec<nfp::NfpPair> = serde_wasm_bindgen::from_value(pairs_js)
        .map_err(|e| JsValue::from_str(&format!("Failed to parse pairs: {}", e)))?;
    
    let results = nfp::calculate_nfp_batch(&pairs, explore_concave);
    
    serde_wasm_bindgen::to_value(&results)
        .map_err(|e| JsValue::from_str(&format!("Failed to serialize results: {}", e)))
}

/// Calculate a single NFP pair
#[wasm_bindgen]
pub fn calculate_nfp_single_wasm(
    a_js: JsValue,
    b_js: JsValue,
    inside: bool,
    explore_concave: bool,
) -> Result<JsValue, JsValue> {
    let a: Vec<Point> = serde_wasm_bindgen::from_value(a_js)
        .map_err(|e| JsValue::from_str(&format!("Failed to parse polygon A: {}", e)))?;
    let b: Vec<Point> = serde_wasm_bindgen::from_value(b_js)
        .map_err(|e| JsValue::from_str(&format!("Failed to parse polygon B: {}", e)))?;
    
    let result = nfp::calculate_nfp(&a, &b, inside, explore_concave);
    
    serde_wasm_bindgen::to_value(&result)
        .map_err(|e| JsValue::from_str(&format!("Failed to serialize result: {}", e)))
}

/// Point type for JS interop
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Point {
    #[serde(rename = "X")]
    pub x: f64,
    #[serde(rename = "Y")]
    pub y: f64,
}

impl Point {
    pub fn new(x: f64, y: f64) -> Self {
        Self { x, y }
    }
}

/// Polygon with optional metadata
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Polygon {
    pub points: Vec<Point>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rotation: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<Polygon>>,
}

impl Polygon {
    pub fn new(points: Vec<Point>) -> Self {
        Self {
            points,
            id: None,
            source: None,
            rotation: None,
            children: None,
        }
    }
}

/// Placement result for a single part
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Placement {
    pub x: f64,
    pub y: f64,
    pub id: i32,
    pub rotation: f64,
}

/// Config for nesting
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct NestConfig {
    #[serde(default = "default_spacing")]
    pub spacing: f64,
    #[serde(default = "default_rotations")]
    pub rotations: i32,
    #[serde(default = "default_population_size")]
    pub population_size: i32,
    #[serde(default = "default_mutation_rate")]
    pub mutation_rate: i32,
    #[serde(default)]
    pub use_holes: bool,
    #[serde(default)]
    pub explore_concave: bool,
}

fn default_spacing() -> f64 { 0.0 }
fn default_rotations() -> i32 { 4 }
fn default_population_size() -> i32 { 10 }
fn default_mutation_rate() -> i32 { 10 }

impl Default for NestConfig {
    fn default() -> Self {
        Self {
            spacing: 0.0,
            rotations: 4,
            population_size: 10,
            mutation_rate: 10,
            use_holes: false,
            explore_concave: false,
        }
    }
}

/// Result of a nesting operation
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct NestResult {
    pub placements: Vec<Vec<Placement>>,
    pub fitness: f64,
    pub unplaced: Vec<i32>,
}
