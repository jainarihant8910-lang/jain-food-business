const {send,sb,staff,validText}=require("../lib/cbs");
const {isDateOnly}=require("../lib/validation");
const roles=["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2","office","admissions"];
const publishers=["super_admin","principal","vice_principal"];
module.exports=async function handler(req,res){
 try{
  const auth=await staff(req,roles);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method==="GET"){
   const q=new URL(req.url,"http://localhost").searchParams;
   let path="/rest/v1/school_events?select=id,title,category,date_from,date_to,start_time,end_time,audience,venue,description,status,created_by,published_by,published_at,created_at&order=date_from.asc&limit=1000";
   if(q.get("from"))path+="&date_to=gte."+encodeURIComponent(q.get("from"));
   if(q.get("to"))path+="&date_from=lte."+encodeURIComponent(q.get("to"));
   if(q.get("status")&&q.get("status")!=="all")path+="&status=eq."+encodeURIComponent(q.get("status"));
   return send(res,200,{items:await sb(path,{token:auth.token})});
  }
  if(req.method==="POST"){
   const d=req.body||{};
   if(!validText(d.title,160)||!validText(d.category,40)||!validText(d.audience,60)||!/^\d{4}-\d{2}-\d{2}$/.test(d.date_from||"")||!/^\d{4}-\d{2}-\d{2}$/.test(d.date_to||"")||d.date_to<d.date_from)return send(res,400,{error:"Title, category, audience and valid dates are required."});
   const saved=await sb("/rest/v1/school_events?select=id,title,category,date_from,date_to,start_time,end_time,audience,venue,description,status,created_at",{method:"POST",token:auth.token,body:{title:d.title.trim(),category:d.category.trim(),date_from:d.date_from,date_to:d.date_to,start_time:d.start_time||null,end_time:d.end_time||null,audience:d.audience.trim(),venue:typeof d.venue==="string"?d.venue.trim():"",description:typeof d.description==="string"?d.description.trim():"",status:"draft",created_by:auth.user.id},headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"calendar.create",entity_type:"school_event",entity_id:saved[0]?.id,metadata:{category:d.category,date_from:d.date_from,date_to:d.date_to}}});
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   if(!publishers.includes(auth.profile.role))return send(res,403,{error:"Only Principal, Vice Principal or Super Admin can publish school events."});
   const d=req.body||{};if(!validText(d.id,50)||!["published","draft"].includes(d.status))return send(res,400,{error:"Event ID and valid status are required."});
   const rows=await sb("/rest/v1/school_events?id=eq."+encodeURIComponent(d.id)+"&select=id,status&limit=1",{token:auth.token});
   if(!rows.length)return send(res,404,{error:"Event not found."});
   if(rows[0].status!=="draft")return send(res,409,{error:"Only draft events can be published."});
   const saved=await sb("/rest/v1/school_events?id=eq."+encodeURIComponent(d.id)+"&select=id,status,published_at",{method:"PATCH",token:auth.token,body:{status:d.status,published_by:auth.user.id,published_at:d.status==="published"?new Date().toISOString():null},headers:{Prefer:"return=representation"}});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"calendar."+d.status,entity_type:"school_event",entity_id:d.id,metadata:{status:d.status}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Calendar request could not be completed.":"Calendar service unavailable."})}
};