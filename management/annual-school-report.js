/* CBS annual school report builder — browser-only demonstration. Uses only demo/local records. */
(function(){
 const KEY="cbs_annual_reports_v1", $=id=>document.getElementById(id);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const read=k=>{try{const v=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(v)?v:[]}catch{return []}};
 let saved=read(KEY);
 const students=()=>window.CBSStudentProfiles?window.CBSStudentProfiles():((window.studentRows||[]).map(s=>({name:s[0],id:s[1],className:s[2],status:s[3]})));
 const dateOf=x=>String(x||"").slice(0,10), inRange=(d,a,b)=>!!d&&d>=a&&d<=b;
 const money=n=>"₹"+Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:0});
 const escCsv=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
 function collect(start,end){
  const roster=students(), active=roster.filter(s=>!["Withdrawn","Transferred","Graduated"].includes(s.status));
  const attendance=read("cbs_attendance_records_v1").filter(r=>inRange(dateOf(r.date),start,end));
  const present=attendance.filter(r=>["Present","Late"].includes(r.status)).length, marked=attendance.filter(r=>r.status!=="Unmarked").length;
  const marks=Array.isArray(window.cbsMarks)?window.cbsMarks.filter(m=>m.status==="Published"):[];
  const fees=read("cbs_fee_ledger_v1"), feePayments=fees.flatMap(a=>(a.payments||[]).map(p=>({...p,account:a}))).filter(p=>inRange(dateOf(p.date),start,end));
  const diary=read("cbs_school_diary_v1").filter(e=>inRange(dateOf(e.date),start,end));
  const events=read("cbs_school_calendar_v1").filter(e=>e.status==="Published"&&dateOf(e.start)<=end&&dateOf(e.end||e.start)>=start);
  const staff=read("cbs_staff_directory_v1"), leaves=read("cbs_staff_leave_v1").filter(l=>l.status==="Approved"&&dateOf(l.start)<=end&&dateOf(l.end)>=start);
  const plans=read("cbs_academic_plan_v1");
  const collected=feePayments.reduce((n,p)=>n+Number(p.amount||0),0);
  const outstanding=fees.reduce((n,a)=>n+Math.max(0,Number(a.amount||0)-Number(a.concession||0)-(a.payments||[]).reduce((s,p)=>s+Number(p.amount||0),0)),0);
  const byClass={};active.forEach(s=>byClass[s.className||"Unassigned"]=(byClass[s.className||"Unassigned"]||0)+1);
  const byExam={};marks.forEach(m=>{const k=m.exam||"Unspecified";(byExam[k]??=[]).push(Number(m.marks)/Math.max(1,Number(m.max))*100)});
  const exams=Object.entries(byExam).map(([name,vals])=>({name,count:vals.length,average:vals.reduce((a,b)=>a+b,0)/vals.length}));
  return {roster,active,attendance,present,marked,marks,fees,feePayments,collected,outstanding,diary,events,staff,leaves,plans,byClass,exams};
 }
 function report(){
  const start=$("annualStart")?.value||"2026-04-01",end=$("annualEnd")?.value||"2027-03-31",d=collect(start,end);
  const attendanceRate=d.marked?((d.present/d.marked)*100).toFixed(1)+"%":"—";
  const avgMarks=d.marks.length?(d.marks.reduce((n,m)=>n+Number(m.marks)/Math.max(1,Number(m.max))*100,0)/d.marks.length).toFixed(1)+"%":"—";
  const cls=Object.entries(d.byClass).sort((a,b)=>a[0].localeCompare(b[0])).map(([n,v])=>`<tr><td>${esc(n)}</td><td>${v}</td></tr>`).join("")||"<tr><td colspan='2'>No student profiles</td></tr>";
  const ex=d.exams.map(e=>`<tr><td>${esc(e.name)}</td><td>${e.count}</td><td>${e.average.toFixed(1)}%</td></tr>`).join("")||"<tr><td colspan='3'>No published marks in selected period (published marks are not date-filtered in this prototype)</td></tr>";
  const cards=[["ACTIVE STUDENTS",d.active.length,"Current active roster"],["ATTENDANCE RATE",attendanceRate,"Based on saved marked records"],["PUBLISHED MARKS",d.marks.length,"Published mark entries"],["FEE COLLECTION",money(d.collected),"Payments dated in selected period"],["OUTSTANDING FEES",money(d.outstanding),"Current ledger balance"],["SCHOOL EVENTS",d.events.length,"Published events overlapping period"],["DIARY ENTRIES",d.diary.length,"Entries dated in period"],["ACTIVE STAFF",d.staff.filter(s=>s.employment==="Active").length,"Current staff directory"]];
  return `<div class="stats">${cards.map(c=>stat(c[0],c[1],c[2],"▥")).join("")}</div>
  <div class="panel"><div class="panel-head"><div><h2>Annual report period</h2><p>Select the reporting dates, then refresh the figures.</p></div><div class="toolbar"><button class="secondary" id="annualRefresh">Refresh report</button><button class="secondary" id="annualPrint">Print report</button><button class="secondary" id="annualExport">Export summary CSV</button></div></div><div class="form-grid"><div class="field"><label for="annualStart">From</label><input type="date" id="annualStart" value="${esc(start)}"></div><div class="field"><label for="annualEnd">To</label><input type="date" id="annualEnd" value="${esc(end)}"></div></div></div>
  <div class="stats" style="margin-top:16px">${cards.map(c=>stat(c[0],c[1],c[2],"▥")).join("")}</div>
  <div class="grid-two" style="margin-top:16px"><div class="panel"><div class="panel-head"><div><h2>Student strength by class</h2><p>Current active roster distribution</p></div></div><div class="table-wrap"><table><thead><tr><th>Class / section</th><th>Students</th></tr></thead><tbody>${cls}</tbody></table></div></div>
  <div class="panel"><div class="panel-head"><div><h2>Examination overview</h2><p>Published marks summary</p></div></div><div class="table-wrap"><table><thead><tr><th>Examination</th><th>Entries</th><th>Average</th></tr></thead><tbody>${ex}</tbody></table></div><p class="muted">Overall published-mark average: <b>${avgMarks}</b></p></div></div>
  <div class="panel" style="margin-top:16px"><div class="panel-head"><div><h2>Operational activity</h2><p>Records within the selected period</p></div></div><div class="table-wrap"><table><tbody><tr><td>Approved staff leave requests overlapping period</td><td><b>${d.leaves.length}</b></td></tr><tr><td>Academic plan units (all statuses)</td><td><b>${d.plans.length}</b></td></tr><tr><td>Published school events overlapping period</td><td><b>${d.events.length}</b></td></tr><tr><td>Diary entries</td><td><b>${d.diary.length}</b></td></tr><tr><td>Fee payments recorded in period</td><td><b>${d.feePayments.length}</b></td></tr></tbody></table></div></div>
  <p class="muted" style="margin-top:14px">Figures are assembled from this browser's local demonstration data. They are not audited financial statements or official school statistics.</p>`;
 }
 function bind(){
  if(current!=="Annual School Report")return;
  $("annualRefresh")?.addEventListener("click",()=>renderView());
  $("annualPrint")?.addEventListener("click",()=>window.print());
  $("annualExport")?.addEventListener("click",()=>{const start=$("annualStart").value,end=$("annualEnd").value;if(!start||!end||end<start){toast("Enter a valid reporting date range.");return}const d=collect(start,end),rows=[["Metric","Value"],["Reporting from",start],["Reporting to",end],["Active students",d.active.length],["Attendance rate",d.marked?(d.present/d.marked*100).toFixed(1)+"%":"N/A"],["Published mark entries",d.marks.length],["Fee collections",d.collected],["Outstanding fee balance",d.outstanding],["Published school events",d.events.length],["Diary entries",d.diary.length],["Active staff",d.staff.filter(s=>s.employment==="Active").length],["Approved leave requests",d.leaves.length],...Object.entries(d.byClass).map(([k,v])=>["Class "+k,v])];const csv=rows.map(r=>r.map(escCsv).join(",")).join("\n"),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="cbs-annual-school-report.csv";a.click();URL.revokeObjectURL(a.href)});
 }
 const oldPage=cbsModulePage;cbsModulePage=function(n){return n==="Annual School Report"?report():oldPage(n)};
 const oldBind=cbsBind;cbsBind=function(){oldBind();bind()};
 navItems.push(["Annual School Report","▥"]);descriptions["Annual School Report"]="Compile school-wide academic and operational summaries for a selected reporting period.";renderNav();
})();