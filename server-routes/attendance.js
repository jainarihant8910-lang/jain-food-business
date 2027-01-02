const { send, sb, staff, validText } = require("../lib/cbs");
const { isDateOnly } = require("../lib/validation");
const roles = ["super_admin","principal","vice_principal","teacher"];
module.exports = async function handler(req,res){
 try{
  const auth=await staff(req,roles);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method==="GET"){
   const q=new URL(req.url,"http://localhost").searchParams;
   const date=q.get("date"),cls=q.get("class");
   let classes=[];
   if(["teacher","vice_principal"].includes(auth.profile.role)){
    const assigned=await sb("/rest/v1/teacher_class_assignments?teacher_user_id=eq."+encodeURIComponent(auth.user.id)+"&active=eq.true&is_class_teacher=eq.true&select=class_name&order=class_name.asc",{token:auth.token});
    classes=[...new Set(assigned.map(x=>x.class_name))];
    if(!classes.length)return send(res,200,{items:[],classes:[]});
    if(cls&&!classes.includes(cls))return send(res,403,{error:"Attendance is available only for your assigned class-teacher class."});
   }
   let path="/rest/v1/attendance_entries?select=id,student_id,attendance_date,class_name,status,note,marked_by,created_at&order=attendance_date.desc&limit=1000";
   if(date)path+="&attendance_date=eq."+encodeURIComponent(date);
   if(cls)path+="&class_name=eq."+encodeURIComponent(cls);
   if(["teacher","vice_principal"].includes(auth.profile.role))path+="&class_name=in.("+classes.map(encodeURIComponent).join(",")+")";
   const rows=await sb(path,{token:auth.token});
   return send(res,200,{items:rows,classes});
  }
  if(req.method==="POST"){
   const d=req.body||{};
   if(!validText(d.student_id,50)||!/^\d{4}-\d{2}-\d{2}$/.test(d.date||"")||!validText(d.class_name,30)||!["present","absent","late","excused"].includes(d.status))return send(res,400,{error:"Student, date, class and a valid attendance status are required."});
   const student=await sb("/rest/v1/students?id=eq."+encodeURIComponent(d.student_id)+"&select=id,class_name,status&limit=1",{token:auth.token});
   if(!student.length||student[0].class_name!==d.class_name.trim()||student[0].status!=="active")return send(res,400,{error:"Selected student is not active in the specified class."});
   if(["teacher","vice_principal"].includes(auth.profile.role)){const assigned=await sb("/rest/v1/teacher_class_assignments?teacher_user_id=eq."+encodeURIComponent(auth.user.id)+"&class_name=eq."+encodeURIComponent(d.class_name.trim())+"&active=eq.true&is_class_teacher=eq.true&select=id&limit=1",{token:auth.token});if(!assigned.length)return send(res,403,{error:"Only the assigned class teacher can record attendance for this class."});}
   const row={student_id:d.student_id,attendance_date:d.date,class_name:d.class_name.trim(),status:d.status,note:typeof d.note==="string"?d.note.trim().slice(0,300):null,marked_by:auth.user.id};
   const saved=await sb("/rest/v1/attendance_entries?on_conflict=student_id,attendance_date&select=id,student_id,attendance_date,class_name,status,note",{method:"POST",token:auth.token,body:row,headers:{Prefer:"resolution=merge-duplicates,return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"attendance.upsert",entity_type:"attendance_entry",entity_id:saved[0]?.id||null,metadata:{date:d.date,class_name:d.class_name,status:d.status}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Attendance request could not be completed.":"Attendance service unavailable."})}
};