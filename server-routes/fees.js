const { send, sb, staff, validText } = require("../lib/cbs");
const { isDateOnly } = require("../lib/validation");
const roles=["super_admin","fee_counter"];
module.exports=async function handler(req,res){
 try{
  const auth=await staff(req,roles);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method==="GET"){
   const q=new URL(req.url,"http://localhost").searchParams,student=q.get("student");
   let path="/rest/v1/fee_accounts?select=id,student_id,title,amount,concession,due_date,created_at,fee_payments(id,amount,paid_at,method,reference)&order=due_date.asc&limit=1000";
   if(student)path+="&student_id=eq."+encodeURIComponent(student);
   const rows=await sb(path,{token:auth.token});return send(res,200,{items:rows});
  }
  if(req.method==="POST"){
   const d=req.body||{},amount=Number(d.amount),concession=Number(d.concession||0);
   if(!validText(d.student_id,50)||!validText(d.title,120)||!Number.isFinite(amount)||amount<=0||!Number.isFinite(concession)||concession<0||concession>amount||!isDateOnly(d.due_date))return send(res,400,{error:"Enter a student, fee title, valid amount, concession and due date."});
   const student=await sb("/rest/v1/students?id=eq."+encodeURIComponent(d.student_id)+"&status=eq.active&select=id&limit=1",{token:auth.token});if(!student.length)return send(res,400,{error:"Select an active student before creating a fee account."});
   const saved=await sb("/rest/v1/fee_accounts?select=id,student_id,title,amount,concession,due_date,created_at",{method:"POST",token:auth.token,body:{student_id:d.student_id,title:d.title.trim(),amount,concession,due_date:d.due_date,created_by:auth.user.id},headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"fee.create",entity_type:"fee_account",entity_id:saved[0]?.id||null,metadata:{amount,concession}}});
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   const d=req.body||{},amount=Number(d.amount);
   if(!validText(d.account_id,50)||!Number.isFinite(amount)||amount<=0||!["Bank Deposit","NEFT","RTGS","UPI","Cheque","Demand Draft"].includes(d.method))return send(res,400,{error:"Account, positive payment amount and payment method are required."});
   const result=await sb("/rest/v1/rpc/cbs_record_fee_payment",{method:"POST",token:auth.token,body:{p_account_id:d.account_id,p_amount:amount,p_method:d.method.trim().slice(0,30),p_reference:typeof d.reference==="string"?d.reference.trim().slice(0,80):null}});
   const payment=result[0];
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"fee.payment",entity_type:"fee_account",entity_id:d.account_id,metadata:{payment_id:payment?.payment_id,amount,method:d.method}}});
   return send(res,201,{payment:payment?{id:payment.payment_id,account_id:payment.account_id,amount:payment.amount,paid_at:payment.paid_at,method:payment.method,reference:payment.reference}:null,remaining:payment?.remaining});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Fee request could not be completed.":"Fee service unavailable."})}
};