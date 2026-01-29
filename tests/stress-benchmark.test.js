/**
 * Stress Test Benchmark
 * 
 * Tests stress.svg with JS workers.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import SvgNest, { initClipper } from '../src/index.ts';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readSvg(name) {
    return fs.readFileSync(path.join(__dirname, name), 'utf8');
}

beforeAll(async () => {
    await initClipper();
});

describe('Stress Benchmark', () => {
    it('should benchmark JS workers on stress.svg', async () => {
        console.log('\n=== JS Workers Benchmark ===');
        console.log('(142 parts, 4 rotations)');
        
        const svg = readSvg('stress.svg');
        const nest = new SvgNest();
        const root = nest.parseSvg(svg);
        nest.setBin(root.querySelector('#bin'));
        
        const workerUrl = path.resolve(__dirname, '../dist/worker.js');
        nest.config({
            spacing: 0,
            curveTolerance: 0.3,
            rotations: 4,
            populationSize: 10,
            mutationRate: 10,
            useHoles: false,
            exploreConcave: false,
            workerUrl,
            useWasm: false
        });

        const startTime = performance.now();
        let firstResultTime = null;
        let iterations = 0;
        
        const result = await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                nest.stop();
                reject(new Error('Timeout after 60s'));
            }, 60000);
            
            nest.start(
                (progress) => {
                    // Progress callback
                },
                (svgList, efficiency, placedParts, totalParts) => {
                    iterations++;
                    if (svgList && !firstResultTime) {
                        firstResultTime = performance.now();
                    }
                    if (svgList && placedParts === totalParts) {
                        clearTimeout(timeout);
                        nest.stop();
                        resolve({ svgList, placedParts, totalParts, efficiency });
                    }
                }
            );
        });

        const endTime = performance.now();
        const totalTime = endTime - startTime;
        const timeToFirstResult = firstResultTime ? firstResultTime - startTime : null;
        
        console.log(`  Placed: ${result.placedParts}/${result.totalParts}`);
        console.log(`  Efficiency: ${(result.efficiency * 100).toFixed(2)}%`);
        console.log(`  Time to first result: ${timeToFirstResult?.toFixed(0)}ms`);
        console.log(`  Total time: ${totalTime.toFixed(0)}ms`);
        console.log(`  Iterations: ${iterations}`);
        
        expect(result.placedParts).toBe(142);
        expect(result.totalParts).toBe(142);
    }, 120000); // 2 minute timeout
});
