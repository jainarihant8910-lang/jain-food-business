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
   return send(res,200,{items:await sb(path,{token:auth.token})});
  }
  if(req.method==="POST"){
   const auth=await staff(req,["super_admin","principal","vice_principal","teacher"]);
   if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{},marks=Number(d.marks),max=Number(d.max_marks);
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
   const d=req.body||{};if(!validText(d.id,50)||!["submitted","approved","published","draft"].includes(d.status))return send(res,400,{error:"Mark record ID and valid workflow status are required."});
   if(["approved","published"].includes(d.status)&&!approvers.includes(auth.profile.role))return send(res,403,{error:"Only the Principal, Vice Principal or Super Admin can approve or publish marks."});
   const rows=await sb("/rest/v1/exam_marks?id=eq."+encodeURIComponent(d.id)+"&select=id,status,entered_by&limit=1",{token:auth.token});
   if(!rows.length)return send(res,404,{error:"Mark record not found."});
   if(auth.profile.role==="teacher"&&(rows[0].entered_by!==auth.user.id||!["draft","submitted"].includes(d.status)))return send(res,403,{error:"Teachers can only submit their own draft marks."});
   const current=rows[0].status;
   const allowed=(current==="draft"&&["submitted","draft"].includes(d.status))||(current==="submitted"&&["approved","draft"].includes(d.status))||(current==="approved"&&["published","draft"].includes(d.status));
   if(!allowed)return send(res,409,{error:"Invalid marks workflow transition."});
   const saved=await sb("/rest/v1/exam_marks?id=eq."+encodeURIComponent(d.id)+"&select=id,status,updated_at",{method:"PATCH",token:auth.token,body:{status:d.status,reviewed_by:auth.user.id},headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"exam_marks."+d.status,entity_type:"exam_marks",entity_id:d.id,metadata:{from:current,to:d.status}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Exam marks request could not be completed.":"Exam marks service unavailable."})}
};