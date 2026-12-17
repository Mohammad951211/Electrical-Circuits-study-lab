#!/bin/sh
# Bundles src/motorlab/motorlab.src.js (the 3D Motor Lab) together with three.js 0.160.0
# into src/motorlab/motorlab.bundle.js. Run it only after changing motorlab.src.js, then run build.py.
set -e
cd "$(dirname "$0")/.."
D=$(mktemp -d)
(cd "$D" && npm init -y >/dev/null && npm i three@0.160.0 esbuild >/dev/null 2>&1)
cp src/motorlab/motorlab.src.js "$D/entry.js"
"$D/node_modules/.bin/esbuild" "$D/entry.js" --bundle --minify --format=iife --target=es2019 --legal-comments=none --outfile=src/motorlab/motorlab.bundle.js
rm -rf "$D"
ls -l src/motorlab/motorlab.bundle.js
