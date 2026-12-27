// @ts-ignore - generated wasm-bindgen bindings
import { initSync, WasmEngine, init_panic_hook } from '../../wasm-geometry/pkg/svgnest_wasm.js';

let engine: WasmEngine | null = null;

if (typeof self !== 'undefined') {
  self.onmessage = function (e: MessageEvent) {
    const { type, data, id } = e.data;
    try {
      let result: any;
      if (type === 'initProblem') {
        if (!engine) {
          initSync({ module: data.wasmModule });
          init_panic_hook();
          engine = new WasmEngine();
        }
        engine.init_problem(
          data.binCoords,
          data.canonMeta,
          data.canonCoords,
          data.partShapeIds,
          data.originsFlat,
          data.numRot,
          data.useHoles,
          data.exploreConcave
        );
        result = true;
      } else {
        if (!engine) {
          throw new Error('WASM engine not initialized in worker.');
        }
        if (type === 'resetCache') {
          engine.clear_nfp_cache();
          result = true;
        } else if (type === 'syncNfp') {
          engine.import_nfps(data.packed);
          result = true;
        } else if (type === 'nfpBatch') {
          result = engine.compute_nfp_batch(data.tasks);
        } else if (type === 'place') {
          result = engine.place_individual(data.order, data.rotIndices);
        } else {
          throw new Error('Unknown message type: ' + type);
        }
      }
      if (ArrayBuffer.isView(result)) {
        (self as any).postMessage({ id, result }, [result.buffer]);
      } else {
        self.postMessage({ id, result });
      }
    } catch (err: any) {
      console.error(err);
      self.postMessage({ id, error: err.message || String(err) });
    }
  };
}
