//! Genetic algorithm for optimizing part order and rotation

use crate::geometry::*;
use crate::nfp::NfpCache;
use crate::placement::place_parts;
use crate::{NestConfig, NestResult, Polygon};
use rand::prelude::*;
use wasm_bindgen::prelude::*;
use serde::{Deserialize, Serialize};

/// Individual in the genetic algorithm population
#[derive(Clone, Debug)]
pub struct Individual {
    pub order: Vec<usize>,
    pub rotations: Vec<f64>,
    pub fitness: Option<f64>,
}

impl Individual {
    pub fn new(order: Vec<usize>, rotations: Vec<f64>) -> Self {
        Self {
            order,
            rotations,
            fitness: None,
        }
    }
}

/// Genetic algorithm state
pub struct GeneticAlgorithm {
    pub population: Vec<Individual>,
    pub config: NestConfig,
    pub angle_list: Vec<f64>,
    pub bin_bounds: Option<(f64, f64, f64, f64)>,
    pub parts: Vec<Polygon>,
    pub bin: Polygon,
    pub nfp_cache: NfpCache,
}

impl GeneticAlgorithm {
    pub fn new(
        parts: Vec<Polygon>,
        bin: Polygon,
        config: NestConfig,
        nfp_cache: NfpCache,
    ) -> Self {
        let bin_bounds = get_bounds(&bin.points);
        
        // Pre-compute angle list
        let num_rotations = config.rotations.max(1) as usize;
        let angle_list: Vec<f64> = (0..num_rotations)
            .map(|i| i as f64 * 360.0 / num_rotations as f64)
            .collect();
        
        let mut ga = Self {
            population: vec![],
            config,
            angle_list,
            bin_bounds,
            parts,
            bin,
            nfp_cache,
        };
        
        // Create initial population
        let n = ga.parts.len();
        let initial_order: Vec<usize> = (0..n).collect();
        let initial_rotations: Vec<f64> = (0..n)
            .map(|i| ga.random_angle(i))
            .collect();
        
        ga.population.push(Individual::new(initial_order.clone(), initial_rotations));
        
        while ga.population.len() < ga.config.population_size as usize {
            let mutant = ga.mutate(&ga.population[0]);
            ga.population.push(mutant);
        }
        
        ga
    }
    
    /// Random angle that fits in bin
    pub fn random_angle(&self, part_idx: usize) -> f64 {
        let mut rng = thread_rng();
        let mut angles = self.angle_list.clone();
        angles.shuffle(&mut rng);
        
        let Some((_, _, bin_w, bin_h)) = self.bin_bounds else {
            return 0.0;
        };
        
        let part = &self.parts[part_idx];
        
        for angle in angles {
            let rotated = rotate_polygon(&part.points, angle);
            if let Some((_, _, w, h)) = get_bounds(&rotated) {
                if w < bin_w && h < bin_h {
                    return angle;
                }
            }
        }
        
        0.0
    }
    
    /// Mutate an individual
    pub fn mutate(&self, individual: &Individual) -> Individual {
        let mut rng = thread_rng();
        let mut order = individual.order.clone();
        let mut rotations = individual.rotations.clone();
        let threshold = 0.01 * self.config.mutation_rate as f64;
        
        for i in 0..order.len() {
            // Swap with next
            if rng.gen::<f64>() < threshold && i + 1 < order.len() {
                order.swap(i, i + 1);
                rotations.swap(i, i + 1);
            }
            
            // Random rotation
            if rng.gen::<f64>() < threshold {
                rotations[i] = self.random_angle(order[i]);
            }
        }
        
        Individual::new(order, rotations)
    }
    
