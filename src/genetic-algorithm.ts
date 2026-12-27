import GeometryUtil from './util/geometry.js';
import { Polygon } from './types.js';

export interface Individual {
  placement: Polygon[];
  rotation: number[];
  fitness?: number;
}

class GeneticAlgorithm {
  private config: { populationSize: number; mutationRate: number; rotations: number };
  private binBounds: { x: number; y: number; width: number; height: number } | null;
  private angleList: number[]; // Pre-computed angle list
  private rotationBoundsCache = new Map<string, { width: number; height: number }>();
  public population: Individual[];

  private getCachedRotationBounds(part: Polygon, angle: number): { width: number; height: number } | null {
    const key = `${part.id}_${angle}`;
    let cached = this.rotationBoundsCache.get(key);
    if (!cached) {
      const rotatedPart = GeometryUtil.rotatePolygon(part, angle);
      if (rotatedPart.width !== undefined && rotatedPart.height !== undefined) {
        cached = { width: rotatedPart.width, height: rotatedPart.height };
        this.rotationBoundsCache.set(key, cached);
      }
    }
    return cached || null;
  }

  constructor(adam: Polygon[], bin: Polygon, config?: { populationSize: number; mutationRate: number; rotations: number }) {
    this.config = config || { populationSize: 10, mutationRate: 10, rotations: 4 };
    this.binBounds = GeometryUtil.getPolygonBounds(bin);

    // Pre-compute angle list
    const numRotations = Math.max(this.config.rotations, 1);
    this.angleList = Array.from({ length: numRotations }, (_, i) => i * (360 / numRotations));
    const angles = adam.map(part => this.randomAngle(part));

    this.population = [{ placement: adam, rotation: angles }];

    while (this.population.length < this.config.populationSize) {
      const mutant = this.mutate(this.population[0]);
      this.population.push(mutant);
    }
  }

  // returns a random angle of insertion
  randomAngle(part: Polygon): number {
    // Shuffle a copy of the angle list
    const shuffled = this.angleList.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    if (!this.binBounds) return 0;

    for (let i = 0; i < shuffled.length; i++) {
      const bounds = this.getCachedRotationBounds(part, shuffled[i]);
      if (bounds && bounds.width < this.binBounds.width && bounds.height < this.binBounds.height) {
        return shuffled[i];
      }
    }

    return 0;
  }

  // returns a mutated individual with the given mutation rate
  mutate(individual: Individual): Individual {
    const placementLen = individual.placement.length;
    const placement = individual.placement.slice(0);
    const rotation = individual.rotation.slice(0);
    const mutationThreshold = 0.01 * this.config.mutationRate;

    for (let i = 0; i < placementLen; i++) {
      if (Math.random() < mutationThreshold) {
        // swap current part with next part
        const j = i + 1;
        if (j < placementLen) {
          [placement[i], placement[j]] = [placement[j], placement[i]];
          [rotation[i], rotation[j]] = [rotation[j], rotation[i]];
        }
      }

      if (Math.random() < mutationThreshold) {
        rotation[i] = this.randomAngle(placement[i]);
      }
    }

    return { placement, rotation };
  }

  // single point crossover
  mate(male: Individual, female: Individual): [Individual, Individual] {
    const len = male.placement.length;
    const cutpoint = Math.round(Math.min(Math.max(Math.random(), 0.1), 0.9) * (len - 1));

    const buildChild = (primary: Individual, secondary: Individual): Individual => {
      const gene = primary.placement.slice(0, cutpoint);
      const rot = primary.rotation.slice(0, cutpoint);
      const seen = new Set(gene.map(p => p.id!));
      for (let i = 0; i < len; i++) {
        const id = secondary.placement[i].id!;
        if (!seen.has(id)) {
          gene.push(secondary.placement[i]);
          rot.push(secondary.rotation[i]);
        }
      }
      return { placement: gene, rotation: rot };
    };

    return [buildChild(male, female), buildChild(female, male)];
  }

  generation(): void {
    // Individuals with higher fitness are more likely to be selected for mating
    this.population.sort((a, b) => (a.fitness || 0) - (b.fitness || 0));

    // fittest individual is preserved in the new generation (elitism)
    const popSize = this.population.length;
    const newpopulation: Individual[] = [this.population[0]];

    while (newpopulation.length < popSize) {
      const male = this.randomWeightedIndividual();
      const female = this.randomWeightedIndividual(male);

      const children = this.mate(male, female);

      newpopulation.push(this.mutate(children[0]));

      if (newpopulation.length < popSize) {
        newpopulation.push(this.mutate(children[1]));
      }
    }

    this.population = newpopulation;
  }

  // returns a random individual from the population, weighted to the front of the list
  randomWeightedIndividual(exclude?: Individual): Individual {
    const pop = exclude ? this.population.filter(p => p !== exclude) : this.population;
    const len = pop.length;
    const rand = Math.random();

    let lower = 0;
    const weight = 1 / len;
    let upper = weight;

    for (let i = 0; i < len; i++) {
      if (rand > lower && rand < upper) {
        return pop[i];
      }
      lower = upper;
      upper += 2 * weight * ((len - i) / len);
    }

    return pop[0];
  }
}

export default GeneticAlgorithm;
