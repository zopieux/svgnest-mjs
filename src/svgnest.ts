import SvgParser from './util/parser.js';
import GeometryUtil from './util/geometry.js';
import { CanonicalMeta, makeNfpKey, resolveCanonicalPair } from './util/nfp-key.js';
import GeneticAlgorithm from './genetic-algorithm.js';
import * as clipper from './util/clipper.js';
export { initClipper } from './util/clipper.js';
// @ts-ignore
import SvgWorker from './util/worker.js?worker';
import WebWorker from 'web-worker';
import { Point, Polygon, SerializedPolygon, Config, Placement, Result } from './types.js';

function shiftPoints(pts: Point[], ox: number, oy: number): Polygon {
  const shifted = new Array(pts.length) as unknown as Polygon;
  for (let i = 0; i < pts.length; i++) {
    shifted[i] = { X: pts[i].X - ox, Y: pts[i].Y - oy };
  }
  return shifted;
}

function makeCanonPolygon(poly: Polygon, includeHoles: boolean): Polygon {
  const ox = poly[0].X;
  const oy = poly[0].Y;
  const canon = shiftPoints(poly, ox, oy);
  if (includeHoles && poly.children && poly.children.length > 0) {
    canon.children = poly.children.map(c => shiftPoints(c, ox, oy));
  }
  return canon;
}

function encodePoints(pts: Point[]): string {
  return pts.map(p => `${Math.round(p.X * 10000)},${Math.round(p.Y * 10000)}`).join(';');
}

function shapeSignature(canon: Polygon): string {
  const rings = canon.children && canon.children.length > 0 ? [canon, ...canon.children] : [canon];
  return rings.map(encodePoints).join(';H;');
}

function serializePolygon(p: Polygon): SerializedPolygon {
  const sp: SerializedPolygon = {
    points: p.map((pt) => ({ X: pt.X, Y: pt.Y }))
  };
  if (p.children && p.children.length > 0) {
    sp.children = p.children.map(serializePolygon);
  }
  return sp;
}

// Dynamic import for WASM worker pool (browser-only, uses Vite's ?worker syntax)
type WasmWorkerPoolType = import('./wasm-worker-pool.js').WasmWorkerPool;
let WasmWorkerPoolClass: (new (options?: any) => WasmWorkerPoolType) | null = null;

async function loadWasmWorkerPool(): Promise<typeof WasmWorkerPoolClass> {
  if (WasmWorkerPoolClass) return WasmWorkerPoolClass;
  try {
    const mod = await import('./wasm-worker-pool.js');
    WasmWorkerPoolClass = mod.WasmWorkerPool;
    return WasmWorkerPoolClass;
  } catch (e) {
    console.warn('WASM worker pool not available:', e);
    return null;
  }
}

const WorkerCtor = (typeof Worker !== 'undefined') ? Worker : WebWorker;

interface WorkerWithStatus extends Worker {
  busy?: boolean;
}

export class SvgNest {
  private svg: SVGSVGElement | null = null;
  private parts: Element[] | null = null;
  private tree: Polygon[] | null = null;
  private bin: Element | null = null;
  private binPolygon: Polygon | null = null;
  private binBounds: { x: number; y: number; width: number; height: number } | null = null;
  private nfpCache: Record<string, Point[][]> = {};
  private configData: Config = {
    clipperScale: 1000000, // Reduced from 10^7 to 10^6 to avoid BigInt overhead
    curveTolerance: 0.3,
    spacing: 0,
    rotations: 4,
    populationSize: 10,
    mutationRate: 10,
    useHoles: false,
    exploreConcave: false,
    workerUrl: null,
    useWasm: false,
    wasmUrl: null,
    wasmWorkerUrl: null
  };

  private working = false;
  private running = false;
  private GA: GeneticAlgorithm | null = null;
  private best: Result | null = null;
  private workerTimer: ReturnType<typeof setTimeout> | null = null;
  private progress = 0;
  
