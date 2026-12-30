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

  let liveStudents=[],liveEntries=[],liveClasses=[],liveLoaded=false,liveBusy=false,liveDate="",liveClass="",liveError="";
  const liveMode=()=>!!window.CBSAuth?.token;
  async function liveApi(path,body){
    const r=await fetch(path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+window.CBSAuth.token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store"});
    const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Attendance request failed.");return d;
  }
  function livePage(){
    const date=liveDate||today(),cls=liveClass||liveClasses[0]||"";
    return "<div class='panel'><div class='panel-head'><div><h2>Official attendance register</h2><p>Records are read from and saved to the school database.</p></div><button class='secondary' id='attRefresh'>Refresh</button></div>"+
      (liveError?"<div class='notice' style='color:#963838'>"+esc(liveError)+"</div>":"")+
      (liveBusy?"<div class='notice'>Loading authorised student and attendance records…</div>":"")+
      "<div class='toolbar'><div class='field'><label>Date</label><input type='date' id='attDate' value='"+esc(date)+"'></div><div class='field'><label>Class / section</label><select id='attClass'>"+liveClasses.map(x=>"<option value='"+esc(x)+"' "+(x===cls?"selected":"")+">"+esc(x)+"</option>").join("")+"</select></div><button class='secondary' id='attAllPresent'>Mark all present</button><button class='secondary' id='attPrint'>Print register</button></div>"+
      "<div class='notice'>Teachers can access only classes assigned to their staff account. Unmarked students are not submitted.</div>"+
      "<div class='table-wrap' style='margin-top:14px' id='attLiveRows'>"+liveRowsHtml(date,cls)+"</div>"+
      "<div class='modal-actions'><span style='font-size:12px;color:#718391'>"+liveStudents.filter(s=>s.class_name===cls&&s.status==='active').length+" active students</span><button class='primary' id='attSave'>Save attendance to database</button></div></div>"+
      "<div class='panel' style='margin-top:16px'><div class='panel-head'><div><h2>Saved attendance history</h2><p>Server records for the selected date.</p></div></div><div class='toolbar'><input type='date' id='attHistoryDate' value='"+esc(date)+"'><button class='secondary' id='attHistoryShow'>Show date</button><button class='secondary' id='attExport'>Export CSV</button></div><div class='table-wrap' id='attHistoryTable'>"+liveHistoryHtml()+"</div></div>";
  }
  function liveRowsHtml(date,cls){
    const rows=liveStudents.filter(s=>s.class_name===cls&&s.status==="active");
    if(!rows.length)return "<p class='empty'>No active students found for this class. Check the class assignment and student records.</p>";
    return "<table><thead><tr><th>Student</th><th>Admission ID</th><th>Status</th><th>Note</th></tr></thead><tbody>"+rows.map(s=>{
      const r=liveEntries.find(x=>x.student_id===s.id),status=r?r.status:"unmarked";
      return "<tr><td><b>"+esc(s.full_name)+"</b></td><td>"+esc(s.admission_number)+"</td><td><select class='att-status' data-id='"+esc(s.id)+"'>"+["unmarked","present","absent","late","excused"].map(v=>"<option value='"+v+"' "+(v===status?"selected":"")+">"+(v==="unmarked"?"Unmarked":v[0].toUpperCase()+v.slice(1))+"</option>").join("")+"</select></td><td><input class='att-note' data-id='"+esc(s.id)+"' value='"+esc(r?.note||"")+"' placeholder='Optional note'></td></tr>";
    }).join("")+"</tbody></table>";
  }
  function liveHistoryHtml(){
    if(!liveEntries.length)return "<p class='empty'>No attendance saved for this date and class.</p>";
    return "<table><thead><tr><th>Student ID</th><th>Class</th><th>Status</th><th>Note</th></tr></thead><tbody>"+liveEntries.map(r=>"<tr><td>"+esc(r.student_id)+"</td><td>"+esc(r.class_name)+"</td><td>"+esc(r.status)+"</td><td>"+esc(r.note||"")+"</td></tr>").join("")+"</tbody></table>";
  }
  async function loadLive(date,cls){
    liveBusy=true;liveError="";liveDate=date||today();liveClass=cls||liveClass;renderView();
    try{
      const result=await Promise.all([liveApi("/api/students"),liveApi("/api/attendance?date="+encodeURIComponent(liveDate)+(liveClass?"&class="+encodeURIComponent(liveClass):""))]);
      liveStudents=(result[0].items||[]).filter(s=>s.status==="active");
      liveEntries=result[1].items||[];
      liveClasses=result[1].classes?.length?result[1].classes:[...new Set(liveStudents.map(s=>s.class_name).filter(Boolean))].sort();
      if(!liveClasses.includes(liveClass))liveClass=liveClasses[0]||"";
      liveLoaded=true;
    }catch(e){liveError=e.message;liveLoaded=true}
    liveBusy=false;renderView();
  }
  function bindLive(){
    const date=document.getElementById("attDate"),cls=document.getElementById("attClass");
    const change=()=>loadLive(date?.value||today(),cls?.value||"");
    date?.addEventListener("change",change);cls?.addEventListener("change",change);
    document.getElementById("attRefresh")?.addEventListener("click",()=>loadLive(liveDate,liveClass));
    document.getElementById("attAllPresent")?.addEventListener("click",()=>document.querySelectorAll(".att-status").forEach(x=>x.value="present"));
    document.getElementById("attSave")?.addEventListener("click",async()=>{
      const d=document.getElementById("attDate")?.value||liveDate,cl=document.getElementById("attClass")?.value||liveClass;
      const statuses=[...document.querySelectorAll(".att-status")],notes=[...document.querySelectorAll(".att-note")],pending=statuses.filter(x=>x.value!=="unmarked");
      if(!pending.length){toast("Select attendance statuses before saving.");return}
      const button=document.getElementById("attSave");button.disabled=true;button.textContent="Saving…";
      const results=await Promise.allSettled(pending.map(el=>{
        const note=notes.find(n=>n.dataset.id===el.dataset.id)?.value.trim()||"";
        return liveApi("/api/attendance",{student_id:el.dataset.id,date:d,class_name:cl,status:el.value,note});
      }));
      const failed=results.filter(x=>x.status==="rejected");
      if(failed.length)toast(failed.length+" record(s) failed. "+failed[0].reason.message);
      else toast("Attendance saved to the school database.");
      await loadLive(d,cl);
    });
    document.getElementById("attHistoryShow")?.addEventListener("click",()=>loadLive(document.getElementById("attHistoryDate")?.value||today(),liveClass));
    document.getElementById("attExport")?.addEventListener("click",()=>{
      if(!liveEntries.length){toast("No records to export.");return}
      const cols=["student_id","class_name","attendance_date","status","note"],csv=[cols.join(","),...liveEntries.map(r=>cols.map(k=>'"'+String(r[k]??"").replace(/"/g,'""')+'"').join(","))].join("\n");
      const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="cbs-attendance-"+liveDate+".csv";a.click();URL.revokeObjectURL(a.href);
    });
    document.getElementById("attPrint")?.addEventListener("click",()=>window.print());
    if(!liveLoaded&&!liveBusy)loadLive(liveDate||localStorage.getItem("cbs_att_selected_date")||today(),liveClass||localStorage.getItem("cbs_att_selected_class")||"");
  }

  function attendancePage(){
    if(liveMode())return livePage();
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
    if(liveMode()){bindLive();return;}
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