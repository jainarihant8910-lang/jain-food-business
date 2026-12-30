/* Examination workflow prototype. Browser-only; role checks are not security controls. */
(function(){
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const persist=()=>localStorage.setItem("cbs_marks",JSON.stringify(cbsMarks));
  cbsMarks.forEach(m=>{if(!m.status)m.status="Draft";});
  persist();
  const statusLabel=s=>s==="Published"?"Published":s==="Approved"?"Approved":s==="Submitted"?"Submitted":"Draft";
  function marksRows(){
    if(!cbsMarks.length)return "<tr><td colspan='8'>No marks entered yet.</td></tr>";
    return cbsMarks.map((m,i)=>`<tr><td><input type="checkbox" class="exam-select" value="${i}" aria-label="Select ${esc(m.student)}"></td><td><b>${esc(m.student)}</b><small style="display:block">${esc(m.className)}</small></td><td>${esc(m.id)}</td><td>${esc(m.exam)}</td><td>${esc(m.subject)}</td><td>${m.marks} / ${m.max}</td><td><span class="pill">${statusLabel(m.status)}</span></td><td>${m.status==="Draft"?`<button class="link-btn" data-exam-submit="${i}">Submit</button>`:m.status==="Submitted"?`<button class="link-btn" data-exam-approve="${i}">Approve</button>`:m.status==="Approved"?`<button class="link-btn" data-exam-publish="${i}">Publish</button>`: `<button class="link-btn" data-exam-card="${i}">Report card</button>`}</td></tr>`).join("");
  }
  function page(){
    return `<div class="stats">${stat("DRAFTS",cbsMarks.filter(m=>m.status==="Draft").length,"Awaiting teacher submission","✎")}${stat("SUBMITTED",cbsMarks.filter(m=>m.status==="Submitted").length,"Awaiting examination review","⇧")}${stat("APPROVED",cbsMarks.filter(m=>m.status==="Approved").length,"Ready to publish","✓")}${stat("PUBLISHED",cbsMarks.filter(m=>m.status==="Published").length,"Available for report cards","▤")}</div>
    <div class="panel">${panelHead("Examination workflow","Marks move through draft → submitted → approved → published.")}<div class="toolbar"><button class="primary" data-exam-submit-all>Submit selected drafts</button><button class="secondary" data-exam-approve-all>Approve selected submissions</button><button class="secondary" data-exam-publish-all>Publish selected results</button><button class="secondary" data-exam-print>Print selected report cards</button></div><div class="notice">Prototype workflow only. These buttons do not enforce staff identity or permissions. Production must validate teacher assignments and approval rights on the server.</div><div class="table-wrap" style="margin-top:14px"><table><thead><tr><th><input type="checkbox" id="examSelectAll"></th><th>Student</th><th>Admission ID</th><th>Exam</th><th>Subject</th><th>Marks</th><th>Status</th><th>Next action</th></tr></thead><tbody id="examRows">${marksRows()}</tbody></table></div></div>
    <div class="panel" style="margin-top:16px">${panelHead("Published results","Only published marks are included in the report-card output.")}<div class="table-wrap" id="publishedRows">${publishedTable()}</div></div>`;
  }
  function publishedTable(){const rows=cbsMarks.filter(m=>m.status==="Published");return rows.length?"<table><thead><tr><th>Student</th><th>Class</th><th>Exam</th><th>Subject</th><th>Marks</th></tr></thead><tbody>"+rows.map(m=>`<tr><td>${esc(m.student)}</td><td>${esc(m.className)}</td><td>${esc(m.exam)}</td><td>${esc(m.subject)}</td><td>${m.marks} / ${m.max}</td></tr>`).join("")+"</tbody></table>":"<div class='empty'>No published results yet.</div>"}
  function selected(){return [...document.querySelectorAll(".exam-select:checked")].map(x=>Number(x.value))}
  function transition(indices,from,to){let changed=0;indices.forEach(i=>{let m=cbsMarks[i];if(m&&m.status===from){m.status=to;changed++}});persist();renderView();toast(changed?changed+" record(s) moved to "+to+".":"No selected records eligible for this action.");}
  function report(indices){
    const records=indices.map(i=>cbsMarks[i]).filter(m=>m&&m.status==="Published");
    if(!records.length){toast("Only published marks can appear on report cards.");return}
    const groups={};records.forEach(m=>{let key=m.id+"|"+m.exam;(groups[key]??={student:m.student,id:m.id,className:m.className,exam:m.exam,marks:[]}).marks.push(m)});
    const cards=Object.values(groups).map(g=>{let total=g.marks.reduce((a,m)=>a+m.marks,0),max=g.marks.reduce((a,m)=>a+m.max,0);return `<section><h2>CBS PUBLIC SCHOOL</h2><h3>RESULT CARD · ${esc(g.exam)}</h3><p><b>Student:</b> ${esc(g.student)} &nbsp; <b>Admission ID:</b> ${esc(g.id)} &nbsp; <b>Class:</b> ${esc(g.className)}</p><table><thead><tr><th>Subject</th><th>Marks obtained</th><th>Maximum</th></tr></thead><tbody>${g.marks.map(m=>`<tr><td>${esc(m.subject)}</td><td>${m.marks}</td><td>${m.max}</td></tr>`).join("")}</tbody></table><p><b>Total:</b> ${total} / ${max} &nbsp; <b>Percentage:</b> ${(total/max*100).toFixed(1)}%</p><p class="note">Prototype report. School grading rules, attendance, signatures and final verification are not included.</p></section>`}).join("");
    const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print report cards.");return}
    w.document.write(`<!doctype html><html><head><title>CBS demo report cards</title><style>body{font:14px Arial;color:#182b3b;padding:24px}section{page-break-after:always;margin-bottom:30px}h2,h3{text-align:center}table{border-collapse:collapse;width:100%;margin:20px 0}td,th{border:1px solid #9aa;padding:9px;text-align:left}.note{font-size:11px;color:#666}</style></head><body>${cards}<script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();
  }
  const previous=cbsModulePage;
  cbsModulePage=function(n){return n==="Exams & Results"?page():previous(n)};
  const oldBind=cbsBind;
  cbsBind=function(){oldBind();if(current!=="Exams & Results")return;
    const all=document.getElementById("examSelectAll");if(all)all.onchange=()=>document.querySelectorAll(".exam-select").forEach(x=>x.checked=all.checked);
    document.querySelectorAll("[data-exam-submit]").forEach(b=>b.onclick=()=>transition([+b.dataset.examSubmit],"Draft","Submitted"));
    document.querySelectorAll("[data-exam-approve]").forEach(b=>b.onclick=()=>transition([+b.dataset.examApprove],"Submitted","Approved"));
    document.querySelectorAll("[data-exam-publish]").forEach(b=>b.onclick=()=>transition([+b.dataset.examPublish],"Approved","Published"));
    document.querySelector("[data-exam-submit-all]")?.addEventListener("click",()=>transition(selected(),"Draft","Submitted"));
    document.querySelector("[data-exam-approve-all]")?.addEventListener("click",()=>transition(selected(),"Submitted","Approved"));
    document.querySelector("[data-exam-publish-all]")?.addEventListener("click",()=>transition(selected(),"Approved","Published"));
    document.querySelector("[data-exam-print]")?.addEventListener("click",()=>report(selected()));
    document.querySelectorAll("[data-exam-card]").forEach(b=>b.onclick=()=>report([+b.dataset.examCard]));
  };
  renderView();
})();