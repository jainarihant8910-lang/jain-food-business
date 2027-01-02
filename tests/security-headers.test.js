"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../vercel.json");

test("Vercel sends baseline transport and browser isolation headers", () => {
  const headers = new Map(config.headers[0].headers.map(item => [item.key.toLowerCase(), item.value]));
  assert.match(headers.get("strict-transport-security"), /max-age=31536000/);
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("cross-origin-opener-policy"), "same-origin");
  assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
});
