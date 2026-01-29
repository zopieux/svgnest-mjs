/**
 * Stress Test Benchmark
 * 
 * Tests stress.svg with JS workers (WASM workers are browser-only).
 */

import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';
import { readFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Dynamic import to avoid bundler issues
async function loadSvgNest() {
    // Use source files with tsx
    const { default: SvgNest, initClipper } = await import('../src/svgnest.ts');
    return { SvgNest, initClipper };
}

function readSvg(name) {
    return readFileSync(join(__dirname, '../tests', name), 'utf8');
}

async function runBenchmark(label) {
    console.log(`\n=== ${label} ===`);
    
    const { SvgNest, initClipper } = await loadSvgNest();
    await initClipper();
    
    const svg = readSvg('stress.svg');
    const nest = new SvgNest();
    const root = nest.parseSvg(svg);
    nest.setBin(root.querySelector('#bin'));
    
    const workerUrl = resolve(__dirname, '../dist/worker.js');
    nest.config({
        spacing: 0,
        curveTolerance: 0.3,
        rotations: 4,
        populationSize: 10,
        mutationRate: 10,
        useHoles: false,
        exploreConcave: false,
        workerUrl,
        useWasm: false  // WASM workers are browser-only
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
    
    return {
        label,
        placedParts: result.placedParts,
        totalParts: result.totalParts,
        efficiency: result.efficiency,
        timeToFirstResult,
        totalTime,
        iterations
    };
}

async function main() {
    console.log('Running stress.svg benchmark (JS Workers in Node.js)...');
    console.log('(142 parts, 4 rotations = 568 bin NFPs + up to 80,656 part-part NFPs)');
    console.log('\nNote: WASM workers require a browser environment.');
    
    const jsResult = await runBenchmark('JS Workers (Node.js)');
    
    console.log('\n=== Summary ===');
    console.log(`JS Workers: ${jsResult.totalTime.toFixed(0)}ms (${jsResult.iterations} iterations)`);
}

main().catch(console.error);
