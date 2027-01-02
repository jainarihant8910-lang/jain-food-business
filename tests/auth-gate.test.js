"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const auth = fs.readFileSync(path.join(root, "management/auth-gate.js"), "utf8");
const html = fs.readFileSync(path.join(root, "management/index.html"), "utf8");

test("staff sessions persist rotating refresh tokens only in session storage", () => {
  assert.match(auth, /sessionStorage\.setItem\(REFRESH_KEY,d\.refresh_token\)/);
  assert.match(auth, /grant_type=refresh_token/);
  assert.match(auth, /sessionStorage\.setItem\(ACCESS_KEY,d\.access_token\)/);
  assert.match(auth, /function clearSession\(\)[\s\S]*?removeItem\(REFRESH_KEY\)/);
});

test("staff access tokens are refreshed before their expiry", () => {
  assert.match(auth, /scheduleRefresh\(expiresIn\)/);
  assert.match(auth, /seconds-300/);
  assert.match(auth, /async function refreshSession\(\)/);
});

test("exam approval screens are exposed to Super Admin and Vice Principal", () => {
  const superAdmin = auth.match(/super_admin:\[(.*?)\],principal:/s)?.[1] || "";
  const vicePrincipal = auth.match(/vice_principal:\[(.*?)\],timetable_admin_1:/s)?.[1] || "";
  assert.match(superAdmin, /Exams & Results/);
  assert.match(vicePrincipal, /Exams & Results/);
});

test("visual CMS extension loads after its CMS and role-gate dependencies", () => {
  const authIndex = html.indexOf('src="auth-gate.js"');
  const cmsIndex = html.indexOf('src="website-cms.js"');
  const builderIndex = html.indexOf('src="website-visual-builder.js"');
  assert.ok(authIndex >= 0 && cmsIndex > authIndex && builderIndex > cmsIndex);
});

test("teacher navigation exposes only the Teacher Portal", () => {
  const teacher = auth.match(/teacher:\[(.*?)\],office:/s)?.[1] || "";
  assert.match(teacher, /Teacher Portal/);
  assert.doesNotMatch(teacher, /Fees & Accounts|Students|Staff Management|Admissions|Website Editor/);
  assert.match(auth, /if\(d\.staff\.role==="teacher"\)\{const teacherNav/);
});

test("staff logout revokes the Supabase session before clearing local tokens", () => {
  assert.match(auth, /\/auth\/v1\/logout/);
  assert.match(auth, /async function logout\(\)/);
  assert.match(auth, /clearSession\(\);\s*location\.reload\(\)/);
});
