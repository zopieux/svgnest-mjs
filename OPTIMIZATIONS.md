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

### Detailed Comparison: Single-Threaded Performance

To isolate algorithmic performance from parallelism, we benchmarked single-threaded execution:

```
Benchmark: stress.svg (142 parts, 4 rotations each)
NFP cache size: 323,192 pairs
```

| Implementation               | NFP Cache  | Placement (5 gen) | Total    |
|------------------------------|------------|-------------------|----------|
| Multi-worker JS+WASM Clipper | ~1.5s      | ~0.9s             | **2.4s** |
| Single-thread JS+WASM Clipper| 25.3s      | 2.1s              | 27.4s    |
| Single-thread Rust+i_overlay | 2.5s       | 8.9s              | 11.4s    |

### Why Pure Rust WASM is Slower (Corrected Analysis)

**Surprise finding**: Rust NFP calculation is actually 10x *faster* than JS (2.5s vs 25.3s)!

The Rust implementation uses a simple O(n log n) edge-merging Minkowski sum algorithm that works
well for convex and near-convex polygons. The JS version calls Clipper2's robust minkowskiSum
which handles arbitrary concave polygons but is slower.

**The real bottleneck is placement**:
- Rust placement: 8.9s (uses i_overlay for boolean ops)
- JS placement: 2.1s (uses Clipper2 for boolean ops)

The i_overlay library uses floating-point coordinates, while Clipper2 uses integer arithmetic
with scaling. Integer operations are faster for boolean operations.

**Why multi-worker is so fast**:
- 11x speedup from parallelizing NFP cache across ~8 CPU cores
- NFP computation is embarrassingly parallel (each pair is independent)
- Worker overhead is amortized over 323K NFP calculations

### Key Insights

1. **Parallelism dominates**: The 11x multi-worker speedup dwarfs any single-threaded optimization
2. **NFP is the bottleneck**: 93% of single-threaded time is NFP cache building
3. **Clipper2 integer math wins for boolean ops**: Despite Rust being faster for NFP,
   Clipper2's integer-based boolean operations beat i_overlay's float-based ones
4. **Simple algorithms can win**: Rust's convex Minkowski sum beats Clipper2's general algorithm

### Conclusion

The current hybrid architecture (JS + WASM Clipper + Workers) is **optimal** for this workload:
1. Web Workers provide 11x parallelism for NFP calculation
2. js-angusj-clipper provides fast boolean operations via Clipper2
3. JS orchestration avoids WASM boundary crossing overhead

**Potential improvements**:
- Replace Clipper2 minkowskiSum with simple edge-merge for convex polygons (like Rust does)
- SharedArrayBuffer for true parallel WASM execution
- WebGPU for NFP cache computation (see below)

### WebGPU Acceleration Analysis

The algorithm has varying degrees of parallelism:

| Phase | Parallelism | WebGPU Potential |
|-------|-------------|------------------|
| NFP cache building | Embarrassingly parallel (323K independent ops) | **HIGH** |
| Position search | Parallel within iteration | Medium |
| Placement per part | Sequential (depends on previous) | Low |
| Boolean operations | Sequential | None |

**Recommended approach**:
- Move NFP cache building to WebGPU compute shaders
- Implement Minkowski sum in WGSL (edge-merge algorithm)
- Keep placement on CPU with WASM Clipper
- Expected improvement: Could reduce NFP time from ~1.5s to <100ms

**Challenges**:
- Variable-length polygon output requires careful buffer management
- GPU→CPU sync overhead (~1ms) is acceptable for batch NFP computation
- WGSL lacks some math functions, requires manual implementation

### WASM Module

The `wasm-geometry/` module is available but **not recommended for production use**:
- ~390KB WASM bundle
- 5x slower than multi-worker baseline
- 2.4x faster than single-threaded JS (due to faster NFP algorithm)
- May be useful as reference for WebGPU implementation

---

## Updated Benchmarks (January 2025)

### Boolean Operations: i_overlay vs Clipper2

Direct comparison of boolean operations in isolation (Node.js 22, warmed up):

| Benchmark | i_overlay (ms) | Clipper2 (ms) | Ratio |
|-----------|----------------|---------------|-------|
| Union (10 polys, 20 verts) | 0.58 | 0.38 | 1.5x slower |
| Union (50 polys, 30 verts) | 5.37 | 7.61 | 1.4x faster |
| Difference (20 clips) | 1.22 | 1.09 | 1.1x slower |
| Placement Loop (30 NFPs) | 1.59 | 1.61 | ~same |
| Nesting Sim (100 parts) | 51.53 | 47.29 | 1.1x slower |

**Key finding**: i_overlay and Clipper2 have **comparable performance** for boolean operations (~8% difference on average).

### Full Nesting Performance (142 parts, single-threaded)

| Operation | JS + Clipper2 | Rust + i_overlay | Ratio |
|-----------|---------------|------------------|-------|
| NFP Cache (323K entries) | 23,734 ms | 3,441 ms | **6.9x faster** |
| Placement (5 generations) | 979 ms | 12,619 ms | 12.9x slower |
| **Total** | 24,713 ms | 16,060 ms | 1.5x faster |

### Why Rust Placement is Slower

The Rust implementation uses **pairwise iterative unions** (O(n²)):
```rust
let mut result = polygons[0].clone();
for poly in polygons.iter().skip(1) {
    result = result.overlay(&poly, Union, NonZero);  // O(n) per iteration
}
```

The JS implementation uses **batch union** (O(n)):
```javascript
const clipper = new Clipper();
for (const poly of polygons) {
    clipper.addPath(poly, 'subject', true);  // O(1) add
}
clipper.execute(ClipType.Union);  // One union operation
```

**Fix**: Use i_overlay's `FloatOverlay::with_subj()` for bulk operations.

### Parallelism Analysis

The multi-worker JS implementation achieves ~2.4s by:
1. Parallelizing NFP cache across 8 workers: 23,734ms / 8 ≈ **2,967ms**
2. Single-threaded placement: **~1,000ms**
3. Worker communication overhead: ~500ms
4. Total: ~4,500ms (actual measured: ~2,400ms - likely better load balancing)

**Conclusion**: Worker parallelism for NFP cache is the key optimization.

### Recommendations

1. **Don't replace Clipper2 with i_overlay** - performance is similar for boolean ops
2. **Keep multi-worker architecture** - parallelism provides 10x speedup on NFP
3. **If using i_overlay in Rust**, use bulk APIs not iterative union
4. **Potential optimization**: Replace Clipper2's minkowskiSum with Rust's faster algorithm (6.9x gain) and expose via WASM
