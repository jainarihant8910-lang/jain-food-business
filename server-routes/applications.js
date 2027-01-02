const { send, sb, validText, validPhone, staff } = require("../lib/cbs");
const { isDateOnly, isEmail } = require("../lib/validation");
const editors = ["super_admin","principal","vice_principal","admissions","office"];
const allowedDocs = ["Birth certificate","Student photograph","Previous report card","Transfer certificate"];
const allowedStatus = ["received","under_review","shortlisted","offer_made","admitted","rejected","withdrawn"];

module.exports = async function handler(req, res) {
  try {
    if (req.method === "POST") {
      const d = req.body || {};
      if (d.website !== undefined && d.website !== "") return send(res, 200, { ok: true });
      if (d.privacy_consent !== true && d.privacy_consent !== "on") return send(res, 400, { error: "Parent or guardian consent is required before submitting this application." });
      const dob = typeof d.dob === "string" ? new Date(d.dob + "T00:00:00.000Z") : new Date("invalid");
      const dobValid = /^\d{4}-\d{2}-\d{2}$/.test(d.dob || "") && !Number.isNaN(dob.getTime()) && dob.toISOString().slice(0,10) === d.dob && d.dob <= new Date().toISOString().slice(0,10);
      const email = typeof d.email === "string" ? d.email.trim() : "";
      if (!validText(d.student, 120) || !dobValid || !validText(d.class, 30) || !validText(d.parent, 120) || !validPhone(d.phone) || !validText(d.address, 500) || (email && (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) return send(res, 400, { error: "Complete the required application fields with a valid date of birth, contact number and email address." });
      const docs = Array.isArray(d.documents) ? d.documents.filter(x => allowedDocs.includes(x)) : [];
      const row = { student_name:d.student.trim(), date_of_birth:d.dob, class_requested:d.class.trim(), parent_name:d.parent.trim(), phone:d.phone.replace(/\D/g,""), email:email?email.slice(0,160):null, address:d.address.trim(), documents_ready:docs, privacy_consent:true, privacy_consent_at:new Date().toISOString(), status:"received" };
      const saved = await sb("/rest/v1/admission_applications?select=id,reference,created_at", { method:"POST", body:row, headers:{Prefer:"return=representation"} });
      return send(res,201,{ok:true,reference:saved[0]?.reference||null});
    }
    if (req.method === "GET") {
      const auth = await staff(req, editors);
      if (auth.error) return send(res,auth.error.status,{error:auth.error.message});
      const rows = await sb("/rest/v1/admission_applications?select=id,reference,student_name,date_of_birth,class_requested,parent_name,phone,email,address,documents_ready,privacy_consent,status,created_at&order=created_at.desc&limit=500",{token:auth.token});
      return send(res,200,{items:rows});
    }
    if (req.method === "PATCH") {
      const auth = await staff(req, editors);
      if (auth.error) return send(res,auth.error.status,{error:auth.error.message});
      const d=req.body||{};
      if(!validText(d.id,50))return send(res,400,{error:"Application ID is required."});
      const patch={};
      if(d.status!==undefined){if(!allowedStatus.includes(d.status))return send(res,400,{error:"Invalid application status."});patch.status=d.status;}
      if(d.documents_ready!==undefined){if(!Array.isArray(d.documents_ready)||d.documents_ready.some(x=>!allowedDocs.includes(x)))return send(res,400,{error:"Invalid document checklist."});patch.documents_ready=d.documents_ready;}
      if(!Object.keys(patch).length)return send(res,400,{error:"No valid application changes supplied."});
      const saved=await sb("/rest/v1/admission_applications?id=eq."+encodeURIComponent(d.id)+"&select=id,reference,status,documents_ready",{method:"PATCH",token:auth.token,body:patch,headers:{Prefer:"return=representation"}});
      if(!saved.length)return send(res,404,{error:"Application not found."});
      await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"admission.application_update",entity_type:"admission_application",entity_id:d.id,metadata:{fields:Object.keys(patch),status:patch.status}}});
      return send(res,200,{item:saved[0]});
    }
    return send(res,405,{error:"Method not allowed."});
  } catch (error) {
    return send(res,error.status&&error.status<500?error.status:500,{error:error.status?"Application request could not be completed.":"Backend service is unavailable."});
  }
};
