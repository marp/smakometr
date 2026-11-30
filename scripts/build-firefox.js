// Firefox build: the manifest in src/ is already written for Firefox,
// only the PNG icon (used by the Chrome build) is dropped.
"use strict";

const fs = require("fs");
const path = require("path");
const { build } = require("./build-utils");

build("firefox", (manifest, out) => {
  fs.rmSync(path.join(out, "icons", "icon-128.png"), { force: true });
});
