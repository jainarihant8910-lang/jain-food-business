const {send,sb,staff,validText}=require("../lib/cbs");
const {isDateOnly}=require("../lib/validation");
const approvers=["super_admin","vice_principal"];
module.exports=async function handler(req,res){
 try{
  if(req.method==="GET"){
   const auth=await staff(req,["teacher","vice_principal","super_admin"]);
   if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   let path="/rest/v1/staff_leave_requests?select=id,staff_user_id,leave_type,date_from,date_to,reason,status,reviewed_by,reviewed_at,created_at&order=created_at.desc&limit=1000";
   if(auth.profile.role==="teacher"){
    path+="&staff_user_id=eq."+encodeURIComponent(auth.user.id);
    return send(res,200,{items:await sb(path,{token:auth.token})});
   }
   const [items,profiles]=await Promise.all([
    sb(path,{token:auth.token}),
    sb("/rest/v1/staff_profiles?select=user_id,full_name&active=eq.true&limit=1000",{token:auth.token})
   ]);
   const names=new Map((profiles||[]).map(profile=>[profile.user_id,profile.full_name]));
   return send(res,200,{items:(items||[]).map(item=>({...item,staff_name:names.get(item.staff_user_id)||"Staff member"}))});
  }
  if(req.method==="POST"){
   const auth=await staff(req,["super_admin","vice_principal","teacher"]);
   if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{},from=d.date_from,to=d.date_to;
   if(!validText(d.leave_type,40)||!validText(d.reason,500)||!isDateOnly(from)||!isDateOnly(to)||from>to)return send(res,400,{error:"Leave type, reason and valid date range are required."});
   const target=auth.user.id;
   const overlap=await sb("/rest/v1/staff_leave_requests?staff_user_id=eq."+encodeURIComponent(target)+"&status=in.(pending,approved)&date_from=lte."+to+"&date_to=gte."+from+"&select=id&limit=1",{token:auth.token});
   if(overlap.length)return send(res,409,{error:"An overlapping pending or approved leave request already exists."});
   const saved=await sb("/rest/v1/staff_leave_requests?select=id,staff_user_id,leave_type,date_from,date_to,reason,status,created_at",{method:"POST",token:auth.token,body:{staff_user_id:target,leave_type:d.leave_type.trim(),date_from:from,date_to:to,reason:d.reason.trim(),status:"pending"},headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"staff_leave.submit",entity_type:"staff_leave_request",entity_id:saved[0]?.id,metadata:{date_from:from,date_to:to}}});
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   const auth=await staff(req,["super_admin","vice_principal"]);
   if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};if(!validText(d.id,50)||!["approved","rejected","cancelled"].includes(d.status))return send(res,400,{error:"Request ID and valid decision are required."});
   if(["approved","rejected"].includes(d.status)&&!approvers.includes(auth.profile.role))return send(res,403,{error:"Only Vice Principal or Super Admin can decide leave requests."});
   if(d.status==="cancelled"&&!approvers.includes(auth.profile.role))return send(res,403,{error:"Only Vice Principal or Super Admin can cancel an approved leave request."});
   const rows=await sb("/rest/v1/staff_leave_requests?id=eq."+encodeURIComponent(d.id)+"&select=id,status,staff_user_id,date_from,date_to&limit=1",{token:auth.token});
   if(!rows.length)return send(res,404,{error:"Leave request not found."});
   if(rows[0].status!=="pending"&&!(d.status==="cancelled"&&rows[0].status==="approved"))return send(res,409,{error:"Invalid leave request transition."});
   const saved=await sb("/rest/v1/staff_leave_requests?id=eq."+encodeURIComponent(d.id)+"&status=eq."+encodeURIComponent(rows[0].status)+"&select=id,status,reviewed_at",{method:"PATCH",token:auth.token,body:{status:d.status,reviewed_by:auth.user.id,reviewed_at:new Date().toISOString()},headers:{Prefer:"return=representation"}});if(!saved.length)return send(res,409,{error:"This leave request was updated by another authorised user. Refresh before retrying."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"staff_leave."+d.status,entity_type:"staff_leave_request",entity_id:d.id,metadata:{status:d.status}}});
   await sb("/rest/v1/staff_notifications",{method:"POST",token:auth.token,body:{recipient_user_id:rows[0].staff_user_id,title:"Leave request "+d.status,message:"Your leave request from "+rows[0].date_from+" to "+rows[0].date_to+" is "+d.status+".",category:"leave",entity_type:"staff_leave_request",entity_id:d.id},headers:{Prefer:"return=minimal"}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Leave request could not be completed.":"Leave service unavailable."})}
};