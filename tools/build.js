import esbuild from "esbuild";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const __dirname = path.dirname(new URL(import.meta.url).pathname);
const rootDir = path.join(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const wasmPkgDir = path.join(rootDir, "wasm-geometry/pkg");

if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir);
}

// Plugin to handle ?worker imports - replace with Worker URL constructor
const workerPlugin = {
  name: 'worker-plugin',
  setup(build) {
    // Handle worker imports by replacing them with Worker URL constructors
    build.onResolve({ filter: /\?worker$/ }, args => {
      return { 
        path: args.path, 
        namespace: 'worker-stub'
      };
    });
    
    build.onLoad({ filter: /.*/, namespace: 'worker-stub' }, args => {
      // Extract worker filename
      const workerPath = args.path.replace('?worker', '');
      let workerName = path.basename(workerPath);
      // Remove extension if present
      workerName = workerName.replace(/\.(ts|js)$/, '');
      const workerFile = workerName === 'worker' ? './worker.js' : `./${workerName}.js`;
      
      // Return a stub that creates Worker from URL
      return {
        contents: `
          export default class WorkerStub {
            constructor() {
              const workerUrl = new URL('${workerFile}', import.meta.url);
              return new Worker(workerUrl, { type: '${workerName === 'worker' ? 'classic' : 'module'}' });
            }
          }
        `,
        loader: 'js'
      };
    });
  },
};

// Plugin to stub web-worker for browser builds
const webWorkerStubPlugin = {
  name: 'web-worker-stub',
  setup(build) {
    build.onResolve({ filter: /^web-worker$/ }, () => {
      return { path: 'web-worker', namespace: 'web-worker-stub' };
    });
    build.onLoad({ filter: /.*/, namespace: 'web-worker-stub' }, () => {
      return { 
        contents: 'export default typeof Worker !== "undefined" ? Worker : function() { throw new Error("Workers not supported"); };',
        loader: 'js' 
      };
    });
  },
};

// Plugin to resolve WASM package imports to relative paths
const wasmResolvePlugin = {
  name: 'wasm-resolve',
  setup(build) {
    // Resolve imports from wasm-geometry/pkg to the dist/wasm folder
    build.onResolve({ filter: /svgnest_wasm\.js$/ }, args => {
      return { path: './wasm/svgnest_wasm.js', external: true };
    });
  },
};

async function build() {
  console.log("Building main library...");
  
  // Build ESM version
  await esbuild.build({
    entryPoints: [path.join(rootDir, "src/index.ts")],
    bundle: true,
    format: "esm",
    outfile: path.join(distDir, "svgnest.mjs"),
    platform: "browser",
    sourcemap: true,
    external: ["url", "path"],
    plugins: [workerPlugin, webWorkerStubPlugin],
  });

  // Build CJS version
  await esbuild.build({
    entryPoints: [path.join(rootDir, "src/index.ts")],
    bundle: true,
    format: "cjs",
    outfile: path.join(distDir, "svgnest.cjs"),
    platform: "browser",
    sourcemap: true,
    external: ["url", "path", "web-worker"],
    plugins: [workerPlugin],
  });

  console.log("Building workers...");
  
  // Build standalone JS Worker (NFP + placement)
  await esbuild.build({
    entryPoints: [path.join(rootDir, "src/util/worker.ts")],
    bundle: true,
    format: "iife",
    outfile: path.join(distDir, "worker.js"),
    platform: "browser",
    target: "esnext",
  });

  // Build WASM NFP Worker (ESM format for proper import.meta support)
  await esbuild.build({
    entryPoints: [path.join(rootDir, "src/wasm-nfp-worker.ts")],
    bundle: true,
    format: "esm",
    outfile: path.join(distDir, "wasm-nfp-worker.js"),
    platform: "browser",
    target: "esnext",
    plugins: [wasmResolvePlugin],
  });

  console.log("Copying WASM files...");
  
  // Copy WASM package files to dist/wasm
  const wasmDistDir = path.join(distDir, "wasm");
  if (!fs.existsSync(wasmDistDir)) {
    fs.mkdirSync(wasmDistDir, { recursive: true });
  }
  
  const wasmFiles = ['svgnest_wasm.js', 'svgnest_wasm_bg.wasm', 'svgnest_wasm.d.ts'];
  for (const file of wasmFiles) {
    const src = path.join(wasmPkgDir, file);
    const dest = path.join(wasmDistDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
    } else {
      console.warn(`Warning: ${src} not found`);
    }
  }

  // Create dist/package.json
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const distPkg = {
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    type: "module",
    main: "dist/svgnest.cjs",
    module: "dist/svgnest.mjs",
    types: "dist/index.d.ts",
    exports: {
      ".": {
        "import": "./dist/svgnest.mjs",
        "require": "./dist/svgnest.cjs",
        "types": "./dist/index.d.ts"
      },
      "./worker": "./dist/worker.js",
      "./wasm-worker": "./dist/wasm-nfp-worker.js"
    },
    dependencies: pkg.dependencies,
    repository: pkg.repository,
    license: pkg.license
  };
  
  fs.writeFileSync(path.join(distDir, "package.json"), JSON.stringify(distPkg, null, 2));
  
  // Generate type definitions
  try {
    console.log("Generating type definitions...");
    execSync("npx tsc --emitDeclarationOnly --declaration", { cwd: rootDir });
  } catch (err) {
    console.error("Type generation failed:", err.stdout ? err.stdout.toString() : err.message);
  }

  console.log("Build complete! Files are in dist/");
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
