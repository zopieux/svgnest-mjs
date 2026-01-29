# Rust WASM Optimization Ideas

## Current State

Benchmarks show:
- **i_overlay NFP calculation: 6.9x faster** than JS+Clipper2
- **i_overlay placement: 12.9x slower** due to algorithm issue
- **Boolean ops: ~same speed** (8% difference)

The JS multi-worker implementation wins (2.4s vs 16s single-threaded Rust) because it parallelizes NFP cache building across 8 workers.

## ✅ Fix 1: Use Bulk Boolean API (IMPLEMENTED)

Old Rust placement did O(n²) pairwise unions:
```rust
let mut result = polygons[0].clone();
for poly in polygons.iter().skip(1) {
    result = result.overlay(&poly, Union, NonZero);  // Slow!
}
```

**Fixed in `placement.rs`**: Now uses `FloatOverlay::with_subj(&polygons)` to batch all polygons:
```rust
let overlay = FloatOverlay::with_subj(polygons);
let result = overlay.overlay(OverlayRule::Union, FillRule::NonZero);
```

This matches how Clipper2 works in JS - one union operation on all inputs.

## ✅ Fix 2: WASM Worker Parallelism (IMPLEMENTED)

NFP cache has 323K independent calculations - embarrassingly parallel.

**Implementation:**
1. Added `calculate_nfp_batch_wasm()` export in `lib.rs`
2. Created `wasm-nfp-worker.ts` - loads WASM and processes batch messages
3. Created `WasmWorkerPool` class - manages N workers for parallel NFP calculation
4. Updated `svgnest.ts` to use WASM workers when `useWasm: true`

Usage:
```javascript
import SvgNest, { initClipper } from 'svgnest-mjs';

await initClipper();

const nest = new SvgNest();
nest.config({
  spacing: 10,
  rotations: 4,
  useWasm: true  // Enable WASM NFP workers!
});

nest.start(progressCallback, displayCallback);
```

**Key insight**: Each worker loads its own WASM instance. No SharedArrayBuffer needed.

## Expected Gains

| Scenario | Time | Notes |
|----------|------|-------|
| Current JS+Workers | 2.4s | Baseline |
| Rust single-thread (fixed) | ~4s | After bulk API fix |
| Rust + 8 workers | ~0.5s | 8x parallel NFP |

The 6.9x NFP speedup + 8x parallelism = potential **~3-5x faster** than current JS.

## Files Changed

### Rust (wasm-geometry/src/)
- `placement.rs` - Changed to use bulk FloatOverlay API
- `nfp.rs` - Added `NfpPair`, `NfpBatchResult`, `calculate_nfp_batch()`
- `lib.rs` - Added WASM exports for batch NFP calculation

### TypeScript (src/)
- `types.ts` - Added `useWasm`, `wasmUrl`, `wasmWorkerUrl` config options
- `wasm-nfp-worker.ts` - NEW: Web Worker that loads WASM for NFP calculation
- `wasm-worker-pool.ts` - NEW: Manages pool of WASM workers for parallelism
- `svgnest.ts` - Integrated WASM worker pool, added initialization logic
- `index.ts` - Exported WasmWorkerPool

### Build Outputs
- `dist/wasm/` - Contains built WASM package (svgnest_wasm.js, svgnest_wasm_bg.wasm)

## Testing

```bash
# Run basic tests
npm test

# Run NFP benchmark
node benchmarks/nfp-benchmark.js
```

## Alternative: clipper2-wasm

If i_overlay bulk API doesn't work well, consider [Clipper2-WASM](https://github.com/ErikSom/Clipper2-WASM) which wraps the C++ Clipper2 library directly. This would give identical behavior to js-angusj-clipper but potentially with less overhead.
