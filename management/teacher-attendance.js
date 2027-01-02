/* Authenticated teacher attendance desk. */
(function(){
 const $=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
 let records=[],teachers=[],busy=false,loaded=false,error="",selectedDate=today();
 const role=()=>window.CBSAuth?.profile?.role||"";
 const api=async(path,method="GET",body)=>{const r=await fetch(path,{method,headers:{Authorization:"Bearer "+window.CBSAuth.token,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Teacher attendance request failed.");return d};
 function page(){
  const canMark=["office","super_admin"].includes(role());
  let html="<div class='panel'><div class='panel-head'><div><h2>Teacher attendance register</h2><p>Record full-day, half-day or selected-period absence. Affected timetable periods become substitution requirements automatically.</p></div><button class='secondary' id='teacherAttendanceRefresh'>Refresh</button></div>";
  if(error)html+="<div class='notice' style='color:#963838'>"+esc(error)+"</div>";
  if(canMark){
   html+="<div class='form-grid'><div class='field'><label>Attendance date</label><input id='teacherAttendanceDate' type='date' value='"+esc(selectedDate)+"'></div><div class='field'><label>Teacher</label><select id='teacherAttendanceStaff'><option value=''>Select active teacher</option>"+teachers.map(t=>"<option value='"+esc(t.user_id)+"'>"+esc(t.full_name)+"</option>").join("")+"</select></div><div class='field'><label>Attendance type</label><select id='teacherAttendanceType'><option value='absent'>Absent — full day</option><option value='half_day'>Half Day</option><option value='partially_absent'>Partially Absent — selected periods</option></select></div><div class='field' id='teacherHalfDayWrap' style='display:none'><label>Half-day period scope</label><select id='teacherHalfDaySegment'><option value='first_four'>First four periods</option><option value='last_four'>Last four periods</option></select></div><div class='field full' id='teacherPartialWrap' style='display:none'><label>Periods affected</label><div class='toolbar'>"+Array.from({length:16},(_,i)=>"<label style='display:inline-flex;align-items:center;gap:5px;margin:4px 10px 4px 0'><input type='checkbox' name='teacherAttendancePeriod' value='"+(i+1)+"'> Period "+(i+1)+"</label>").join("")+"</div></div><div class='field full'><label>Office remarks (optional)</label><input id='teacherAttendanceNote' maxlength='300' placeholder='Optional administrative note'></div></div><button class='primary' id='teacherAttendanceSave' style='margin-top:12px'>Record teacher attendance</button>";
  }else html+="<div class='notice'>Read-only view. Only Office or Super Admin can record teacher attendance.</div>";
  html+="</div><div class='panel' style='margin-top:16px'><div class='panel-head'><div><h2>Recorded absences</h2><p>Teacher attendance history for the selected date.</p></div><input id='teacherAttendanceFilterDate' type='date' value='"+esc(selectedDate)+"'></div><div class='table-wrap'><table><thead><tr><th>Teacher</th><th>Date</th><th>Type</th><th>Scope / periods</th><th>Office remarks</th></tr></thead><tbody>";
  if(busy)html+="<tr><td colspan='5'>Loading teacher attendance…</td></tr>";
  else if(!records.length)html+="<tr><td colspan='5'>No teacher absences recorded for this date.</td></tr>";
  else html+=records.map(x=>"<tr><td>"+esc(x.teacher_name)+"</td><td>"+esc(x.attendance_date)+"</td><td>"+esc(x.attendance_type.replaceAll("_"," "))+"</td><td>"+esc(x.half_day_segment==="first_four"?"First four periods":x.half_day_segment==="last_four"?"Last four periods":(x.periods||[]).map(p=>"P"+p).join(", ")||"All periods")+"</td><td>"+esc(x.note||"—")+"</td></tr>").join("");
  return html+"</tbody></table></div></div>";
 }
 async function load(date=today()){
  selectedDate=date;busy=true;error="";
  try{const [a,s]=await Promise.all([api("/api/staff-attendance?date="+encodeURIComponent(date)),api("/api/staff-directory")]);records=a.items||[];teachers=(s.items||[]).filter(x=>x.role==="teacher"&&x.active);loaded=true}
  catch(e){error=e.message;loaded=true}
  finally{busy=false;if(current==="Teacher Attendance")renderView()}
 }
 function bind(){
  $("teacherAttendanceRefresh")?.addEventListener("click",()=>load($("teacherAttendanceFilterDate")?.value||today()));
  $("teacherAttendanceFilterDate")?.addEventListener("change",e=>load(e.target.value));
  $("teacherAttendanceType")?.addEventListener("change",e=>{const v=e.target.value;$("teacherHalfDayWrap").style.display=v==="half_day"?"block":"none";$("teacherPartialWrap").style.display=v==="partially_absent"?"block":"none"});
  $("teacherAttendanceSave")?.addEventListener("click",async()=>{const staff_user_id=$("teacherAttendanceStaff").value,attendance_date=$("teacherAttendanceDate").value,attendance_type=$("teacherAttendanceType").value,half_day_segment=$("teacherHalfDaySegment")?.value,periods=[...document.querySelectorAll("input[name='teacherAttendancePeriod']:checked")].map(x=>Number(x.value)),note=$("teacherAttendanceNote").value.trim();if(!staff_user_id||!attendance_date){toast("Select a teacher and attendance date.");return}if(attendance_type==="partially_absent"&&!periods.length){toast("Select at least one affected period.");return}const b=$("teacherAttendanceSave");b.disabled=true;try{const result=await api("/api/staff-attendance","POST",{staff_user_id,attendance_date,attendance_type,half_day_segment:attendance_type==="half_day"?half_day_segment:null,periods:attendance_type==="partially_absent"?periods:null,note});await load(attendance_date);toast("Attendance recorded. "+(result.requirements?.length||0)+" period(s) now need a substitute.")}catch(e){toast(e.message);b.disabled=false}});
 }
 const oldPage=cbsModulePage;cbsModulePage=function(n){return n==="Teacher Attendance"?page():oldPage(n)};
 const oldBind=cbsBind;cbsBind=function(){oldBind();if(current!=="Teacher Attendance")return;bind();if(!loaded&&!busy)load(selectedDate)};
 window.addEventListener("cbs:authenticated",()=>{loaded=false;if(current==="Teacher Attendance")load(selectedDate)});
})();
