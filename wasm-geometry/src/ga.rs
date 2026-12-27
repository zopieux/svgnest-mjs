use wasm_bindgen::prelude::*;

#[derive(Clone)]
struct Individual {
    order: Vec<i32>,
    rot_idx: Vec<i32>,
    fitness: Option<f64>,
}

struct SplitMix64(u64);

impl SplitMix64 {
    fn new(lo: u32, hi: u32) -> Self {
        let seed = (lo as u64) | ((hi as u64) << 32);
        Self(if seed == 0 { 0x9e37_79b9_7f4a_7c15 } else { seed })
    }

    #[inline(always)]
    fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        z ^ (z >> 31)
    }

    #[inline(always)]
    fn next_f64(&mut self) -> f64 {
        ((self.next_u64() >> 11) as f64) * (1.0 / ((1u64 << 53) as f64))
    }

    #[inline(always)]
    fn gen_range(&mut self, upper: usize) -> usize {
        if upper <= 1 {
            0
        } else {
            (self.next_u64() % (upper as u64)) as usize
        }
    }
}

#[wasm_bindgen]
pub struct WasmGa {
    bin_w: f64,
    bin_h: f64,
    part_rot_wh: Vec<f64>,
    pop_size: usize,
    mutation_rate: f64,
    num_rot: usize,
    rng: SplitMix64,
    population: Vec<Individual>,
}

impl WasmGa {
    fn random_rot_idx(&mut self, part_id: i32) -> i32 {
        let mut shuffled: Vec<usize> = (0..self.num_rot).collect();
        for i in (1..shuffled.len()).rev() {
            let j = self.rng.gen_range(i + 1);
            shuffled.swap(i, j);
        }
        let base = (part_id as usize) * self.num_rot * 2;
        for r in shuffled {
            let w = self.part_rot_wh[base + r * 2];
            let h = self.part_rot_wh[base + r * 2 + 1];
            if w < self.bin_w && h < self.bin_h {
                return r as i32;
            }
        }
        0
    }

    fn mutate(&mut self, ind: &Individual) -> Individual {
        let len = ind.order.len();
        let mut order = ind.order.clone();
        let mut rot_idx = ind.rot_idx.clone();
        let threshold = 0.01 * self.mutation_rate;
        for i in 0..len {
            if self.rng.next_f64() < threshold && i + 1 < len {
                order.swap(i, i + 1);
                rot_idx.swap(i, i + 1);
            }
            if self.rng.next_f64() < threshold {
                rot_idx[i] = self.random_rot_idx(order[i]);
            }
        }
        Individual { order, rot_idx, fitness: None }
    }

    fn mate(&mut self, male: &Individual, female: &Individual) -> (Individual, Individual) {
        let len = male.order.len();
        if len <= 1 {
            return (
                Individual { order: male.order.clone(), rot_idx: male.rot_idx.clone(), fitness: None },
                Individual { order: female.order.clone(), rot_idx: female.rot_idx.clone(), fitness: None },
            );
        }
        let cut = (self.rng.next_f64().clamp(0.1, 0.9) * ((len - 1) as f64)).round() as usize;
        let max_id = male.order.iter().copied().max().unwrap_or(0) as usize + 1;
        let build_child = |primary: &Individual, secondary: &Individual| -> Individual {
            let mut order = primary.order[..cut].to_vec();
            let mut rot_idx = primary.rot_idx[..cut].to_vec();
            let mut seen = vec![false; max_id];
            for &id in &order {
                seen[id as usize] = true;
            }
            for i in 0..len {
                let id = secondary.order[i];
                if !seen[id as usize] {
                    seen[id as usize] = true;
                    order.push(id);
                    rot_idx.push(secondary.rot_idx[i]);
                }
            }
            Individual { order, rot_idx, fitness: None }
        };
        (build_child(male, female), build_child(female, male))
    }

    fn select_weighted(&mut self, exclude: Option<usize>) -> usize {
        let len = self.population.len();
        let eff_len = if exclude.is_some() && len > 1 { len - 1 } else { len };
        let rand = self.rng.next_f64();
        let mut lower = 0.0;
        let weight = 1.0 / (eff_len as f64);
        let mut upper = weight;
        let mut rank = 0usize;
        let mut first = 0usize;
        for i in 0..len {
            if exclude == Some(i) {
                continue;
            }
            if rank == 0 {
                first = i;
            }
            if rand > lower && rand < upper {
                return i;
            }
            lower = upper;
            upper += 2.0 * weight * (((eff_len - rank) as f64) / (eff_len as f64));
            rank += 1;
        }
        first
    }

