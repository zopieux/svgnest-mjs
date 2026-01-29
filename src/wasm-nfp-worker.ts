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

let wasmModule: any = null;
let wasmReady = false;
let initPromise: Promise<void> | null = null;

interface Point {
  X: number;
  Y: number;
}

interface NfpResult {
  key: string;
  nfp: Point[][] | null;
}

// Detect the WASM module URL based on environment
function getDefaultWasmUrl(): string {
  // In production, the WASM is in ./wasm/ relative to the worker
  // In dev mode with Vite, it's at the wasm-geometry/pkg path
  try {
    // @ts-ignore - import.meta.url is available in workers
    const workerUrl = new URL(import.meta.url);
    if (workerUrl.pathname.includes('/src/')) {
      // Dev mode - source file location
      return new URL('../wasm-geometry/pkg/svgnest_wasm.js', import.meta.url).href;
    }
    // Production - built worker location
    return new URL('./wasm/svgnest_wasm.js', import.meta.url).href;
  } catch {
    // Fallback
    return './wasm/svgnest_wasm.js';
  }
}

async function initWasm(wasmUrl?: string): Promise<void> {
  if (wasmReady) return;
  if (initPromise) return initPromise;
  
  initPromise = (async () => {
    try {
      const moduleUrl = wasmUrl || getDefaultWasmUrl();
      console.log('[WASM Worker] Loading WASM from:', moduleUrl);
      
      // Dynamic import of the WASM JS wrapper
      wasmModule = await import(/* @vite-ignore */ moduleUrl);
      
      // Initialize the WASM module
      // The init function may need the .wasm file URL
      const wasmBinaryUrl = moduleUrl.replace('svgnest_wasm.js', 'svgnest_wasm_bg.wasm');
      await wasmModule.default(wasmBinaryUrl);
      
      if (wasmModule.init_panic_hook) {
        wasmModule.init_panic_hook();
      }
      
      wasmReady = true;
      console.log('[WASM Worker] WASM initialized successfully');
    } catch (err) {
      console.error('[WASM Worker] Failed to initialize WASM:', err);
      throw err;
    }
  })();
  
  return initPromise;
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  self.onmessage = async function(e: MessageEvent) {
    const { type, id, data } = e.data;
    
    try {
      if (type === 'init') {
        await initWasm(data?.wasmUrl);
        self.postMessage({ id, result: 'ready' });
        return;
      }
      
      // Ensure WASM is initialized
      await initWasm(data?.wasmUrl);
      
      if (type === 'batch') {
        const { pairs, exploreConcave } = data;
        
        if (!wasmModule?.calculate_nfp_batch_wasm) {
          throw new Error('WASM module not properly loaded');
        }
        
        // Call WASM batch function directly - serde handles the X/Y format
        const results: NfpResult[] = wasmModule.calculate_nfp_batch_wasm(pairs, exploreConcave);
        
        self.postMessage({ id, results });
      } else {
        throw new Error(`Unknown message type: ${type}`);
      }
    } catch (err: any) {
      console.error('[WASM Worker] Error:', err);
      self.postMessage({ id, error: err.message || String(err) });
    }
  };
  
  console.log('[WASM Worker] Worker started');
}
