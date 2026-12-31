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

test("configuration endpoint never reports readiness without valid environment", async () => {
  const oldUrl = process.env.SUPABASE_URL;
  const oldKey = process.env.SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
  try {
    const res = await call("config");
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.ready, false);
  } finally {
    if (oldUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = oldKey;
  }
});

test("public admission applications require explicit privacy consent", async () => {
  const res = await call("applications", "POST", {});
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /consent/i);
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
