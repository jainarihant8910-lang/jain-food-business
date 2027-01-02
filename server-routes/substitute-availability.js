const { send, sb, staff } = require("../lib/cbs");
module.exports = async function handler(req,res) {
 try {
  const auth=await staff(req,["super_admin","vice_principal","office"]);
  if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method!=="GET")return send(res,405,{error:"Method not allowed."});
  const items=await sb("/rest/v1/rpc/cbs_get_substitute_leave_availability",{method:"POST",token:auth.token,body:{}});
  return send(res,200,{items});
 } catch(e) {
  return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Substitute availability could not be loaded.":"Substitute availability service unavailable."});
 }
};
