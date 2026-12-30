/* CBS student and parent portal preview.
   Demonstration only: no authentication, private data isolation or server sync.
   Use dummy records only until an authorised secure backend is implemented. */
(function(){
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const read=(key)=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v:[]}catch{return []}};
  let mode="Student", selectedId="";
  const students=()=>window.CBSStudentProfiles?window.CBSStudentProfiles():[];
  const marks=()=>read("cbs_marks");
  const attendance=()=>read("cbs_attendance_records");
  const diary=()=>read("cbs_school_diary_v1").filter(x=>x.status==="Published");
  const calendar=()=>read("cbs_school_calendar_v1").filter(x=>x.status==="Published");
  const fmt=v=>v?new Date(v+"T00:00:00").toLocaleDateString("en-IN"):"—";
  const pill=v=>`<span class="pill">${esc(v)}</span>`;
  function page(){
    const list=students().filter(s=>s.status!=="Withdrawn"&&s.status!=="Transferred");
    if(!selectedId||!list.some(s=>s.id===selectedId))selectedId=list[0]?.id||"";
    const s=list.find(x=>x.id===selectedId);
    const published=marks().filter(m=>m.id===selectedId&&m.status==="Published");
    const att=attendance().filter(a=>a.id===selectedId).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12);
    const work=diary().filter(d=>d.className===s?.className).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);
    const events=calendar().sort((a,b)=>String(a.date).localeCompare(String(b.date))).slice(0,6);
    const resultRows=published.length?published.map(m=>`<tr><td>${esc(m.exam)}</td><td>${esc(m.subject)}</td><td>${esc(m.marks)} / ${esc(m.max)}</td><td>${pill("Published")}</td></tr>`).join(""):`<tr><td colspan="4">No published results for this demo student.</td></tr>`;
    const attendanceRows=att.length?att.map(a=>`<tr><td>${fmt(a.date)}</td><td>${esc(a.className)}</td><td>${pill(a.status)}</td></tr>`).join(""):`<tr><td colspan="3">No attendance records available.</td></tr>`;
    const workRows=work.length?work.map(d=>`<tr><td>${fmt(d.date)}</td><td>${esc(d.subject)}</td><td>${esc(d.topic)}</td><td>${esc(d.homework||"—")}</td><td>${fmt(d.dueDate)}</td></tr>`).join(""):`<tr><td colspan="5">No published diary entries for this class.</td></tr>`;
    const eventRows=events.length?events.map(e=>`<tr><td>${fmt(e.date)}</td><td>${esc(e.title||e.name||"School event")}</td><td>${esc(e.category||"Event")}</td></tr>`).join(""):`<tr><td colspan="3">No published events in the demo calendar.</td></tr>`;
    return `<div class="notice"><b>Portal preview — demonstration only.</b> The role switch and student selector are not login controls. Do not enter real student information. Production requires verified accounts, parent-child linking, server-side access checks and private database rules.</div>
    <div class="panel" style="margin-top:16px"><div class="panel-head"><div><h2>Portal identity preview</h2><p>Preview the information a student or their linked parent could see.</p></div></div>
    <div class="toolbar"><div class="field"><label>Portal view</label><select id="cbsPortalMode"><option ${mode==="Student"?"selected":""}>Student</option><option ${mode==="Parent"?"selected":""}>Parent</option></select></div>
    <div class="field"><label>Demo student record</label><select id="cbsPortalStudent">${list.map(x=>`<option value="${esc(x.id)}" ${x.id===selectedId?"selected":""}>${esc(x.name)} · ${esc(x.className)} · ${esc(x.id)}</option>`).join("")}</select></div></div>
    ${s?`<div class="grid-two" style="margin-top:16px"><div class="panel"><h3>${mode==="Parent"?"Linked child profile":"Student profile"}</h3><p style="font-size:12px;line-height:2;color:#607486"><b>Name:</b> ${esc(s.name)}<br><b>Admission ID:</b> ${esc(s.id)}<br><b>Class / section:</b> ${esc(s.className)}<br><b>Status:</b> ${esc(s.status)}</p></div><div class="panel"><h3>Portal capabilities</h3><p style="font-size:12px;line-height:1.9;color:#607486">${mode==="Parent"?"View the linked child's published results, attendance, class diary and school notices. Profile changes should be submitted as requests for office review.":"View published results, attendance history, class diary, homework and school notices."}</p><span class="pill">Read-only preview</span></div></div>`:"<div class='empty'>No active demo student profiles found. Add a dummy profile in Students first.</div>"}
    <div class="panel" style="margin-top:16px"><div class="panel-head"><div><h2>Published examination results</h2><p>Only records marked Published are displayed.</p></div></div><div class="table-wrap"><table><thead><tr><th>Exam</th><th>Subject</th><th>Marks</th><th>Status</th></tr></thead><tbody>${resultRows}</tbody></table></div></div>
    <div class="grid-two" style="margin-top:16px"><div class="panel"><div class="panel-head"><div><h2>Attendance history</h2><p>Latest saved demonstration records.</p></div></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>Class</th><th>Status</th></tr></thead><tbody>${attendanceRows}</tbody></table></div></div>
    <div class="panel"><div class="panel-head"><div><h2>Class diary & homework</h2><p>Published entries for the student's class.</p></div></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>Subject</th><th>Topic</th><th>Homework</th><th>Due</th></tr></thead><tbody>${workRows}</tbody></table></div></div></div>
    <div class="panel" style="margin-top:16px"><div class="panel-head"><div><h2>School notices & events</h2><p>Published calendar entries in this browser.</p></div></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>Event / notice</th><th>Category</th></tr></thead><tbody>${eventRows}</tbody></table></div></div>`;
  }
  window.CBSPortalsPage=page;
  window.CBSPortalsBind=()=>{
    const m=document.getElementById("cbsPortalMode"),s=document.getElementById("cbsPortalStudent");
    if(m)m.onchange=()=>{mode=m.value;renderView()};
    if(s)s.onchange=()=>{selectedId=s.value;renderView()};
  };
})();