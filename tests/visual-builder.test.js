"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "management", "website-visual-builder.js"), "utf8");

test("visual canvas can render CMS defaults before a first draft exists", () => {
  assert.match(source, /const fromEditor=id=>/);
  assert.match(source, /items\.find\(x=>x\.id===id\)\|\|fromEditor\(id\)/);
  assert.match(source, /field\("cmsTitle"\)/);
});

test("visual canvas only previews HTTPS section and element images", () => {
  assert.match(source, /const image=\/\^https:/);
  assert.match(source, /e\.type==="image"\)inner=\/\^https:/);
});

test("visual canvas uses the CMS selected section and supports responsive preview widths", () => {
  assert.match(source, /const id=selectedId\(\)/);
  assert.match(source, /desktop:"100%",tablet:"768px",mobile:"390px"/);
  assert.match(source, /data-vb-device/);
});
