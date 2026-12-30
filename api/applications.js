const { send, sb, validText, validPhone, staff } = require("../lib/cbs");
module.exports = async function handler(req, res) {
  try {
    if (req.method === "POST") {
      const d = req.body || {};
      if (d.website !== undefined && d.website !== "") return send(res, 200, { ok: true });
      if (!validText(d.student, 120) || !/^\d{4}-\d{2}-\d{2}$/.test(d.dob || "") || !validText(d.class, 30) || !validText(d.parent, 120) || !validPhone(d.phone) || !validText(d.address, 500)) return send(res, 400, { error: "Complete the required application fields with a valid 10-digit phone number." });
      const docs = Array.isArray(d.documents) ? d.documents.filter(x => ["Birth certificate", "Student photograph", "Previous report card", "Transfer certificate"].includes(x)) : [];
      const row = { student_name: d.student.trim(), date_of_birth: d.dob, class_requested: d.class.trim(), parent_name: d.parent.trim(), phone: d.phone.replace(/\D/g, ""), email: typeof d.email === "string" ? d.email.trim().slice(0, 160) : null, address: d.address.trim(), documents_ready: docs, status: "received" };
      const saved = await sb("/rest/v1/admission_applications?select=id,reference,created_at", { method: "POST", body: row, headers: { Prefer: "return=representation" } });
      return send(res, 201, { ok: true, reference: saved[0]?.reference || null });
    }
    if (req.method === "GET") {
      const auth = await staff(req, ["super_admin", "principal", "vice_principal", "admissions", "office"]);
      if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
      const rows = await sb("/rest/v1/admission_applications?select=id,reference,student_name,date_of_birth,class_requested,parent_name,phone,email,address,documents_ready,status,created_at&order=created_at.desc&limit=200", { token: auth.token });
      return send(res, 200, { items: rows });
    }
    return send(res, 405, { error: "Method not allowed." });
  } catch (error) {
    return send(res, error.status && error.status < 500 ? error.status : 500, { error: error.status ? "Request could not be completed." : "Backend service is unavailable." });
  }
};