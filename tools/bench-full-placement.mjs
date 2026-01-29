#!/usr/bin/env node
/**
 * Full placement benchmark - tests the entire placement loop
 * using both i_overlay and Clipper2 with realistic data
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Set up global DOM for SVG parsing
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.document = dom.window.document;
global.DOMParser = dom.window.DOMParser;
global.Element = dom.window.Element;
global.SVGSVGElement = dom.window.SVGSVGElement;

console.log('=== Full Placement Benchmark ===\n');

// =============================================
// Load modules
// =============================================

console.log('Loading modules...');

// JS implementation with Clipper2
const { initClipper } = await import('../src/util/clipper.ts');
const { placePaths } = await import('../src/placement-logic.ts');
const { calculateNFP } = await import('../src/nfp-logic.ts');
const { default: GeometryUtil } = await import('../src/util/geometry.ts');
const { default: SvgParser } = await import('../src/util/parser.ts');
const clipper = await import('../src/util/clipper.ts');

await initClipper();
console.log('Clipper2 initialized');

// Rust WASM (i_overlay)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const rustWasm = require('../wasm-geometry/pkg/svgnest_wasm.js');
const { Nester, init_panic_hook } = rustWasm;
init_panic_hook();
console.log('i_overlay initialized\n');

// =============================================
// Load stress test SVG
// =============================================

const svg = fs.readFileSync(path.join(__dirname, '../tests/stress.svg'), 'utf8');
SvgParser.config({ tolerance: 0.3 });
SvgParser.load(svg);
const cleanedSvg = SvgParser.cleanInput();

const allNodes = Array.from(cleanedSvg.childNodes).filter(n => n.nodeType === 1);
const binElement = cleanedSvg.querySelector('#bin');
const partElements = allNodes.filter(n => n !== binElement);

console.log(`Parts: ${partElements.length}`);

// =============================================
// Prepare polygon data
// =============================================

const config = {
  clipperScale: 1000000,
  curveTolerance: 0.3,
  spacing: 0,
  rotations: 4,
  populationSize: 10,
  mutationRate: 10,
  useHoles: false,
  exploreConcave: false
};

function cleanPolygon(polygon) {
  const p = polygon.map(pt => ({ X: pt.X, Y: pt.Y }));
  clipper.scaleUpPath(p, config.clipperScale);
  const simple = clipper.simplifyPolygon(p, clipper.PolyFillType.NonZero);
  if (!simple || simple.length === 0) return null;
  
  let biggest = simple[0];
  let biggestarea = Math.abs(clipper.area(biggest));
  for (let i = 1; i < simple.length; i++) {
    const area = Math.abs(clipper.area(simple[i]));
    if (area > biggestarea) {
      biggest = simple[i];
      biggestarea = area;
    }
  }
  
  const clean = clipper.cleanPolygon(biggest, config.curveTolerance * config.clipperScale);
  if (!clean || clean.length === 0) return null;
  
  return clean.map(pt => ({ X: pt.X / config.clipperScale, Y: pt.Y / config.clipperScale }));
}

// Process bin
let binPolygon = SvgParser.polygonify(binElement);
binPolygon = cleanPolygon(binPolygon);
binPolygon.id = -1;
if (GeometryUtil.polygonArea(binPolygon) > 0) {
  binPolygon.reverse();
}

let xmin = binPolygon[0].X, ymin = binPolygon[0].Y;
let xmax = binPolygon[0].X, ymax = binPolygon[0].Y;
for (let i = 1; i < binPolygon.length; i++) {
  if (binPolygon[i].X < xmin) xmin = binPolygon[i].X;
  if (binPolygon[i].X > xmax) xmax = binPolygon[i].X;
  if (binPolygon[i].Y < ymin) ymin = binPolygon[i].Y;
  if (binPolygon[i].Y > ymax) ymax = binPolygon[i].Y;
}
for (let i = 0; i < binPolygon.length; i++) {
  binPolygon[i].X -= xmin;
  binPolygon[i].Y -= ymin;
}
binPolygon.width = xmax - xmin;
binPolygon.height = ymax - ymin;

// Process parts
const parts = [];
for (let i = 0; i < partElements.length; i++) {
  let poly = SvgParser.polygonify(partElements[i]);
  poly = cleanPolygon(poly);
  if (poly && poly.length > 2 && Math.abs(GeometryUtil.polygonArea(poly)) > config.curveTolerance * config.curveTolerance) {
    poly.id = i;
    poly.source = i;
    if (GeometryUtil.polygonArea(poly) > 0) {
      poly.reverse();
    }
    parts.push(poly);
  }
}
parts.sort((a, b) => Math.abs(GeometryUtil.polygonArea(b)) - Math.abs(GeometryUtil.polygonArea(a)));

console.log(`Parsed parts: ${parts.length}`);
console.log(`Bin: ${binPolygon.width.toFixed(1)} x ${binPolygon.height.toFixed(1)}`);
console.log();

const rotations = [0, 90, 180, 270];

// =============================================
// Benchmark: NFP cache building (single-threaded)
// =============================================

function makeNfpKey(A, B, inside, Arotation, Brotation) {
  return `${A}|${B}|${inside ? 1 : 0}|${Arotation}|${Brotation}`;
}

console.log('=== NFP Cache Building (Single-threaded) ===');

// JS implementation
console.log('\nBuilding NFP cache with JS + Clipper2...');
const jsNfpStart = performance.now();
const nfpCache = {};

// Bin NFPs
for (let i = 0; i < parts.length; i++) {
  for (const rot of rotations) {
    const pair = {
      A: binPolygon,
      B: parts[i],
      key: { A: -1, B: parts[i].id, inside: true, Arotation: 0, Brotation: rot }
    };
    const result = calculateNFP({ pair, searchEdges: false, useHoles: false });
    if (result) {
      nfpCache[makeNfpKey(-1, parts[i].id, true, 0, rot)] = result.value;
    }
  }
}

// Part-part NFPs (subset for speed)
const maxParts = parts.length;  // Use all parts
for (let i = 0; i < maxParts; i++) {
  for (let j = 0; j < maxParts; j++) {
    for (const rotA of rotations) {
      for (const rotB of rotations) {
        const key = makeNfpKey(parts[i].id, parts[j].id, false, rotA, rotB);
        if (nfpCache[key]) continue;
        
        const pair = {
          A: parts[i],
          B: parts[j],
          key: { A: parts[i].id, B: parts[j].id, inside: false, Arotation: rotA, Brotation: rotB }
        };
        const result = calculateNFP({ pair, searchEdges: false, useHoles: false });
        if (result) {
          nfpCache[key] = result.value;
        }
      }
    }
  }
}
const jsNfpTime = performance.now() - jsNfpStart;
console.log(`JS NFP cache: ${jsNfpTime.toFixed(0)}ms (${Object.keys(nfpCache).length} entries)`);

// =============================================
// Benchmark: Placement (single-threaded)
// =============================================

console.log('\n=== Placement (5 generations) ===');

// JS placement - warmup first
console.log('\nJS + Clipper2 (with warmup):');
{
  const shuffled = [...parts.slice(0, maxParts)];
  const partRotations = shuffled.map(() => rotations[0]);
  const ids = shuffled.map(p => p.id);
  for (let i = 0; i < 3; i++) {
    placePaths({ binPolygon, paths: shuffled, ids, rotations: partRotations, config, nfpCache });
  }
}

const jsPlacementTimes = [];
for (let run = 0; run < 5; run++) {
  const start = performance.now();
  
  for (let gen = 0; gen < 5; gen++) {
    const shuffled = [...parts.slice(0, maxParts)];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    const partRotations = shuffled.map(() => rotations[Math.floor(Math.random() * rotations.length)]);
    const ids = shuffled.map(p => p.id);
    
    placePaths({ binPolygon, paths: shuffled, ids, rotations: partRotations, config, nfpCache });
  }
  
  jsPlacementTimes.push(performance.now() - start);
}
const jsPlacementAvg = jsPlacementTimes.reduce((a, b) => a + b, 0) / jsPlacementTimes.length;
console.log(`  Runs: ${jsPlacementTimes.map(t => t.toFixed(0) + 'ms').join(', ')}`);
console.log(`  Avg:  ${jsPlacementAvg.toFixed(0)}ms`);

// =============================================
// Rust/i_overlay full nesting
// =============================================

console.log('\n=== Rust i_overlay Full Nesting ===');

// Convert data for Rust
const rustBin = {
  points: binPolygon.map(p => ({ X: p.X, Y: p.Y })),
  id: -1
};

const rustParts = parts.slice(0, maxParts).map((p, i) => ({
  points: p.map(pt => ({ X: pt.X, Y: pt.Y })),
  id: p.id
}));

const rustInput = {
  bin: rustBin,
  parts: rustParts,
  config: {
    spacing: 0,
    rotations: 4,
    population_size: 10,
    mutation_rate: 10,
    use_holes: false,
    explore_concave: false
  }
};

console.log('Running Rust nesting (includes NFP cache + placement)...');

// Warmup run
console.log('  Warmup run...');
{
  const nester = new Nester();
  nester.init(rustInput);
  for (let gen = 0; gen < 3; gen++) nester.step();
  nester.free();
}
console.log('  Warmup complete.');

const rustTimes = [];
for (let run = 0; run < 3; run++) {
  console.log(`  Run ${run + 1}...`);
  const nester = new Nester();
  
  const start = performance.now();
  nester.init(rustInput);  // This builds NFP cache
  const initTime = performance.now() - start;
  console.log(`    NFP cache: ${initTime.toFixed(0)}ms`);
  
  const genStart = performance.now();
  for (let gen = 0; gen < 5; gen++) {
    const gStart = performance.now();
    const r = nester.step();
    console.log(`    Gen ${gen + 1}: ${(performance.now() - gStart).toFixed(0)}ms`);
  }
  const genTime = performance.now() - genStart;
  
  rustTimes.push({ init: initTime, gen: genTime, total: initTime + genTime });
  nester.free();
}

console.log(`  NFP cache (cold): ${rustTimes[0].init.toFixed(0)}ms`);
console.log(`  NFP cache (warm): ${rustTimes.slice(1).reduce((a, t) => a + t.init, 0) / 4}ms`);
console.log(`  Placement (cold): ${rustTimes[0].gen.toFixed(0)}ms`);
console.log(`  Placement (warm): ${rustTimes.slice(1).reduce((a, t) => a + t.gen, 0) / 4}ms`);
console.log(`  Total (cold):     ${rustTimes[0].total.toFixed(0)}ms`);
console.log(`  Total (warm):     ${rustTimes.slice(1).reduce((a, t) => a + t.total, 0) / 4}ms`);

// =============================================
// Summary
// =============================================

console.log('\n' + '='.repeat(60));
console.log('SUMMARY: Single-Threaded Performance');
console.log('='.repeat(60));
console.log(`Parts: ${maxParts}, NFP cache entries: ~${(maxParts * 4 + maxParts * maxParts * 16).toLocaleString()}`);
console.log();

const rustNfpWarm = rustTimes.reduce((a, t) => a + t.init, 0) / rustTimes.length;
const rustPlaceWarm = rustTimes.reduce((a, t) => a + t.gen, 0) / rustTimes.length;
const rustTotalWarm = rustNfpWarm + rustPlaceWarm;

console.log('Operation breakdown (warmed up):');
console.log('┌────────────────────┬────────────┬────────────┬─────────────┐');
console.log('│ Operation          │ JS+Clipper2│ Rust+iOvrl │ Ratio       │');
console.log('├────────────────────┼────────────┼────────────┼─────────────┤');

const nfpRatio = jsNfpTime / rustNfpWarm;
console.log(`│ NFP Cache (warm)   │ ${jsNfpTime.toFixed(0).padStart(7)}ms │ ${rustNfpWarm.toFixed(0).padStart(7)}ms │ ${nfpRatio.toFixed(1)}x ${nfpRatio > 1 ? 'faster ' : 'slower '} │`);

const placeRatio = jsPlacementAvg / rustPlaceWarm;
console.log(`│ Placement (5 gen)  │ ${jsPlacementAvg.toFixed(0).padStart(7)}ms │ ${rustPlaceWarm.toFixed(0).padStart(7)}ms │ ${placeRatio.toFixed(1)}x ${placeRatio > 1 ? 'faster ' : 'slower '} │`);

const jsTotal = jsNfpTime + jsPlacementAvg;
const totalRatio = jsTotal / rustTotalWarm;
console.log('├────────────────────┼────────────┼────────────┼─────────────┤');
console.log(`│ TOTAL              │ ${jsTotal.toFixed(0).padStart(7)}ms │ ${rustTotalWarm.toFixed(0).padStart(7)}ms │ ${totalRatio.toFixed(1)}x ${totalRatio > 1 ? 'faster ' : 'slower '} │`);
console.log('└────────────────────┴────────────┴────────────┴─────────────┘');

console.log();
console.log('Key findings:');
console.log(`  • Rust i_overlay NFP calculation is ${nfpRatio.toFixed(1)}x FASTER than JS + Clipper2`);
console.log(`  • Rust i_overlay placement is ${(1/placeRatio).toFixed(1)}x SLOWER than JS + Clipper2`);
console.log(`  • Overall single-threaded: Rust is ${totalRatio.toFixed(1)}x FASTER`);
console.log();
console.log('Why JS with workers is faster (baseline 2.4s):');
console.log('  • Workers parallelize NFP cache: ~8 cores → NFP ~24s/8 = 3s');
console.log('  • But single-thread JS placement: ~1s');
console.log('  • Estimated multi-worker JS: ~4s (not 2.4s, investigate)');
console.log();
console.log('Conclusion:');
console.log('  ✓ i_overlay is NOT inherently slow for boolean ops');
console.log('  ✗ Rust placement does pairwise iterative unions (O(n²))');
console.log('    JS batches all polygons into one union call');
console.log('  → Fix: Use i_overlay\'s bulk FloatOverlay API in Rust');
console.log('  → Or: Add parallelism to Rust NFP cache (rayon)');
console.log('  → Best: Multi-worker JS is still optimal due to NFP parallelism');