  private workers: WorkerWithStatus[] = [];
  private wasmWorkerPool: WasmWorkerPoolType | null = null;
  private workerQueue: Record<string, (err: any, res: any) => void> = {};
  private activeTasks = 0;
  private taskIdCounter = 0;
  private pendingTasks: { type: string; data: any; id: string }[] = [];
  private pendingHead = 0;
  private onProgress: ((p: number) => void) | null = null;
  private canonShapes: Polygon[] = [];
  private canonicalMeta: CanonicalMeta = { shapeIds: [], origins: [], hasHoles: [] };
  private nfpLog: [string, Point[][]][] = [];
  private syncedWorkers = new WeakMap<WorkerWithStatus, number>();

  parseSvg(svgstring: string): SVGSVGElement {
    this.stop();

    this.bin = null;
    this.binPolygon = null;
    this.tree = null;

    this.svg = SvgParser.load(svgstring);
    this.svg = SvgParser.cleanInput();
    this.tree = this.getParts(Array.from(this.svg.childNodes) as Element[]);

    return this.svg;
  }

  setBin(element: Element): void {
    if (!this.svg) {
      return;
    }
    this.bin = element;
  }

  config(c?: Partial<Config>): Config {
    if (!c) {
      return this.configData;
    }

    if (c.curveTolerance !== undefined && !GeometryUtil.almostEqual(c.curveTolerance, 0)) {
      this.configData.curveTolerance = c.curveTolerance;
    }
    if (c.rotations !== undefined && c.rotations > 0) {
      this.configData.rotations = c.rotations;
    }
    if (c.populationSize !== undefined && c.populationSize > 2) {
      this.configData.populationSize = c.populationSize;
    }
    if (c.mutationRate !== undefined && c.mutationRate > 0) {
      this.configData.mutationRate = c.mutationRate;
    }
    if (c.useHoles !== undefined) {
      this.configData.useHoles = !!c.useHoles;
    }
    if (c.exploreConcave !== undefined) {
      this.configData.exploreConcave = !!c.exploreConcave;
    }
    for (const k of ['spacing', 'clipperScale', 'workerUrl', 'useWasm', 'wasmUrl', 'wasmWorkerUrl'] as const) {
      if (c[k] !== undefined) {
        (this.configData as any)[k] = c[k];
      }
    }

    SvgParser.config({ tolerance: this.configData.curveTolerance });

    this.best = null;
    this.nfpCache = {};
    this.binPolygon = null;
    this.GA = null;

    return this.configData;
  }

  start(progressCallback: (p: number) => void, displayCallback: (svgs?: SVGSVGElement[], fitness?: number, numPlaced?: number, total?: number) => void): boolean {
    if (!this.svg || !this.bin) {
      return false;
    }

    this.parts = Array.from(this.svg.childNodes) as Element[];
    const binindex = this.parts.indexOf(this.bin);

    if (binindex >= 0) {
      this.parts.splice(binindex, 1);
    }

    this.tree = this.getParts(this.parts.slice(0));

    this.offsetTree(this.tree, 0.5 * this.configData.spacing, this.polygonOffset.bind(this));

    const binPoly = SvgParser.polygonify(this.bin);
    const cleanedBin = this.cleanPolygon(binPoly as Polygon);
    if (!cleanedBin || cleanedBin.length < 3) {
      return false;
    }

    this.binPolygon = cleanedBin as Polygon;
    this.binBounds = GeometryUtil.getPolygonBounds(this.binPolygon);

    if (this.configData.spacing > 0) {
      const offsetBin = this.polygonOffset(this.binPolygon, -0.5 * this.configData.spacing);
      if (offsetBin.length === 1) {
        this.binPolygon = offsetBin.pop() as Polygon;
      }
    }

    this.binPolygon.id = -1;

    const normBounds = GeometryUtil.getPolygonBounds(this.binPolygon)!;
    for (let i = 0; i < this.binPolygon.length; i++) {
      this.binPolygon[i].X -= normBounds.x;
      this.binPolygon[i].Y -= normBounds.y;
    }

    this.binPolygon.width = normBounds.width;
    this.binPolygon.height = normBounds.height;

    if (GeometryUtil.polygonArea(this.binPolygon) > 0) {
      this.binPolygon.reverse();
    }

    this.normalizeTree(this.tree);
    
    this.nfpCache = {};
    this.nfpLog = [];
    this.buildCanonicalShapes(this.tree, this.configData.useHoles);
    this.initWorkers();

    this.working = false;
    this.running = true;

    const scheduleNext = () => {
      if (!this.running) return;
      this.workerTimer = setTimeout(() => {
        if (!this.running) return;
        if (!this.working && this.tree && this.binPolygon) {
          this.working = true;
          this.launchWorkers(this.tree, this.binPolygon, this.configData, progressCallback, displayCallback, scheduleNext);
        }
      }, 0);
    };

    scheduleNext();
    
    return true;
  }
  
