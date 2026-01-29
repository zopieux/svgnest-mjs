# SVGNest

A modern ES module for irregular shape nesting using a genetic algorithm. Based on the original [SVGNest by Jack000](https://github.com/Jack000/SVGnest).

Now with **WebAssembly-accelerated** polygon clipping and NFP calculation for ~3-7x faster performance.

```shell
$ yarn add svgnest-mjs
```

## Usage

```javascript
import SvgNest, { initClipper } from 'svgnest-mjs';

// Initialize the WASM clipper library (required once, before first use)
await initClipper();

const nest = new SvgNest();

// 1. Load your SVG
const root = nest.parseSvg(svgString);

// 2. Select the container (bin) element
const bin = root.querySelector('#bin');
nest.setBin(bin);

// 3. Configure (optional)
nest.config({
  spacing: 10,
  rotations: 4,
  populationSize: 10
});

// 4. Start nesting
nest.start(
  (progress) => console.log(`NFP Progress: ${progress * 100}%`),
  (svgList, efficiency, placedCount, totalCount) => {
    if (svgList) {
      console.log(`Placed ${placedCount}/${totalCount} at ${efficiency * 100}% efficiency`);
      document.body.appendChild(svgList[0]);
    }
  }
);

// 5. Stop when satisfied
// nest.stop();
```

## WASM Acceleration (Experimental)

For maximum performance, you can enable WASM-based NFP (No-Fit Polygon) calculation using Rust's `i_overlay` library:

```javascript
import SvgNest, { initClipper } from 'svgnest-mjs';

await initClipper();

const nest = new SvgNest();
nest.parseSvg(svgString);
nest.setBin(bin);

// Enable WASM NFP workers
nest.config({
  spacing: 10,
  rotations: 4,
  useWasm: true,  // Enable WASM-based NFP calculation
  // wasmUrl: '/path/to/svgnest_wasm_bg.wasm',  // Optional: custom WASM URL
  // wasmWorkerUrl: '/path/to/wasm-nfp-worker.js',  // Optional: custom worker URL
});

nest.start(progressCallback, displayCallback);
```

### WASM Performance Benefits

| Feature | JS Implementation | WASM Implementation | Speedup |
|---------|------------------|--------------------|---------|
| NFP Calculation | Baseline | i_overlay (Rust) | ~6.9x faster |
| Boolean Operations | js-angusj-clipper | i_overlay | ~same |
| Parallel Workers | 8 JS workers | 8 WASM workers | ~6.9x faster per worker |

The WASM implementation uses:
- **i_overlay**: Pure Rust polygon clipping library with bulk operations
- **Parallel workers**: Each worker loads its own WASM instance for embarrassingly parallel NFP computation

## Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `spacing` | number | 0 | Space between parts (in SVG units) |
| `rotations` | number | 4 | Number of rotation angles to try (360/n) |
| `populationSize` | number | 10 | Genetic algorithm population size |
| `mutationRate` | number | 10 | Mutation rate (0-100) |
| `useHoles` | boolean | false | Allow placing parts in holes |
| `exploreConcave` | boolean | false | More accurate but slower for concave shapes |
| `useWasm` | boolean | false | Use WASM-based NFP calculation |
| `wasmUrl` | string | null | Custom WASM file URL |
| `wasmWorkerUrl` | string | null | Custom WASM worker URL |

## Performance

This version uses [js-angusj-clipper](https://github.com/xaviergonz/js-angusj-clipper) (WebAssembly) for polygon clipping operations, providing approximately **2.8x faster** nesting compared to the pure JavaScript implementation.

With `useWasm: true`, NFP calculations are performed in Rust via WebAssembly, providing an additional **6.9x speedup** for NFP generation.

## Building the WASM Module

If you need to rebuild the WASM module:

```shell
cd wasm-geometry
wasm-pack build --target web --release
```

## License
MIT