    fn generation(&mut self) {
        self.population.sort_by(|a, b| {
            a.fitness.unwrap_or(0.0).total_cmp(&b.fitness.unwrap_or(0.0))
        });
        let mut next = Vec::with_capacity(self.pop_size);
        next.push(self.population[0].clone());
        while next.len() < self.pop_size {
            let m_idx = self.select_weighted(None);
            let f_idx = self.select_weighted(Some(m_idx));
            let male = self.population[m_idx].clone();
            let female = self.population[f_idx].clone();
            let (c1, c2) = self.mate(&male, &female);
            next.push(self.mutate(&c1));
            if next.len() < self.pop_size {
                next.push(self.mutate(&c2));
            }
        }
        self.population = next;
    }
}

#[wasm_bindgen]
impl WasmGa {
    #[wasm_bindgen(constructor)]
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        bin_w: f64,
        bin_h: f64,
        part_rot_wh: &[f64],
        adam_order: &[i32],
        pop_size: i32,
        mutation_rate: f64,
        num_rot: i32,
        seed_lo: u32,
        seed_hi: u32,
    ) -> Self {
        let mut ga = Self {
            bin_w,
            bin_h,
            part_rot_wh: part_rot_wh.to_vec(),
            pop_size: pop_size.max(2) as usize,
            mutation_rate,
            num_rot: num_rot.max(1) as usize,
            rng: SplitMix64::new(seed_lo, seed_hi),
            population: Vec::new(),
        };
        let adam_rot: Vec<i32> = adam_order.iter().map(|&id| ga.random_rot_idx(id)).collect();
        let adam = Individual {
            order: adam_order.to_vec(),
            rot_idx: adam_rot,
            fitness: None,
        };
        ga.population.push(adam.clone());
        while ga.population.len() < ga.pop_size {
            let mutant = ga.mutate(&adam);
            ga.population.push(mutant);
        }
        ga
    }

    /// Returns flat `[batch_count, n_parts, (pop_idx, order[0..n], rot_idx[0..n])*]`.
    pub fn next_batch(&mut self, first_only: bool) -> Vec<i32> {
        if !self.population.iter().any(|ind| ind.fitness.is_none()) {
            self.generation();
        }
        let mut idxs: Vec<usize> = self
            .population
            .iter()
            .enumerate()
            .filter_map(|(i, ind)| ind.fitness.is_none().then_some(i))
            .collect();
        if first_only && idxs.len() > 1 {
            idxs.truncate(1);
        }
        let n_parts = self.population.first().map(|p| p.order.len()).unwrap_or(0);
        let mut out = Vec::with_capacity(2 + idxs.len() * (1 + n_parts * 2));
        out.push(idxs.len() as i32);
        out.push(n_parts as i32);
        for idx in idxs {
            let ind = &self.population[idx];
            out.push(idx as i32);
            out.extend_from_slice(&ind.order);
            out.extend_from_slice(&ind.rot_idx);
        }
        out
    }

    pub fn set_fitness(&mut self, pop_idx: usize, fitness: f64) {
        if let Some(ind) = self.population.get_mut(pop_idx) {
            ind.fitness = Some(fitness);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ga_preserves_permutations_elitism_and_valid_rotations() {
        let wh = vec![
            10.0, 20.0, 20.0, 10.0, 10.0, 20.0, 20.0, 10.0,
            15.0, 15.0, 15.0, 15.0, 15.0, 15.0, 15.0, 15.0,
            5.0, 50.0, 50.0, 5.0, 5.0, 50.0, 50.0, 5.0,
        ];
        let mut ga = WasmGa::new(40.0, 100.0, &wh, &[0, 1, 2], 6, 20.0, 4, 42, 7);
        let b0 = ga.next_batch(true);
        assert_eq!(b0[0], 1);
        assert_eq!(b0[1], 3);
        ga.set_fitness(b0[2] as usize, 1.5);

        let b1 = ga.next_batch(false);
        assert_eq!(b1[0], 5);
        for k in 0..5 {
            let base = 2 + k * 7;
            let pop_idx = b1[base] as usize;
            let order = &b1[(base + 1)..(base + 4)];
            let rots = &b1[(base + 4)..(base + 7)];
            let mut sorted = order.to_vec();
            sorted.sort();
            assert_eq!(sorted, vec![0, 1, 2]);
            for (&id, &r) in order.iter().zip(rots.iter()) {
                assert!((0..4).contains(&r));
                if id == 2 {
                    // 50x5 does not fit bin_w=40, so only vertical rotations (0 or 2) are valid.
                    assert!(r == 0 || r == 2, "invalid rot {} for tall part", r);
                }
            }
            ga.set_fitness(pop_idx, 1.0 + k as f64 * 0.1);
        }

        // Next batch triggers generation() and preserves the fittest individual (fitness 1.0).
        let b2 = ga.next_batch(false);
        assert_eq!(b2[0], 5);
        assert_eq!(ga.population[0].fitness, Some(1.0));
    }
}
