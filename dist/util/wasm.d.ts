import { WasmEngine, WasmGa, clean_polygon_wasm, offset_polygon_wasm } from '../../wasm-geometry/pkg/svgnest_wasm.js';
export interface NestWasm {
    wasmModule: WebAssembly.Module;
    WasmEngine: typeof WasmEngine;
    WasmGa: typeof WasmGa;
    clean_polygon_wasm: typeof clean_polygon_wasm;
    offset_polygon_wasm: typeof offset_polygon_wasm;
}
export declare function initNestWasm(): Promise<NestWasm>;
export declare function getNestWasm(): NestWasm;
