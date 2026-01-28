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

### Phase 1: Individual Operations (Basic)

We created a Rust WASM module (`wasm-geometry/`) to evaluate porting geometry operations:

| Operation | JS Time | WASM Time | Ratio |
|-----------|---------|-----------|-------|
| polygon_area (100 vertices, 100k iter) | 32ms | 55ms | 0.58x |
| point_in_polygon (100 vertices, 100k iter) | 84ms | 99ms | 0.85x |
| rotate_polygon (100 vertices, 100k iter) | 233ms | 272ms | 0.86x |
| batch_rotated_bounds (100 polys, 1k iter) | 22ms | 20ms | 1.09x |

### Phase 2: Full Algorithm Port (Attempted)

We attempted to port the entire nesting algorithm to WASM with statically-linked Clipper:

**Approach 1: clipper2 crate (C++ wrapper)**
- ❌ Failed: C++ Clipper2 cannot compile to WASM (missing `<cstdint>` header)
- The clipper2c-sys crate requires a C++ compiler targeting WASM

**Approach 2: i_overlay (pure Rust)**
- ✅ Compiled successfully to WASM
- Full nesting algorithm implemented in Rust
- Stress test results (142 parts):
  - NFP cache build: 2528ms
  - 5 generations: 8862ms
  - Total: 11393ms
  - **0.19x slower than baseline** (vs 2.2s baseline)

### Why Pure Rust WASM is Slower

1. **Minkowski sum bottleneck**: The i_overlay library's polygon operations are slower than
   the highly-optimized C++ Clipper2 that js-angusj-clipper wraps
2. **No parallelization**: WASM doesn't support threads without SharedArrayBuffer
3. **O(n²) NFP pairs**: 142 parts × 142 parts × 4 rotations × 4 rotations = 323,456 NFP pairs

### Key Insights

1. **V8 JIT is excellent**: For simple operations, JavaScript with V8's JIT compiler matches or beats WASM
2. **Boundary crossing overhead**: Each JS<->WASM call has overhead (~microseconds) that dominates for simple operations
3. **Batch operations help**: When batching multiple operations into one WASM call, we start to see slight improvements
4. **Clipper is already optimal**: The current `js-angusj-clipper` library already provides the fastest WASM-accelerated boolean operations available

### Conclusion

The current hybrid architecture (JS + WASM Clipper) is **optimal** for this workload:
1. js-angusj-clipper provides fast Minkowski sum via battle-tested C++ Clipper2
2. Web Workers provide parallelism for NFP calculation
3. JS placement logic avoids WASM boundary crossing overhead

Further optimization opportunities:
- GPU-accelerated collision detection (WebGL/WebGPU)
- SharedArrayBuffer for true parallel WASM execution
- Incremental placement (don't re-place already-placed parts)

### WASM Module

The `wasm-geometry/` module is available but **not recommended for production use**:
- ~390KB WASM bundle
- 5x slower than current implementation
- May be useful for specific batch operations in the future
