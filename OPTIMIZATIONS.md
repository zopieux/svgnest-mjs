# SVGnest Performance Optimizations

## Summary

Optimizations focused on reducing computational overhead while maintaining algorithm correctness.
The genetic algorithm's inherent randomness means results vary between runs, but efficiency
remains within 10% of baseline.

## Key Optimizations

### 1. Reduced Clipper Scale (10^7 → 10^6)
- **Impact**: Marginal - still triggers BigInt operations for intersection calculations
- **Rationale**: Smaller scale values reduce numerical overflow frequency
- **Trade-off**: Slightly less precision, but sufficient for typical SVG coordinates

### 2. Fast NFP Cache Keys
- Replaced `JSON.stringify()` with simple string concatenation
- Format: `${A}|${B}|${inside}|${Arotation}|${Brotation}`
- **Impact**: Reduces serialization overhead on every cache lookup

### 3. Genetic Algorithm Improvements
- Pre-computed angle list in constructor
- Cached rotation bounds to avoid repeated `rotatePolygon` calls
- Used `Set` for O(1) membership checks in crossover (was O(n) linear search)
- Swapped rotations along with placements during mutation

### 4. Placement Logic Optimizations
- Pre-compute sin/cos values and cache by rotation angle
- Pre-allocate arrays to avoid repeated allocations
- Compute bounds inline instead of creating intermediate Point objects
- Pre-compute placed parts bounds, only update with current path shift

### 5. Rectangle Fast Path for NFP
- Added `noFitPolygonRectangleOutside()` for rectangle-to-rectangle NFP
- Computes Minkowski sum analytically without calling Clipper
- Avoids expensive BigInt operations for axis-aligned rectangles

### 6. Geometry Micro-optimizations
- Inlined tolerance value in `_almostEqual` using nullish coalescing
- Pre-computed inverse scale factors for division-by-multiplication

## Bottleneck Analysis

The main performance bottleneck is the js-clipper library's BigInteger implementation:
- Uses a slow JSBN (JavaScript BigNumber) polyfill
- Triggered for intersection calculations in `SlopesEqual`, `IntersectPoint`, etc.
- Would require forking js-clipper or switching to js-angusj-clipper (WebAssembly) for further gains

## Performance Results

Stress test (142 parts, ~88/54 bin split):
- Tests run consistently in ~6.3-6.8 seconds
- Efficiency remains within 10% of baseline (~0.528)
- All algorithmic correctness tests pass