  buildCanonicalShapes(tree: Polygon[], useHoles: boolean): void {
    const sigToId = new Map<string, number>();
    const canonShapes: Polygon[] = [];
    const shapeIds: number[] = [];
    const origins: Point[] = [];
    const hasHoles: boolean[] = [];

    for (let i = 0; i < tree.length; i++) {
      const p = tree[i];
      const pid = p.id!;
      origins[pid] = { X: p[0].X, Y: p[0].Y };
      const canon = makeCanonPolygon(p, useHoles);
      const sig = shapeSignature(canon);
      let sId = sigToId.get(sig);
      if (sId === undefined) {
        sId = canonShapes.length;
        sigToId.set(sig, sId);
        canon.id = sId;
        canonShapes.push(canon);
        hasHoles[sId] = !!(canon.children && canon.children.length > 0);
      }
      shapeIds[pid] = sId;
    }

    this.canonShapes = canonShapes;
    this.canonicalMeta = { shapeIds, origins, hasHoles };
  }

  initWorkers(): void {
      this.workers.forEach(w => w.terminate());
      this.workers = [];
      
      // If WASM is enabled, also initialize the WASM worker pool (async)
      if (this.configData.useWasm) {
          if (this.wasmWorkerPool) {
              this.wasmWorkerPool.terminate();
              this.wasmWorkerPool = null;
          }
          // Load WASM worker pool dynamically (browser-only)
          loadWasmWorkerPool().then(WasmWorkerPoolCtor => {
              if (!WasmWorkerPoolCtor) {
                  console.warn('WASM workers not available, falling back to JS workers');
                  this.configData.useWasm = false;
                  return;
              }
              this.wasmWorkerPool = new WasmWorkerPoolCtor({
                  wasmUrl: this.configData.wasmUrl ?? undefined,
                  workerUrl: this.configData.wasmWorkerUrl ?? undefined
              });
              // Initialize async - it will be ready by the time we need it
              this.wasmWorkerPool.init().catch(err => {
                  console.error('Failed to initialize WASM worker pool:', err);
                  this.configData.useWasm = false; // Fall back to JS workers
              });
          }).catch(err => {
              console.warn('WASM workers not available:', err);
              this.configData.useWasm = false;
          });
      }
      
      const hw = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : 4;
      const concurrency = Math.max(1, Math.min(hw, Math.max(4, Math.min(this.configData.populationSize, 12))));
      
      for(let i=0; i<concurrency; i++) {
          let worker: WorkerWithStatus;
          if (this.configData.workerUrl) {
              worker = new WorkerCtor(this.configData.workerUrl, { type: 'module' });
          } else {
              worker = new SvgWorker();
          }
          
          worker.onmessage = this.handleWorkerMessage.bind(this, worker);
          worker.busy = false;
          this.workers.push(worker);
      }
  }
  
  handleWorkerMessage(worker: WorkerWithStatus, e: MessageEvent): void {
      worker.busy = false;
      this.activeTasks--;
      const { id, result, error } = e.data;
      
      const taskCallback = this.workerQueue[id];
      if (taskCallback) {
          delete this.workerQueue[id];
          taskCallback(error, result);
      }
      
      this.processQueue();
  }
  
