/* Attendance register prototype. Uses local browser storage; not an official attendance record. */
(function(){
  const KEY="cbs_attendance_records";
  let records=[];try{records=JSON.parse(localStorage.getItem(KEY)||"[]")}catch{}
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
  const studentList=()=>window.CBSStudentProfiles?window.CBSStudentProfiles():studentRows.map(s=>({name:s[0],id:s[1],className:s[2],status:s[3]}));
  const classes=()=>[...new Set(studentList().map(s=>s.className).filter(Boolean))].sort();
  const save=()=>localStorage.setItem(KEY,JSON.stringify(records));
  const selected=()=>({date:document.getElementById("attDate")?.value||today(),className:document.getElementById("attClass")?.value||classes()[0]||""});
  const getRows=(date,cls)=>studentList().filter(s=>s.className===cls&&s.status!=="Withdrawn"&&s.status!=="Transferred").map(s=>{const r=records.find(x=>x.date===date&&x.className===cls&&x.id===s.id);return {name:s.name,id:s.id,status:r?.status||"Unmarked",note:r?.note||""}});
  function attendancePage(){
    const date=localStorage.getItem("cbs_att_selected_date")||today(),cls=localStorage.getItem("cbs_att_selected_class")||classes()[0]||"";
    const rows=getRows(date,cls),marked=rows.filter(x=>x.status!=="Unmarked"),present=rows.filter(x=>x.status==="Present").length,absent=rows.filter(x=>x.status==="Absent").length,late=rows.filter(x=>x.status==="Late").length,excused=rows.filter(x=>x.status==="Excused").length;
    const pct=marked.length?((present+late)/marked.length*100).toFixed(1):"—";
    return `<div class="stats">${stat("CLASS STRENGTH",rows.length,"Students in selected class","♙")}${stat("PRESENT",present,"Marked present","✓")}${stat("ABSENT",absent,"Marked absent","–")}${stat("ATTENDANCE RATE",pct==="—"?"—":pct+"%","Present + late among marked","◷")}</div>
    <div class="panel">${panelHead("Daily attendance register","Select the date and class, then record each student's status.")}<div class="toolbar"><div class="field"><label>Date</label><input type="date" id="attDate" value="${esc(date)}"></div><div class="field"><label>Class / section</label><select id="attClass">${classes().map(c=>`<option ${c===cls?"selected":""}>${esc(c)}</option>`).join("")}</select></div><button class="secondary" id="attAllPresent">Mark all present</button><button class="secondary" id="attPrint">Print register</button></div>
    <div class="notice">Attendance status: Present, Absent, Late or Excused. Unmarked students are not counted as present. Save the register after reviewing entries.</div>
    <div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Student</th><th>Admission ID</th><th>Status</th><th>Note (optional)</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.id)}</td><td><select class="att-status" data-id="${esc(r.id)}">${["Unmarked","Present","Absent","Late","Excused"].map(s=>`<option ${s===r.status?"selected":""}>${s}</option>`).join("")}</select></td><td><input class="att-note" data-id="${esc(r.id)}" value="${esc(r.note)}" placeholder="Optional note"></td></tr>`).join("")||"<tr><td colspan='4'>No students in this class.</td></tr>"}</tbody></table></div><div class="modal-actions"><span style="font-size:12px;color:#718391">${marked.length} of ${rows.length} marked · ${late} late · ${excused} excused</span><button class="primary" id="attSave">Save attendance</button></div></div>
    <div class="panel" style="margin-top:16px">${panelHead("Saved attendance history","Records saved in this browser for demonstration.")}<div class="toolbar"><input type="date" id="attHistoryDate" value="${esc(date)}"><button class="secondary" id="attHistoryShow">Show date</button><button class="secondary" id="attExport">Export CSV</button></div><div class="table-wrap" id="attHistoryTable">${historyTable(date)}</div></div>`;
  }
  function historyTable(date){const rows=records.filter(r=>r.date===date);if(!rows.length)return "<div class='empty'>No attendance saved for this date.</div>";return "<table><thead><tr><th>Date</th><th>Class</th><th>Student</th><th>ID</th><th>Status</th><th>Note</th></tr></thead><tbody>"+rows.map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(r.className)}</td><td>${esc(r.name)}</td><td>${esc(r.id)}</td><td><span class="pill">${esc(r.status)}</span></td><td>${esc(r.note)}</td></tr>`).join("")+"</tbody></table>"}
  const previousPage=cbsModulePage;
  cbsModulePage=function(n){return n==="Attendance"?attendancePage():previousPage(n)};
  const previousBind=cbsBind;
  cbsBind=function(){
    previousBind();if(current!=="Attendance")return;
    const dateEl=document.getElementById("attDate"),classEl=document.getElementById("attClass");
    const change=()=>{localStorage.setItem("cbs_att_selected_date",dateEl.value);localStorage.setItem("cbs_att_selected_class",classEl.value);renderView()};
    dateEl?.addEventListener("change",change);classEl?.addEventListener("change",change);
    document.getElementById("attAllPresent")?.addEventListener("click",()=>document.querySelectorAll(".att-status").forEach(x=>x.value="Present"));
    document.getElementById("attSave")?.addEventListener("click",()=>{
      const {date,className}=selected();if(!date||!className){toast("Select a valid date and class.");return}
      const statuses=[...document.querySelectorAll(".att-status")],notes=[...document.querySelectorAll(".att-note")];
      statuses.forEach(el=>{const student=studentList().find(s=>s.id===el.dataset.id);if(!student)return;const note=notes.find(x=>x.dataset.id===el.dataset.id)?.value.trim()||"";const idx=records.findIndex(r=>r.date===date&&r.className===className&&r.id===el.dataset.id);const item={date,className,name:student.name,id:student.id,status:el.value,note};if(idx>=0)records[idx]=item;else records.push(item)});
      save();renderView();toast("Attendance saved in this browser.");
    });
    document.getElementById("attHistoryShow")?.addEventListener("click",()=>{const d=document.getElementById("attHistoryDate").value;document.getElementById("attHistoryTable").innerHTML=historyTable(d)});
    document.getElementById("attExport")?.addEventListener("click",()=>{const d=document.getElementById("attHistoryDate").value,rows=records.filter(r=>r.date===d);if(!rows.length){toast("No records to export for this date.");return}const cols=["date","className","name","id","status","note"];const csv=[cols.join(","),...rows.map(r=>cols.map(k=>'"'+String(r[k]??"").replace(/"/g,'""')+'"').join(","))].join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="cbs-attendance-"+d+".csv";a.click();URL.revokeObjectURL(a.href)});
    document.getElementById("attPrint")?.addEventListener("click",()=>window.print());
  };
  renderView();
})();