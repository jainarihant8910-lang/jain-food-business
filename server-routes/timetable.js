const { send, sb, staff, validText } = require("../lib/cbs");
const { isTime } = require("../lib/validation");
const editors=["super_admin","vice_principal","timetable_admin_1","timetable_admin_2"];
module.exports=async function handler(req,res){
 try{
  if(req.method==="GET"){
   const auth=await staff(req,["super_admin","vice_principal","timetable_admin_1","timetable_admin_2","teacher","office"]);
   if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   let path="/rest/v1/timetable_entries?select=id,day,period,start_time,end_time,class_name,subject,teacher_name,room,effective_from,status,version,created_at&order=day.asc,period.asc&limit=2000";
   if(auth.profile.role==="teacher")path+="&teacher_user_id=eq."+encodeURIComponent(auth.user.id);
   return send(res,200,{items:await sb(path,{token:auth.token})});
  }
  if(req.method==="POST"){
   const auth=await staff(req,editors);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};
   if(!["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].includes(d.day)||!Number.isInteger(Number(d.period))||Number(d.period)<1||Number(d.period)>16||!validText(d.class_name,30)||!validText(d.subject,80)||!validText(d.teacher_user_id,50)||!isTime(d.start_time)||!isTime(d.end_time)||d.start_time>=d.end_time)return send(res,400,{error:"Provide a valid day, period, class, subject, teacher and start/end times."});
   const assigned=await sb("/rest/v1/staff_profiles?user_id=eq."+encodeURIComponent(d.teacher_user_id)+"&active=eq.true&select=user_id,role,full_name&limit=1",{token:auth.token});if(!assigned.length||assigned[0].role!=="teacher")return send(res,400,{error:"The selected timetable teacher must have an active teacher staff account."});
   const row={day:d.day,period:Number(d.period),start_time:d.start_time,end_time:d.end_time,class_name:d.class_name.trim(),subject:d.subject.trim(),teacher_name:assigned[0].full_name,teacher_user_id:d.teacher_user_id,room:typeof d.room==="string"?d.room.trim().slice(0,40):null,effective_from:d.effective_from||null,status:"draft",version:Number(d.version)||1,created_by:auth.user.id};
   const conflict=await sb("/rest/v1/timetable_entries?select=id&status=eq.published&day=eq."+encodeURIComponent(row.day)+"&period=eq."+row.period+"&or=(class_name.eq."+encodeURIComponent(row.class_name)+",teacher_name.eq."+encodeURIComponent(row.teacher_name)+")&limit=1",{token:auth.token});
   if(conflict.length)return send(res,409,{error:"A published class or teacher timetable conflict exists for this day and period."});
   const saved=await sb("/rest/v1/timetable_entries?select=id,day,period,class_name,subject,teacher_name,room,status,version",{method:"POST",token:auth.token,body:row,headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"timetable.create_draft",entity_type:"timetable_entry",entity_id:saved[0]?.id||null,metadata:{day:row.day,period:row.period,class_name:row.class_name}}});
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   const auth=await staff(req,editors);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};if(!validText(d.id,50))return send(res,400,{error:"Entry ID is required."});
   const existing=await sb("/rest/v1/timetable_entries?id=eq."+encodeURIComponent(d.id)+"&select=id,day,period,start_time,end_time,class_name,subject,teacher_name,teacher_user_id,room,effective_from,status,version&limit=1",{token:auth.token});
   if(!existing.length)return send(res,404,{error:"Timetable entry not found."});
   const old=existing[0],patch={};
   if(d.status!==undefined&&!["draft","published","cancelled"].includes(d.status))return send(res,400,{error:"Invalid timetable status."});
   if(d.status==="draft"&&old.status!=="draft")return send(res,409,{error:"A published or cancelled timetable entry cannot be reverted to draft."});
   if(d.status==="published"&&old.status!=="draft")return send(res,409,{error:"Only draft timetable entries can be published."});
   if(d.status==="published"&&!["super_admin","vice_principal"].includes(auth.profile.role))return send(res,403,{error:"Only authorised timetable approvers can publish."});
   if(d.status==="cancelled"&&old.status!=="published")return send(res,409,{error:"Only published timetable entries can be cancelled."});
   if(d.status==="cancelled"&&!["super_admin","vice_principal"].includes(auth.profile.role))return send(res,403,{error:"Only authorised timetable approvers can cancel published entries."});
   const keys={day:15,class_name:30,subject:80,room:40};
   for(const [key,max] of Object.entries(keys))if(d[key]!==undefined){if(key!=="room"&&!validText(d[key],max))return send(res,400,{error:"Invalid "+key+" value."});patch[key]=typeof d[key]==="string"?d[key].trim().slice(0,max):d[key]}
   if(d.period!==undefined){if(!Number.isInteger(Number(d.period))||Number(d.period)<1||Number(d.period)>16)return send(res,400,{error:"Period must be a whole number from 1 to 16."});patch.period=Number(d.period)}
   for(const key of ["start_time","end_time"])if(d[key]!==undefined){if(!isTime(d[key]))return send(res,400,{error:"Invalid period time."});patch[key]=d[key]}
   if(d.effective_from!==undefined){if(d.effective_from&&!isDateOnly(d.effective_from))return send(res,400,{error:"Invalid effective date."});patch.effective_from=d.effective_from||null}
   if(d.teacher_name!==undefined&&d.teacher_user_id===undefined)return send(res,400,{error:"Change the linked teacher account, not the display name."});if(d.teacher_user_id!==undefined){if(!validText(d.teacher_user_id,50))return send(res,400,{error:"An active teacher account is required."});const assigned=await sb("/rest/v1/staff_profiles?user_id=eq."+encodeURIComponent(d.teacher_user_id)+"&active=eq.true&select=user_id,role,full_name&limit=1",{token:auth.token});if(!assigned.length||assigned[0].role!=="teacher")return send(res,400,{error:"Select an active teacher account."});patch.teacher_user_id=d.teacher_user_id;patch.teacher_name=assigned[0].full_name;}
   const merged={...old,...patch};
   if(!validText(merged.day,15)||!Number.isInteger(Number(merged.period))||!validText(merged.class_name,30)||!validText(merged.subject,80)||!validText(merged.teacher_name,120)||!validText(merged.teacher_user_id,50)||!merged.start_time||!merged.end_time||merged.start_time>=merged.end_time)return send(res,400,{error:"The updated timetable entry is incomplete or invalid."});
   if(Object.keys(patch).length&&old.status!=="draft")return send(res,409,{error:"Only draft timetable entries can be edited. Create a new version to change a published period."});
   const nextStatus=d.status||old.status;
   if(nextStatus==="published"){
    const peers=await sb("/rest/v1/timetable_entries?status=eq.published&day=eq."+encodeURIComponent(merged.day)+"&select=id,start_time,end_time,class_name,teacher_name,room",{token:auth.token});
    const overlap=peers.find(p=>p.id!==old.id&&p.start_time<merged.end_time&&p.end_time>merged.start_time&&(p.class_name===merged.class_name||p.teacher_name===merged.teacher_name||(merged.room&&p.room===merged.room)));
    if(overlap)return send(res,409,{error:"Publishing blocked: the class, teacher or room has an overlapping published period."});
   }
   patch.status=nextStatus;patch.version=(Number(old.version)||1)+1;
   const saved=await sb("/rest/v1/timetable_entries?id=eq."+encodeURIComponent(d.id)+"&select=id,day,period,start_time,end_time,class_name,subject,teacher_name,teacher_user_id,room,effective_from,status,version",{method:"PATCH",token:auth.token,body:patch,headers:{Prefer:"return=representation"}});
   if(!saved.length)return send(res,404,{error:"Timetable entry not found."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"timetable.update",entity_type:"timetable_entry",entity_id:d.id,metadata:{status:nextStatus,fields:Object.keys(patch)}}});
   return send(res,200,{item:saved[0]});
  }
  if(req.method==="DELETE"){
   const auth=await staff(req,editors);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};if(!validText(d.id,50))return send(res,400,{error:"Entry ID is required."});
   const existing=await sb("/rest/v1/timetable_entries?id=eq."+encodeURIComponent(d.id)+"&select=id,status&limit=1",{token:auth.token});
   if(!existing.length)return send(res,404,{error:"Timetable entry not found."});
   if(existing[0].status!=="draft")return send(res,409,{error:"Only draft timetable entries can be deleted. Published periods must be cancelled, not erased."});
   await sb("/rest/v1/timetable_entries?id=eq."+encodeURIComponent(d.id),{method:"DELETE",token:auth.token});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"timetable.delete_draft",entity_type:"timetable_entry",entity_id:d.id,metadata:{}}});
   return send(res,200,{deleted:true,id:d.id});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){if(e.status===409)return send(res,409,{error:"A published class, teacher or room has an overlapping period. Refresh and review the timetable."});return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Timetable request could not be completed.":"Timetable service unavailable."})}
};