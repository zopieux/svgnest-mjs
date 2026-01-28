# SVGnest Performance Optimizations

## Summary

This document tracks performance optimizations applied to the SVGnest library.
The genetic algorithm's inherent randomness means results vary between runs, but efficiency
remains within 10% of baseline.

**Overall speedup: ~2.8x** (stress test: 6.5s → 2.3s)

## Key Optimizations

### 1. WebAssembly Clipper (js-angusj-clipper) ⭐ Major
- **Impact**: ~2.8x speedup on stress test (6.5s → 2.3s)
- **Rationale**: Replaces pure JS clipper with WebAssembly implementation
- **Details**:
  - Uses `js-angusj-clipper/web` for browser compatibility
  - Async initialization required before use via `initClipper()`
  - Workers auto-initialize on startup
  - Adapter layer translates `{X,Y}` ↔ `{x,y}` coordinate formats
  - Provides `Clipper` and `ClipperOffset` wrapper classes

### 2. Reduced Clipper Scale (10^7 → 10^6)
- **Impact**: Marginal with WASM clipper (was more significant with pure JS)
- **Rationale**: Smaller scale values reduce numerical overflow frequency
- **Trade-off**: Slightly less precision, but sufficient for typical SVG coordinates

### 3. Fast NFP Cache Keys
- Replaced `JSON.stringify()` with simple string concatenation
- Format: `${A}|${B}|${inside}|${Arotation}|${Brotation}`
- **Impact**: Reduces serialization overhead on every cache lookup

### 4. Genetic Algorithm Improvements
- Pre-computed angle list in constructor
- Cached rotation bounds to avoid repeated `rotatePolygon` calls
- Used `Set` for O(1) membership checks in crossover (was O(n) linear search)
- Swapped rotations along with placements during mutation

### 5. Placement Logic Optimizations
- Pre-compute sin/cos values and cache by rotation angle
- Pre-allocate arrays to avoid repeated allocations
- Compute bounds inline instead of creating intermediate Point objects
- Pre-compute placed parts bounds, only update with current path shift

### 6. Rectangle Fast Path for NFP
- Added `noFitPolygonRectangleOutside()` for rectangle-to-rectangle NFP
- Computes Minkowski sum analytically without calling Clipper
- Avoids polygon clipping entirely for axis-aligned rectangles

### 7. Geometry Micro-optimizations
- Inlined tolerance value in `_almostEqual` using nullish coalescing
- Pre-computed inverse scale factors for division-by-multiplication

## Architecture

```
svgnest.ts          - Main API, SVG parsing, polygon preprocessing
  ↓
genetic-algorithm.ts - GA population management, crossover, mutation
  ↓
placement-logic.ts  - Places parts using NFP cache, uses clipper for boolean ops
  ↓
nfp-logic.ts        - Computes No-Fit Polygons using Minkowski sum
  ↓
util/clipper.ts     - WASM clipper adapter (js-angusj-clipper)
util/geometry.ts    - Pure JS geometry utilities
```

## Bottleneck Analysis

### Resolved: js-clipper BigInteger overhead
The original js-clipper library used a slow JSBN (JavaScript BigNumber) polyfill
for 64-bit integer operations, triggered during intersection calculations.

**Solution**: Switched to js-angusj-clipper (WebAssembly) which provides:
- Native 64-bit integer operations without BigInt overhead
- ~2.5-3x faster boolean operations for moderate-sized polygons
- ~5x faster offset operations

### Remaining bottlenecks
- NFP calculation for complex concave polygons (geometry.ts `noFitPolygon`)
- GA fitness evaluation requires full placement simulation
- Worker communication overhead for small tasks

## Performance Results

Stress test (142 parts, ~88/54 bin split):

| Version | Time | Speedup |
|---------|------|--------|
| Original (js-clipper) | ~6.3-6.8s | baseline |
| With WASM clipper | ~2.2-2.4s | **2.8x** |

- Efficiency remains within 10% of baseline (~0.528)
- All algorithmic correctness tests pass

## Usage Notes

The WASM clipper requires async initialization:

```javascript
import SvgNest, { initClipper } from 'svgnest-mjs';

// Initialize before using SvgNest
await initClipper();

const nest = new SvgNest();
const root = nest.parseSvg(svgString);
// ... use normally
```

Workers automatically initialize the WASM module on startup.

## Future Optimization Ideas

- Move NFP calculation (`noFitPolygon`) to WASM/Rust
- Use SharedArrayBuffer for zero-copy worker communication
- Implement incremental placement (don't re-place already-placed parts)
- GPU-accelerated collision detection

## WASM Geometry Module Investigation

### Findings

We created a Rust WASM module (`wasm-geometry/`) to evaluate porting geometry operations:

| Operation | JS Time | WASM Time | Ratio |
|-----------|---------|-----------|-------|
| polygon_area (100 vertices, 100k iter) | 32ms | 55ms | 0.58x |
| point_in_polygon (100 vertices, 100k iter) | 84ms | 99ms | 0.85x |
| rotate_polygon (100 vertices, 100k iter) | 233ms | 272ms | 0.86x |
| batch_rotated_bounds (100 polys, 1k iter) | 22ms | 20ms | 1.09x |

### Key Insights

1. **V8 JIT is excellent**: For simple operations, JavaScript with V8's JIT compiler matches or beats WASM
2. **Boundary crossing overhead**: Each JS<->WASM call has overhead (~microseconds) that dominates for simple operations
3. **Batch operations help**: When batching multiple operations into one WASM call, we start to see slight improvements
4. **Clipper is already WASM**: The current `js-angusj-clipper` library already provides WASM-accelerated boolean operations

### When WASM Would Help

WASM provides benefits when:
- Doing complex algorithms entirely in WASM (no boundary crossing)
- Operations V8 can't optimize well (e.g., SIMD, complex memory patterns)
- Processing large amounts of data in a single call

### Current Architecture

The current ~2.8x speedup comes from:
1. WASM Clipper for Minkowski sum and boolean operations
2. Optimized JS for geometry utilities and placement logic
3. Worker parallelism for NFP calculation

### Prepared WASM Module

The `wasm-geometry/` module is built and ready for future use if we identify specific algorithms that would benefit:
- Full NFP (No-Fit Polygon) calculation
- Complex polygon operations that bypass the existing Clipper
- Batch operations that reduce boundary crossings
