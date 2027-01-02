const {send,sb,staff,validText}=require("../lib/cbs");
const readers=["super_admin","vice_principal","timetable_admin_1","timetable_admin_2","office"];
module.exports=async function handler(req,res){
 try{
  if(req.method==="GET"){
   const auth=await staff(req,readers);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const rows=await sb("/rest/v1/staff_profiles?select=user_id,full_name,role,active,created_at&order=full_name.asc&limit=1000",{token:auth.token});
   return send(res,200,{items:rows,canManage:auth.profile.role==="super_admin"});
  }
  if(req.method==="POST"){
   const auth=await staff(req,["super_admin","office"]);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};
   if(!validText(d.user_id,50)||!validText(d.full_name,120))return send(res,400,{error:"Auth user ID and full name are required."});
   const allowed=["principal","vice_principal","timetable_admin_1","timetable_admin_2","teacher","admissions","office","fee_counter"];
   if(!allowed.includes(d.role)||(auth.profile.role==="office"&&d.role!=="teacher"))return send(res,403,{error:"Office can register teacher profiles only. Super Admin assigns other staff roles."});
   const saved=await sb("/rest/v1/staff_profiles?select=user_id,full_name,role,active,created_at",{method:"POST",token:auth.token,body:{user_id:d.user_id.trim(),full_name:d.full_name.trim(),role:d.role,active:true},headers:{Prefer:"return=representation"}});
   if(!saved.length)return send(res,400,{error:"Staff profile could not be created. Check the Auth user ID and whether a profile already exists."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"staff.profile_create",entity_type:"staff_profile",entity_id:d.user_id,metadata:{role:d.role,active:true}}});
   return send(res,201,{item:saved[0]});
  }
  if(req.method==="PATCH"){
   const auth=await staff(req,["super_admin"]);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
   const d=req.body||{};if(!validText(d.user_id,50))return send(res,400,{error:"Staff account ID is required."});
   const current=await sb("/rest/v1/staff_profiles?user_id=eq."+encodeURIComponent(d.user_id)+"&select=user_id,role,active&limit=1",{token:auth.token});if(!current.length)return send(res,404,{error:"Staff profile not found."});if(current[0].role==="super_admin"&&(d.role!==undefined&&d.role!=="super_admin"||d.active===false)){const admins=await sb("/rest/v1/staff_profiles?role=eq.super_admin&active=eq.true&select=user_id&limit=2",{token:auth.token});if(admins.length<=1)return send(res,409,{error:"At least one active Super Admin must remain."});}
   const patch={};if(d.full_name!==undefined){if(!validText(d.full_name,120))return send(res,400,{error:"Enter a valid staff name."});patch.full_name=d.full_name.trim()}
   if(d.role!==undefined){if(!["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2","teacher","admissions","office","fee_counter"].includes(d.role))return send(res,400,{error:"Invalid staff role."});if(d.user_id===auth.user.id&&d.role!=="super_admin")return send(res,409,{error:"You cannot remove your own Super Admin role."});patch.role=d.role}
   if(d.active!==undefined){if(typeof d.active!=="boolean")return send(res,400,{error:"Active status must be true or false."});if(d.user_id===auth.user.id&&!d.active)return send(res,409,{error:"You cannot deactivate your own account."});patch.active=d.active}
   if(!Object.keys(patch).length)return send(res,400,{error:"No staff changes supplied."});
   const saved=await sb("/rest/v1/staff_profiles?user_id=eq."+encodeURIComponent(d.user_id)+"&select=user_id,full_name,role,active,created_at",{method:"PATCH",token:auth.token,body:patch,headers:{Prefer:"return=representation"}});
   if(!saved.length)return send(res,404,{error:"Staff profile not found."});
   await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"staff.profile_update",entity_type:"staff_profile",entity_id:d.user_id,metadata:{fields:Object.keys(patch),role:patch.role,active:patch.active}}});
   return send(res,200,{item:saved[0]});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Staff directory request could not be completed.":"Staff directory service unavailable."})}
};
