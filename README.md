# SVGNest

An ES module for irregular 2D shape nesting using a genetic algorithm, based on [SVGNest by Jack000](https://github.com/Jack000/SVGnest). Polygon cleaning, offsetting, no-fit polygon computation, placement, and the genetic algorithm run in Rust compiled to WebAssembly (`i_overlay`) across Web Workers.

```shell
yarn add svgnest-mjs
```

## Usage

```javascript
import SvgNest, { initClipper } from 'svgnest-mjs';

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

// nest.stop();
```

## Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `spacing` | `number` | `0` | Space between parts (in SVG units) |
| `curveTolerance` | `number` | `0.3` | Curve linearization and polygon cleaning tolerance |
| `rotations` | `number` | `4` | Number of rotation angles to try (`360 / n`) |
| `populationSize` | `number` | `10` | Genetic algorithm population size |
| `mutationRate` | `number` | `10` | Mutation rate (`0-100`) |
| `useHoles` | `boolean` | `false` | Allow placing parts inside holes |
| `exploreConcave` | `boolean` | `false` | Enable concave exploration in the engine |
| `workerUrl` | `string \| null` | `null` | Custom URL for `dist/worker.js` |

## Performance & Footprint

Versus stock SVGNest (3 generations, 28 evaluations, `useHoles: true`, `rotations: 4`, 3-seed average):

| Workload | Time | vs Stock | Stock Width |
|----------|-----:|---------:|------------:|
| `tests/letters.svg` (87 parts, 31 holes) | 606 ms | 9.6x faster | 120.72 (vs 123.79) |
| `tests/stress.svg` (142 parts, 2 bins) | 314 ms | 18.6x faster | 390.43 (vs 400.66) |

Runtime footprint is **519 KB**: `dist/svgnest.mjs` (505 KB) and `dist/worker.js` (14 KB).

## Building

Tooling is provided via Nix flake.

```shell
nix develop --command yarn build
nix develop --command yarn test
```

## License

MIT
