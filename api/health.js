const { send, configReady } = require("./_lib/cbs");
module.exports = function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." });
  return send(res, 200, { service: "CBS School API", status: "online", databaseConfigured: configReady(), timestamp: new Date().toISOString() });
};