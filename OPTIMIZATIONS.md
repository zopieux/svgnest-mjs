# SVGnest Performance Optimizations

## Summary

Optimizations focused on reducing computational overhead while maintaining algorithm correctness.
The genetic algorithm's inherent randomness means results vary between runs, but efficiency
remains within 10% of baseline.

## Key Optimizations

### 1. WebAssembly Clipper (js-angusj-clipper)
- **Impact**: ~2.8x speedup on stress test (6.5s → 2.3s)
- **Rationale**: Replaces pure JS clipper with WebAssembly implementation
- **Details**:
  - Uses `js-angusj-clipper/web` for browser compatibility
  - Async initialization required before use
  - Workers auto-initialize on startup
  - Same API wrapper adapts {X,Y} ↔ {x,y} coordinate formats

### 2. Reduced Clipper Scale (10^7 → 10^6)
- **Impact**: Marginal - still triggers BigInt operations for intersection calculations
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
- Avoids expensive BigInt operations for axis-aligned rectangles

### 7. Geometry Micro-optimizations
- Inlined tolerance value in `_almostEqual` using nullish coalescing
- Pre-computed inverse scale factors for division-by-multiplication

## Bottleneck Analysis

~~The main performance bottleneck was the js-clipper library's BigInteger implementation:~~
~~- Uses a slow JSBN (JavaScript BigNumber) polyfill~~
~~- Triggered for intersection calculations in `SlopesEqual`, `IntersectPoint`, etc.~~

**Resolved**: Switched to js-angusj-clipper (WebAssembly) which provides:
- Native 64-bit integer operations without BigInt overhead
- ~2.5-3x faster boolean operations for moderate-sized polygons
- ~5x faster offset operations

## Performance Results

Stress test (142 parts, ~88/54 bin split):
- **Before WASM**: ~6.3-6.8 seconds
- **After WASM**: ~2.2-2.4 seconds (~2.8x faster)
- Efficiency remains within 10% of baseline (~0.528)
- All algorithmic correctness tests pass

## Usage Notes

The WASM clipper requires async initialization:

```javascript
import SvgNest, { initClipper } from 'svgnest-mjs';

// Initialize before using SvgNest
await initClipper();

const nest = new SvgNest();
// ... use normally
```

Workers automatically initialize the WASM module on startup.
