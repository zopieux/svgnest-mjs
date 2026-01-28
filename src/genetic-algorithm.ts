import GeometryUtil from './util/geometry.js';
import { Polygon } from './types.js';

export interface Individual {
  placement: Polygon[];
  rotation: number[];
  fitness?: number;
}

// Cache for rotated polygon bounds
const rotationBoundsCache = new Map<string, { width: number; height: number }>();

function getCachedRotationBounds(part: Polygon, angle: number): { width: number; height: number } | null {
  const key = `${part.id}_${angle}`;
  let cached = rotationBoundsCache.get(key);
  if (!cached) {
    const rotatedPart = GeometryUtil.rotatePolygon(part, angle);
    if (rotatedPart.width !== undefined && rotatedPart.height !== undefined) {
      cached = { width: rotatedPart.width, height: rotatedPart.height };
      rotationBoundsCache.set(key, cached);
    }
  }
  return cached || null;
}

class GeneticAlgorithm {
  private config: { populationSize: number; mutationRate: number; rotations: number };
  private binBounds: { x: number; y: number; width: number; height: number } | null;
  private angleList: number[]; // Pre-computed angle list
  public population: Individual[];

  constructor(adam: Polygon[], bin: Polygon, config?: { populationSize: number; mutationRate: number; rotations: number }) {
    this.config = config || { populationSize: 10, mutationRate: 10, rotations: 4 };
    this.binBounds = GeometryUtil.getPolygonBounds(bin);

    // Pre-compute angle list
    this.angleList = [];
    const numRotations = Math.max(this.config.rotations, 1);
    for (let i = 0; i < numRotations; i++) {
      this.angleList.push(i * (360 / numRotations));
    }

    const angles: number[] = new Array(adam.length);
    for (let i = 0; i < adam.length; i++) {
      angles[i] = this.randomAngle(adam[i]);
    }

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
      const temp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = temp;
    }

    if (!this.binBounds) return 0;

    for (let i = 0; i < shuffled.length; i++) {
      const bounds = getCachedRotationBounds(part, shuffled[i]);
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
          const temp = placement[i];
          placement[i] = placement[j];
          placement[j] = temp;
          // Also swap rotations
          const tempRot = rotation[i];
          rotation[i] = rotation[j];
          rotation[j] = tempRot;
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

    const gene1 = male.placement.slice(0, cutpoint);
    const rot1 = male.rotation.slice(0, cutpoint);
    const gene1Ids = new Set<number>();
    for (let i = 0; i < cutpoint; i++) {
      gene1Ids.add(male.placement[i].id!);
    }

    const gene2 = female.placement.slice(0, cutpoint);
    const rot2 = female.rotation.slice(0, cutpoint);
    const gene2Ids = new Set<number>();
    for (let i = 0; i < cutpoint; i++) {
      gene2Ids.add(female.placement[i].id!);
    }

    // Add remaining from female to gene1
    for (let i = 0; i < len; i++) {
      const id = female.placement[i].id!;
      if (!gene1Ids.has(id)) {
        gene1.push(female.placement[i]);
        rot1.push(female.rotation[i]);
      }
    }

    // Add remaining from male to gene2
    for (let i = 0; i < len; i++) {
      const id = male.placement[i].id!;
      if (!gene2Ids.has(id)) {
        gene2.push(male.placement[i]);
        rot2.push(male.rotation[i]);
      }
    }

    return [{ placement: gene1, rotation: rot1 }, { placement: gene2, rotation: rot2 }];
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
