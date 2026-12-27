import { placePaths } from '../placement-logic.js';
import { calculateNFP } from '../nfp-logic.js';
import { initClipper, isClipperReady } from './clipper.js';

let clipperInitPromise: Promise<void> | null = null;
let workerNfpCache: Record<string, any> = {};
let workerScaledCache = new Map<string, any>();
let workerBinScaledCache = new Map<string, any>();

async function ensureClipperReady(): Promise<void> {
  if (isClipperReady()) return;
  if (!clipperInitPromise) {
    clipperInitPromise = initClipper().then(() => {});
  }
  return clipperInitPromise;
}

if (typeof self !== 'undefined') {
  // Initialize clipper immediately when worker starts
  ensureClipperReady().catch(err => {
    console.error('Failed to initialize clipper:', err);
  });

  self.onmessage = async function (e: MessageEvent) {
    const { type, data, id } = e.data;

    try {
      // Ensure clipper is ready before processing
      await ensureClipperReady();

      let result;
      if (type === 'resetCache') {
        workerNfpCache = {};
        workerScaledCache = new Map();
        workerBinScaledCache = new Map();
        result = true;
      } else if (type === 'syncNfp') {
        const { keys, polyCounts, vertCounts, coords } = data as {
          keys: string[];
          polyCounts: Int32Array;
          vertCounts: Int32Array;
          coords: Float64Array;
        };
        let vOff = 0;
        let cOff = 0;
        for (let i = 0; i < keys.length; i++) {
          const pCount = polyCounts[i];
          const polys = new Array(pCount);
          for (let p = 0; p < pCount; p++) {
            const vLen = vertCounts[vOff++];
            const pts = new Array(vLen);
            for (let v = 0; v < vLen; v++) {
              pts[v] = { X: coords[cOff++], Y: coords[cOff++] };
            }
            polys[p] = pts;
          }
          workerNfpCache[keys[i]] = polys;
        }
        result = true;
      } else if (type === 'nfp') {
        result = calculateNFP(data);
      } else if (type === 'nfpBatch') {
        const { pairs, searchEdges, useHoles } = data;
        result = new Array(pairs.length);
        for (let i = 0; i < pairs.length; i++) {
          result[i] = calculateNFP({ pair: pairs[i], searchEdges, useHoles });
        }
      } else if (type === 'place') {
        result = placePaths(data.useWorkerCache
          ? { ...data, nfpCache: workerNfpCache, scaledCache: workerScaledCache, binScaledCache: workerBinScaledCache }
          : data);
      } else {
        throw new Error('Unknown message type: ' + type);
      }
      self.postMessage({ id, result });
    } catch (err: any) {
      console.error(err);
      self.postMessage({ id, error: err.message });
    }
  };
}
