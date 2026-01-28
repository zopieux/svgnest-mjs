import { placePaths } from '../placement-logic.js';
import { calculateNFP } from '../nfp-logic.js';
import { initClipper, isClipperReady } from './clipper.js';

let clipperInitPromise: Promise<void> | null = null;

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
      if (type === 'nfp') {
        result = calculateNFP(data);
      } else if (type === 'place') {
        result = placePaths(data);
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