  runTask(type: string, data: any, cb: (err: any, res: any) => void): void {
      const worker = this.workers.find(w => !w.busy);
      const id = String(++this.taskIdCounter);
      this.workerQueue[id] = cb;
      if (worker) {
          worker.busy = true;
          this.activeTasks++;
          worker.postMessage({ type, data, id });
      } else {
          this.pendingTasks.push({ type, data, id });
      }
  }
  
  processQueue(): void {
      while (this.pendingHead < this.pendingTasks.length) {
          const worker = this.workers.find(w => !w.busy);
          if (!worker) return;
          const task = this.pendingTasks[this.pendingHead++];
          worker.busy = true;
          this.activeTasks++;
          worker.postMessage(task);
      }
      if (this.pendingHead > 0 && this.pendingHead === this.pendingTasks.length) {
          this.pendingTasks = [];
          this.pendingHead = 0;
      }
  }


  sendToWorker(worker: WorkerWithStatus, type: string, data: any): Promise<any> {
      return new Promise((resolve, reject) => {
          const id = String(++this.taskIdCounter);
          this.workerQueue[id] = (err, res) => {
              if (err) reject(err);
              else resolve(res);
          };
          worker.busy = true;
          this.activeTasks++;
          worker.postMessage({ type, data, id });
      });
  }

  private packNfpEntries(entries: [string, Point[][]][]): {
      keys: string[];
      polyCounts: Int32Array;
      vertCounts: Int32Array;
      coords: Float64Array;
  } {
      const n = entries.length;
      const keys = new Array<string>(n);
      const polyCounts = new Int32Array(n);
      let totalPolys = 0;
      let totalVerts = 0;
      for (let i = 0; i < n; i++) {
          keys[i] = entries[i][0];
          const polys = entries[i][1];
          const pLen = polys ? polys.length : 0;
          polyCounts[i] = pLen;
          totalPolys += pLen;
          for (let p = 0; p < pLen; p++) {
              totalVerts += polys[p].length;
          }
      }
      const vertCounts = new Int32Array(totalPolys);
      const coords = new Float64Array(totalVerts * 2);
      let vOff = 0;
      let cOff = 0;
      for (let i = 0; i < n; i++) {
          const polys = entries[i][1];
          const pLen = polys ? polys.length : 0;
          for (let p = 0; p < pLen; p++) {
              const poly = polys[p];
              const vLen = poly.length;
              vertCounts[vOff++] = vLen;
              for (let v = 0; v < vLen; v++) {
                  coords[cOff++] = poly[v].X;
                  coords[cOff++] = poly[v].Y;
              }
          }
      }
      return { keys, polyCounts, vertCounts, coords };
  }

  syncWorkerCaches(maxWorkers?: number): Promise<WorkerWithStatus[]> {
      const targetLen = this.nfpLog.length;
      const count = maxWorkers !== undefined ? Math.min(maxWorkers, this.workers.length) : this.workers.length;
      const subset = this.workers.slice(0, count);
      const promises: Promise<any>[] = [];
      const packedByStart = new Map<number, ReturnType<SvgNest['packNfpEntries']>>();
      for (let i = 0; i < subset.length; i++) {
          const w = subset[i];
          const synced = this.syncedWorkers.get(w) ?? 0;
          if (synced < targetLen) {
              let packed = packedByStart.get(synced);
              if (!packed) {
                  packed = this.packNfpEntries(this.nfpLog.slice(synced));
                  packedByStart.set(synced, packed);
              }
              this.syncedWorkers.set(w, targetLen);
              promises.push(this.sendToWorker(w, 'syncNfp', packed));
          }
      }
      return promises.length > 0 ? Promise.all(promises).then(() => subset) : Promise.resolve(subset);
  }

  resetWorkerCaches(): Promise<void> {
      this.nfpCache = {};
      this.nfpLog = [];
      const promises: Promise<any>[] = [];
      for (let i = 0; i < this.workers.length; i++) {
          const w = this.workers[i];
          this.syncedWorkers.set(w, 0);
          promises.push(this.sendToWorker(w, 'resetCache', {}));
      }
      return promises.length > 0 ? Promise.all(promises).then(() => {}) : Promise.resolve();
  }

