const { send, sb, staff, validText } = require("../lib/cbs");
const { isDateOnly } = require("../lib/validation");
const readers = ["super_admin","principal","vice_principal","office","teacher"];
module.exports = async function handler(req,res) {
  try {
    const auth = await staff(req, readers);
    if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
    if (req.method === "GET") {
      const q = new URL(req.url,"http://localhost").searchParams;
      let path = "/rest/v1/staff_attendance_entries?select=id,staff_user_id,attendance_date,attendance_type,half_day_segment,periods,note,marked_by,created_at,updated_at&order=attendance_date.desc&limit=1000";
      if (auth.profile.role === "teacher") path += "&staff_user_id=eq." + encodeURIComponent(auth.user.id);
      if (q.get("date")) {
        if (!isDateOnly(q.get("date"))) return send(res,400,{error:"Enter a valid attendance date."});
        path += "&attendance_date=eq." + encodeURIComponent(q.get("date"));
      }
      const items = await sb(path,{token:auth.token});
      const profiles = auth.profile.role === "teacher" ? [auth.profile] : await sb("/rest/v1/staff_profiles?role=eq.teacher&select=user_id,full_name,role&order=full_name.asc&limit=1000",{token:auth.token});
      const names = new Map(profiles.map(x=>[x.user_id,x.full_name]));
      return send(res,200,{items:items.map(x=>({...x,teacher_name:names.get(x.staff_user_id)||"Teacher"}))});
    }
    if (req.method === "POST") {
      if (!["super_admin","office"].includes(auth.profile.role)) return send(res,403,{error:"Only Office or Super Admin can record teacher attendance."});
      const d=req.body||{};
      if (!validText(d.staff_user_id,50) || !isDateOnly(d.attendance_date) || !["absent","half_day","partially_absent"].includes(d.attendance_type)) return send(res,400,{error:"Select an active teacher, valid date and attendance type."});
      if (d.attendance_type==="half_day" && !["first_four","last_four"].includes(d.half_day_segment)) return send(res,400,{error:"Choose first four or last four periods for a half day."});
      if (d.attendance_type!=="half_day" && d.half_day_segment) return send(res,400,{error:"A half-day segment is only valid for Half Day attendance."});
      let periods=null;
      if (d.attendance_type==="partially_absent") {
        if (!Array.isArray(d.periods) || !d.periods.length || d.periods.some(x=>!Number.isInteger(x)||x<1||x>16) || new Set(d.periods).size!==d.periods.length) return send(res,400,{error:"Select one or more unique periods from 1 to 16."});
        periods=[...d.periods].sort((a,b)=>a-b);
      } else if (d.periods !== undefined && d.periods !== null) return send(res,400,{error:"Period selection is only valid for Partially Absent."});
      const target=await sb("/rest/v1/staff_profiles?user_id=eq."+encodeURIComponent(d.staff_user_id)+"&active=eq.true&select=user_id,role,full_name&limit=1",{token:auth.token});
      if(!target.length||target[0].role!=="teacher")return send(res,400,{error:"Select an active teacher account."});
      const existing=await sb("/rest/v1/staff_attendance_entries?staff_user_id=eq."+encodeURIComponent(d.staff_user_id)+"&attendance_date=eq."+d.attendance_date+"&select=id&limit=1",{token:auth.token});
      if(existing.length){
        const assigned=await sb("/rest/v1/substitution_requirements?attendance_entry_id=eq."+encodeURIComponent(existing[0].id)+"&status=eq.assigned&select=id&limit=1",{token:auth.token});
        if(assigned.length)return send(res,409,{error:"A substitute has already been assigned for this absence. Cancel the substitution before changing attendance."});
      }
      const body={staff_user_id:d.staff_user_id,attendance_date:d.attendance_date,attendance_type:d.attendance_type,half_day_segment:d.half_day_segment||null,periods,note:typeof d.note==="string"?d.note.trim().slice(0,300):null,marked_by:auth.user.id,updated_at:new Date().toISOString()};
      const saved=await sb("/rest/v1/staff_attendance_entries?on_conflict=staff_user_id,attendance_date&select=id,staff_user_id,attendance_date,attendance_type,half_day_segment,periods,note,created_at,updated_at",{method:"POST",token:auth.token,body,headers:{Prefer:"resolution=merge-duplicates,return=representation"}});
      const item=saved[0];
      const requirements=await sb("/rest/v1/substitution_requirements?attendance_entry_id=eq."+encodeURIComponent(item.id)+"&status=eq.needs_substitute&select=id,timetable_entry_id,class_name,subject,period,start_time,end_time,room&order=period.asc",{token:auth.token});
      await sb("/rest/v1/audit_events",{method:"POST",token:auth.token,body:{actor_user_id:auth.user.id,action:"staff_attendance.record",entity_type:"staff_attendance_entry",entity_id:item.id,metadata:{staff_user_id:d.staff_user_id,date:d.attendance_date,type:d.attendance_type,periods,requirements:requirements.length}}});
      return send(res,200,{item:{...item,teacher_name:target[0].full_name},requirements});
    }
    return send(res,405,{error:"Method not allowed."});
  } catch(e) {
    if(e.status===409)return send(res,409,{error:"A teacher attendance or substitution record conflicts with this request."});
    return send(res,e.status&&e.status<500?e.status:500,{error:e.status?"Teacher attendance request could not be completed.":"Teacher attendance service unavailable."});
  }
};
