{
  description = "Modernized SVGnest library";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs?ref=203f2ddbe3a48ede1b20b3b86bc8664b311b512d";
    utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, utils }:
    utils.lib.eachDefaultSystem (system:
      let
        pkgs = import nixpkgs { inherit system; };

        wasmPkg = pkgs.stdenv.mkDerivation {
          pname = "svgnest-wasm";
          version = "2.0.0";
          src = ./wasm-geometry;

          cargoDeps = pkgs.rustPlatform.importCargoLock {
            lockFile = ./wasm-geometry/Cargo.lock;
          };

          nativeBuildInputs = with pkgs; [
            rustPlatform.cargoSetupHook
            rustc
            cargo
            lld
            wasm-bindgen-cli
            binaryen
          ];

          buildPhase = ''
            cargo build --target wasm32-unknown-unknown --release --offline
            wasm-bindgen --target web --out-dir pkg --out-name svgnest_wasm target/wasm32-unknown-unknown/release/svgnest_wasm.wasm
            wasm-opt -O3 --strip-debug pkg/svgnest_wasm_bg.wasm -o pkg/svgnest_wasm_bg.wasm
          '';

          installPhase = ''
            mkdir -p $out
            cp -r pkg/. $out/
          '';
        };
      in
      {
        packages.svgnest = pkgs.mkYarnPackage {
          pname = "svgnest-mjs";
          version = "2.0.0";
          src = ./.;

          buildPhase = ''
            export HOME=$TMPDIR
            cd deps/svgnest-mjs

            mkdir -p wasm-geometry/pkg
            cp -r ${wasmPkg}/. wasm-geometry/pkg/
            chmod -R u+w wasm-geometry/pkg
            touch wasm-geometry/pkg/svgnest_wasm_bg.wasm

            node tools/build.js
          '';

          doCheck = true;
          checkPhase = ''
            export HOME=$TMPDIR
            ./node_modules/.bin/vitest run --cache=false
          '';

          installPhase = ''
            mkdir -p $out
            cp -r dist $out/
            cp package.json $out/package.json
            [ -f README.md ] && cp README.md $out/
            [ -f LICENSE.txt ] && cp LICENSE.txt $out/
          '';

          doDist = false;
        };

        packages.default = self.packages.${system}.svgnest;

        devShells.default = pkgs.mkShell {
          buildInputs = with pkgs; [
            nodejs
            yarn
            rustc
            cargo
            lld
            wasm-pack
            wasm-bindgen-cli
            binaryen
            rustfmt
            clippy
          ];
        };
      }
    );
}