    /// Crossover two individuals
    pub fn mate(&self, male: &Individual, female: &Individual) -> (Individual, Individual) {
        let mut rng = thread_rng();
        let len = male.order.len();
        let cutpoint = ((rng.gen::<f64>() * 0.8 + 0.1) * (len - 1) as f64).round() as usize;
        
        let mut gene1 = male.order[..cutpoint].to_vec();
        let mut rot1 = male.rotations[..cutpoint].to_vec();
        let gene1_set: std::collections::HashSet<_> = gene1.iter().cloned().collect();
        
        let mut gene2 = female.order[..cutpoint].to_vec();
        let mut rot2 = female.rotations[..cutpoint].to_vec();
        let gene2_set: std::collections::HashSet<_> = gene2.iter().cloned().collect();
        
        // Add remaining from female to gene1
        for (i, &idx) in female.order.iter().enumerate() {
            if !gene1_set.contains(&idx) {
                gene1.push(idx);
                rot1.push(female.rotations[i]);
            }
        }
        
        // Add remaining from male to gene2
        for (i, &idx) in male.order.iter().enumerate() {
            if !gene2_set.contains(&idx) {
                gene2.push(idx);
                rot2.push(male.rotations[i]);
            }
        }
        
        (
            Individual::new(gene1, rot1),
            Individual::new(gene2, rot2),
        )
    }
    
    /// Evaluate fitness of an individual (standalone function to avoid borrow issues)
    pub fn evaluate_individual(&self, individual: &Individual) -> NestResult {
        // Reorder parts according to individual
        let ordered_parts: Vec<Polygon> = individual.order
            .iter()
            .map(|&i| self.parts[i].clone())
            .collect();
        
        place_parts(&self.bin, &ordered_parts, &individual.rotations, &self.nfp_cache)
    }
    
    /// Evaluate all individuals that need evaluation
    pub fn evaluate_population(&mut self) {
        // Clone what we need for evaluation
        let bin = self.bin.clone();
        let parts = self.parts.clone();
        let nfp_cache = self.nfp_cache.clone();
        
        for ind in &mut self.population {
            if ind.fitness.is_none() {
                let ordered_parts: Vec<Polygon> = ind.order
                    .iter()
                    .map(|&i| parts[i].clone())
                    .collect();
                let result = place_parts(&bin, &ordered_parts, &ind.rotations, &nfp_cache);
                ind.fitness = Some(result.fitness);
            }
        }
    }
    
    /// Run one generation
    pub fn generation(&mut self) {
        // Sort by fitness (lower is better)
        self.population.sort_by(|a, b| {
            a.fitness.unwrap_or(f64::MAX)
                .partial_cmp(&b.fitness.unwrap_or(f64::MAX))
                .unwrap_or(std::cmp::Ordering::Equal)
        });
        
        let pop_size = self.population.len();
        let mut new_pop = vec![self.population[0].clone()]; // Elitism
        
        let mut rng = thread_rng();
        
        while new_pop.len() < pop_size {
            let male = self.select_weighted(&mut rng, None);
            let female = self.select_weighted(&mut rng, Some(male));
            
            let (child1, child2) = self.mate(
                &self.population[male],
                &self.population[female],
            );
            
            new_pop.push(self.mutate(&child1));
            if new_pop.len() < pop_size {
                new_pop.push(self.mutate(&child2));
            }
        }
        
        self.population = new_pop;
    }
    
    /// Weighted selection favoring fitter individuals
    fn select_weighted(&self, rng: &mut ThreadRng, exclude: Option<usize>) -> usize {
        let len = self.population.len();
        let rand: f64 = rng.gen();
        
        let mut lower = 0.0;
        let weight = 1.0 / len as f64;
        let mut upper = weight;
        
        for i in 0..len {
            if Some(i) == exclude {
                continue;
            }
            if rand > lower && rand < upper {
                return i;
            }
            lower = upper;
            upper += 2.0 * weight * ((len - i) as f64 / len as f64);
        }
        
        0
    }
    
