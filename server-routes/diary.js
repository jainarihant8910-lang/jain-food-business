const {send,sb,staff,validText}=require("../lib/cbs");
const {isDateOnly}=require("../lib/validation");
const readers=["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2","teacher","office","admissions"];
const publishers=["super_admin","principal","vice_principal"];
module.exports=async function handler(req,res){
 try{
  const auth=await staff(req,readers);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method==="GET"){
   const q=new URL(req.url,"http://localhost").searchParams;
   let path="/rest/v1/diary_entries?select=id,entry_date,class_name,subject,topic,homework,due_date,teacher_user_id,status,created_at,published_at&order=entry_date.desc&limit=1000";
   if(auth.profile.role==="teacher")path+="&teacher_user_id=eq."+encodeURIComponent(auth.user.id);
   if(q.get("class_name"))path+="&class_name=eq."+encodeURIComponent(q.get("class_name"));
   if(q.get("date"))path+="&entry_date=eq."+encodeURIComponent(q.get("date"));
   if(q.get("status")&&q.get("status")!=="all")path+="&status=eq."+encodeURIComponent(q.get("status"));
   return send(res,200,{items:await sb(path,{token:auth.token})});
  }
  if(req.method==="POST"){
   if(auth.profile.role!=="teacher"&&!["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2"].includes(auth.profile.role))return send(res,403,{error:"This role cannot create diary entries."});
   const d=req.body||{};
   if(!validText(d.class_name,40)||!validText(d.subject,60)||!validText(d.topic,500)||!/^\d{4}-\d{2}-\d{2}$/.test(d.entry_date||""))return send(res,400,{error:"Class, subject, topic and a valid date are required."});
   const teacher=auth.profile.role==="teacher"?auth.user.id:d.teacher_user_id;
   if(!teacher)return send(res,400,{error:"A teacher account is required."});
   const assigned=await sb("/rest/v1/teacher_class_assignments?teacher_user_id=eq."+encodeURIComponent(teacher)+"&class_name=eq."+encodeURIComponent(d.class_name)+"&active=eq.true&select=id&limit=1",{token:auth.token});
   if(!assigned.length)return send(res,403,{error:"The teacher is not assigned to this class."});
   const saved=await sb("/rest/v1/diary_entries?select=id,entry_date,class_name,subject,topic,homework,due_date,teacher_user_id,status,created_at",{method:"POST",token:auth.token,body:{entry_date:d.entry_date,class_name:d.class_name.trim(),subject:d.subject.trim(),topic:d.topic.trim(),homework:typeof d.homework==="string"?d.homework.trim():"",due_date:d.due_date||null,teacher_user_id:teacher,created_by:auth.user.id,status:"draft"},headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"diary.create",entity_type:"diary_entry",entity_id:saved[0]?.id,metadata:{class_name:d.class_name,entry_date:d.entry_date}}});
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   if(!publishers.includes(auth.profile.role))return send(res,403,{error:"Only Principal, Vice Principal or Super Admin can publish diary entries."});
   const d=req.body||{};if(!validText(d.id,50)||!["published","draft"].includes(d.status))return send(res,400,{error:"Entry ID and valid status are required."});
   const rows=await sb("/rest/v1/diary_entries?id=eq."+encodeURIComponent(d.id)+"&select=id,status&limit=1",{token:auth.token});
   if(!rows.length)return send(res,404,{error:"Diary entry not found."});
   if(rows[0].status!=="draft"&&d.status!=="draft")return send(res,409,{error:"Only draft entries can be published."});
   const saved=await sb("/rest/v1/diary_entries?id=eq."+encodeURIComponent(d.id)+"&select=id,status,published_at",{method:"PATCH",token:auth.token,body:{status:d.status,published_by:auth.user.id,published_at:d.status==="published"?new Date().toISOString():null},headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"diary."+d.status,entity_type:"diary_entry",entity_id:d.id,metadata:{status:d.status}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Diary request could not be completed.":"Diary service unavailable."})}
};