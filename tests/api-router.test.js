const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/index");

function response() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    json(value) { this.body = value; return this; },
    end(value) { this.body = JSON.parse(value); return this; }
  };
}

async function call(route, method = "GET", body) {
  const res = response();
  await handler({ method, query: { route }, headers: {}, body }, res);
  return res;
}

test("unknown API routes return a controlled 404", async () => {
  const res = await call("not-a-route");
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.error, "API route not found.");
});

test("health endpoint responds without a database session", async () => {
  const res = await call("health");
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.service, "CBS School API");
  assert.equal(res.body.status, "online");
  assert.equal(typeof res.body.databaseConfigured, "boolean");
});

test("health endpoint rejects unsupported methods", async () => {
  const res = await call("health", "POST");
  assert.equal(res.statusCode, 405);
});

test("configuration endpoint reports the captured environment readiness accurately", async () => {
  const { configReady } = require("../lib/cbs");
  const res = await call("config");
  assert.equal(res.statusCode, configReady() ? 200 : 503);
  assert.equal(res.body.ready, configReady());
});
test("public admission applications require explicit privacy consent", async () => {
  const res = await call("applications", "POST", {});
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /consent/i);
});

test("public enquiries reject a missing message before attempting a database write", async () => {
  const res = await call("enquiries", "POST", {
    privacy_consent: "on",
    parent: "Sample Parent",
    phone: "9876543210",
    class: "XI",
    student: "Sample Student",
    message: ""
  });
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /message/i);
});

test("public enquiries require explicit privacy consent", async () => {
  const res = await call("enquiries", "POST", {});
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /privacy notice/i);
});

test("honeypot submissions are accepted without creating a record", async () => {
  const res = await call("enquiries", "POST", { website: "spam-bot" });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
});