  runNfpBatched(pairs: any[], env: { searchEdges: boolean; useHoles: boolean }): Promise<any[]> {
      if (pairs.length === 0) return Promise.resolve([]);
      const numChunks = Math.min(pairs.length, Math.max(1, this.workers.length * 4));
      const chunkSize = Math.ceil(pairs.length / numChunks);
      const chunks: any[][] = [];
      for (let i = 0; i < pairs.length; i += chunkSize) {
          chunks.push(pairs.slice(i, i + chunkSize));
      }
      return new Promise((resolve, reject) => {
          const out: any[] = [];
          let completedChunks = 0;
          let completedPairs = 0;
          let hasError = false;
          for (let c = 0; c < chunks.length; c++) {
              const chunk = chunks[c];
              this.runTask('nfpBatch', { pairs: chunk, ...env }, (err, res) => {
                  if (hasError) return;
                  if (err) {
                      hasError = true;
                      reject(err);
                      return;
                  }
                  for (let i = 0; i < res.length; i++) {
                      if (res[i]) out.push(res[i]);
                  }
                  completedPairs += chunk.length;
                  completedChunks++;
                  if (this.onProgress) {
                      this.progress = completedPairs / pairs.length;
                      this.onProgress(this.progress);
                  }
                  if (completedChunks === chunks.length) {
                      resolve(out);
                  }
              });
          }
      });
  }

