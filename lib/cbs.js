const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

function send(res, status, data) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(data));
}
function configReady() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && /^https:\/\//i.test(SUPABASE_URL));
}
async function sb(path, options = {}) {
  if (!configReady()) throw new Error("Backend environment is not configured.");
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: "Bearer " + (options.token || SUPABASE_ANON_KEY),
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  const response = await fetch(SUPABASE_URL.replace(/\/$/, "") + path, {
    method: options.method || "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch (_) { data = { message: "Invalid response from data service." }; }
  if (!response.ok) {
    const error = new Error(data?.message || data?.msg || "Database request failed.");
    error.status = response.status;
    throw error;
  }
  return data;
}
function bearer(req) {
  const value = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(value);
  return match ? match[1] : "";
}
async function staff(req, allowedRoles) {
  const token = bearer(req);
  if (!token) return { error: { status: 401, message: "Staff sign-in required." } };
  let user;
  try { user = await sb("/auth/v1/user", { token }); }
  catch (_) { return { error: { status: 401, message: "Session is invalid or expired." } }; }
  const profiles = await sb("/rest/v1/staff_profiles?select=user_id,full_name,role,active&user_id=eq." + encodeURIComponent(user.id) + "&limit=1", { token });
  const profile = profiles && profiles[0];
  if (!profile || profile.active !== true) return { error: { status: 403, message: "This account is not an active CBS staff account." } };
  if (allowedRoles && !allowedRoles.includes(profile.role)) return { error: { status: 403, message: "Your staff role does not have permission for this action." } };
  return { user, profile, token };
}
function validText(value, max) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}
function validPhone(value) { return typeof value === "string" && /^[0-9]{10}$/.test(value.replace(/\D/g, "")); }
module.exports = { send, sb, configReady, bearer, staff, validText, validPhone };