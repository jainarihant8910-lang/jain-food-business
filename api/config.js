const { send, configReady } = require("../lib/cbs");
module.exports = function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." });
  if (!configReady()) return send(res, 503, { ready: false, message: "Backend setup is pending." });
  return send(res, 200, { ready: true, supabaseUrl: process.env.SUPABASE_URL, supabaseAnonKey: process.env.SUPABASE_ANON_KEY });
};