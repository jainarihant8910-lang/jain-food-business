const {send,sb,staff,validText}=require("../lib/cbs");
const {isDateOnly}=require("../lib/validation");
const viewers=["super_admin","principal","vice_principal","teacher","office"];
const approvers=["super_admin","vice_principal"];
module.exports=async function handler(req,res){
 try{
  const auth=await staff(req,viewers);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method==="GET"){
   const q=new URL(req.url,"http://localhost").searchParams;let path="/rest/v1/substitution_assignments?select=id,duty_date,timetable_entry_id,absent_teacher_user_id,substitute_teacher_user_id,class_name,subject,period,start_time,end_time,room,status,reason,created_at,approved_at&order=duty_date.desc,period.asc&limit=1000";
   if(q.get("date"))path+="&duty_date=eq."+encodeURIComponent(q.get("date"));
   if(auth.profile.role==="teacher")path+="&or=(substitute_teacher_user_id.eq."+auth.user.id+",absent_teacher_user_id.eq."+auth.user.id+")";
   const items=await sb(path,{token:auth.token});let requirements=[];if(auth.profile.role!=="teacher"){let reqPath="/rest/v1/substitution_requirements?status=eq.needs_substitute&select=id,duty_date,timetable_entry_id,absent_teacher_user_id,class_name,subject,period,start_time,end_time,room&order=duty_date.asc,period.asc&limit=1000";if(q.get("date"))reqPath+="&duty_date=eq."+encodeURIComponent(q.get("date"));requirements=await sb(reqPath,{token:auth.token});}return send(res,200,{items,requirements});
  }
  if(req.method==="POST"){
   if(!["super_admin","vice_principal","office"].includes(auth.profile.role))return send(res,403,{error:"This role cannot create substitution assignments."});
   const d=req.body||{},date=d.duty_date;
   if(!isDateOnly(date)||!validText(d.timetable_entry_id,50)||!validText(d.substitute_teacher_user_id,50)||!validText(d.reason,300))return send(res,400,{error:"Date, timetable period, substitute teacher and reason are required."});
   const periods=await sb("/rest/v1/timetable_entries?id=eq."+encodeURIComponent(d.timetable_entry_id)+"&status=eq.published&select=id,day,period,start_time,end_time,class_name,subject,teacher_name,teacher_user_id,room&limit=1",{token:auth.token});
   if(!periods.length)return send(res,404,{error:"Published timetable period not found."});
   const p=periods[0];const dutyDay=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][new Date(date+"T00:00:00.000Z").getUTCDay()];if(p.day!==dutyDay)return send(res,400,{error:"The selected timetable period does not match the day of the requested date."});if(!p.teacher_user_id)return send(res,409,{error:"The regular teacher account is not linked to this timetable period."});
   if(p.teacher_user_id===d.substitute_teacher_user_id)return send(res,400,{error:"The regular teacher cannot be their own substitute."});
   const candidate=await sb("/rest/v1/staff_profiles?user_id=eq."+encodeURIComponent(d.substitute_teacher_user_id)+"&active=eq.true&select=user_id,role,full_name&limit=1",{token:auth.token});
   if(!candidate.length||candidate[0].role!=="teacher")return send(res,400,{error:"Choose an active teacher account as the substitute."});
   const conflict=await sb("/rest/v1/substitution_assignments?duty_date=eq."+date+"&status=in.(pending,approved)&select=id,period,start_time,end_time,substitute_teacher_user_id,class_name",{token:auth.token});
   if(conflict.some(x=>(x.substitute_teacher_user_id===d.substitute_teacher_user_id||x.class_name===p.class_name)&&x.start_time<p.end_time&&x.end_time>p.start_time))return send(res,409,{error:"The substitute or class already has a duty during this period."});
   const leave=await sb("/rest/v1/staff_leave_requests?staff_user_id=eq."+encodeURIComponent(d.substitute_teacher_user_id)+"&status=eq.approved&date_from=lte."+date+"&date_to=gte."+date+"&select=id&limit=1",{token:auth.token});
   if(leave.length)return send(res,409,{error:"The selected substitute has approved leave on this date."});
   const attendanceConflict=await sb("/rest/v1/staff_attendance_entries?staff_user_id=eq."+encodeURIComponent(d.substitute_teacher_user_id)+"&attendance_date=eq."+date+"&select=id&limit=1",{token:auth.token});if(attendanceConflict.length)return send(res,409,{error:"The selected substitute is recorded absent on this date."});\n   const timetableConflict=await sb("/rest/v1/timetable_entries?status=eq.published&teacher_user_id=eq."+encodeURIComponent(d.substitute_teacher_user_id)+"&day=eq."+encodeURIComponent(p.day)+"&select=id,start_time,end_time",{token:auth.token});
   if(timetableConflict.some(x=>x.start_time<p.end_time&&x.end_time>p.start_time))return send(res,409,{error:"The substitute has a regular timetable commitment during this period."});
   const saved=await sb("/rest/v1/substitution_assignments?select=id,duty_date,timetable_entry_id,absent_teacher_user_id,substitute_teacher_user_id,class_name,subject,period,start_time,end_time,room,status,reason,created_at",{method:"POST",token:auth.token,body:{duty_date:date,timetable_entry_id:p.id,absent_teacher_user_id:p.teacher_user_id,substitute_teacher_user_id:d.substitute_teacher_user_id,class_name:p.class_name,subject:p.subject,period:p.period,start_time:p.start_time,end_time:p.end_time,room:p.room,status:"pending",reason:d.reason.trim(),created_by:auth.user.id},headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/substitution_requirements?duty_date=eq."+date+"&timetable_entry_id=eq."+encodeURIComponent(p.id),{method:"PATCH",token:auth.token,body:{status:"assigned"},headers:{Prefer:"return=minimal"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"substitution.create",entity_type:"substitution_assignment",entity_id:saved[0]?.id,metadata:{date,period:p.period,class_name:p.class_name}}});
   const approversList=await sb("/rest/v1/staff_profiles?active=eq.true&role=in.(super_admin,vice_principal)&select=user_id",{token:auth.token});
   await Promise.all(approversList.map(x=>sb("/rest/v1/staff_notifications",{method:"POST",token:auth.token,body:{recipient_user_id:x.user_id,title:"Substitution approval required",message:"A substitution request is pending for "+date+", "+p.class_name+", period "+p.period+".",category:"substitution",entity_type:"substitution_assignment",entity_id:saved[0]?.id},headers:{Prefer:"return=minimal"}})));
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   const d=req.body||{};if(!validText(d.id,50)||!["approved","cancelled","rejected"].includes(d.status))return send(res,400,{error:"Assignment ID and valid decision are required."});
   if(d.status==="approved"&&!approvers.includes(auth.profile.role))return send(res,403,{error:"Only the Vice Principal or Super Admin can approve substitutions."});
   if(d.status==="rejected"&&!approvers.includes(auth.profile.role))return send(res,403,{error:"Only the Vice Principal or Super Admin can reject substitutions."});
   if(d.status==="cancelled"&&!approvers.includes(auth.profile.role))return send(res,403,{error:"Not authorised to cancel this substitution."});
   const rows=await sb("/rest/v1/substitution_assignments?id=eq."+encodeURIComponent(d.id)+"&select=id,status,duty_date,timetable_entry_id,substitute_teacher_user_id,period,start_time,end_time&limit=1",{token:auth.token});
   if(!rows.length)return send(res,404,{error:"Assignment not found."});
   if(rows[0].status!=="pending"&&!(d.status==="cancelled"&&rows[0].status==="approved"))return send(res,409,{error:"This assignment cannot make that transition."});
   const saved=await sb("/rest/v1/substitution_assignments?id=eq."+encodeURIComponent(d.id)+"&status=eq."+encodeURIComponent(rows[0].status)+"&select=id,status,approved_at",{method:"PATCH",token:auth.token,body:{status:d.status,approved_by:auth.user.id,approved_at:d.status==="approved"?new Date().toISOString():null},headers:{Prefer:"return=representation"}});
   if(!saved.length)return send(res,409,{error:"This assignment was updated by another authorised user. Refresh before taking action."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"substitution."+d.status,entity_type:"substitution_assignment",entity_id:d.id,metadata:{status:d.status}}});
   await sb("/rest/v1/substitution_requirements?duty_date=eq."+rows[0].duty_date+"&timetable_entry_id=eq."+encodeURIComponent(rows[0].timetable_entry_id),{method:"PATCH",token:auth.token,body:{status:d.status==="approved"?"assigned":"needs_substitute"},headers:{Prefer:"return=minimal"}});
   if(["approved","rejected","cancelled"].includes(d.status)){
    const detail=rows[0];
    const recipients=[...new Set([detail.substitute_teacher_user_id,detail.absent_teacher_user_id])];
    await Promise.all(recipients.map(user=>sb("/rest/v1/staff_notifications",{method:"POST",token:auth.token,body:{recipient_user_id:user,title:"Substitution "+d.status,message:"Your substitution assignment for "+detail.duty_date+", period "+detail.period+" is "+d.status+".",category:"substitution",entity_type:"substitution_assignment",entity_id:d.id},headers:{Prefer:"return=minimal"}})));
   }
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){if(e.status===409)return send(res,409,{error:"A substitute or class is already booked for an overlapping period. Refresh the substitution desk."});return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Substitution request could not be completed.":"Substitution service unavailable."})}
};