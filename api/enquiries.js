const { send, sb, validText, validPhone, staff } = require("./_lib/cbs");
module.exports = async function handler(req, res) {
  try {
    if (req.method === "POST") {
      const d = req.body || {};
      if (d.website !== undefined && d.website !== "") return send(res, 200, { ok: true });
      if (!validText(d.parent, 120) || !validText(d.student, 120) || !validText(d.class, 30) || !validPhone(d.phone)) return send(res, 400, { error: "Enter a valid parent name, student name, class and 10-digit phone number." });
      const row = { parent_name: d.parent.trim(), student_name: d.student.trim(), class_requested: d.class.trim(), phone: d.phone.replace(/\D/g, ""), status: "new" };
      const saved = await sb("/rest/v1/admission_enquiries?select=id,reference,created_at", { method: "POST", body: row, headers: { Prefer: "return=representation" } });
      return send(res, 201, { ok: true, reference: saved[0]?.reference || null });
    }
    if (req.method === "GET") {
      const auth = await staff(req, ["super_admin", "principal", "vice_principal", "admissions", "office"]);
      if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
      const rows = await sb("/rest/v1/admission_enquiries?select=id,reference,parent_name,student_name,class_requested,phone,status,created_at&order=created_at.desc&limit=200", { token: auth.token });
      return send(res, 200, { items: rows });
    }
    return send(res, 405, { error: "Method not allowed." });
  } catch (error) {
    return send(res, error.status && error.status < 500 ? error.status : 500, { error: error.status ? "Request could not be completed." : "Backend service is unavailable." });
  }
};