  launchWorkers(tree: Polygon[], binPolygon: Polygon, config: Config, progressCallback: (p: number) => void, displayCallback: (svgs?: SVGSVGElement[], fitness?: number, numPlaced?: number, total?: number) => void, onDone?: () => void): void {
    this.onProgress = progressCallback;

    if (this.GA === null) {
      const adam = tree.slice(0);

      adam.sort((a, b) => {
        return Math.abs(GeometryUtil.polygonArea(b)) - Math.abs(GeometryUtil.polygonArea(a));
      });

      this.GA = new GeneticAlgorithm(adam, binPolygon, config);
    }

    let unevaluated = this.GA.population.filter(ind => !ind.fitness);
    if (unevaluated.length === 0) {
      this.GA.generation();
      unevaluated = this.GA.population.filter(ind => !ind.fitness);
    }

    // Evaluate individual 0 alone first so time-to-first-result stays minimal
    const batch = (this.best === null && unevaluated.length > 1) ? [unevaluated[0]] : unevaluated;
    const useHoles = config.useHoles;
    const useCanonical = !config.useWasm && this.canonShapes.length > 0;

    const resetPromise = this.nfpLog.length > 250000 ? this.resetWorkerCaches() : Promise.resolve();

    resetPromise.then(() => {
      const nfpPairs: any[] = [];
      const queuedKeys = new Set<string>();
      const enqueueNfp = (
        key: { A: number; B: number; inside: boolean; Arotation: number; Brotation: number },
        A: Polygon,
        B: Polygon,
        keyStr: string
      ) => {
        if (this.nfpCache[keyStr] || queuedKeys.has(keyStr)) return;
        queuedKeys.add(keyStr);
        const Achildren = (!key.inside && useHoles && A.children && A.children.length > 0)
          ? A.children.map(serializePolygon)
          : undefined;
        nfpPairs.push(Achildren ? { A, Achildren, B, key } : { A, B, key });
      };

      for (let b = 0; b < batch.length; b++) {
        const ind = batch[b];
        const placelist = ind.placement;
        const rotations = ind.rotation;
        for (let i = 0; i < placelist.length; i++) {
          const part = placelist[i];
          const pId = part.id!;
          const pRot = rotations[i];
          const bShape = useCanonical ? this.canonicalMeta.shapeIds[pId] : pId;
          const bPoly = useCanonical ? this.canonShapes[bShape] : part;
          enqueueNfp(
            { A: binPolygon.id!, B: bShape, inside: true, Arotation: 0, Brotation: pRot },
            binPolygon,
            bPoly,
            makeNfpKey(binPolygon.id!, bShape, true, 0, pRot)
          );
          for (let j = 0; j < i; j++) {
            const placed = placelist[j];
            const rA = rotations[j];
            if (useCanonical) {
              const pair = resolveCanonicalPair(this.canonicalMeta, placed.id!, rA, pId, pRot, useHoles);
              enqueueNfp(
                { A: pair.cA, B: pair.cB, inside: false, Arotation: 0, Brotation: pair.cRot },
                this.canonShapes[pair.cA],
                this.canonShapes[pair.cB],
                pair.key
              );
            } else {
              enqueueNfp(
                { A: placed.id!, B: pId, inside: false, Arotation: rA, Brotation: pRot },
                placed,
                part,
                makeNfpKey(placed.id!, pId, false, rA, pRot)
              );
            }
          }
        }
      }

      const nfpPromise = this.configData.useWasm && this.wasmWorkerPool
        ? this.wasmWorkerPool.calculateNfpBatch(nfpPairs, config.exploreConcave)
        : this.runNfpBatched(nfpPairs, {
            searchEdges: config.exploreConcave,
            useHoles: config.useHoles
          });

      return nfpPromise;
    }).then((generatedNfp) => {
      if (generatedNfp) {
        for (let i = 0; i < generatedNfp.length; i++) {
          const Nfp = generatedNfp[i];
          if (Nfp) {
            const nfpKeyStr = makeNfpKey(Nfp.key.A, Nfp.key.B, Nfp.key.inside, Nfp.key.Arotation, Nfp.key.Brotation);
            this.nfpCache[nfpKeyStr] = Nfp.value;
            this.nfpLog.push([nfpKeyStr, Nfp.value]);
          }
        }
      }
      return this.syncWorkerCaches(batch.length);
    }).then((syncedSubset) => {
      if (!this.running || !syncedSubset) {
        this.working = false;
        return;
      }

      const binArea = Math.abs(GeometryUtil.polygonArea(binPolygon));

      return new Promise<void>((resolve, reject) => {
        let completed = 0;
        let hasError = false;

        for (let b = 0; b < batch.length; b++) {
          const ind = batch[b];
          const placelist = ind.placement;
          const rotations = ind.rotation;
          const payload = {
            paths: placelist,
            binPolygon,
            ids: placelist.map(p => p.id!),
            rotations,
            config,
            useWorkerCache: true,
            canonical: useCanonical ? this.canonicalMeta : undefined
          };

          const targetWorker = syncedSubset[b % syncedSubset.length];
          const onPlace = (err: any, bestresult: any) => {
            if (hasError) return;
            if (err) {
              hasError = true;
              reject(err);
              return;
            }

            if (this.running && bestresult) {
              ind.fitness = bestresult.fitness;
              if (!this.best || bestresult.fitness < this.best.fitness) {
                this.best = bestresult;

                let placedArea = 0;
                let totalArea = 0;
                const numParts = placelist.length;
                let numPlacedParts = 0;

                for (let i = 0; i < this.best!.placements.length; i++) {
                  totalArea += binArea;
                  for (let j = 0; j < this.best!.placements[i].length; j++) {
                    if (this.tree) {
                      placedArea += Math.abs(GeometryUtil.polygonArea(this.tree[this.best!.placements[i][j].id]));
                      numPlacedParts++;
                    }
                  }
                }
                displayCallback(this.applyPlacement(this.best!.placements), placedArea / totalArea, numPlacedParts, numParts);
              } else {
                displayCallback();
              }
            }

            completed++;
            if (completed === batch.length) {
              resolve();
            }
          };

          if (batch.length <= syncedSubset.length) {
            this.sendToWorker(targetWorker, 'place', payload).then(
              res => onPlace(null, res),
              err => onPlace(err, null)
            );
          } else {
            this.runTask('place', payload, onPlace);
          }
        }
      });
    }).then(() => {
      this.working = false;
      if (this.running && onDone) onDone();
    }).catch((err) => {
      console.error(err);
      this.working = false;
      if (this.running && onDone) onDone();
    });
  }

