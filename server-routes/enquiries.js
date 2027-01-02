const { send, sb, validText, validPhone, staff } = require("../lib/cbs");
const { isDateOnly, isEmail } = require("../lib/validation");
const editors=["super_admin","principal","vice_principal","admissions","office"];
const allowedStatus=["new","contacted","converted","closed"];
module.exports=async function handler(req,res){
 try{
  if(req.method==="POST"){
   const d=req.body||{};
   if(d.website!==undefined&&d.website!=="")return send(res,200,{ok:true});
   const name=typeof d.name==="string"?d.name:d.parent;
   const cls=typeof d.class==="string"&&d.class.trim()?d.class.trim():"General";
   const message=typeof d.message==="string"?d.message.trim():"";
   const type=typeof d.type==="string"&&d.type.trim()?d.type.trim():"Other";
   if(d.privacy_consent!==true&&d.privacy_consent!=="on")return send(res,400,{error:"Please confirm the privacy notice before sending your enquiry."});
   if(!validText(name,120)||!validPhone(d.phone)||!validText(cls,30)||message.length<5||message.length>3000||type.length>60)return send(res,400,{error:"Enter your name, a valid 10-digit phone number and a message of 5–3000 characters."});
   const student=validText(d.student,120)?d.student.trim():"Not specified";
   const email=typeof d.email==="string"&&d.email.trim()?d.email.trim().slice(0,160):null;
   if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return send(res,400,{error:"Enter a valid email address."});
   const row={parent_name:name.trim(),student_name:student,class_requested:cls,phone:d.phone.replace(/\D/g,""),email,enquiry_type:type.slice(0,60),message,privacy_consent:true,privacy_consent_at:new Date().toISOString(),status:"new"};
   const saved=await sb("/rest/v1/admission_enquiries?select=id,reference,created_at",{method:"POST",body:row,headers:{Prefer:"return=representation"}});
   return send(res,201,{ok:true,reference:saved[0]?.reference||null});
  }
  if(req.method==="GET"){
   const auth=await staff(req,editors);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const rows=await sb("/rest/v1/admission_enquiries?select=id,reference,parent_name,student_name,class_requested,phone,email,enquiry_type,message,status,privacy_consent,created_at&order=created_at.desc&limit=500",{token:auth.token});
   return send(res,200,{items:rows});
  }
  if(req.method==="PATCH"){
   const auth=await staff(req,editors);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};if(!validText(d.id,50)||!allowedStatus.includes(d.status))return send(res,400,{error:"Enquiry ID and valid status are required."});
   const saved=await sb("/rest/v1/admission_enquiries?id=eq."+encodeURIComponent(d.id)+"&select=id,reference,status",{method:"PATCH",token:auth.token,body:{status:d.status},headers:{Prefer:"return=representation"}});
   if(!saved.length)return send(res,404,{error:"Enquiry not found."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"admission.enquiry_update",entity_type:"admission_enquiry",entity_id:d.id,metadata:{status:d.status}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(error){return send(res,error.status&&error.status<500?error.status:500,{error:error.status?"Enquiry request could not be completed.":"Backend service is unavailable."})}
};
