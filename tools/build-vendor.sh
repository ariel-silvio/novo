#!/usr/bin/env bash
# Rebuilds the two vendored libraries. Only needed to upgrade them.
# Usage: tools/build-vendor.sh   (needs Node 18+)
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
cp tools/firebase-entry.js tools/qrcode-entry.js "$tmp"/
( cd "$tmp" && npm init -y >/dev/null && npm i --silent firebase@13 qrcode-generator@2 esbuild >/dev/null )
"$tmp/node_modules/.bin/esbuild" "$tmp/firebase-entry.js" --bundle --format=esm --minify --legal-comments=eof --outfile=vendor/firebase.js
"$tmp/node_modules/.bin/esbuild" "$tmp/qrcode-entry.js" --bundle --format=esm --minify --legal-comments=eof --outfile=vendor/qrcode.js
rm -rf "$tmp"
