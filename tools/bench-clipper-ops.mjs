#!/usr/bin/env node
/**
 * Comprehensive clipper operation benchmark
 * Compares js-angusj-clipper (Clipper2 WASM) vs i_overlay (Rust WASM)
 * Tests cold vs warm performance
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Set up minimal DOM
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.document = dom.window.document;
global.DOMParser = dom.window.DOMParser;

console.log('=== Clipper Boolean Operations Benchmark ===\n');

// Generate test polygons of varying complexity
function generatePolygon(n, radius = 100, cx = 0, cy = 0) {
  const points = [];
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n;
    // Add some irregularity
    const r = radius * (0.8 + 0.4 * Math.sin(i * 3));
    points.push({ X: cx + r * Math.cos(angle), Y: cy + r * Math.sin(angle) });
  }
  return points;
}

function generateRectangle(w, h, x = 0, y = 0) {
  return [
    { X: x, Y: y },
    { X: x + w, Y: y },
    { X: x + w, Y: y + h },
    { X: x, Y: y + h }
  ];
}

// Generate realistic NFP-like polygons (complex shapes)
function generateNFPShapes(count, avgVertices = 20) {
  const shapes = [];
  for (let i = 0; i < count; i++) {
    const vertices = avgVertices + Math.floor(Math.random() * 10) - 5;
    const radius = 30 + Math.random() * 70;
    const cx = Math.random() * 200;
    const cy = Math.random() * 200;
    shapes.push(generatePolygon(vertices, radius, cx, cy));
  }
  return shapes;
}

// =============================================
// js-angusj-clipper (Clipper2 WASM) benchmarks
// =============================================

console.log('Loading js-angusj-clipper (Clipper2 WASM)...');
const clipperModule = await import('../src/util/clipper.ts');
const { initClipper, Clipper, ClipType, PolyFillType, scaleUpPath, scaleUpPaths, area, cleanPolygon } = clipperModule;

console.log('Initializing WASM...');
const initStart = performance.now();
await initClipper();
const initTime = performance.now() - initStart;
console.log(`WASM init time: ${initTime.toFixed(2)}ms\n`);

const CLIPPER_SCALE = 1000000;

function benchClipperUnion(polygons, iterations) {
  // Scale up polygons
  const scaled = polygons.map(p => {
    const clone = p.map(pt => ({ X: pt.X, Y: pt.Y }));
    scaleUpPath(clone, CLIPPER_SCALE);
    return clone;
  });
  
  const times = [];
  for (let iter = 0; iter < iterations; iter++) {
    const start = performance.now();
    
    const clipper = new Clipper();
    for (const poly of scaled) {
      clipper.addPath(poly, 'subject', true);
    }
    const result = clipper.execute(ClipType.Union, PolyFillType.NonZero);
    
    times.push(performance.now() - start);
  }
  return times;
}

function benchClipperDifference(subject, clips, iterations) {
  // Scale up
  const subjectScaled = subject.map(pt => ({ X: pt.X * CLIPPER_SCALE, Y: pt.Y * CLIPPER_SCALE }));
  const clipsScaled = clips.map(p => p.map(pt => ({ X: pt.X * CLIPPER_SCALE, Y: pt.Y * CLIPPER_SCALE })));
  
  const times = [];
  for (let iter = 0; iter < iterations; iter++) {
    const start = performance.now();
    
    const clipper = new Clipper();
    clipper.addPath(subjectScaled, 'subject', true);
    for (const clip of clipsScaled) {
      clipper.addPath(clip, 'clip', true);
    }
    const result = clipper.execute(ClipType.Difference, PolyFillType.NonZero);
    
    times.push(performance.now() - start);
  }
  return times;
}

// Simulate actual placement loop operations
function benchClipperPlacementLoop(binNfp, partNfps, iterations) {
  const binScaled = binNfp.map(pt => ({ X: pt.X * CLIPPER_SCALE, Y: pt.Y * CLIPPER_SCALE }));
  const partsScaled = partNfps.map(p => p.map(pt => ({ X: pt.X * CLIPPER_SCALE, Y: pt.Y * CLIPPER_SCALE })));
  
  const times = [];
  for (let iter = 0; iter < iterations; iter++) {
    const start = performance.now();
    
    // Step 1: Union all part NFPs
    const clipper1 = new Clipper();
    for (const poly of partsScaled) {
      clipper1.addPath(poly, 'subject', true);
    }
    const unionResult = clipper1.execute(ClipType.Union, PolyFillType.NonZero);
    
    if (!unionResult || unionResult.length === 0) {
      times.push(performance.now() - start);
      continue;
    }
    
    // Step 2: Difference with bin NFP
    const clipper2 = new Clipper();
    clipper2.addPath(binScaled, 'subject', true);
    for (const poly of unionResult) {
      clipper2.addPath(poly, 'clip', true);
    }
    const diffResult = clipper2.execute(ClipType.Difference, PolyFillType.NonZero);
    
    times.push(performance.now() - start);
  }
  return times;
}

// =============================================
// Run benchmarks
// =============================================

function stats(times) {
  const sorted = [...times].sort((a, b) => a - b);
  const sum = times.reduce((a, b) => a + b, 0);
  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    avg: sum / times.length,
    median: sorted[Math.floor(sorted.length / 2)],
    cold: times[0],
    warm: times.slice(1).reduce((a, b) => a + b, 0) / (times.length - 1)
  };
}

function printStats(name, times) {
  const s = stats(times);
  console.log(`${name}:`);
  console.log(`  Cold (1st run):  ${s.cold.toFixed(3)}ms`);
  console.log(`  Warm (avg):      ${s.warm.toFixed(3)}ms`);
  console.log(`  Min/Max:         ${s.min.toFixed(3)}ms / ${s.max.toFixed(3)}ms`);
  console.log(`  Median:          ${s.median.toFixed(3)}ms`);
}

const ITERATIONS = 100;

console.log('--- Test 1: Simple Union (10 polygons, 20 vertices each) ---');
const simplePolygons = generateNFPShapes(10, 20);
const unionTimes = benchClipperUnion(simplePolygons, ITERATIONS);
printStats('Clipper2 Union (10 polys)', unionTimes);
console.log();

console.log('--- Test 2: Complex Union (50 polygons, 30 vertices each) ---');
const complexPolygons = generateNFPShapes(50, 30);
const complexUnionTimes = benchClipperUnion(complexPolygons, ITERATIONS);
printStats('Clipper2 Union (50 polys)', complexUnionTimes);
console.log();

console.log('--- Test 3: Difference (bin - 20 NFPs) ---');
const bin = generateRectangle(300, 300);
const nfps = generateNFPShapes(20, 25);
const diffTimes = benchClipperDifference(bin, nfps, ITERATIONS);
printStats('Clipper2 Difference', diffTimes);
console.log();

console.log('--- Test 4: Simulated Placement Loop (Union + Difference) ---');
const binNfp = generatePolygon(8, 200, 150, 150);
const partNfps = generateNFPShapes(30, 20);
const placementTimes = benchClipperPlacementLoop(binNfp, partNfps, ITERATIONS);
printStats('Clipper2 Placement Loop', placementTimes);
console.log();

// =============================================
// Stress test: simulate actual nesting workload
// =============================================

console.log('--- Test 5: Realistic Nesting Simulation ---');
console.log('Simulating 5 placement iterations with increasing placed parts...');

function simulateNestingPlacement(numParts, numIterations) {
  const times = [];
  const bin = generateRectangle(300, 340);
  const allNfps = generateNFPShapes(numParts, 15);
  
  for (let iter = 0; iter < numIterations; iter++) {
    let totalTime = 0;
    
    // Simulate placing parts one by one
    for (let placed = 1; placed <= Math.min(numParts, 50); placed++) {
      const partNfps = allNfps.slice(0, placed);
      const start = performance.now();
      
      // Union + Difference
      const binScaled = bin.map(pt => ({ X: pt.X * CLIPPER_SCALE, Y: pt.Y * CLIPPER_SCALE }));
      const partsScaled = partNfps.map(p => p.map(pt => ({ X: pt.X * CLIPPER_SCALE, Y: pt.Y * CLIPPER_SCALE })));
      
      const clipper1 = new Clipper();
      for (const poly of partsScaled) {
        clipper1.addPath(poly, 'subject', true);
      }
      const unionResult = clipper1.execute(ClipType.Union, PolyFillType.NonZero);
      
      if (unionResult && unionResult.length > 0) {
        const clipper2 = new Clipper();
        clipper2.addPath(binScaled, 'subject', true);
        for (const poly of unionResult) {
          clipper2.addPath(poly, 'clip', true);
        }
        clipper2.execute(ClipType.Difference, PolyFillType.NonZero);
      }
      
      totalTime += performance.now() - start;
    }
    
    times.push(totalTime);
  }
  
  return times;
}

const nestingTimes = simulateNestingPlacement(100, 10);
printStats('Full Placement Sim (100 parts)', nestingTimes);
console.log();

// =============================================
// Summary
// =============================================

console.log('=== SUMMARY ===');
console.log(`Clipper2 WASM init time: ${initTime.toFixed(2)}ms`);
console.log();
console.log('Per-operation timings (warm, median):');
console.log(`  Union (10 polys):       ${stats(unionTimes).median.toFixed(3)}ms`);
console.log(`  Union (50 polys):       ${stats(complexUnionTimes).median.toFixed(3)}ms`);
console.log(`  Difference (20 clips):  ${stats(diffTimes).median.toFixed(3)}ms`);
console.log(`  Placement loop:         ${stats(placementTimes).median.toFixed(3)}ms`);
console.log();
console.log(`Full nesting sim (median): ${stats(nestingTimes).median.toFixed(1)}ms for 50 placements`);
console.log();
console.log('Notes:');
console.log('- js-angusj-clipper uses integer coordinates (scaled by 1e6)');
console.log('- i_overlay uses floating-point coordinates');
console.log('- Integer arithmetic is typically faster for boolean ops');
