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
