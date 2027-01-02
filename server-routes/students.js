const { send, sb, staff, validText, validPhone } = require("../lib/cbs");
const { isDateOnly } = require("../lib/validation");
module.exports = async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const auth = await staff(req, ["super_admin","principal","vice_principal","teacher","office","admissions"]);
      if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
      let path = "/rest/v1/students?select=id,admission_number,full_name,date_of_birth,class_name,section,guardian_name,guardian_phone,address,status,created_at,updated_at&order=full_name.asc&limit=1000";
      if (auth.profile.role === "teacher") {
        const assignments = await sb("/rest/v1/teacher_class_assignments?teacher_user_id=eq."+encodeURIComponent(auth.user.id)+"&active=eq.true&select=class_name", { token: auth.token });
        const classes = [...new Set(assignments.map(x => x.class_name).filter(Boolean))];
        if (!classes.length) return send(res, 200, { items: [] });
        path = "/rest/v1/students?select=id,admission_number,full_name,class_name,section,status&status=eq.active&class_name=in.("+classes.map(encodeURIComponent).join(",")+")&order=full_name.asc&limit=1000";
      }
      const rows = await sb(path, { token: auth.token });
      return send(res, 200, { items: rows });
    }
    if (req.method === "POST") {
      const auth = await staff(req, ["super_admin","principal","office"]);
      if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
      const d = req.body || {};
      if (!validText(d.admission_number, 40) || !validText(d.full_name, 120) || !validText(d.class_name, 30)) return send(res, 400, { error: "Admission number, student name and class are required." });
      if (d.date_of_birth && !isDateOnly(d.date_of_birth)) return send(res, 400, { error: "Enter a valid date of birth." });
      if (d.guardian_phone && !validPhone(d.guardian_phone)) return send(res, 400, { error: "Guardian phone must contain 10 digits." });
      const row = {
        admission_number: d.admission_number.trim(),
        full_name: d.full_name.trim(),
        date_of_birth: d.date_of_birth || null,
        class_name: d.class_name.trim(),
        section: typeof d.section === "string" ? d.section.trim().slice(0,10) : null,
        guardian_name: typeof d.guardian_name === "string" ? d.guardian_name.trim().slice(0,120) : null,
        guardian_phone: d.guardian_phone ? d.guardian_phone.replace(/\D/g,"") : null,
        address: typeof d.address === "string" ? d.address.trim().slice(0,500) : null,
        status: d.status === "inactive" ? "inactive" : "active"
      };
      const saved = await sb("/rest/v1/students?select=id,admission_number,full_name,class_name,section,status,created_at", { method: "POST", token: auth.token, body: row, headers: { Prefer: "return=representation" } });
      return send(res, 201, { item: saved[0] });
    }
    if (req.method === "PATCH") {
      const auth = await staff(req, ["super_admin","principal","office"]);
      if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
      const d = req.body || {};
      if (!validText(d.id, 50)) return send(res, 400, { error: "Student record ID is required." });
      const patch = {};
      for (const key of ["full_name","class_name","section","guardian_name","address"]) if (typeof d[key] === "string") patch[key] = d[key].trim();
      if (d.status && ["active","withdrawn","transferred","inactive"].includes(d.status)) patch.status = d.status;
      if (d.guardian_phone !== undefined) {
        if (d.guardian_phone && !validPhone(d.guardian_phone)) return send(res, 400, { error: "Guardian phone must contain 10 digits." });
        patch.guardian_phone = d.guardian_phone ? d.guardian_phone.replace(/\D/g,"") : null;
      }
      if (d.date_of_birth !== undefined) { if (d.date_of_birth && !isDateOnly(d.date_of_birth)) return send(res, 400, { error: "Enter a valid date of birth." }); patch.date_of_birth = d.date_of_birth || null; }
      if (!Object.keys(patch).length) return send(res, 400, { error: "No valid student fields supplied." });
      patch.updated_at = new Date().toISOString();
      const saved = await sb("/rest/v1/students?id=eq."+encodeURIComponent(d.id)+"&select=id,admission_number,full_name,class_name,section,status,updated_at", { method: "PATCH", token: auth.token, body: patch, headers: { Prefer: "return=representation" } });
      if (!saved.length) return send(res, 404, { error: "Student record not found." });
      return send(res, 200, { item: saved[0] });
    }
    return send(res, 405, { error: "Method not allowed." });
  } catch (error) {
    return send(res, error.status && error.status < 500 ? error.status : 500, { error: error.status ? "Request could not be completed." : "Backend service is unavailable." });
  }
};