import { initNestWasm } from './wasm.js';
import type { WasmEngine } from '../../wasm-geometry/pkg/svgnest_wasm.js';

let engine: WasmEngine | null = null;
let initPromise: Promise<WasmEngine> | null = null;

function ensureEngine(): Promise<WasmEngine> {
  if (engine) return Promise.resolve(engine);
  if (!initPromise) {
    initPromise = initNestWasm().then(w => {
      engine = new w.WasmEngine();
      return engine;
    });
  }
  return initPromise;
}

if (typeof self !== 'undefined') {
  ensureEngine().catch(err => {
    console.error('Failed to initialize WASM nesting engine:', err);
  });

  self.onmessage = async function (e: MessageEvent) {
    const { type, data, id } = e.data;
    try {
      const eng = await ensureEngine();
      let result: any;
      if (type === 'initProblem') {
        eng.init_problem(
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
      } else if (type === 'resetCache') {
        eng.clear_nfp_cache();
        result = true;
      } else if (type === 'syncNfp') {
        eng.import_nfps(data.packed);
        result = true;
      } else if (type === 'nfpBatch') {
        result = eng.compute_nfp_batch(data.tasks);
      } else if (type === 'place') {
        result = eng.place_individual(data.order, data.rotIndices);
      } else {
        throw new Error('Unknown message type: ' + type);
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
