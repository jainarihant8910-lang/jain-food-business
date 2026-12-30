/* CBS operational command dashboard. All metrics are browser-local prototype data. */
(function(){
 const read=(key,fallback=[])=>{try{return JSON.parse(localStorage.getItem(key)||"null")??fallback}catch{return fallback}};
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const iso=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
 const money=n=>"₹"+Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:0});
 const safeArray=x=>Array.isArray(x)?x:[];
 function snapshot(){
  const profiles=safeArray(window.CBSStudentProfiles?window.CBSStudentProfiles():studentRows.map(s=>({id:s[1],name:s[0],className:s[2],status:s[3]})));
  const active=profiles.filter(s=>!["Withdrawn","Transferred","Graduated","Inactive"].includes(s.status));
  const attendance=read("cbs_attendance_records"),today=iso(),todayRows=attendance.filter(x=>x.date===today),present=todayRows.filter(x=>x.status==="Present").length,marked=todayRows.filter(x=>x.status!=="Unmarked").length;
  const fees=read("cbs_fee_ledger_v1"),feeTotal=fees.reduce((n,a)=>n+Math.max(0,Number(a.amount||0)-Number(a.concession||0)),0),feePaid=fees.reduce((n,a)=>n+(a.payments||[]).reduce((m,p)=>m+Number(p.amount||0),0),0);
  const marks=safeArray(window.cbsMarks||read("cbs_marks")),published=marks.filter(m=>m.status==="Published"),pendingMarks=marks.filter(m=>["Draft","Submitted","Approved"].includes(m.status));
  const subs=safeArray(window.cbsData?.substitutions),pendingSubs=subs.filter(s=>/pending|unassigned/i.test(s.status||""));
  const staff=read("cbs_staff_directory_v1"),leaves=read("cbs_staff_leave_v1"),pendingLeaves=leaves.filter(l=>/pending/i.test(l.status||""));
  const events=read("cbs_school_calendar_v1").filter(e=>e.status==="Published"&&e.start>=today).sort((a,b)=>a.start.localeCompare(b.start));
  const docs=read("cbs_school_documents_v1"),overdueDocs=docs.filter(d=>d.expiryDate&&d.expiryDate<today&&d.status!=="Archived");
  const diary=read("cbs_school_diary_v1"),plans=read("cbs_academic_plan_v1");
  return {profiles,active,attendance,todayRows,present,marked,fees,feeTotal,feePaid,feeDue:Math.max(0,feeTotal-feePaid),marks,published,pendingMarks,subs,pendingSubs,staff,leaves,pendingLeaves,events,docs,overdueDocs,diary,plans};
 }
 function dashboard(){
  const d=snapshot(),attPct=d.marked?Math.round(d.present/d.marked*100):null;
  const cards=[
   ["ACTIVE STUDENTS",d.active.length,"Current student profiles","♙","Students"],
   ["STAFF RECORDS",d.staff.length,"Staff directory entries","♧","Staff Management"],
   ["TODAY'S ATTENDANCE",attPct===null?"—":attPct+"%",d.marked?d.present+" present · "+d.marked+" marked":"No attendance marked today","✓","Attendance"],
   ["FEE OUTSTANDING",money(d.feeDue),money(d.feePaid)+" collected in recorded accounts","₹","Fees & Accounts"]
  ];
  const pending=[["Substitutions awaiting action",d.pendingSubs.length,"Substitution Desk"],["Staff leave requests",d.pendingLeaves.length,"Staff Management"],["Marks not yet published",d.pendingMarks.length,"Exams & Results"],["Documents overdue for review",d.overdueDocs.length,"School Documents"]];
  const alerts=pending.filter(x=>x[1]>0);
  const upcoming=d.events.slice(0,5);
  const recentSubs=d.subs.slice(0,4);
  return `<div class="command-intro"><div><span class="eyebrow">SCHOOL OPERATIONS</span><h2>Command dashboard</h2><p>Live summary of records stored in this browser. Figures update when the related module saves changes.</p></div><span class="demo-tag">LOCAL DEMO DATA</span></div>
  <div class="stats">${cards.map(c=>`<button class="command-stat" data-dash-nav="${c[4]}"><div class="stat-head"><span>${c[0]}</span><span class="stat-icon">${c[3]}</span></div><strong>${c[1]}</strong><small>${c[2]}</small><span class="command-link">Open module →</span></button>`).join("")}</div>
  <div class="command-grid"><section class="panel"><div class="panel-head"><div><h2>Action centre</h2><p>Items that may need staff attention</p></div><span class="stat-icon">◷</span></div>${alerts.length?alerts.map(a=>`<button class="command-row" data-dash-nav="${a[2]}"><span><b>${esc(a[0])}</b><small>Open ${esc(a[2])}</small></span><strong>${a[1]}</strong><span>→</span></button>`).join(""):"<div class='empty'>No pending items detected in the available demo records.</div>"}</section>
  <section class="panel"><div class="panel-head"><div><h2>Upcoming published events</h2><p>From the school calendar</p></div><button class="link-btn" data-dash-nav="School Calendar">View calendar →</button></div>${upcoming.length?upcoming.map(e=>`<div class="command-row static"><span><b>${esc(e.title)}</b><small>${esc(e.type||"Event")} · ${esc(e.venue||"")}</small></span><strong>${new Date(e.start+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short"})}</strong></div>`).join(""):"<div class='empty'>No upcoming published events in the calendar records.</div>"}</section>
  <section class="panel"><div class="panel-head"><div><h2>Examination overview</h2><p>Marks workflow records</p></div><button class="link-btn" data-dash-nav="Exams & Results">Open exams →</button></div><div class="mini-metrics"><div><strong>${d.marks.length}</strong><small>Total mark entries</small></div><div><strong>${d.published.length}</strong><small>Published</small></div><div><strong>${d.pendingMarks.length}</strong><small>Not published</small></div></div></section>
  <section class="panel"><div class="panel-head"><div><h2>Substitution register</h2><p>Latest saved assignments</p></div><button class="link-btn" data-dash-nav="Substitution Desk">Open desk →</button></div>${recentSubs.length?recentSubs.map(s=>`<div class="command-row static"><span><b>${esc(s.className||"Class not set")} · Period ${esc(s.period||"—")}</b><small>${esc(s.teacher||"Teacher")} → ${esc(s.substitute||"Unassigned")}</small></span><span class="pill">${esc(s.status||"Unspecified")}</span></div>`).join(""):"<div class='empty'>No substitution records.</div>"}</section></div>
  <section class="panel command-shortcuts"><div class="panel-head"><div><h2>Quick access</h2><p>Go directly to a school workspace</p></div></div><div class="module-grid">${[["Students","♙"],["Attendance","✓"],["Fees & Accounts","₹"],["Exams & Results","▤"],["Staff Management","♧"],["School Calendar","▦"],["School Documents","▤"],["Analytics & Reports","▥"]].map(x=>`<button class="module-card" data-dash-nav="${x[0]}"><span class="stat-icon">${x[1]}</span><b>${x[0]}</b><span>Open workspace →</span></button>`).join("")}</div></section>
  <p class="command-note">Data note: this dashboard reads browser-local prototype records. Empty values mean no matching records were found; they do not represent verified school-wide totals. Do not use these figures for official decisions.</p>`;
 }
 window.CBSDashboardSnapshot=snapshot;
 const previousBind=cbsBind;
 cbsBind=function(){previousBind();view.querySelectorAll("[data-dash-nav]").forEach(b=>b.onclick=()=>go(b.dataset.dashNav))};
 window.dashboard=dashboard;
 window.CBSDashboardRender=dashboard;
 const style=document.createElement("style");
 style.textContent=`.command-intro{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:4px 0 18px}.command-intro h2{font:800 20px Manrope;margin:5px 0}.command-intro p,.command-note{font-size:11px;color:var(--muted);line-height:1.6;margin:0}.command-stat{background:white;border:1px solid var(--line);border-radius:12px;padding:16px;text-align:left;cursor:pointer;color:var(--ink);min-width:0}.command-stat:hover,.command-row:not(.static):hover,.module-card:hover{border-color:#9db7c9;background:#fbfdff}.command-stat strong{display:block;font:800 25px Manrope;margin:9px 0 3px}.command-stat small{display:block;color:var(--muted);font-size:10px;min-height:27px}.command-link{display:block;color:var(--blue);font-size:10px;margin-top:10px}.command-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:15px}.command-row{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border:0;border-bottom:1px solid var(--line);background:transparent;text-align:left;color:var(--ink);cursor:pointer}.command-row:last-child{border-bottom:0}.command-row span:first-child{min-width:0}.command-row b,.command-row small{display:block}.command-row b{font-size:11px}.command-row small{font-size:10px;color:var(--muted);margin-top:4px}.command-row>strong{font:700 16px Manrope}.mini-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.mini-metrics>div{padding:14px 10px;background:var(--bg);border-radius:8px}.mini-metrics strong,.mini-metrics small{display:block}.mini-metrics strong{font:800 22px Manrope}.mini-metrics small{font-size:9px;color:var(--muted);margin-top:4px}.command-shortcuts{margin-top:14px}.command-shortcuts .module-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.command-shortcuts .module-card{cursor:pointer;border:1px solid var(--line);text-align:left;color:var(--ink)}.command-note{padding:12px 2px}@media(max-width:760px){.command-grid{grid-template-columns:1fr}.command-shortcuts .module-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.command-intro{align-items:flex-start;flex-direction:column}}`;
 document.head.appendChild(style);
})();