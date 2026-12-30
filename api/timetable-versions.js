const { send, sb, staff, validText } = require("../lib/cbs");
const editors=["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2"];
const approvers=["super_admin","principal","vice_principal","timetable_admin_1"];
const fields=["day","period","start_time","end_time","class_name","subject","teacher_name","teacher_user_id","room","effective_from"];
module.exports=async function handler(req,res){
 try{
  const auth=await staff(req,editors);if(auth.error)return send(res,auth.error.status,{error:auth.error.message});
  if(req.method==="GET"){
   const items=await sb("/rest/v1/timetable_versions?select=id,label,entry_count,created_at,created_by&order=created_at.desc&limit=100",{token:auth.token});
   return send(res,200,{items});
  }
  if(req.method==="POST"){
   const d=req.body||{};
   if(d.action==="snapshot"){
    const label=validText(d.label,120)?d.label.trim():"Timetable snapshot "+new Date().toISOString().slice(0,10);
    const rows=await sb("/rest/v1/timetable_entries?select="+fields.join(",")+"&status=eq.published&order=day.asc,period.asc&limit=2000",{token:auth.token});
    const saved=await sb("/rest/v1/timetable_versions?select=id,label,entry_count,created_at,created_by",{method:"POST",token:auth.token,body:{label,snapshot:rows,entry_count:rows.length,created_by:auth.user.id},headers:{Prefer:"return=representation"}});
    await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"timetable.version_snapshot",entity_type:"timetable_version",entity_id:saved[0]?.id||null,metadata:{label,entry_count:rows.length}}});
    return send(res,201,{item:saved[0]});
   }
   if(d.action==="restore"){
    if(!approvers.includes(auth.profile.role))return send(res,403,{error:"Only timetable approvers can restore a previous version."});
    if(!validText(d.id,50))return send(res,400,{error:"Version ID is required."});
    const versions=await sb("/rest/v1/timetable_versions?id=eq."+encodeURIComponent(d.id)+"&select=id,label,snapshot,entry_count&limit=1",{token:auth.token});
    if(!versions.length)return send(res,404,{error:"Timetable version not found."});
    const snapshot=Array.isArray(versions[0].snapshot)?versions[0].snapshot:[];
    if(snapshot.length>2000)return send(res,400,{error:"Version exceeds the allowed restore size."});
    const drafts=snapshot.map(x=>({day:x.day,period:x.period,start_time:x.start_time,end_time:x.end_time,class_name:x.class_name,subject:x.subject,teacher_name:x.teacher_name,teacher_user_id:x.teacher_user_id||null,room:x.room||null,effective_from:x.effective_from||null,status:"draft",version:1,created_by:auth.user.id}));
    for(const x of drafts){
     if(!["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].includes(x.day)||!Number.isInteger(Number(x.period))||Number(x.period)<1||Number(x.period)>16||!validText(x.class_name,30)||!validText(x.subject,80)||!validText(x.teacher_name,120)||!/^\d{2}:\d{2}(:\d{2})?$/.test(x.start_time||"")||!/^\d{2}:\d{2}(:\d{2})?$/.test(x.end_time||"")||x.start_time>=x.end_time)return send(res,400,{error:"The saved version contains an invalid timetable entry; restore was stopped."});
    }
    for(let i=0;i<drafts.length;i++)for(let j=i+1;j<drafts.length;j++){
     const a=drafts[i],b=drafts[j];
     if(a.day===b.day&&a.start_time<b.end_time&&a.end_time>b.start_time&&(a.class_name===b.class_name||a.teacher_name===b.teacher_name||(a.room&&a.room===b.room)))return send(res,409,{error:"The saved version contains overlapping class, teacher or room periods; restore was stopped."});
    }
    if(drafts.length)await sb("/rest/v1/timetable_entries",{method:"POST",token:auth.token,body:drafts,headers:{Prefer:"return=minimal"}});
    await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"timetable.version_restore_as_drafts",entity_type:"timetable_version",entity_id:d.id,metadata:{label:versions[0].label,restored_count:drafts.length}}});
    return send(res,201,{restored:drafts.length,status:"draft",message:"Previous periods were restored as new drafts. Review and publish them; existing published periods were not removed."});
   }
   return send(res,400,{error:"Choose snapshot or restore action."});
  }
  return send(res,405,{error:"Method not allowed."});
 }catch(e){return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Timetable version request could not be completed.":"Timetable version service unavailable."})}
};