    /// Get best result
    pub fn get_best_result(&self) -> Option<NestResult> {
        self.population.iter()
            .min_by(|a, b| {
                a.fitness.unwrap_or(f64::MAX)
                    .partial_cmp(&b.fitness.unwrap_or(f64::MAX))
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
            .map(|ind| self.evaluate_individual(ind))
    }
}

// WASM exports

#[derive(Serialize, Deserialize)]
pub struct NestInput {
    pub bin: Polygon,
    pub parts: Vec<Polygon>,
    pub config: NestConfig,
}

/// Main entry point for nesting - single shot
#[wasm_bindgen]
pub fn nest(input: JsValue) -> Result<JsValue, JsValue> {
    let input: NestInput = serde_wasm_bindgen::from_value(input)
        .map_err(|e| JsValue::from_str(&format!("Failed to parse input: {}", e)))?;
    
    let rotations: Vec<f64> = (0..input.config.rotations.max(1))
        .map(|i| i as f64 * 360.0 / input.config.rotations.max(1) as f64)
        .collect();
    
    // Build NFP cache
    let nfp_cache = crate::nfp::build_nfp_cache(
        &input.bin,
        &input.parts,
        &rotations,
        input.config.explore_concave,
    );
    
    // Create GA
    let mut ga = GeneticAlgorithm::new(
        input.parts,
        input.bin,
        input.config.clone(),
        nfp_cache,
    );
    
    // Evaluate initial population
    ga.evaluate_population();
    
    // Run one generation
    ga.generation();
    ga.evaluate_population();
    
    // Get best result
    let result = ga.get_best_result()
        .ok_or_else(|| JsValue::from_str("No result"))?;
    
    serde_wasm_bindgen::to_value(&result)
        .map_err(|e| JsValue::from_str(&format!("Failed to serialize result: {}", e)))
}

/// Stateful nester that can be used across multiple calls
#[wasm_bindgen]
pub struct Nester {
    ga: Option<GeneticAlgorithm>,
    best_result: Option<NestResult>,
}

#[wasm_bindgen]
impl Nester {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            ga: None,
            best_result: None,
        }
    }
    
    /// Initialize with bin and parts
    pub fn init(&mut self, input: JsValue) -> Result<(), JsValue> {
        let input: NestInput = serde_wasm_bindgen::from_value(input)
            .map_err(|e| JsValue::from_str(&format!("Failed to parse input: {}", e)))?;
        
        let rotations: Vec<f64> = (0..input.config.rotations.max(1))
            .map(|i| i as f64 * 360.0 / input.config.rotations.max(1) as f64)
            .collect();
        
        // Build NFP cache
        let nfp_cache = crate::nfp::build_nfp_cache(
            &input.bin,
            &input.parts,
            &rotations,
            input.config.explore_concave,
        );
        
        // Create GA
        let mut ga = GeneticAlgorithm::new(
            input.parts,
            input.bin,
            input.config,
            nfp_cache,
        );
        
        // Evaluate initial population
        ga.evaluate_population();
        
        self.ga = Some(ga);
        self.best_result = None;
        
        Ok(())
    }
    
    /// Run one generation and return the best result
    pub fn step(&mut self) -> Result<JsValue, JsValue> {
        let ga = self.ga.as_mut()
            .ok_or_else(|| JsValue::from_str("Nester not initialized"))?;
        
        ga.generation();
        ga.evaluate_population();
        
        // Get best result
        let result = ga.get_best_result()
            .ok_or_else(|| JsValue::from_str("No result"))?;
        
        // Track best overall
        let is_better = match &self.best_result {
            None => true,
            Some(br) => result.fitness < br.fitness,
        };
        
        if is_better {
            self.best_result = Some(result.clone());
        }
        
        serde_wasm_bindgen::to_value(&result)
            .map_err(|e| JsValue::from_str(&format!("Failed to serialize result: {}", e)))
    }
    
    /// Get the best result found so far
    pub fn get_best(&self) -> Result<JsValue, JsValue> {
        let result = self.best_result.as_ref()
            .ok_or_else(|| JsValue::from_str("No result yet"))?;
        
        serde_wasm_bindgen::to_value(result)
            .map_err(|e| JsValue::from_str(&format!("Failed to serialize result: {}", e)))
    }
}
