#!/bin/sh
# align.rs → site/align.wasm (rustup target add wasm32-unknown-unknown)
cd "$(dirname "$0")" && rustc --edition 2021 --target wasm32-unknown-unknown --crate-type cdylib \
  -C opt-level=3 -C panic=abort -C strip=symbols -C lto=fat -C target-feature=+simd128 -o ../site/align.wasm align.rs
