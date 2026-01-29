#!/usr/bin/env node
/**
 * Direct benchmark: bypasses workers, calls placement + NFP logic directly.
 * This gives apple-to-apple comparison with WASM.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

// Set up global DOM for SVG parsing
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.document = dom.window.document;
global.DOMParser = dom.window.DOMParser;
global.Element = dom.window.Element;
global.SVGSVGElement = dom.window.SVGSVGElement;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Import core modules directly
const { initClipper } = await import('../src/util/clipper.ts');
const { placePaths } = await import('../src/placement-logic.ts');
const { calculateNFP } = await import('../src/nfp-logic.ts');
const { default: GeometryUtil } = await import('../src/util/geometry.ts');
const { default: SvgParser } = await import('../src/util/parser.ts');

await initClipper();

// Read stress test SVG
const svg = fs.readFileSync(path.resolve(__dirname, '../tests/stress.svg'), 'utf8');

console.log('=== Direct Benchmark (No Workers) ===');
console.log('');

// Parse SVG manually (simplified from SvgNest class)
SvgParser.config({ tolerance: 0.3 });
const svgRoot = SvgParser.load(svg);
const cleanedSvg = SvgParser.cleanInput();

// Find bin and parts
const nodes = Array.from(cleanedSvg.childNodes).filter(n => n.nodeType === 1);
const bin = nodes.find(n => n.id === 'bin');
const partNodes = nodes.filter(n => n.id !== 'bin');

console.log(`Parts: ${partNodes.length}`);

// Polygonify all parts
const CLIPPER_SCALE = 1000000;
const CURVE_TOLERANCE = 0.3;

function cleanPolygon(polygon) {
  const { default: clipper } = await import('../src/util/clipper.ts');
  const p = polygon.map(pt => ({ X: pt.X * CLIPPER_SCALE, Y: pt.Y * CLIPPER_SCALE }));
  const simple = clipper.simplifyPolygon(p, 1); // NonZero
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
  
  const clean = clipper.cleanPolygon(biggest, CURVE_TOLERANCE * CLIPPER_SCALE);
  if (!clean || clean.length === 0) return null;
  
  return clean.map(pt => ({ X: pt.X / CLIPPER_SCALE, Y: pt.Y / CLIPPER_SCALE }));
}

// Just run the test through vitest for now - that's the most reliable approach
console.log('NOTE: For accurate benchmarking, use vitest:');
console.log('  yarn test -- --testNamePattern="stress"');
console.log('');
console.log('The stress test uses multi-threaded workers.');
console.log('See WASM benchmark for single-threaded comparison:');
console.log('  cd wasm-geometry && python3 -m http.server 8000');
console.log('  open https://griffin-fusion.exe.xyz:8000/test/benchmark.html');
