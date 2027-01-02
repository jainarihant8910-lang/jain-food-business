const {send,sb,staff,validText}=require("../lib/cbs");
module.exports=async function handler(req,res){
 try{
  const auth=await staff(req,["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2","teacher","admissions","office","fee_counter"]);
  if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method==="GET"){
   const q=new URL(req.url,"http://localhost").searchParams;
   let path="/rest/v1/staff_notifications?recipient_user_id=eq."+encodeURIComponent(auth.user.id)+"&select=id,title,message,category,entity_type,entity_id,read_at,created_at&order=created_at.desc&limit=100";
   if(q.get("unread")==="true")path+="&read_at=is.null";
   return send(res,200,{items:await sb(path,{token:auth.token})});
  }
  if(req.method==="PATCH"){
   const d=req.body||{};
   if(!validText(d.id,50))return send(res,400,{error:"Notification ID is required."});
   const rows=await sb("/rest/v1/staff_notifications?id=eq."+encodeURIComponent(d.id)+"&recipient_user_id=eq."+encodeURIComponent(auth.user.id)+"&select=id&limit=1",{token:auth.token});
   if(!rows.length)return send(res,404,{error:"Notification not found."});
   const updated=await sb("/rest/v1/staff_notifications?id=eq."+encodeURIComponent(d.id)+"&recipient_user_id=eq."+encodeURIComponent(auth.user.id)+"&select=id,read_at",{method:"PATCH",token:auth.token,body:{read_at:new Date().toISOString()},headers:{Prefer:"return=representation"}});
   return send(res,200,{item:updated[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Notification request failed.":"Notification service unavailable."})}
};