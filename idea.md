# Rust WASM Optimization Ideas

## Current State

Benchmarks show:
- **i_overlay NFP calculation: 6.9x faster** than JS+Clipper2
- **i_overlay placement: 12.9x slower** due to algorithm issue
- **Boolean ops: ~same speed** (8% difference)

The JS multi-worker implementation wins (2.4s vs 16s single-threaded Rust) because it parallelizes NFP cache building across 8 workers.

## Fix 1: Use Bulk Boolean API

Current Rust placement does O(n²) pairwise unions:
```rust
let mut result = polygons[0].clone();
for poly in polygons.iter().skip(1) {
    result = result.overlay(&poly, Union, NonZero);  // Slow!
}
```

Fix: Use `FloatOverlay` to batch all polygons:
```rust
use i_overlay::float::overlay::FloatOverlay;

let overlay = FloatOverlay::with_subj(&polygons);  // Add all at once
let result = overlay.overlay(OverlayRule::Union, FillRule::NonZero);
```

This matches how Clipper2 works in JS - one union operation on all inputs.

## Fix 2: WASM Worker Parallelism

NFP cache has 323K independent calculations - embarrassingly parallel.

Approach: Spawn multiple WASM instances in Web Workers.

```javascript
// Main thread
const workers = Array(navigator.hardwareConcurrency)
  .fill(null)
  .map(() => new Worker('nfp-worker.js'));

// Distribute NFP pairs across workers
const chunks = chunkArray(nfpPairs, workers.length);
const results = await Promise.all(
  workers.map((w, i) => w.postMessage(chunks[i]))
);
```

```javascript
// nfp-worker.js
import init, { calculate_nfp_batch } from './svgnest_wasm.js';
await init();

self.onmessage = ({ data: pairs }) => {
  const results = calculate_nfp_batch(pairs);  // Process batch in Rust
  self.postMessage(results);
};
```

Key insight: Each worker loads its own WASM instance. No SharedArrayBuffer needed for this pattern.

## Expected Gains

| Scenario | Time | Notes |
|----------|------|-------|
| Current JS+Workers | 2.4s | Baseline |
| Rust single-thread (fixed) | ~4s | After bulk API fix |
| Rust + 8 workers | ~0.5s | 8x parallel NFP |

The 6.9x NFP speedup + 8x parallelism = potential **~3-5x faster** than current JS.

## Implementation Steps

1. Fix `placement.rs` to use `FloatOverlay::with_subj()` bulk API
2. Add `calculate_nfp_batch(pairs: Vec<NfpPair>) -> Vec<Nfp>` export
3. Create JS worker wrapper that loads WASM and processes batches
4. Update main thread to distribute work and collect results

## Alternative: clipper2-wasm

If i_overlay bulk API doesn't work well, consider [Clipper2-WASM](https://github.com/ErikSom/Clipper2-WASM) which wraps the C++ Clipper2 library directly. This would give identical behavior to js-angusj-clipper but potentially with less overhead.