  normalizeTree(polys: Polygon[]): void {
    for (let i = 0; i < polys.length; i++) {
      const poly = polys[i];
      if (poly.length > 1) {
        const start = poly[0];
        const end = poly[poly.length - 1];
        if (start === end || (GeometryUtil.almostEqual(start.X, end.X) && GeometryUtil.almostEqual(start.Y, end.Y))) {
          poly.pop();
        }
      }
      if (GeometryUtil.polygonArea(poly) > 0) {
        poly.reverse();
      }
      if (poly.children && poly.children.length > 0) {
        this.normalizeTree(poly.children);
      }
    }
  }

  offsetTree(t: Polygon[], offset: number, offsetFunction: (p: Polygon, o: number) => Polygon[]): void {
    for (let i = 0; i < t.length; i++) {
      const offsetpaths = offsetFunction(t[i], offset);
      if (offsetpaths.length === 1) {
        Array.prototype.splice.apply(t[i], ([0, t[i].length] as any).concat(offsetpaths[0]));
      }

      if (t[i].children && t[i].children!.length > 0) {
        this.offsetTree(t[i].children!, -offset, offsetFunction);
      }
    }
  }
  
  getParts(nodes: Element[]): Polygon[] {
    const polygons: Polygon[] = [];

    for (let i = 0; i < nodes.length; i++) {
      let poly = SvgParser.polygonify(nodes[i]) as Polygon;
      poly = this.cleanPolygon(poly) as Polygon;

      if (poly && poly.length > 2 && Math.abs(GeometryUtil.polygonArea(poly)) > this.configData.curveTolerance * this.configData.curveTolerance) {
        poly.source = i;
        polygons.push(poly);
      }
    }

    toTree(polygons);

    function toTree(list: Polygon[], idstart?: number) {
      const parents: Polygon[] = [];
      let id = idstart || 0;

      for (let i = 0; i < list.length; i++) {
        const p = list[i];

        let ischild = false;
        for (let j = 0; j < list.length; j++) {
          if (j === i) {
            continue;
          }
          if (GeometryUtil.pointInPolygon(p[0], list[j]) === true) {
            if (!list[j].children) {
              list[j].children = [];
            }
            list[j].children!.push(p);
            p.parent = list[j];
            ischild = true;
            break;
          }
        }

        if (!ischild) {
          parents.push(p);
        }
      }

      for (let i = 0; i < list.length; i++) {
        if (parents.indexOf(list[i]) < 0) {
          list.splice(i, 1);
          i--;
        }
      }

      for (let i = 0; i < parents.length; i++) {
        parents[i].id = id;
        id++;
      }

      for (let i = 0; i < parents.length; i++) {
        if (parents[i].children) {
          id = toTree(parents[i].children!, id);
        }
      }

      return id;
    }

    return polygons;
  }

  polygonOffset(polygon: Polygon, offset: number): Polygon[] {
    if (!offset || offset === 0 || GeometryUtil.almostEqual(offset, 0)) {
      return [polygon];
    }

    const scale = this.configData.clipperScale;
    const p = this.svgToClipper(polygon);
    const newpaths = clipper.offsetPolygon(
      p,
      offset * scale,
      clipper.JoinType.Round,
      clipper.EndType.ClosedPolygon,
      2,
      this.configData.curveTolerance * scale
    );

    const cleanDist = 0.5 * this.configData.curveTolerance * scale;
    return newpaths.map(np => {
      const cleaned = clipper.cleanPolygon(np, cleanDist);
      return this.clipperToSvg(cleaned && cleaned.length >= 3 ? cleaned : np);
    });
  }

