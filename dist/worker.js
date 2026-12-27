"use strict";
(() => {
  // wasm-geometry/pkg/svgnest_wasm.js
  var WasmEngine = class {
    __destroy_into_raw() {
      const ptr = this.__wbg_ptr;
      this.__wbg_ptr = 0;
      WasmEngineFinalization.unregister(this);
      return ptr;
    }
    free() {
      const ptr = this.__destroy_into_raw();
      wasm.__wbg_wasmengine_free(ptr, 0);
    }
    clear_nfp_cache() {
      wasm.wasmengine_clear_nfp_cache(this.__wbg_ptr);
    }
    /**
     * `tasks`: flat `[inside (0/1), cA, cB, rot_idx, ...]`.
     * Returns binary-packed entries computed in this call for syncing sibling workers.
     * @param {Int32Array} tasks
     * @returns {Int32Array}
     */
    compute_nfp_batch(tasks) {
      const ptr0 = passArray32ToWasm0(tasks, wasm.__wbindgen_malloc);
      const len0 = WASM_VECTOR_LEN;
      const ret = wasm.wasmengine_compute_nfp_batch(this.__wbg_ptr, ptr0, len0);
      var v2 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
      wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
      return v2;
    }
    /**
     * @param {Int32Array} packed
     */
    import_nfps(packed) {
      const ptr0 = passArray32ToWasm0(packed, wasm.__wbindgen_malloc);
      const len0 = WASM_VECTOR_LEN;
      wasm.wasmengine_import_nfps(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Initializes problem geometry using canonical shape IDs computed on the host.
     * `canon_meta`: [canon_count, (outer_len, hole_count, hole0_len, ...)*]
     * `part_meta`: [part_count, (shape_id)*]
     * `origins_flat`: [ox0, oy0, ox1, oy1, ...]
     * @param {Float64Array} bin_coords
     * @param {Int32Array} canon_meta
     * @param {Float64Array} canon_coords
     * @param {Int32Array} part_shape_ids
     * @param {Float64Array} origins_flat
     * @param {number} num_rot
     * @param {boolean} use_holes
     * @param {boolean} explore_concave
     */
    init_problem(bin_coords, canon_meta, canon_coords, part_shape_ids, origins_flat, num_rot, use_holes, explore_concave) {
      const ptr0 = passArrayF64ToWasm0(bin_coords, wasm.__wbindgen_malloc);
      const len0 = WASM_VECTOR_LEN;
      const ptr1 = passArray32ToWasm0(canon_meta, wasm.__wbindgen_malloc);
      const len1 = WASM_VECTOR_LEN;
      const ptr2 = passArrayF64ToWasm0(canon_coords, wasm.__wbindgen_malloc);
      const len2 = WASM_VECTOR_LEN;
      const ptr3 = passArray32ToWasm0(part_shape_ids, wasm.__wbindgen_malloc);
      const len3 = WASM_VECTOR_LEN;
      const ptr4 = passArrayF64ToWasm0(origins_flat, wasm.__wbindgen_malloc);
      const len4 = WASM_VECTOR_LEN;
      wasm.wasmengine_init_problem(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, num_rot, use_holes, explore_concave);
    }
    constructor() {
      const ret = wasm.wasmengine_new();
      this.__wbg_ptr = ret >>> 0;
      WasmEngineFinalization.register(this, this.__wbg_ptr, this);
      return this;
    }
    /**
     * @param {Int32Array} order
     * @param {Int32Array} rot_indices
     * @returns {Float64Array}
     */
    place_individual(order, rot_indices) {
      const ptr0 = passArray32ToWasm0(order, wasm.__wbindgen_malloc);
      const len0 = WASM_VECTOR_LEN;
      const ptr1 = passArray32ToWasm0(rot_indices, wasm.__wbindgen_malloc);
      const len1 = WASM_VECTOR_LEN;
      const ret = wasm.wasmengine_place_individual(this.__wbg_ptr, ptr0, len0, ptr1, len1);
      var v3 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
      wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
      return v3;
    }
  };
  if (Symbol.dispose) WasmEngine.prototype[Symbol.dispose] = WasmEngine.prototype.free;
  var WasmGa = class {
    __destroy_into_raw() {
      const ptr = this.__wbg_ptr;
      this.__wbg_ptr = 0;
      WasmGaFinalization.unregister(this);
      return ptr;
    }
    free() {
      const ptr = this.__destroy_into_raw();
      wasm.__wbg_wasmga_free(ptr, 0);
    }
    /**
     * @param {number} bin_w
     * @param {number} bin_h
     * @param {Float64Array} part_rot_wh
     * @param {Int32Array} adam_order
     * @param {number} pop_size
     * @param {number} mutation_rate
     * @param {number} num_rot
     * @param {number} seed_lo
     * @param {number} seed_hi
     */
    constructor(bin_w, bin_h, part_rot_wh, adam_order, pop_size, mutation_rate, num_rot, seed_lo, seed_hi) {
      const ptr0 = passArrayF64ToWasm0(part_rot_wh, wasm.__wbindgen_malloc);
      const len0 = WASM_VECTOR_LEN;
      const ptr1 = passArray32ToWasm0(adam_order, wasm.__wbindgen_malloc);
      const len1 = WASM_VECTOR_LEN;
      const ret = wasm.wasmga_new(bin_w, bin_h, ptr0, len0, ptr1, len1, pop_size, mutation_rate, num_rot, seed_lo, seed_hi);
      this.__wbg_ptr = ret >>> 0;
      WasmGaFinalization.register(this, this.__wbg_ptr, this);
      return this;
    }
    /**
     * Returns flat `[batch_count, n_parts, (pop_idx, order[0..n], rot_idx[0..n])*]`.
     * @param {boolean} first_only
     * @returns {Int32Array}
     */
    next_batch(first_only) {
      const ret = wasm.wasmga_next_batch(this.__wbg_ptr, first_only);
      var v1 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
      wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
      return v1;
    }
    /**
     * @param {number} pop_idx
     * @param {number} fitness
     */
    set_fitness(pop_idx, fitness) {
      wasm.wasmga_set_fitness(this.__wbg_ptr, pop_idx, fitness);
    }
  };
  if (Symbol.dispose) WasmGa.prototype[Symbol.dispose] = WasmGa.prototype.free;
  function init_panic_hook() {
    wasm.init_panic_hook();
  }
  function __wbg_get_imports() {
    const import0 = {
      __proto__: null,
      __wbg___wbindgen_throw_be289d5034ed271b: function(arg0, arg1) {
        throw new Error(getStringFromWasm0(arg0, arg1));
      },
      __wbg_error_7534b8e9a36f1ab4: function(arg0, arg1) {
        let deferred0_0;
        let deferred0_1;
        try {
          deferred0_0 = arg0;
          deferred0_1 = arg1;
          console.error(getStringFromWasm0(arg0, arg1));
        } finally {
          wasm.__wbindgen_free(deferred0_0, deferred0_1, 1);
        }
      },
      __wbg_new_8a6f238a6ece86ea: function() {
        const ret = new Error();
        return ret;
      },
      __wbg_stack_0ed75d68575b0f3c: function(arg0, arg1) {
        const ret = arg1.stack;
        const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len1 = WASM_VECTOR_LEN;
        getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
        getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
      },
      __wbindgen_init_externref_table: function() {
        const table = wasm.__wbindgen_externrefs;
        const offset = table.grow(4);
        table.set(0, void 0);
        table.set(offset + 0, void 0);
        table.set(offset + 1, null);
        table.set(offset + 2, true);
        table.set(offset + 3, false);
      }
    };
    return {
      __proto__: null,
      "./svgnest_wasm_bg.js": import0
    };
  }
  var WasmEngineFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
  }, unregister: () => {
  } } : new FinalizationRegistry((ptr) => wasm.__wbg_wasmengine_free(ptr >>> 0, 1));
  var WasmGaFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
  }, unregister: () => {
  } } : new FinalizationRegistry((ptr) => wasm.__wbg_wasmga_free(ptr >>> 0, 1));
  function getArrayF64FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
  }
  function getArrayI32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getInt32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
  }
  var cachedDataViewMemory0 = null;
  function getDataViewMemory0() {
    if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || cachedDataViewMemory0.buffer.detached === void 0 && cachedDataViewMemory0.buffer !== wasm.memory.buffer) {
      cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
    }
    return cachedDataViewMemory0;
  }
  var cachedFloat64ArrayMemory0 = null;
  function getFloat64ArrayMemory0() {
    if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
      cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
    }
    return cachedFloat64ArrayMemory0;
  }
  var cachedInt32ArrayMemory0 = null;
  function getInt32ArrayMemory0() {
    if (cachedInt32ArrayMemory0 === null || cachedInt32ArrayMemory0.byteLength === 0) {
      cachedInt32ArrayMemory0 = new Int32Array(wasm.memory.buffer);
    }
    return cachedInt32ArrayMemory0;
  }
  function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(ptr, len);
  }
  var cachedUint32ArrayMemory0 = null;
  function getUint32ArrayMemory0() {
    if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
      cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
    }
    return cachedUint32ArrayMemory0;
  }
  var cachedUint8ArrayMemory0 = null;
  function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
      cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
  }
  function passArray32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getUint32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
  }
  function passArrayF64ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 8, 8) >>> 0;
    getFloat64ArrayMemory0().set(arg, ptr / 8);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
  }
  function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === void 0) {
      const buf = cachedTextEncoder.encode(arg);
      const ptr2 = malloc(buf.length, 1) >>> 0;
      getUint8ArrayMemory0().subarray(ptr2, ptr2 + buf.length).set(buf);
      WASM_VECTOR_LEN = buf.length;
      return ptr2;
    }
    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;
    const mem = getUint8ArrayMemory0();
    let offset = 0;
    for (; offset < len; offset++) {
      const code = arg.charCodeAt(offset);
      if (code > 127) break;
      mem[ptr + offset] = code;
    }
    if (offset !== len) {
      if (offset !== 0) {
        arg = arg.slice(offset);
      }
      ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
      const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
      const ret = cachedTextEncoder.encodeInto(arg, view);
      offset += ret.written;
      ptr = realloc(ptr, len, offset, 1) >>> 0;
    }
    WASM_VECTOR_LEN = offset;
    return ptr;
  }
  var cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
  cachedTextDecoder.decode();
  var MAX_SAFARI_DECODE_BYTES = 2146435072;
  var numBytesDecoded = 0;
  function decodeText(ptr, len) {
    numBytesDecoded += len;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
      cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
      cachedTextDecoder.decode();
      numBytesDecoded = len;
    }
    return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
  }
  var cachedTextEncoder = new TextEncoder();
  if (!("encodeInto" in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function(arg, view) {
      const buf = cachedTextEncoder.encode(arg);
      view.set(buf);
      return {
        read: arg.length,
        written: buf.length
      };
    };
  }
  var WASM_VECTOR_LEN = 0;
  var wasmModule;
  var wasm;
  function __wbg_finalize_init(instance, module) {
    wasm = instance.exports;
    wasmModule = module;
    cachedDataViewMemory0 = null;
    cachedFloat64ArrayMemory0 = null;
    cachedInt32ArrayMemory0 = null;
    cachedUint32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
  }
  function initSync(module) {
    if (wasm !== void 0) return wasm;
    if (module !== void 0) {
      if (Object.getPrototypeOf(module) === Object.prototype) {
        ({ module } = module);
      } else {
        console.warn("using deprecated parameters for `initSync()`; pass a single object instead");
      }
    }
    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
      module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
  }

  // src/util/worker.ts
  var engine = null;
  if (typeof self !== "undefined") {
    self.onmessage = function(e) {
      const { type, data, id } = e.data;
      try {
        let result;
        if (type === "initProblem") {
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
            throw new Error("WASM engine not initialized in worker.");
          }
          if (type === "resetCache") {
            engine.clear_nfp_cache();
            result = true;
          } else if (type === "syncNfp") {
            engine.import_nfps(data.packed);
            result = true;
          } else if (type === "nfpBatch") {
            result = engine.compute_nfp_batch(data.tasks);
          } else if (type === "place") {
            result = engine.place_individual(data.order, data.rotIndices);
          } else {
            throw new Error("Unknown message type: " + type);
          }
        }
        if (ArrayBuffer.isView(result)) {
          self.postMessage({ id, result }, [result.buffer]);
        } else {
          self.postMessage({ id, result });
        }
      } catch (err) {
        console.error(err);
        self.postMessage({ id, error: err.message || String(err) });
      }
    };
  }
})();
