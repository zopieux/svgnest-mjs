/**
 * NFP Calculation Benchmark
 * 
 * Compares JS-based NFP calculation vs WASM-based calculation.
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Import the WASM module directly for native Node.js testing
import init, { calculate_nfp_batch_wasm, init_panic_hook } from '../wasm-geometry/pkg/svgnest_wasm.js';

// Test polygons - note: WASM expects X/Y (uppercase) as per serde rename
const polygonA = [
    { X: 0, Y: 0 },
    { X: 100, Y: 0 },
    { X: 100, Y: 100 },
    { X: 0, Y: 100 }
];

const polygonB = [
    { X: 0, Y: 0 },
    { X: 50, Y: 0 },
    { X: 50, Y: 50 },
    { X: 0, Y: 50 }
];

// More complex polygon
const complexPolygon = [
    { X: 0, Y: 0 },
    { X: 30, Y: 10 },
    { X: 60, Y: 0 },
    { X: 70, Y: 30 },
    { X: 100, Y: 50 },
    { X: 70, Y: 70 },
    { X: 50, Y: 100 },
    { X: 30, Y: 70 },
    { X: 0, Y: 50 },
    { X: 10, Y: 30 }
];

async function runBenchmark() {
    console.log('Initializing WASM...');
    
    // Load the WASM file
    const wasmPath = join(__dirname, '../wasm-geometry/pkg/svgnest_wasm_bg.wasm');
    const wasmBuffer = readFileSync(wasmPath);
    await init(wasmBuffer);
    init_panic_hook();
    
    console.log('WASM initialized!\n');

    // Create test pairs
    const numPairs = 1000;
    const pairs = [];
    
    for (let i = 0; i < numPairs; i++) {
        pairs.push({
            a: i % 2 === 0 ? polygonA : complexPolygon,
            b: i % 3 === 0 ? polygonB : complexPolygon,
            inside: i % 10 === 0,
            key: `test_${i}`
        });
    }
    
    console.log(`Running benchmark with ${numPairs} NFP pairs...\n`);
    
    // Warm up
    console.log('Warming up...');
    calculate_nfp_batch_wasm(pairs.slice(0, 10), false);
    
    // Benchmark WASM
    const iterations = 5;
    const times = [];
    
    for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        const results = calculate_nfp_batch_wasm(pairs, false);
        const end = performance.now();
        times.push(end - start);
        console.log(`  Iteration ${i + 1}: ${(end - start).toFixed(2)}ms (${results.length} results)`);
    }
    
    const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
    const nfpsPerSecond = (numPairs / (avgTime / 1000)).toFixed(0);
    
    console.log(`\n=== Results ===`);
    console.log(`Average time: ${avgTime.toFixed(2)}ms`);
    console.log(`NFPs per second: ${nfpsPerSecond}`);
    console.log(`Time per NFP: ${(avgTime / numPairs).toFixed(3)}ms`);
}

runBenchmark().catch(console.error);
