#!/usr/bin/env node
/**
 * Comprehensive benchmark comparing i_overlay (Rust WASM) vs Clipper2 (js-angusj-clipper WASM)
 * Run with: node tools/bench-clipper-compare.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('=== i_overlay vs Clipper2: Boolean Operations Benchmark ===\n');

// =============================================
// Load i_overlay (Rust WASM)
// =============================================

console.log('Loading i_overlay (Rust WASM)...');
const rustInitStart = performance.now();
const { createRequire } = await import('module');
const require = createRequire(import.meta.url);
const rustWasm = require('../wasm-geometry/pkg/svgnest_wasm.js');
const { bench_ioverlay_union, bench_ioverlay_difference, bench_ioverlay_placement_loop, bench_ioverlay_nesting_sim, init_panic_hook } = rustWasm;
init_panic_hook();
const rustInitTime = performance.now() - rustInitStart;
console.log(`i_overlay init: ${rustInitTime.toFixed(2)}ms\n`);

// =============================================
// Load Clipper2 (js-angusj-clipper WASM)
// =============================================

console.log('Loading js-angusj-clipper (Clipper2 WASM)...');
import * as clipperWasm from 'js-angusj-clipper';

console.log('Initializing Clipper2 WASM...');
const clipperInitStart = performance.now();
const clipperInstance = await clipperWasm.loadNativeClipperLibInstanceAsync(
  clipperWasm.NativeClipperLibRequestedFormat.WasmWithAsmJsFallback
);
const clipperInitTime = performance.now() - clipperInitStart;
console.log(`Clipper2 init: ${clipperInitTime.toFixed(2)}ms\n`);

// =============================================
// Test data generation (matching Rust code)
// =============================================

const CLIPPER_SCALE = 1000000;

function generatePolygon(n, radius, cx, cy) {
  const points = [];
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n;
    const r = radius * (0.8 + 0.4 * Math.sin(i * 3));
    points.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
  }
  return points;
}

function generateRectangle(w, h, x = 0, y = 0) {
  return [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h }
  ];
}

// Seeded RNG matching Rust implementation
class SimpleRng {
  constructor(seed) { this.state = BigInt(seed); }
  next() {
    this.state = (this.state * 1103515245n + 12345n) & 0xFFFFFFFFn;
    return Number((this.state >> 16n) & 0x7FFFn) / 32767;
  }
}

function generateNfpShapes(count, avgVertices, seed) {
  const rng = new SimpleRng(seed);
  const shapes = [];
  for (let i = 0; i < count; i++) {
    let vertices = avgVertices + Math.floor(rng.next() * 10) - 5;
    vertices = Math.max(4, vertices);
    const radius = 30 + rng.next() * 70;
    const cx = rng.next() * 200;
    const cy = rng.next() * 200;
    shapes.push(generatePolygon(vertices, radius, cx, cy));
  }
  return shapes;
}

function scaleUp(poly) {
  return poly.map(p => ({ x: Math.round(p.x * CLIPPER_SCALE), y: Math.round(p.y * CLIPPER_SCALE) }));
}

// =============================================
// Clipper2 benchmarks
// =============================================

function benchClipper2Union(numPolygons, vertices, iterations) {
  const polygons = generateNfpShapes(numPolygons, vertices, 42).map(scaleUp);
  const times = [];
  
  for (let iter = 0; iter < iterations; iter++) {
    const start = performance.now();
    
    clipperInstance.clipToPaths({
      clipType: clipperWasm.ClipType.Union,
      subjectInputs: polygons.map(p => ({ data: p, closed: true })),
      subjectFillType: clipperWasm.PolyFillType.NonZero
    });
    
    times.push(performance.now() - start);
  }
  return times;
}

function benchClipper2Difference(numClips, vertices, iterations) {
  const bin = scaleUp(generateRectangle(300, 300, 0, 0));
  const clips = generateNfpShapes(numClips, vertices, 42).map(scaleUp);
  const times = [];
  
  for (let iter = 0; iter < iterations; iter++) {
    const start = performance.now();
    
    // Union clips
    const unionResult = clipperInstance.clipToPaths({
      clipType: clipperWasm.ClipType.Union,
      subjectInputs: clips.map(p => ({ data: p, closed: true })),
      subjectFillType: clipperWasm.PolyFillType.NonZero
    });
    
    // Difference
    clipperInstance.clipToPaths({
      clipType: clipperWasm.ClipType.Difference,
      subjectInputs: [{ data: bin, closed: true }],
      clipInputs: unionResult.map(p => ({ data: p })),
      subjectFillType: clipperWasm.PolyFillType.NonZero
    });
    
    times.push(performance.now() - start);
  }
  return times;
}

function benchClipper2PlacementLoop(numNfps, vertices, iterations) {
  const binNfp = scaleUp(generatePolygon(8, 200, 150, 150));
  const partNfps = generateNfpShapes(numNfps, vertices, 42).map(scaleUp);
  const times = [];
  
  for (let iter = 0; iter < iterations; iter++) {
    const start = performance.now();
    
    // Union
    const unionResult = clipperInstance.clipToPaths({
      clipType: clipperWasm.ClipType.Union,
      subjectInputs: partNfps.map(p => ({ data: p, closed: true })),
      subjectFillType: clipperWasm.PolyFillType.NonZero
    });
    
    // Difference
    clipperInstance.clipToPaths({
      clipType: clipperWasm.ClipType.Difference,
      subjectInputs: [{ data: binNfp, closed: true }],
      clipInputs: unionResult.map(p => ({ data: p })),
      subjectFillType: clipperWasm.PolyFillType.NonZero
    });
    
    times.push(performance.now() - start);
  }
  return times;
}

function benchClipper2NestingSim(numParts, iterations) {
  const bin = scaleUp(generateRectangle(300, 340, 0, 0));
  const allNfps = generateNfpShapes(numParts, 15, 42).map(scaleUp);
  const times = [];
  
  for (let iter = 0; iter < iterations; iter++) {
    const start = performance.now();
    
    for (let placed = 1; placed <= Math.min(numParts, 50); placed++) {
      const partNfps = allNfps.slice(0, placed);
      
      // Union
      const unionResult = clipperInstance.clipToPaths({
        clipType: clipperWasm.ClipType.Union,
        subjectInputs: partNfps.map(p => ({ data: p, closed: true })),
        subjectFillType: clipperWasm.PolyFillType.NonZero
      });
      
      // Difference
      if (unionResult.length > 0) {
        clipperInstance.clipToPaths({
          clipType: clipperWasm.ClipType.Difference,
          subjectInputs: [{ data: bin, closed: true }],
          clipInputs: unionResult.map(p => ({ data: p })),
          subjectFillType: clipperWasm.PolyFillType.NonZero
        });
      }
    }
    
    times.push(performance.now() - start);
  }
  return times;
}

// =============================================
// Statistics
// =============================================

function stats(times) {
  const sorted = [...times].sort((a, b) => a - b);
  const sum = times.reduce((a, b) => a + b, 0);
  return {
    cold: times[0],
    warm: times.length > 1 ? times.slice(1).reduce((a, b) => a + b, 0) / (times.length - 1) : times[0],
    median: sorted[Math.floor(sorted.length / 2)],
    min: sorted[0],
    max: sorted[sorted.length - 1]
  };
}

function formatNum(n) {
  return n.toFixed(2).padStart(8);
}

// =============================================
// Run benchmarks
// =============================================

const ITERATIONS = 200;
const NESTING_ITERATIONS = 20;

console.log('Running benchmarks...\n');
console.log(`Iterations: ${ITERATIONS} (nesting sim: ${NESTING_ITERATIONS})\n`);

const benchmarks = [
  { 
    name: 'Union (10 polys, 20 verts)', 
    rust: () => Array.from(bench_ioverlay_union(10, 20, ITERATIONS)), 
    clipper: () => benchClipper2Union(10, 20, ITERATIONS) 
  },
  { 
    name: 'Union (50 polys, 30 verts)', 
    rust: () => Array.from(bench_ioverlay_union(50, 30, ITERATIONS)), 
    clipper: () => benchClipper2Union(50, 30, ITERATIONS) 
  },
  { 
    name: 'Difference (20 clips)', 
    rust: () => Array.from(bench_ioverlay_difference(20, 25, ITERATIONS)), 
    clipper: () => benchClipper2Difference(20, 25, ITERATIONS) 
  },
  { 
    name: 'Placement Loop (30 NFPs)', 
    rust: () => Array.from(bench_ioverlay_placement_loop(30, 20, ITERATIONS)), 
    clipper: () => benchClipper2PlacementLoop(30, 20, ITERATIONS) 
  },
  { 
    name: 'Nesting Sim (100 parts)', 
    rust: () => Array.from(bench_ioverlay_nesting_sim(100, NESTING_ITERATIONS)), 
    clipper: () => benchClipper2NestingSim(100, NESTING_ITERATIONS) 
  }
];

const results = [];

for (const bench of benchmarks) {
  console.log(`Running: ${bench.name}...`);
  
  // Run i_overlay first
  const rustTimes = bench.rust();
  const rustStats = stats(rustTimes);
  
  // Run Clipper2
  const clipperTimes = bench.clipper();
  const clipperStats = stats(clipperTimes);
  
  const ratio = rustStats.warm / clipperStats.warm;
  
  results.push({
    name: bench.name,
    rustCold: rustStats.cold,
    rustWarm: rustStats.warm,
    rustMedian: rustStats.median,
    clipperCold: clipperStats.cold,
    clipperWarm: clipperStats.warm,
    clipperMedian: clipperStats.median,
    ratio
  });
  
  console.log(`  i_overlay: cold=${formatNum(rustStats.cold)}ms, warm=${formatNum(rustStats.warm)}ms, median=${formatNum(rustStats.median)}ms`);
  console.log(`  Clipper2:  cold=${formatNum(clipperStats.cold)}ms, warm=${formatNum(clipperStats.warm)}ms, median=${formatNum(clipperStats.median)}ms`);
  console.log(`  Ratio: ${ratio.toFixed(2)}x (${ratio > 1 ? 'i_overlay slower' : 'i_overlay faster'})`);
  console.log();
}

// =============================================
// Summary table
// =============================================

console.log('\n=== SUMMARY ===' );
console.log('\nInit times:');
console.log(`  i_overlay: ${rustInitTime.toFixed(2)}ms`);
console.log(`  Clipper2:  ${clipperInitTime.toFixed(2)}ms`);

console.log('\nWarm performance comparison (lower is better):');
console.log('┌─────────────────────────────────┬────────────┬────────────┬─────────────┐');
console.log('│ Benchmark                       │ i_overlay  │ Clipper2   │ Ratio       │');
console.log('├─────────────────────────────────┼────────────┼────────────┼─────────────┤');

for (const r of results) {
  const name = r.name.padEnd(31);
  const rust = formatNum(r.rustWarm) + 'ms';
  const clip = formatNum(r.clipperWarm) + 'ms';
  const ratio = r.ratio > 1 
    ? `${r.ratio.toFixed(1)}x slower`.padEnd(11)
    : `${(1/r.ratio).toFixed(1)}x faster`.padEnd(11);
  console.log(`│ ${name} │ ${rust} │ ${clip} │ ${ratio} │`);
}

console.log('└─────────────────────────────────┴────────────┴────────────┴─────────────┘');

console.log('\nKey findings:');
const avgRatio = results.reduce((a, r) => a + r.ratio, 0) / results.length;
console.log(`  Average ratio: ${avgRatio.toFixed(2)}x`);
if (avgRatio > 1) {
  console.log(`  i_overlay is on average ${avgRatio.toFixed(1)}x SLOWER than Clipper2 for boolean ops`);
} else {
  console.log(`  i_overlay is on average ${(1/avgRatio).toFixed(1)}x FASTER than Clipper2 for boolean ops`);
}

console.log('\nConclusion:');
console.log('  - Clipper2 uses integer arithmetic (scaled coordinates)');
console.log('  - i_overlay uses floating-point arithmetic');
console.log('  - Integer operations are generally faster for polygon clipping');
