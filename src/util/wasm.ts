// @ts-ignore - generated wasm-bindgen bindings
import initWasm, {
  WasmEngine,
  WasmGa,
  init_panic_hook,
  clean_polygon_wasm,
  offset_polygon_wasm
} from '../../wasm-geometry/pkg/svgnest_wasm.js';
// @ts-ignore - bundled as Uint8Array by esbuild/vitest wasm loader
import wasmBytes from '../../wasm-geometry/pkg/svgnest_wasm_bg.wasm';

export interface NestWasm {
  wasmModule: WebAssembly.Module;
  WasmEngine: typeof WasmEngine;
  WasmGa: typeof WasmGa;
  clean_polygon_wasm: typeof clean_polygon_wasm;
  offset_polygon_wasm: typeof offset_polygon_wasm;
}

let wasmReady: NestWasm | null = null;
let initPromise: Promise<NestWasm> | null = null;

export async function initNestWasm(): Promise<NestWasm> {
  if (wasmReady) return wasmReady;
  if (!initPromise) {
    initPromise = WebAssembly.compile(wasmBytes as BufferSource).then(async (wasmModule) => {
      await initWasm({ module_or_path: wasmModule });
      init_panic_hook();
      wasmReady = { wasmModule, WasmEngine, WasmGa, clean_polygon_wasm, offset_polygon_wasm };
      return wasmReady;
    });
  }
  return initPromise;
}

export function getNestWasm(): NestWasm {
  if (!wasmReady) {
    throw new Error('WASM engine not initialized. Call initClipper() first.');
  }
  return wasmReady;
}
