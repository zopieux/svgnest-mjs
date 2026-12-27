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

function buildWasmIfNeeded() {
  const wasmDir = path.join(rootDir, "wasm-geometry");
  const outWasm = path.join(wasmPkgDir, "svgnest_wasm_bg.wasm");
  const srcDir = path.join(wasmDir, "src");
  const sources = [
    path.join(wasmDir, "Cargo.toml"),
    ...fs.readdirSync(srcDir).filter(f => f.endsWith(".rs")).map(f => path.join(srcDir, f)),
  ];
  const needsBuild = !fs.existsSync(outWasm) ||
    sources.some(s => fs.statSync(s).mtimeMs > fs.statSync(outWasm).mtimeMs);
  if (!needsBuild) return;

  console.log("Building Rust/WASM nesting engine...");
  execSync("cargo build --target wasm32-unknown-unknown --release", { cwd: wasmDir, stdio: "inherit" });
  const meta = JSON.parse(execSync("cargo metadata --format-version 1 --no-deps", { cwd: wasmDir }).toString());
  const builtWasm = path.join(meta.target_directory, "wasm32-unknown-unknown", "release", "svgnest_wasm.wasm");
  execSync(`wasm-bindgen --target web --out-dir "${wasmPkgDir}" --out-name svgnest_wasm "${builtWasm}"`, { cwd: wasmDir, stdio: "inherit" });
  execSync(`wasm-opt -O3 --strip-debug "${outWasm}" -o "${outWasm}"`, { cwd: wasmDir, stdio: "inherit" });
}

async function build() {
  buildWasmIfNeeded();
  console.log("Building main library...");
  
  // Build ESM version
  await esbuild.build({
    entryPoints: [path.join(rootDir, "src/index.ts")],
    bundle: true,
    format: "esm",
    outfile: path.join(distDir, "svgnest.mjs"),
    platform: "browser",
    target: "es2022",
    sourcemap: true,
    external: ["url", "path"],
    loader: { ".wasm": "binary" },
    plugins: [workerPlugin, webWorkerStubPlugin],
  });

  console.log("Building workers...");
  
  // Build standalone Rust/WASM Worker (NFP + placement)
  await esbuild.build({
    entryPoints: [path.join(rootDir, "src/util/worker.ts")],
    bundle: true,
    format: "iife",
    outfile: path.join(distDir, "worker.js"),
    platform: "browser",
    target: "es2022",
    loader: { ".wasm": "binary" },
  });

  // Create dist/package.json
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const distPkg = {
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    type: "module",
    main: "dist/svgnest.mjs",
    module: "dist/svgnest.mjs",
    types: "dist/index.d.ts",
    exports: {
      ".": {
        "import": "./dist/svgnest.mjs",
        "types": "./dist/index.d.ts"
      },
      "./worker": "./dist/worker.js"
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
