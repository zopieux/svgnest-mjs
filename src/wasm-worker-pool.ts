/**
 * WASM Worker Pool for Parallel NFP Calculation
 * 
 * Manages multiple Web Workers, each running a WASM instance,
 * to parallelize NFP (No-Fit Polygon) calculations.
 * 
 * This provides ~6.9x faster NFP calculation per core compared to JS.
 */

import type { Point, Polygon } from './types.js';

// Worker URL detection - works in both Vite dev and production
function getWorkerUrl(): string | URL {
  // In Vite dev mode, use the source file
  // In production, use the built worker file
  try {
    // @ts-ignore - Vite adds import.meta.env
    const isDev = typeof import.meta !== 'undefined' && import.meta.env?.DEV;
    // @ts-ignore
    const baseUrl = typeof import.meta !== 'undefined' ? import.meta.url : undefined;
    
    if (isDev && baseUrl) {
      // Vite dev mode - use source file
      return new URL('./wasm-nfp-worker.ts', baseUrl);
    }
    if (baseUrl) {
      // Production - use the built worker file relative to the main bundle
      return new URL('./wasm-nfp-worker.js', baseUrl);
    }
  } catch (e) {
    // Fallback for environments without import.meta
  }
  // Fallback - assume production path
  return './wasm-nfp-worker.js';
}

interface NfpPairKey {
  A: number;
  B: number;
  inside: boolean;
  Arotation: number;
  Brotation: number;
}

interface NfpPair {
  A: Polygon;
  B: Polygon;
  key: NfpPairKey;
}

// WASM expects points with X/Y uppercase (via serde rename)
interface WasmNfpPairInput {
  a: Array<{ X: number; Y: number }>;
  b: Array<{ X: number; Y: number }>;
  inside: boolean;
  key: string;
}

interface WorkerMessage {
  id: string;
  results?: Array<{ key: string; nfp: Point[][] | null }>;
  error?: string;
  result?: string;
}

interface WorkerWithState extends Worker {
  busy: boolean;
  ready: boolean;
}

export class WasmWorkerPool {
  private workers: WorkerWithState[] = [];
  private pendingCallbacks: Map<string, (err: Error | null, results?: any) => void> = new Map();
  private numWorkers: number;
  private wasmUrl?: string;
  private workerUrl?: string | URL;
  private initPromise: Promise<void> | null = null;

  constructor(options?: { numWorkers?: number; wasmUrl?: string; workerUrl?: string }) {
    this.numWorkers = options?.numWorkers ?? 
      (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 4);
    this.wasmUrl = options?.wasmUrl;
    this.workerUrl = options?.workerUrl ?? getWorkerUrl();
  }

  /**
   * Initialize the worker pool
   */
  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    
    this.initPromise = this._init();
    return this.initPromise;
  }

  private async _init(): Promise<void> {
    const initPromises: Promise<void>[] = [];

    for (let i = 0; i < this.numWorkers; i++) {
      let worker: WorkerWithState;
      
      try {
        // Create worker from URL
        worker = new Worker(this.workerUrl!, { type: 'module' }) as WorkerWithState;
      } catch (err) {
        console.error('Failed to create WASM worker:', err);
        throw err;
      }
      
      worker.busy = false;
      worker.ready = false;
      worker.onmessage = this.handleMessage.bind(this, worker);
      worker.onerror = (err: ErrorEvent) => {
        console.error('Worker error:', err);
      };
      
      this.workers.push(worker);

      // Initialize the worker
      const initId = `init_${i}_${Date.now()}`;
      const initPromise = new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Worker initialization timed out'));
        }, 30000);
        
        this.pendingCallbacks.set(initId, (err, _result) => {
          clearTimeout(timeout);
          if (err) {
            reject(err);
          } else {
            worker.ready = true;
            resolve();
          }
        });
      });

      worker.postMessage({ type: 'init', id: initId, data: { wasmUrl: this.wasmUrl } });
      initPromises.push(initPromise);
    }

    await Promise.all(initPromises);
  }

  private handleMessage(worker: WorkerWithState, e: MessageEvent<WorkerMessage>): void {
    worker.busy = false;
    const { id, results, error, result } = e.data;

    const callback = this.pendingCallbacks.get(id);
    if (callback) {
      this.pendingCallbacks.delete(id);
      if (error) {
        callback(new Error(error));
      } else {
        callback(null, results ?? result);
      }
    }
  }

  /**
   * Calculate NFPs for a list of pairs in parallel
   */
  async calculateNfpBatch(
    pairs: NfpPair[],
    exploreConcave: boolean
  ): Promise<Array<{ key: NfpPairKey; value: Point[][] | null }>> {
    if (pairs.length === 0) return [];
    
    // Ensure workers are initialized
    await this.init();

    // Convert pairs to WASM format and split into chunks
    const wasmPairs = pairs.map(p => this.toWasmPair(p));
    const chunks = this.splitIntoChunks(wasmPairs, this.numWorkers);

    // Process chunks in parallel
    const chunkResults = await Promise.all(
      chunks.map((chunk, i) => this.processBatch(chunk, exploreConcave, i))
    );

    // Flatten and convert results back
    const results: Array<{ key: NfpPairKey; value: Point[][] | null }> = [];
    
    for (const chunkResult of chunkResults) {
      for (const result of chunkResult) {
        const key = this.parseKey(result.key);
        results.push({
          key,
          value: result.nfp
        });
      }
    }

    return results;
  }

  private toWasmPair(pair: NfpPair): WasmNfpPairInput {
    const keyStr = `${pair.key.A}|${pair.key.B}|${pair.key.inside ? 1 : 0}|${pair.key.Arotation}|${pair.key.Brotation}`;
    // Polygon extends Array<Point>, points have X/Y which matches WASM expectation
    return {
      a: pair.A.map(p => ({ X: p.X, Y: p.Y })),
      b: pair.B.map(p => ({ X: p.X, Y: p.Y })),
      inside: pair.key.inside,
      key: keyStr
    };
  }

  private parseKey(keyStr: string): NfpPairKey {
    const parts = keyStr.split('|');
    return {
      A: parseInt(parts[0], 10),
      B: parseInt(parts[1], 10),
      inside: parts[2] === '1',
      Arotation: parseFloat(parts[3]),
      Brotation: parseFloat(parts[4])
    };
  }

  private splitIntoChunks<T>(arr: T[], numChunks: number): T[][] {
    const chunks: T[][] = [];
    const chunkSize = Math.ceil(arr.length / numChunks);
    
    for (let i = 0; i < arr.length; i += chunkSize) {
      chunks.push(arr.slice(i, i + chunkSize));
    }
    
    return chunks;
  }

  private processBatch(
    pairs: WasmNfpPairInput[],
    exploreConcave: boolean,
    workerIndex: number
  ): Promise<Array<{ key: string; nfp: Point[][] | null }>> {
    return new Promise((resolve, reject) => {
      if (pairs.length === 0) {
        resolve([]);
        return;
      }

      const worker = this.workers[workerIndex % this.workers.length];
      const id = `batch_${workerIndex}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      this.pendingCallbacks.set(id, (err, results) => {
        if (err) {
          reject(err);
        } else {
          resolve(results || []);
        }
      });

      worker.busy = true;
      worker.postMessage({
        type: 'batch',
        id,
        data: { pairs, exploreConcave }
      });
    });
  }

  /**
   * Terminate all workers
   */
  terminate(): void {
    for (const worker of this.workers) {
      worker.terminate();
    }
    this.workers = [];
    this.pendingCallbacks.clear();
    this.initPromise = null;
  }
}

export default WasmWorkerPool;
