"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_ANON_KEY = "test-anon-key";

let activeRole = "teacher";
const calls = [];
const jsonResponse = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json" }
});

global.fetch = async (input, init = {}) => {
  const url = String(input);
  const method = init.method || "GET";
  calls.push({ url, method, body: init.body ? JSON.parse(init.body) : undefined });
  if (url.includes("/auth/v1/user")) {
    return jsonResponse({ id: "00000000-0000-4000-8000-000000000001", email: "staff@example.test" });
  }
  if (url.includes("/rest/v1/staff_profiles")) {
    return jsonResponse([{
      user_id: "00000000-0000-4000-8000-000000000001",
      full_name: "Test Staff",
      role: activeRole,
      active: true
    }]);
  }
  if (url.includes("/rest/v1/website_cms_drafts")) {
    if (method === "POST") return jsonResponse([{ id: "main", updated_at: "2027-01-02T00:00:00Z" }]);
    return jsonResponse([]);
  }
  if (url.includes("/rest/v1/website_cms_versions")) {
    if (method === "POST") return jsonResponse([{ id: "version-1", created_at: "2027-01-02T00:00:00Z" }]);
    return jsonResponse([]);
  }
  if (url.includes("/rest/v1/website_cms_public")) {
    if (method === "POST") return jsonResponse([{ id: "main", published_at: "2027-01-02T00:00:00Z" }]);
    return jsonResponse([]);
  }
  return jsonResponse({ message: "Unexpected mocked request" }, 500);
};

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
async function call(method, body, token = "test-token") {
  const res = response();
  await handler({
    method,
    query: { route: "cms" },
    headers: token ? { authorization: "Bearer " + token } : {},
    body
  }, res);
  return res;
}

test("CMS draft writes reject requests without a staff session", async () => {
  const res = await call("PUT", { content: [] }, "");
  assert.equal(res.statusCode, 401);
});

test("teacher role cannot save CMS drafts", async () => {
  activeRole = "teacher";
  calls.length = 0;
  const res = await call("PUT", { content: [{ id: "home" }] });
  assert.equal(res.statusCode, 403);
  assert.equal(calls.some(x => x.url.includes("website_cms_drafts") && x.method === "POST"), false);
});

test("teacher role cannot publish CMS content", async () => {
  activeRole = "teacher";
  const res = await call("POST", {});
  assert.equal(res.statusCode, 403);
  assert.equal(calls.some(x => x.url.includes("website_cms_public") && x.method === "POST"), false);
});

test("admissions role can save a bounded CMS draft", async () => {
  activeRole = "admissions";
  calls.length = 0;
  const content = [{ id: "home", title: "Approved draft" }];
  const res = await call("PUT", { content });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  const write = calls.find(x => x.url.includes("website_cms_drafts") && x.method === "POST");
  assert.deepEqual(write.body.content, content);
});

test("CMS rejects excessive section counts before writing", async () => {
  activeRole = "super_admin";
  calls.length = 0;
  const res = await call("PUT", { content: Array.from({ length: 201 }, (_, i) => ({ id: String(i) })) });
  assert.equal(res.statusCode, 400);
  assert.equal(calls.some(x => x.url.includes("website_cms_drafts") && x.method === "POST"), false);
});

test("public CMS read returns only the published payload", async () => {
  calls.length = 0;
  const res = await call("GET", undefined, "");
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.content, null);
  assert.equal(calls.some(x => x.url.includes("website_cms_drafts")), false);
});
