# SVGNest

A modern ES module for irregular 2D shape nesting using a genetic algorithm, based on [SVGNest by Jack000](https://github.com/Jack000/SVGnest).

The entire nesting engine — polygon cleaning & offsetting, exact integer Minkowski sums & hole IFPs, placement, and the genetic algorithm — runs in **100% safe Rust compiled to WebAssembly** (`i_overlay`) across persistent Web Workers. `js-angusj-clipper` is removed, leaving a self-contained browser bundle (`svgpath` bundled, `web-worker` stubbed).

```shell
yarn add svgnest-mjs
```

## Usage

```javascript
import SvgNest, { initClipper } from 'svgnest-mjs';

// Initialize the embedded Rust/WASM engine once before first use.
// Exported as `initClipper` for backward compatibility.
await initClipper();

const nest = new SvgNest();

const root = nest.parseSvg(svgString);
const bin = root.querySelector('#bin');
nest.setBin(bin);

nest.config({
  spacing: 10,
  rotations: 4,
  populationSize: 10,
  useHoles: true,
});

nest.start(
  (progress) => console.log(`NFP Progress: ${(progress * 100).toFixed(0)}%`),
  (svgList, efficiency, placedCount, totalCount) => {
    if (svgList) {
      console.log(`Placed ${placedCount}/${totalCount} at ${(efficiency * 100).toFixed(1)}% efficiency`);
      document.body.appendChild(svgList[0]);
    }
  }
);

// Stop when satisfied
// nest.stop();
```

## Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `spacing` | `number` | `0` | Space between parts (in SVG units) |
| `curveTolerance` | `number` | `0.3` | Curve linearization and polygon cleaning tolerance |
| `rotations` | `number` | `4` | Number of rotation angles to try (`360 / n`) |
| `populationSize` | `number` | `10` | Genetic algorithm population size |
| `mutationRate` | `number` | `10` | Mutation rate (`0–100`) |
| `useHoles` | `boolean` | `false` | Allow placing parts inside holes |
| `exploreConcave` | `boolean` | `false` | Enable concave exploration flag passed to the engine |
| `workerUrl` | `string \| null` | `null` | Optional custom URL for `dist/worker.js` |
| `clipperScale` | `number` | `10000000` | Retained for API compatibility (the Rust engine scales coordinates automatically) |

## Performance & Footprint

Measured across 3 deterministic seeds (`useHoles: true`, `rotations: 4`, `populationSize: 10`, `spacing: 0`, 28 evaluations / 3 generations):

| Workload | Baseline JS+Clipper (`tGen3`) | Rust/WASM (`tGen3`) | Speedup | Stock Width | Max OOB / Overlap |
|----------|------------------------------:|--------------------:|--------:|------------:|------------------:|
| `tests/letters.svg` (87 parts, 31 holes) | 5,814.7 ms | **606.0 ms** | **9.6×** | 123.79 → **120.72** | `0` / `0` |
| `tests/stress.svg` (142 parts, 2 bins) | 5,849.6 ms | **314.0 ms** | **18.6×** | 400.66 → **390.43** | `0` / `0` |

Over a 5-second wallclock budget (`useHoles: true`, `spacing: 0`):
- `letters.svg`: ~307 evals, stock width `113.07` (`70.40%` stock area efficiency; best seed `111.99` / `71.07%`)
- `stress.svg`: ~289 evals, stock width `383.33` (`82.86%` stock area efficiency; best seed `382.41` / `83.06%`)

Bundle sizes after dropping `js-angusj-clipper`:
- `dist/svgnest.mjs`: **505 KB** (down from 1.7 MB, ~70% smaller)
- `dist/worker.js`: **420 KB**
- `wasm-geometry/pkg/svgnest_wasm_bg.wasm`: **302 KB**

## Building

This project uses a Nix flake for reproducible tooling (Node/Yarn, Rust `wasm32-unknown-unknown`, `wasm-bindgen-cli`, and `binaryen` `wasm-opt`). `tools/build.js` automatically compiles and optimizes the Rust WASM crate when needed:

```shell
nix develop --command yarn build
nix develop --command yarn test
```

## License

MIT
