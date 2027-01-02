const { send, sb, staff, validText } = require("../lib/cbs");
const managers=["super_admin","vice_principal","timetable_admin_1"];
const readers=[...managers,"timetable_admin_2","teacher","office"];
module.exports=async function handler(req,res){
 try{
  const auth=await staff(req,readers);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method==="GET"){
   let path="/rest/v1/teacher_class_assignments?select=id,teacher_user_id,class_name,subject,active,is_class_teacher,created_at&order=class_name.asc&limit=2000";
   if(auth.profile.role==="teacher")path+="&teacher_user_id=eq."+encodeURIComponent(auth.user.id);
   const assignments=await sb(path,{token:auth.token});
   let teachers=[];
   if(managers.includes(auth.profile.role))teachers=await sb("/rest/v1/staff_profiles?select=user_id,full_name,role,active&role=eq.teacher&active=eq.true&order=full_name.asc&limit=1000",{token:auth.token});
   return send(res,200,{items:assignments,teachers});
  }
  if(req.method==="POST"){
   if(!managers.includes(auth.profile.role))return send(res,403,{error:"Only authorised timetable managers can create teacher assignments."});
   const d=req.body||{};
   if(!validText(d.teacher_user_id,50)||!validText(d.class_name,30)||!validText(d.subject,80))return send(res,400,{error:"Teacher account, class and subject are required."});
   const target=await sb("/rest/v1/staff_profiles?user_id=eq."+encodeURIComponent(d.teacher_user_id)+"&select=user_id,role,active&limit=1",{token:auth.token});
   if(!target.length||target[0].role!=="teacher"||target[0].active!==true)return send(res,400,{error:"Select an active teacher account."});
   const row={teacher_user_id:d.teacher_user_id,class_name:d.class_name.trim(),subject:d.subject.trim(),active:true};if(d.is_class_teacher===true)row.is_class_teacher=true;
   const saved=await sb("/rest/v1/teacher_class_assignments?on_conflict=teacher_user_id,class_name,subject&select=id,teacher_user_id,class_name,subject,active,is_class_teacher,created_at",{method:"POST",token:auth.token,body:row,headers:{Prefer:"resolution=merge-duplicates,return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"teacher_assignment.create",entity_type:"teacher_class_assignment",entity_id:saved[0]?.id||null,metadata:{teacher_user_id:row.teacher_user_id,class_name:row.class_name,subject:row.subject}}});
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   if(!managers.includes(auth.profile.role))return send(res,403,{error:"Only authorised timetable managers can change teacher assignments."});
   const d=req.body||{};if(!validText(d.id,50)||(!(typeof d.active==="boolean")&&typeof d.is_class_teacher!=="boolean"))return send(res,400,{error:"Assignment ID and a valid assignment update are required."});
   const patch={};if(typeof d.active==="boolean")patch.active=d.active;if(typeof d.is_class_teacher==="boolean")patch.is_class_teacher=d.is_class_teacher;
   const saved=await sb("/rest/v1/teacher_class_assignments?id=eq."+encodeURIComponent(d.id)+"&select=id,teacher_user_id,class_name,subject,active,is_class_teacher",{method:"PATCH",token:auth.token,body:patch,headers:{Prefer:"return=representation"}});
   if(!saved.length)return send(res,404,{error:"Teacher assignment not found."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"teacher_assignment.status",entity_type:"teacher_class_assignment",entity_id:d.id,metadata:{active:d.active}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Teacher assignment request could not be completed.":"Teacher assignment service unavailable."})}
};
