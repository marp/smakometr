// Shared build logic: copies src/ to dist/<target>, lets the target adjust
// the copy (manifest, files), then packs it to dist/smakometr-<target>-<version>.zip.
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
const src = path.join(root, "src");
const dist = path.join(root, "dist");
const webExt = path.join(root, "node_modules", "web-ext", "bin", "web-ext.js");

function build(target, adjust = () => {}) {
  const out = path.join(dist, target);
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(src, out, { recursive: true });

  const manifestPath = path.join(out, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  adjust(manifest, out);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

  const zipName = `smakometr-${target}-${manifest.version}.zip`;
  execFileSync(
    process.execPath,
    [webExt, "build", `--source-dir=${out}`, `--artifacts-dir=${dist}`, `--filename=${zipName}`, "--overwrite-dest"],
    { stdio: "inherit" }
  );

  console.log(`${target} build v${manifest.version}: dist/${target}/, dist/${zipName}`);
}

module.exports = { build };
