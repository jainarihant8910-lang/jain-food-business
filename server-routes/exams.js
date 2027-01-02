const { send, sb, staff, validText } = require("../lib/cbs");
const viewRoles=["super_admin","principal","vice_principal","teacher","office"];
const approvers=["super_admin","principal","vice_principal"];
module.exports=async function handler(req,res){
 try{
  if(req.method==="GET"){
   const auth=await staff(req,viewRoles);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const q=new URL(req.url,"http://localhost").searchParams;
   let path="/rest/v1/exam_marks?select=id,exam_name,student_id,class_name,subject,marks,max_marks,status,entered_by,updated_at,students(admission_number,full_name)&order=exam_name.asc&limit=3000";
   if(q.get("class"))path+="&class_name=eq."+encodeURIComponent(q.get("class"));
   if(q.get("exam"))path+="&exam_name=eq."+encodeURIComponent(q.get("exam"));
   if(auth.profile.role==="teacher")path+="&entered_by=eq."+encodeURIComponent(auth.user.id);
   const [items,windows]=await Promise.all([sb(path,{token:auth.token}),sb("/rest/v1/exam_mark_windows?select=id,exam_name,class_name,opens_at,closes_at,is_open,updated_at&order=exam_name.asc,class_name.asc",{token:auth.token})]);\n   return send(res,200,{items,windows});
  }
  if(req.method==="POST"){
   const auth=await staff(req,["super_admin","teacher"]);
   if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{},marks=Number(d.marks),max=Number(d.max_marks);\n   if(auth.profile.role==="teacher"){const windows=await sb("/rest/v1/exam_mark_windows?exam_name=eq."+encodeURIComponent(d.exam_name||"")+"&class_name=eq."+encodeURIComponent(d.class_name||"")+"&is_open=eq.true&opens_at=lte."+encodeURIComponent(new Date().toISOString())+"&closes_at=gte."+encodeURIComponent(new Date().toISOString())+"&select=id&limit=1",{token:auth.token});if(!windows.length)return send(res,403,{error:"Marks entry is closed for this examination and class. Contact the Office."});}
   if(!validText(d.exam_name,100)||!validText(d.student_id,50)||!validText(d.class_name,30)||!validText(d.subject,80)||!Number.isFinite(marks)||!Number.isFinite(max)||max<=0||marks<0||marks>max)return send(res,400,{error:"Enter exam, student, class, subject and valid marks within the maximum."});
   const student=await sb("/rest/v1/students?id=eq."+encodeURIComponent(d.student_id)+"&select=id,class_name,status&limit=1",{token:auth.token});
   if(!student.length||student[0].class_name!==d.class_name.trim()||student[0].status!=="active")return send(res,400,{error:"Selected student is not active in the specified class."});
   if(auth.profile.role==="teacher"){
    const assigned=await sb("/rest/v1/teacher_class_assignments?teacher_user_id=eq."+encodeURIComponent(auth.user.id)+"&class_name=eq."+encodeURIComponent(d.class_name)+"&subject=eq."+encodeURIComponent(d.subject)+"&active=eq.true&select=id&limit=1",{token:auth.token});
    if(!assigned.length)return send(res,403,{error:"You are not assigned to this class and subject."});
   }
   const row={exam_name:d.exam_name.trim(),student_id:d.student_id,class_name:d.class_name.trim(),subject:d.subject.trim(),marks,max_marks:max,status:"draft",entered_by:auth.user.id};
   const saved=await sb("/rest/v1/exam_marks?select=id,exam_name,student_id,class_name,subject,marks,max_marks,status",{method:"POST",token:auth.token,body:row,headers:{Prefer:"return=representation"}});
   return send(res,200,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   const auth=await staff(req,viewRoles);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};\n   if(d.action==="window"){if(!["super_admin","office"].includes(auth.profile.role))return send(res,403,{error:"Only Office or Super Admin can open and close marks entry."});const opens=Date.parse(d.opens_at),closes=Date.parse(d.closes_at);if(!validText(d.exam_name,100)||!validText(d.class_name,30)||!Number.isFinite(opens)||!Number.isFinite(closes)||closes<=opens||typeof d.is_open!=="boolean")return send(res,400,{error:"Enter a valid exam, class, opening time, closing time and window status."});const saved=await sb("/rest/v1/exam_mark_windows?on_conflict=exam_name,class_name&select=id,exam_name,class_name,opens_at,closes_at,is_open,updated_at",{method:"POST",token:auth.token,body:{exam_name:d.exam_name.trim(),class_name:d.class_name.trim(),opens_at:new Date(opens).toISOString(),closes_at:new Date(closes).toISOString(),is_open:d.is_open,updated_by:auth.user.id,updated_at:new Date().toISOString()},headers:{Prefer:"resolution=merge-duplicates,return=representation"}});await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:d.is_open?"exam_marks.window_open":"exam_marks.window_close",entity_type:"exam_mark_window",entity_id:saved[0]?.id||null,metadata:{exam_name:d.exam_name,class_name:d.class_name,opens_at:d.opens_at,closes_at:d.closes_at}}});return send(res,200,{window:saved[0]});}\n   if(!["super_admin","principal","vice_principal","teacher"].includes(auth.profile.role))return send(res,403,{error:"Office can manage the marks-entry window but cannot change marks."});\n   const d=req.body||{};if(!validText(d.id,50)||!["submitted","approved","published","draft"].includes(d.status))return send(res,400,{error:"Mark record ID and valid workflow status are required."});
   if(["approved","published"].includes(d.status)&&!approvers.includes(auth.profile.role))return send(res,403,{error:"Only the Principal, Vice Principal or Super Admin can approve or publish marks."});
   const rows=await sb("/rest/v1/exam_marks?id=eq."+encodeURIComponent(d.id)+"&select=id,status,entered_by&limit=1",{token:auth.token});
   if(!rows.length)return send(res,404,{error:"Mark record not found."});
   if(auth.profile.role==="teacher"&&(rows[0].entered_by!==auth.user.id||!["draft","submitted"].includes(d.status)))return send(res,403,{error:"Teachers can only submit their own draft marks."});
   const current=rows[0].status;
   const allowed=(current==="draft"&&["submitted","draft"].includes(d.status))||(current==="submitted"&&["approved","draft"].includes(d.status))||(current==="approved"&&["published","draft"].includes(d.status));
   if(!allowed)return send(res,409,{error:"Invalid marks workflow transition."});
   const saved=await sb("/rest/v1/exam_marks?id=eq."+encodeURIComponent(d.id)+"&status=eq."+encodeURIComponent(current)+"&select=id,status,updated_at",{method:"PATCH",token:auth.token,body:{status:d.status,reviewed_by:auth.user.id},headers:{Prefer:"return=representation"}});if(!saved.length)return send(res,409,{error:"This marks record was changed by another authorised user. Refresh before retrying."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"exam_marks."+d.status,entity_type:"exam_marks",entity_id:d.id,metadata:{from:current,to:d.status}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Exam marks request could not be completed.":"Exam marks service unavailable."})}
};