#!/usr/bin/env node
/**
 * Single-threaded benchmark using exact same input as vitest stress test.
 * Run with: node --import=tsx tools/benchmark-single.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Set up global DOM (same as vitest jsdom environment)
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.document = dom.window.document;
global.DOMParser = dom.window.DOMParser;
global.Element = dom.window.Element;
global.SVGSVGElement = dom.window.SVGSVGElement;

// Import core modules
const { initClipper } = await import('../src/util/clipper.ts');
const { placePaths } = await import('../src/placement-logic.ts');
const { calculateNFP } = await import('../src/nfp-logic.ts');
const { default: GeometryUtil } = await import('../src/util/geometry.ts');
const { default: SvgParser } = await import('../src/util/parser.ts');

await initClipper();

// Read exact same SVG as test
const svg = fs.readFileSync(path.resolve(__dirname, '../tests/stress.svg'), 'utf8');

console.log('=== Single-Threaded Benchmark ===');
console.log('Using tests/stress.svg (same as vitest)');
console.log('');

// Parse SVG exactly as SvgNest does
SvgParser.config({ tolerance: 0.3 });
const svgRoot = SvgParser.load(svg);
const cleanedSvg = SvgParser.cleanInput();

// Get bin and parts (same logic as SvgNest.parseSvg + setBin)
const allNodes = Array.from(cleanedSvg.childNodes).filter(n => n.nodeType === 1);
const binElement = cleanedSvg.querySelector('#bin');
const partElements = allNodes.filter(n => n !== binElement);

console.log(`Parts: ${partElements.length}`);

// Polygonify parts (same as SvgNest.getParts)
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

const clipper = await import('../src/util/clipper.ts');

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

// Convert parts to polygons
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

// Sort by area (same as SvgNest)
parts.sort((a, b) => Math.abs(GeometryUtil.polygonArea(b)) - Math.abs(GeometryUtil.polygonArea(a)));

// Process bin
let binPolygon = SvgParser.polygonify(binElement);
binPolygon = cleanPolygon(binPolygon);
binPolygon.id = -1;
if (GeometryUtil.polygonArea(binPolygon) > 0) {
  binPolygon.reverse();
}

// Normalize bin to origin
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

console.log(`Bin: ${binPolygon.width.toFixed(1)} x ${binPolygon.height.toFixed(1)}`);
console.log(`Parsed parts: ${parts.length}`);
console.log('');

const rotations = [0, 90, 180, 270];

function makeNfpKey(A, B, inside, Arotation, Brotation) {
  return `${A}|${B}|${inside ? 1 : 0}|${Arotation}|${Brotation}`;
}

// === Phase 1: Build NFP Cache ===
console.log('Building NFP cache...');
const nfpCacheStart = performance.now();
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

// Part-part NFPs
for (let i = 0; i < parts.length; i++) {
  for (let j = 0; j < parts.length; j++) {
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
  if ((i + 1) % 20 === 0) {
    console.log(`  NFP progress: ${i + 1}/${parts.length}`);
  }
}

const nfpCacheTime = performance.now() - nfpCacheStart;
console.log(`NFP cache: ${nfpCacheTime.toFixed(0)}ms (${Object.keys(nfpCache).length} entries)`);
console.log('');

// === Phase 2: Placement (5 generations) ===
console.log('Running 5 generations...');
const placementStart = performance.now();

for (let gen = 0; gen < 5; gen++) {
  const shuffled = [...parts];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  
  const partRotations = shuffled.map(() => rotations[Math.floor(Math.random() * rotations.length)]);
  const ids = shuffled.map(p => p.id);
  
  const result = placePaths({ binPolygon, paths: shuffled, ids, rotations: partRotations, config, nfpCache });
  if (result) {
    const placed = result.placements.reduce((sum, bin) => sum + bin.length, 0);
    console.log(`  Gen ${gen + 1}: fitness=${result.fitness.toFixed(4)}, bins=${result.placements.length}, placed=${placed}`);
  }
}

const placementTime = performance.now() - placementStart;
const totalTime = nfpCacheTime + placementTime;

console.log('');
console.log('=== Results ===');
console.log(`NFP cache: ${nfpCacheTime.toFixed(0)}ms`);
console.log(`Placement: ${placementTime.toFixed(0)}ms`);
console.log(`Total: ${totalTime.toFixed(0)}ms`);
console.log('');
console.log('Compare to WASM Rust: ~11,400ms');
console.log(`Speedup: ${(11400 / totalTime).toFixed(1)}x`);