  cleanPolygon(polygon: Polygon): Polygon | null {
    const p = this.svgToClipper(polygon);
    const simple = clipper.simplifyPolygon(p, clipper.PolyFillType.NonZero);

    if (!simple || simple.length === 0) {
      return null;
    }

    let biggest = simple[0];
    let biggestarea = Math.abs(clipper.area(biggest));
    for (let i = 1; i < simple.length; i++) {
      const area = Math.abs(clipper.area(simple[i]));
      if (area > biggestarea) {
        biggest = simple[i];
        biggestarea = area;
      }
    }

    const clean = clipper.cleanPolygon(biggest, this.configData.curveTolerance * this.configData.clipperScale);

    if (!clean || clean.length === 0) {
      return null;
    }

    return this.clipperToSvg(clean);
  }

  svgToClipper(polygon: Polygon): Point[] {
    const clip = polygon.map(pt => ({ X: pt.X, Y: pt.Y }));
    clipper.scaleUpPath(clip, this.configData.clipperScale);
    return clip;
  }

  clipperToSvg(polygon: Point[]): Polygon {
    const invScale = 1 / this.configData.clipperScale;
    return polygon.map(pt => ({ X: pt.X * invScale, Y: pt.Y * invScale })) as Polygon;
  }

  applyPlacement(placement: Placement[][]): SVGSVGElement[] {
    const clone: Element[] = [];
    if (!this.parts || !this.svg || !this.binPolygon || !this.bin || !this.binBounds) return [];
    
    for (let i = 0; i < this.parts.length; i++) {
      clone.push(this.parts[i].cloneNode(false) as Element);
    }

    const svglist: SVGSVGElement[] = [];

    for (let i = 0; i < placement.length; i++) {
      const newsvg = this.svg.cloneNode(false) as SVGSVGElement;
      newsvg.setAttribute('viewBox', '0 0 ' + this.binBounds.width + ' ' + this.binBounds.height);
      newsvg.setAttribute('width', this.binBounds.width + 'px');
      newsvg.setAttribute('height', this.binBounds.height + 'px');
      const binclone = this.bin.cloneNode(false) as Element;

      binclone.setAttribute('class', 'bin');
      binclone.setAttribute('transform', 'translate(' + (-this.binBounds.x) + ' ' + (-this.binBounds.y) + ')');
      newsvg.appendChild(binclone);

      for (let j = 0; j < placement[i].length; j++) {
        const p = placement[i][j];
        if (!this.tree) continue;
        const part = this.tree[p.id];

        const partgroup = document.createElementNS(this.svg.namespaceURI, 'g');
        partgroup.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') rotate(' + p.rotation + ')');
        partgroup.appendChild(clone[part.source!]);

        if (part.children && part.children.length > 0) {
          const flattened = this.flattenTree(part.children, true);
          for (let k = 0; k < flattened.length; k++) {
            const c = clone[flattened[k].source!] as Element;
            if (flattened[k].hole && (!c.getAttribute('class') || c.getAttribute('class')!.indexOf('hole') < 0)) {
              c.setAttribute('class', (c.getAttribute('class') || '') + ' hole');
            }
            partgroup.appendChild(c);
          }
        }

        newsvg.appendChild(partgroup);
      }

      svglist.push(newsvg);
    }

    return svglist;
  }
  
  flattenTree(t: Polygon[], hole: boolean): Polygon[] {
    let flat: Polygon[] = [];
    for (let i = 0; i < t.length; i++) {
      flat.push(t[i]);
      t[i].hole = hole;
      const children = t[i].children;
      if (children && children.length > 0) {
        flat = flat.concat(this.flattenTree(children, !hole));
      }
    }

    return flat;
  }

  stop(): void {
    this.running = false;
    this.working = false;
    if (this.workerTimer) {
      clearTimeout(this.workerTimer);
      this.workerTimer = null;
    }
    this.pendingTasks = [];
    this.pendingHead = 0;
    this.workerQueue = {};
    this.activeTasks = 0;
    this.workers.forEach(w => w.terminate());
    this.workers = [];
    if (this.wasmWorkerPool) {
      this.wasmWorkerPool.terminate();
      this.wasmWorkerPool = null;
    }
  }
}

export default SvgNest;
