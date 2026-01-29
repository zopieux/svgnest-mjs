/**
 * WASM-based NFP Worker
 * 
 * This worker loads the Rust WASM module and processes NFP calculation batches.
 * It provides ~6.9x faster NFP calculation compared to the JS implementation.
 * 
 * Usage:
 *   - Send message: { type: 'init', wasmUrl: string }
 *   - Send message: { type: 'batch', id: string, pairs: NfpPair[], exploreConcave: boolean }
 *   - Receive message: { id: string, results: NfpBatchResult[] } | { id: string, error: string }
 */

import init, { calculate_nfp_batch_wasm, init_panic_hook } from '../wasm-geometry/pkg/svgnest_wasm.js';

let wasmReady = false;
let initPromise: Promise<void> | null = null;

interface Point {
  X: number;
  Y: number;
}

// Input and output use same format: { X, Y } for points
// The WASM serde is configured to use X/Y uppercase

interface NfpResult {
  key: string;
  nfp: Point[][] | null;
}

async function initWasm(wasmUrl?: string): Promise<void> {
  if (wasmReady) return;
  if (initPromise) return initPromise;
  
  initPromise = (async () => {
    try {
      if (wasmUrl) {
        await init(wasmUrl);
      } else {
        await init();
      }
      init_panic_hook();
      wasmReady = true;
    } catch (err) {
      console.error('Failed to initialize WASM:', err);
      throw err;
    }
  })();
  
  return initPromise;
}

if (typeof self !== 'undefined') {
  self.onmessage = async function(e: MessageEvent) {
    const { type, id, data } = e.data;
    
    try {
      if (type === 'init') {
        await initWasm(data?.wasmUrl);
        self.postMessage({ id, result: 'ready' });
        return;
      }
      
      // Ensure WASM is initialized
      await initWasm();
      
      if (type === 'batch') {
        const { pairs, exploreConcave } = data;
        
        // Call WASM batch function directly - serde handles the X/Y format
        const results: NfpResult[] = calculate_nfp_batch_wasm(pairs, exploreConcave);
        
        self.postMessage({ id, results });
      } else {
        throw new Error(`Unknown message type: ${type}`);
      }
    } catch (err: any) {
      console.error('WASM worker error:', err);
      self.postMessage({ id, error: err.message || String(err) });
    }
  };
  
  // Auto-initialize WASM when worker starts
  initWasm().catch(err => {
    console.error('Auto-init WASM failed:', err);
  });
}

export { initWasm };
