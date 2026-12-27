import SvgParser from './util/parser.js';
import GeometryUtil from './util/geometry.js';
import { getNestWasm } from './util/wasm.js';
export { initNestWasm as initClipper } from './util/wasm.js';
import type { WasmGa } from '../wasm-geometry/pkg/svgnest_wasm.js';
// @ts-ignore
import SvgWorker from './util/worker.js?worker';
import WebWorker from 'web-worker';
import { Point, Polygon, Config, Placement, Result } from './types.js';

interface CanonicalMeta {
  shapeIds: number[];
  origins: Point[];
  hasHoles: boolean[];
}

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
  private GA: WasmGa | null = null;
  private best: Result | null = null;
  private workerTimer: ReturnType<typeof setTimeout> | null = null;
  private progress = 0;
  
  private workers: WorkerWithStatus[] = [];
  private workerQueue: Record<string, (err: any, res: any) => void> = {};
  private activeTasks = 0;
  private taskIdCounter = 0;
  private pendingTasks: { type: string; data: any; id: string; transfer?: Transferable[] }[] = [];
  private pendingHead = 0;
  private onProgress: ((p: number) => void) | null = null;
  private canonShapes: Polygon[] = [];
  private canonicalMeta: CanonicalMeta = { shapeIds: [], origins: [], hasHoles: [] };
  private nfpSeen = new Set<string>();
  private nfpChunks: Int32Array[] = [];
  private nfpEntryCount = 0;
  private syncedWorkers = new WeakMap<WorkerWithStatus, number>();
  private workersInitPromise: Promise<void> = Promise.resolve();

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

    SvgParser.config({ tolerance: this.effectiveCurveTolerance() });

    this.best = null;
    this.binPolygon = null;
    if (this.GA) {
      this.GA.free();
      this.GA = null;
    }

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
    const cleanedBin = this.cleanPolygon(binPoly as Polygon, false);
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
    
    this.nfpSeen.clear();
    this.nfpChunks = [];
    this.nfpEntryCount = 0;
    this.buildCanonicalShapes(this.tree, this.configData.useHoles);
    this.initWorkers();
    const problem = this.packProblem(this.tree, this.binPolygon, this.configData);
    this.workersInitPromise = Promise.all(
      this.workers.map(w => this.sendToWorker(w, 'initProblem', problem))
    ).then(() => {});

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
  
  runTask(type: string, data: any, cb: (err: any, res: any) => void, transfer?: Transferable[]): void {
      const worker = this.workers.find(w => !w.busy);
      const id = String(++this.taskIdCounter);
      this.workerQueue[id] = cb;
      if (worker) {
          worker.busy = true;
          this.activeTasks++;
          if (transfer) worker.postMessage({ type, data, id }, transfer);
          else worker.postMessage({ type, data, id });
      } else {
          this.pendingTasks.push({ type, data, id, transfer });
      }
  }
  
  processQueue(): void {
      while (this.pendingHead < this.pendingTasks.length) {
          const worker = this.workers.find(w => !w.busy);
          if (!worker) return;
          const { type, data, id, transfer } = this.pendingTasks[this.pendingHead++];
          worker.busy = true;
          this.activeTasks++;
          if (transfer) worker.postMessage({ type, data, id }, transfer);
          else worker.postMessage({ type, data, id });
      }
      if (this.pendingHead > 0 && this.pendingHead === this.pendingTasks.length) {
          this.pendingTasks = [];
          this.pendingHead = 0;
      }
  }


  sendToWorker(worker: WorkerWithStatus, type: string, data: any, transfer?: Transferable[]): Promise<any> {
      return new Promise((resolve, reject) => {
          const id = String(++this.taskIdCounter);
          this.workerQueue[id] = (err, res) => {
              if (err) reject(err);
              else resolve(res);
          };
          worker.busy = true;
          this.activeTasks++;
          if (transfer) worker.postMessage({ type, data, id }, transfer);
          else worker.postMessage({ type, data, id });
      });
  }

  private packProblem(tree: Polygon[], binPolygon: Polygon, config: Config) {
    const binCoords = new Float64Array(binPolygon.length * 2);
    for (let i = 0; i < binPolygon.length; i++) {
      binCoords[i * 2] = binPolygon[i].X;
      binCoords[i * 2 + 1] = binPolygon[i].Y;
    }

    const canonMetaArr: number[] = [this.canonShapes.length];
    const canonCoordsArr: number[] = [];
    for (let i = 0; i < this.canonShapes.length; i++) {
      const cs = this.canonShapes[i];
      const holes = config.useHoles && cs.children ? cs.children : [];
      canonMetaArr.push(cs.length, holes.length);
      for (let v = 0; v < cs.length; v++) {
        canonCoordsArr.push(cs[v].X, cs[v].Y);
      }
      for (let h = 0; h < holes.length; h++) {
        const hole = holes[h];
        canonMetaArr.push(hole.length);
        for (let v = 0; v < hole.length; v++) {
          canonCoordsArr.push(hole[v].X, hole[v].Y);
        }
      }
    }

    const partShapeIds = new Int32Array(tree.length);
    const originsFlat = new Float64Array(tree.length * 2);
    for (let i = 0; i < tree.length; i++) {
      const id = tree[i].id!;
      partShapeIds[id] = this.canonicalMeta.shapeIds[id];
      const orig = this.canonicalMeta.origins[id];
      originsFlat[id * 2] = orig.X;
      originsFlat[id * 2 + 1] = orig.Y;
    }

    return {
      wasmModule: getNestWasm().wasmModule,
      binCoords,
      canonMeta: new Int32Array(canonMetaArr),
      canonCoords: new Float64Array(canonCoordsArr),
      partShapeIds,
      originsFlat,
      numRot: Math.max(config.rotations || 1, 1),
      useHoles: !!config.useHoles,
      exploreConcave: !!config.exploreConcave
    };
  }

  private concatChunks(chunks: Int32Array[]): Int32Array {
    let totalEntries = 0;
    let totalInts = 1;
    for (let i = 0; i < chunks.length; i++) {
      totalEntries += chunks[i][0];
      totalInts += chunks[i].length - 1;
    }
    const merged = new Int32Array(totalInts);
    merged[0] = totalEntries;
    let off = 1;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (c.length > 1) {
        merged.set(c.subarray(1), off);
        off += c.length - 1;
      }
    }
    return merged;
  }

  syncWorkerCaches(maxWorkers?: number): Promise<WorkerWithStatus[]> {
      const targetLen = this.nfpChunks.length;
      const count = maxWorkers !== undefined ? Math.min(maxWorkers, this.workers.length) : this.workers.length;
      const subset = this.workers.slice(0, count);
      const promises: Promise<any>[] = [];
      const packedByStart = new Map<number, Int32Array>();
      for (let i = 0; i < subset.length; i++) {
          const w = subset[i];
          const synced = this.syncedWorkers.get(w) ?? 0;
          if (synced < targetLen) {
              let packed = packedByStart.get(synced);
              if (!packed) {
                  packed = this.concatChunks(this.nfpChunks.slice(synced));
                  packedByStart.set(synced, packed);
              }
              this.syncedWorkers.set(w, targetLen);
              promises.push(this.sendToWorker(w, 'syncNfp', { packed }));
          }
      }
      return promises.length > 0 ? Promise.all(promises).then(() => subset) : Promise.resolve(subset);
  }

  resetWorkerCaches(): Promise<void> {
      this.nfpSeen.clear();
      this.nfpChunks = [];
      this.nfpEntryCount = 0;
      const promises: Promise<any>[] = [];
      for (let i = 0; i < this.workers.length; i++) {
          const w = this.workers[i];
          this.syncedWorkers.set(w, 0);
          promises.push(this.sendToWorker(w, 'resetCache', {}));
      }
      return promises.length > 0 ? Promise.all(promises).then(() => {}) : Promise.resolve();
  }

  runNfpBatched(tasks: number[]): Promise<void> {
      const taskCount = tasks.length / 4;
      if (taskCount === 0) return Promise.resolve();
      const numChunks = Math.min(taskCount, Math.max(1, this.workers.length * 4));
      const chunkTasks = Math.ceil(taskCount / numChunks);
      const chunks: Int32Array[] = [];
      for (let i = 0; i < taskCount; i += chunkTasks) {
          const end = Math.min(taskCount, i + chunkTasks);
          chunks.push(Int32Array.from(tasks.slice(i * 4, end * 4)));
      }
      return new Promise((resolve, reject) => {
          let completedChunks = 0;
          let completedPairs = 0;
          let hasError = false;
          for (let c = 0; c < chunks.length; c++) {
              const chunk = chunks[c];
              const chunkLen = chunk.length / 4;
              this.runTask('nfpBatch', { tasks: chunk }, (err, res: Int32Array) => {
                  if (hasError) return;
                  if (err) {
                      hasError = true;
                      reject(err);
                      return;
                  }
                  if (res && res.length > 1 && res[0] > 0) {
                      this.nfpChunks.push(res);
                      this.nfpEntryCount += res[0];
                  }
                  completedPairs += chunkLen;
                  completedChunks++;
                  if (this.onProgress) {
                      this.progress = completedPairs / taskCount;
                      this.onProgress(this.progress);
                  }
                  if (completedChunks === chunks.length) {
                      resolve();
                  }
              }, [chunk.buffer]);
          }
      });
  }

  private unpackPlacement(buf: Float64Array, binArea: number): Result {
    const fitness = buf[0];
    const unplacedCount = buf[1];
    const numBins = buf[2];
    let off = 3;
    const placements: Placement[][] = new Array(numBins);
    for (let b = 0; b < numBins; b++) {
      const len = buf[off++];
      const bin: Placement[] = new Array(len);
      for (let i = 0; i < len; i++) {
        bin[i] = {
          id: buf[off++],
          x: buf[off++],
          y: buf[off++],
          rotation: buf[off++]
        };
      }
      placements[b] = bin;
    }
    return { placements, fitness, paths: new Array(unplacedCount), area: binArea };
  }

  private createGa(tree: Polygon[], binPolygon: Polygon, config: Config): WasmGa {
    const numRot = Math.max(config.rotations || 1, 1);
    const adam = tree.slice(0);
    adam.sort((a, b) => Math.abs(GeometryUtil.polygonArea(b)) - Math.abs(GeometryUtil.polygonArea(a)));
    const adamOrder = Int32Array.from(adam, p => p.id!);

    const partRotWH = new Float64Array(tree.length * numRot * 2);
    for (let i = 0; i < tree.length; i++) {
      const p = tree[i];
      const base = p.id! * numRot * 2;
      for (let r = 0; r < numRot; r++) {
        const rad = r * (2 * Math.PI / numRot);
        const sin = Math.sin(rad);
        const cos = Math.cos(rad);
        let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
        for (let v = 0; v < p.length; v++) {
          const rx = p[v].X * cos - p[v].Y * sin;
          const ry = p[v].X * sin + p[v].Y * cos;
          if (rx < xmin) xmin = rx;
          if (rx > xmax) xmax = rx;
          if (ry < ymin) ymin = ry;
          if (ry > ymax) ymax = ry;
        }
        partRotWH[base + r * 2] = xmax - xmin;
        partRotWH[base + r * 2 + 1] = ymax - ymin;
      }
    }

    const binBounds = GeometryUtil.getPolygonBounds(binPolygon);
    const seedLo = (Math.random() * 0x100000000) >>> 0;
    const seedHi = (Math.random() * 0x100000000) >>> 0;
    return new (getNestWasm().WasmGa)(
      binBounds ? binBounds.width : 0,
      binBounds ? binBounds.height : 0,
      partRotWH,
      adamOrder,
      config.populationSize,
      config.mutationRate,
      numRot,
      seedLo,
      seedHi
    );
  }

  launchWorkers(tree: Polygon[], binPolygon: Polygon, config: Config, progressCallback: (p: number) => void, displayCallback: (svgs?: SVGSVGElement[], fitness?: number, numPlaced?: number, total?: number) => void, onDone?: () => void): void {
    this.onProgress = progressCallback;

    if (this.GA === null) {
      this.GA = this.createGa(tree, binPolygon, config);
    }

    // Evaluate individual 0 alone first so time-to-first-result stays minimal
    const packedBatch = this.GA.next_batch(this.best === null);
    const batchCount = packedBatch[0];
    const nParts = packedBatch[1];
    const batch: { popIdx: number; order: Int32Array; rotIndices: Int32Array }[] = new Array(batchCount);
    const stride = 1 + nParts * 2;
    for (let b = 0; b < batchCount; b++) {
      const base = 2 + b * stride;
      batch[b] = {
        popIdx: packedBatch[base],
        order: packedBatch.slice(base + 1, base + 1 + nParts),
        rotIndices: packedBatch.slice(base + 1 + nParts, base + stride)
      };
    }

    const useHoles = config.useHoles;
    const numRot = Math.max(config.rotations || 1, 1);

    this.workersInitPromise.then(() => {
      return this.nfpEntryCount > 250000 ? this.resetWorkerCaches() : undefined;
    }).then(() => {
      const tasks: number[] = [];
      const enqueue = (inside: number, cA: number, cB: number, rotIdx: number) => {
        const keyStr = `${inside}|${cA}|${cB}|${rotIdx}`;
        if (this.nfpSeen.has(keyStr)) return;
        this.nfpSeen.add(keyStr);
        tasks.push(inside, cA, cB, rotIdx);
      };

      const { shapeIds, hasHoles } = this.canonicalMeta;
      for (let b = 0; b < batch.length; b++) {
        const { order, rotIndices } = batch[b];
        for (let i = 0; i < order.length; i++) {
          const sB = shapeIds[order[i]];
          const rB = rotIndices[i];
          enqueue(1, -1, sB, rB);
          for (let j = 0; j < i; j++) {
            const sA = shapeIds[order[j]];
            const rA = rotIndices[j];
            const canFlip = !useHoles || (!hasHoles[sA] && !hasHoles[sB]);
            const relRot = ((rB - rA) % numRot + numRot) % numRot;
            const revRot = ((rA - rB) % numRot + numRot) % numRot;
            const flipped = canFlip && (sB < sA || (sA === sB && revRot < relRot));
            enqueue(0, flipped ? sB : sA, flipped ? sA : sB, flipped ? revRot : relRot);
          }
        }
      }

      return this.runNfpBatched(tasks);
    }).then(() => {
      return this.syncWorkerCaches(batch.length);
    }).then((syncedSubset) => {
      if (!this.running || !syncedSubset || syncedSubset.length === 0) {
        this.working = false;
        return;
      }

      const binArea = Math.abs(GeometryUtil.polygonArea(binPolygon));

      return new Promise<void>((resolve, reject) => {
        let completed = 0;
        let hasError = false;

        for (let b = 0; b < batch.length; b++) {
          const { popIdx, order, rotIndices } = batch[b];
          const payload = { order, rotIndices };
          const targetWorker = syncedSubset[b % syncedSubset.length];
          const onPlace = (err: any, raw: Float64Array | null) => {
            if (hasError) return;
            if (err) {
              hasError = true;
              reject(err);
              return;
            }

            if (this.running && raw) {
              const bestresult = this.unpackPlacement(raw, binArea);
              if (this.GA) this.GA.set_fitness(popIdx, bestresult.fitness);
              if (!this.best || bestresult.fitness < this.best.fitness) {
                this.best = bestresult;

                let placedArea = 0;
                let totalArea = 0;
                let numPlacedParts = 0;

                for (let i = 0; i < this.best.placements.length; i++) {
                  totalArea += binArea;
                  for (let j = 0; j < this.best.placements[i].length; j++) {
                    if (this.tree) {
                      placedArea += Math.abs(GeometryUtil.polygonArea(this.tree[this.best.placements[i][j].id]));
                      numPlacedParts++;
                    }
                  }
                }
                displayCallback(this.applyPlacement(this.best.placements), placedArea / totalArea, numPlacedParts, nParts);
              } else {
                displayCallback();
              }
            }

            completed++;
            if (completed === batch.length) {
              resolve();
            }
          };

          const transfer: Transferable[] = [order.buffer, rotIndices.buffer];
          if (batch.length <= syncedSubset.length) {
            this.sendToWorker(targetWorker, 'place', payload, transfer).then(
              res => onPlace(null, res),
              err => onPlace(err, null)
            );
          } else {
            this.runTask('place', payload, onPlace, transfer);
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

    const minArea = this.effectiveCurveTolerance() * this.effectiveCurveTolerance();
    for (let i = 0; i < nodes.length; i++) {
      let poly = SvgParser.polygonify(nodes[i]) as Polygon;
      // Clean self-intersections with zero simplification before building the hole tree so holes cannot escape parents.
      poly = this.cleanPolygon(poly, true, 0) as Polygon;

      if (poly && poly.length > 2 && Math.abs(GeometryUtil.polygonArea(poly)) > minArea) {
        poly.source = i;
        polygons.push(poly);
      }
    }

    toTree(polygons);
    this.simplifyTree(polygons, true);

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

  private flattenPolygon(polygon: Polygon): Float64Array {
    const out = new Float64Array(polygon.length * 2);
    for (let i = 0; i < polygon.length; i++) {
      out[i * 2] = polygon[i].X;
      out[i * 2 + 1] = polygon[i].Y;
    }
    return out;
  }

  private unflattenPolygon(flat: Float64Array, start = 0, vLen = (flat.length - start) / 2): Polygon {
    const poly = new Array(vLen) as unknown as Polygon;
    for (let i = 0; i < vLen; i++) {
      poly[i] = { X: flat[start + i * 2], Y: flat[start + i * 2 + 1] };
    }
    return poly;
  }

  polygonOffset(polygon: Polygon, offset: number): Polygon[] {
    if (!offset || offset === 0 || GeometryUtil.almostEqual(offset, 0)) {
      return [polygon];
    }

    const raw = getNestWasm().offset_polygon_wasm(
      this.flattenPolygon(polygon),
      offset,
      this.configData.curveTolerance
    );
    const count = raw[0];
    const result: Polygon[] = new Array(count);
    let off = 1;
    for (let i = 0; i < count; i++) {
      const len = raw[off++];
      result[i] = this.unflattenPolygon(raw, off, len);
      off += len * 2;
    }
    return result;
  }

  private effectiveCurveTolerance(): number {
    return this.configData.spacing > 0
      ? Math.min(this.configData.curveTolerance, this.configData.spacing * 0.2)
      : this.configData.curveTolerance;
  }

  private simplifyTree(list: Polygon[], outward: boolean): void {
    const tol = this.effectiveCurveTolerance();
    for (let i = 0; i < list.length; i++) {
      const simplified = this.cleanPolygon(list[i], outward, tol);
      if (simplified && simplified.length >= 3) {
        list[i].splice(0, list[i].length, ...simplified);
      }
      if (list[i].children && list[i].children!.length > 0) {
        this.simplifyTree(list[i].children!, !outward);
      }
    }
  }

  cleanPolygon(polygon: Polygon, outward = true, tolerance?: number): Polygon | null {
    const tol = tolerance ?? this.effectiveCurveTolerance();
    const flat = getNestWasm().clean_polygon_wasm(
      this.flattenPolygon(polygon),
      tol,
      outward
    );
    return flat.length >= 6 ? this.unflattenPolygon(flat) : null;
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
    if (this.GA) {
      this.GA.free();
      this.GA = null;
    }
  }
}

export default SvgNest;
