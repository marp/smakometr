// Chrome build. Differences from the Firefox build:
//  - no `browser_specific_settings` (Firefox-only key, Chrome warns about it)
//  - PNG icons (Chrome / Chrome Web Store don't accept SVG icons)
"use strict";

const fs = require("fs");
const path = require("path");
const { build } = require("./build-utils");

build("chrome", (manifest, out) => {
  delete manifest.browser_specific_settings;

  const pngIcon = "icons/icon-128.png";
  manifest.icons = { 48: pngIcon, 96: pngIcon, 128: pngIcon };
  if (manifest.action) manifest.action.default_icon = { 48: pngIcon, 96: pngIcon };

  fs.rmSync(path.join(out, "icons", "icon.svg"), { force: true });
});
