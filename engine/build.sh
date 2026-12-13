#!/usr/bin/env bash
# Builds the Rust image engine to WebAssembly into engine/dist/ (committed, so
# deploys don't need a Rust toolchain). Needs:
#   rustup target add wasm32-unknown-unknown
#   cargo install wasm-pack
set -euo pipefail
cd "$(dirname "$0")"
cargo test --release --quiet
wasm-pack build --target web --release --out-dir dist --out-name eazitool_engine
rm -f dist/.gitignore dist/package.json dist/README.md
node ../scripts/engine-source-hash.mjs > dist/source-hash.txt
ls -l dist/eazitool_engine_bg.wasm
