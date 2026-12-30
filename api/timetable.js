const { send, sb, staff, validText } = require("../lib/cbs");
const editors=["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2"];
module.exports=async function handler(req,res){
 try{
  if(req.method==="GET"){
   const auth=await staff(req,["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2","teacher"]);
   if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   let path="/rest/v1/timetable_entries?select=id,day,period,start_time,end_time,class_name,subject,teacher_name,room,effective_from,status,version,created_at&order=day.asc,period.asc&limit=2000";
   if(auth.profile.role==="teacher")path+="&teacher_user_id=eq."+encodeURIComponent(auth.user.id);
   return send(res,200,{items:await sb(path,{token:auth.token})});
  }
  if(req.method==="POST"){
   const auth=await staff(req,editors);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};
   if(!validText(d.day,15)||!Number.isInteger(Number(d.period))||Number(d.period)<1||!validText(d.class_name,30)||!validText(d.subject,80)||!validText(d.teacher_name,120)||!/^\\d{2}:\\d{2}$/.test(d.start_time||"")||!/^\\d{2}:\\d{2}$/.test(d.end_time||"")||d.start_time>=d.end_time)return send(res,400,{error:"Provide a valid day, period, class, subject, teacher and start/end times."});
   const row={day:d.day,period:Number(d.period),start_time:d.start_time,end_time:d.end_time,class_name:d.class_name.trim(),subject:d.subject.trim(),teacher_name:d.teacher_name.trim(),teacher_user_id:d.teacher_user_id||null,room:typeof d.room==="string"?d.room.trim().slice(0,40):null,effective_from:d.effective_from||null,status:"draft",version:Number(d.version)||1,created_by:auth.user.id};
   const conflict=await sb("/rest/v1/timetable_entries?select=id&status=eq.published&day=eq."+encodeURIComponent(row.day)+"&period=eq."+row.period+"&or=(class_name.eq."+encodeURIComponent(row.class_name)+",teacher_name.eq."+encodeURIComponent(row.teacher_name)+")&limit=1",{token:auth.token});
   if(conflict.length)return send(res,409,{error:"A published class or teacher timetable conflict exists for this day and period."});
   const saved=await sb("/rest/v1/timetable_entries?select=id,day,period,class_name,subject,teacher_name,room,status,version",{method:"POST",token:auth.token,body:row,headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"timetable.create_draft",entity_type:"timetable_entry",entity_id:saved[0]?.id||null,metadata:{day:row.day,period:row.period,class_name:row.class_name}}});
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   const auth=await staff(req,editors);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};if(!validText(d.id,50)||!["draft","published","cancelled"].includes(d.status))return send(res,400,{error:"Entry ID and valid status are required."});
   if(d.status==="published"&&!["super_admin","principal","vice_principal","timetable_admin_1"].includes(auth.profile.role))return send(res,403,{error:"Only authorised timetable approvers can publish."});
   const existing=await sb("/rest/v1/timetable_entries?id=eq."+encodeURIComponent(d.id)+"&select=id,day,period,start_time,end_time,class_name,teacher_name,room,status,version&limit=1",{token:auth.token});
   if(!existing.length)return send(res,404,{error:"Timetable entry not found."});
   if(d.status==="published"){
    const x=existing[0];
    const peers=await sb("/rest/v1/timetable_entries?status=eq.published&day=eq."+encodeURIComponent(x.day)+"&select=id,period,start_time,end_time,class_name,teacher_name,room",{token:auth.token});
    const overlap=peers.find(p=>p.id!==x.id&&p.start_time<x.end_time&&p.end_time>x.start_time&&(p.class_name===x.class_name||p.teacher_name===x.teacher_name||(x.room&&p.room===x.room)));
    if(overlap)return send(res,409,{error:"Publishing blocked: the class, teacher or room has an overlapping published period."});
   }
   const saved=await sb("/rest/v1/timetable_entries?id=eq."+encodeURIComponent(d.id)+"&select=id,status,version",{method:"PATCH",token:auth.token,body:{status:d.status,version:(Number(existing[0].version)||1)+1},headers:{Prefer:"return=representation"}});
   if(!saved.length)return send(res,404,{error:"Timetable entry not found."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"timetable.status",entity_type:"timetable_entry",entity_id:d.id,metadata:{status:d.status}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Timetable request could not be completed.":"Timetable service unavailable."})}
};