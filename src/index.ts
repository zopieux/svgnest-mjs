import SvgNest, { initClipper } from './svgnest.js';
import { Config } from './types.js';

// WasmWorkerPool is browser-only, export a dynamic loader
export async function loadWasmWorkerPool() {
  const { WasmWorkerPool } = await import('./wasm-worker-pool.js');
  return WasmWorkerPool;
}

export { SvgNest, Config, initClipper };
export default SvgNest;
