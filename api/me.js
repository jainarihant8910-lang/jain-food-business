const { send, staff } = require("./_lib/cbs");
module.exports = async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." });
  try {
    const result = await staff(req, null);
    if (result.error) return send(res, result.error.status, { error: result.error.message });
    return send(res, 200, { user: { id: result.user.id, email: result.user.email }, staff: result.profile });
  } catch (error) {
    return send(res, 500, { error: "Could not verify staff account." });
  }
};