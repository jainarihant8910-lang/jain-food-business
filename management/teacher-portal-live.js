/* Authenticated teacher workspace. All records are fetched from the server for the signed-in teacher. */
(function(){
 const $=id=>document.getElementById(id);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
 let tab="Dashboard",assignments=[],students=[],timetable=[],marks=[],diary=[],attendance=[],busy=false,error="",loaded=false;
 const api=async(path,method="GET",body)=>{
  const token=window.CBSAuth?.token;if(!token)throw new Error("Staff session missing.");
  const r=await fetch(path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Teacher workspace request failed.");return d;
 };
 const cls=()=>[...new Set(assignments.map(x=>x.class_name))].sort();
 const classTeacherCls=()=>[...new Set(assignments.filter(x=>x.is_class_teacher===true).map(x=>x.class_name))].sort();
 const subjects=()=>[...new Set(assignments.map(x=>x.subject).filter(Boolean))].sort();
 const studentRows=className=>students.filter(s=>s.class_name===className&&s.status==="active");
 const dateFmt=v=>v?new Date(v+"T00:00:00").toLocaleDateString("en-IN"):"—";
 async function load(){
  if(window.CBSAuth?.profile?.role!=="teacher"){loaded=true;renderView();return}
  busy=true;error="";
  try{
   const [a,s,t,m,d,at]=await Promise.all([
    api("/api/teacher-assignments"),api("/api/students"),api("/api/timetable"),api("/api/exams"),api("/api/diary"),api("/api/attendance?date="+today())
   ]);
   assignments=a.items||[];students=s.items||[];timetable=t.items||[];marks=m.items||[];diary=d.items||[];attendance=at.items||[];loaded=true;
  }catch(e){error=e.message;loaded=true}
  finally{busy=false;if(current==="Teacher Portal")renderView()}
 }
 function page(){
  const role=window.CBSAuth?.profile?.role;
  if(role!=="teacher")return "<div class='notice'>The Teacher Portal is available to staff accounts with the Teacher role. Your current role is <b>"+esc(role||"unknown")+"</b>. Use the relevant staff workspace from the navigation.</div>";
  if(busy)return "<div class='notice'>Loading your assigned classes, timetable and records…</div>";
  if(error)return "<div class='notice' style='color:#963838'>"+esc(error)+" <button class='secondary' id='liveTpRefresh'>Retry</button></div>";
  const tabs=["Dashboard","My timetable",...(classTeacherCls().length?["Attendance"]:[]),"Marks entry","Homework & diary"];
  let body="";
  if(tab==="Dashboard")body="<div class='stats'><div class='stat'><span>MY CLASSES</span><strong>"+cls().length+"</strong><small>Assigned class groups</small></div><div class='stat'><span>MY SUBJECTS</span><strong>"+subjects().length+"</strong><small>Active assignments</small></div><div class='stat'><span>MARKS RECORDS</span><strong>"+marks.length+"</strong><small>My submitted marks</small></div><div class='stat'><span>DIARY ENTRIES</span><strong>"+diary.length+"</strong><small>My class submissions</small></div></div><div class='grid-two'><div class='panel'><h2>My teaching assignments</h2>"+assignmentTable()+"</div><div class='panel'><h2>Today at a glance</h2><p>"+attendance.length+" attendance records saved for today.</p><p>"+timetable.filter(x=>x.status==="published").length+" published timetable periods assigned to you.</p><p>"+diary.filter(x=>x.status==="draft").length+" diary drafts awaiting review.</p></div></div>";
  if(tab==="My timetable")body="<div class='panel'><div class='panel-head'><div><h2>My timetable</h2><p>Published period schedule for your staff account.</p></div><button class='secondary' id='liveTpRefresh'>Refresh</button></div>"+(timetable.length?"<div class='table-wrap'><table><thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Room</th><th>Status</th></tr></thead><tbody>"+timetable.map(x=>"<tr><td>"+esc(x.day)+"</td><td>"+esc(x.period)+"</td><td>"+esc(x.start_time)+"–"+esc(x.end_time)+"</td><td>"+esc(x.class_name)+"</td><td>"+esc(x.subject)+"</td><td>"+esc(x.room||"—")+"</td><td>"+esc(x.status)+"</td></tr>").join("")+"</tbody></table></div>":"<div class='empty'>No timetable periods are currently assigned to your account.</div>")+"</div>";
  if(tab==="Attendance")body="<div class='panel'><h2>Class attendance</h2><p>Only classes assigned to your staff account are available.</p><div class='toolbar'><div class='field'><label>Date</label><input type='date' id='liveTpAttDate' value='"+today()+"'></div><div class='field'><label>Class</label><select id='liveTpAttClass'>"+classTeacherCls().map(c=>"<option>"+esc(c)+"</option>").join("")+"</select></div><button class='secondary' id='liveTpAttLoad'>Load class</button><button class='secondary' id='liveTpAttAll'>Mark all present</button></div><div class='table-wrap' id='liveTpAttRows'>"+attendanceTable(classTeacherCls()[0]||"",today())+"</div><button class='primary' id='liveTpAttSave' style='margin-top:12px' "+(classTeacherCls().length?"":"disabled")+">Save attendance</button></div>";
  if(tab==="Marks entry")body="<div class='panel'><h2>Marks entry</h2><p>Marks are saved as drafts under your staff account and checked against your assigned class and subject.</p><div class='form-grid'><div class='field'><label>Assignment</label><select id='liveTpMarkAssign'>"+assignments.map((a,i)=>"<option value='"+i+"'>"+esc(a.class_name)+" · "+esc(a.subject||"Any subject")+"</option>").join("")+"</select></div><div class='field'><label>Examination name</label><input id='liveTpExamName' value='Term Examination' maxlength='100'></div><div class='field'><label>Student</label><select id='liveTpMarkStudent'>"+studentOptions(assignments[0]?.class_name)+"</select></div><div class='field'><label>Marks obtained</label><input id='liveTpMarkValue' type='number' min='0' step='0.5' value='0'></div><div class='field'><label>Maximum marks</label><input id='liveTpMarkMax' type='number' min='1' step='0.5' value='100'></div></div><button class='primary' id='liveTpMarkSave' style='margin-top:12px' "+(assignments.length?"":"disabled")+">Save marks draft</button><div class='table-wrap' style='margin-top:16px'>"+marksTable()+"</div></div>";
  if(tab==="Homework & diary")body="<div class='panel'><h2>Submit class diary entry</h2><p>Entries remain drafts until an authorised leader publishes them.</p><div class='form-grid'><div class='field'><label>Date</label><input type='date' id='liveTpDiaryDate' value='"+today()+"'></div><div class='field'><label>Class</label><select id='liveTpDiaryClass'>"+cls().map(c=>"<option>"+esc(c)+"</option>").join("")+"</select></div><div class='field'><label>Subject</label><select id='liveTpDiarySubject'>"+subjects().map(s=>"<option>"+esc(s)+"</option>").join("")+"</select></div><div class='field'><label>Homework due date</label><input type='date' id='liveTpDiaryDue'></div><div class='field full'><label>Lesson topic</label><input id='liveTpDiaryTopic' maxlength='500' required></div><div class='field full'><label>Homework / classwork</label><textarea id='liveTpDiaryHomework' rows='3'></textarea></div></div><button class='primary' id='liveTpDiarySave' style='margin-top:12px' "+(assignments.length?"":"disabled")+">Save diary draft</button><div class='table-wrap' style='margin-top:16px'>"+diaryTable()+"</div></div>";
  return "<div class='notice'><b>Authenticated teacher workspace.</b> Signed in as "+esc(window.CBSAuth.profile.full_name)+" · "+esc(window.CBSAuth.profile.role.replace(/_/g," "))+". Records below are scoped by the server to your staff account and class assignments.</div><div class='panel' style='margin-top:14px'><div class='toolbar'>"+tabs.map(x=>"<button class='"+(x===tab?"primary":"secondary")+"' data-live-tp-tab='"+esc(x)+"'>"+esc(x)+"</button>").join("")+"</div></div>"+body;
 }
 function assignmentTable(){return assignments.length?"<div class='table-wrap'><table><thead><tr><th>Class</th><th>Subject</th><th>Status</th></tr></thead><tbody>"+assignments.map(x=>"<tr><td>"+esc(x.class_name)+"</td><td>"+esc(x.subject||"All assigned subjects")+"</td><td>"+(x.active?"Active":"Inactive")+"</td></tr>").join("")+"</tbody></table></div>":"<div class='empty'>No active teaching assignments have been configured for your account.</div>"}
 function studentOptions(c){return studentRows(c).map(s=>"<option value='"+esc(s.id)+"'>"+esc(s.full_name)+" · "+esc(s.admission_number)+"</option>").join("")||"<option value=''>No active students in this class</option>"}
 function attendanceTable(c,date){const rows=studentRows(c);return rows.length?"<table><thead><tr><th>Student</th><th>Admission ID</th><th>Attendance</th><th>Note</th></tr></thead><tbody>"+rows.map(s=>{const old=attendance.find(x=>x.student_id===s.id&&x.attendance_date===date);return "<tr><td>"+esc(s.full_name)+"</td><td>"+esc(s.admission_number)+"</td><td><select class='liveTpAttStatus' data-id='"+esc(s.id)+"'>"+["unmarked","present","absent","late","excused"].map(v=>"<option value='"+v+"' "+((old?.status||"unmarked")===v?"selected":"")+">"+(v==="unmarked"?"Unmarked":v[0].toUpperCase()+v.slice(1))+"</option>").join("")+"</select></td><td><input class='liveTpAttNote' data-id='"+esc(s.id)+"' value='"+esc(old?.note||"")+"' maxlength='300'></td></tr>"}).join("")+"</tbody></table>":"<div class='empty'>No active students are available for this class.</div>"}
 function marksTable(){return marks.length?"<table><thead><tr><th>Exam</th><th>Class</th><th>Subject</th><th>Student</th><th>Marks</th><th>Status</th></tr></thead><tbody>"+marks.map(m=>"<tr><td>"+esc(m.exam_name)+"</td><td>"+esc(m.class_name)+"</td><td>"+esc(m.subject)+"</td><td>"+esc(m.students?.full_name||m.student_id)+"</td><td>"+esc(m.marks)+" / "+esc(m.max_marks)+"</td><td>"+esc(m.status)+"</td></tr>").join("")+"</tbody></table>":"<div class='empty'>No marks have been entered by your account.</div>"}
 function diaryTable(){return diary.length?"<table><thead><tr><th>Date</th><th>Class</th><th>Subject</th><th>Topic</th><th>Status</th></tr></thead><tbody>"+diary.map(d=>"<tr><td>"+dateFmt(d.entry_date)+"</td><td>"+esc(d.class_name)+"</td><td>"+esc(d.subject)+"</td><td>"+esc(d.topic)+"</td><td>"+esc(d.status)+"</td></tr>").join("")+"</tbody></table>":"<div class='empty'>No diary entries submitted yet.</div>"}
 function bind(){
  $("#liveTpRefresh")?.addEventListener("click",load);
  document.querySelectorAll("[data-live-tp-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.liveTpTab;renderView()});
  $("#liveTpMarkAssign")?.addEventListener("change",e=>{$("liveTpMarkStudent").innerHTML=studentOptions(assignments[Number(e.target.value)]?.class_name)});
  $("#liveTpMarkSave")?.addEventListener("click",async()=>{
   const a=assignments[Number($("#liveTpMarkAssign").value)],marksValue=Number($("#liveTpMarkValue").value),max=Number($("#liveTpMarkMax").value),student=$("#liveTpMarkStudent").value,exam=$("#liveTpExamName").value.trim();
   if(!a||!student||!exam||!Number.isFinite(marksValue)||!Number.isFinite(max)||max<=0||marksValue<0||marksValue>max){toast("Select an assigned student and enter valid marks.");return}
   try{await api("/api/exams","POST",{exam_name:exam,student_id:student,class_name:a.class_name,subject:a.subject,marks:marksValue,max_marks:max});await load();toast("Marks draft saved to the school database.");}catch(e){toast(e.message)}
  });
  $("#liveTpAttLoad")?.addEventListener("click",async()=>{
   const d=$("#liveTpAttDate").value,c=$("#liveTpAttClass").value;if(!d||!c)return;if(!classTeacherCls().includes(c)){toast("Attendance is restricted to your designated class-teacher class.");return}
   try{const r=await api("/api/attendance?date="+d+"&class="+encodeURIComponent(c));attendance=r.items||[];$("#liveTpAttRows").innerHTML=attendanceTable(c,d);bind()}catch(e){toast(e.message)}
  });
  $("#liveTpAttAll")?.addEventListener("click",()=>document.querySelectorAll(".liveTpAttStatus").forEach(x=>x.value="present"));
  $("#liveTpAttSave")?.addEventListener("click",async()=>{
   const d=$("#liveTpAttDate").value,c=$("#liveTpAttClass").value;if(!d||!c)return;
   const items=[...document.querySelectorAll(".liveTpAttStatus")].filter(x=>x.value!=="unmarked");
   try{for(const el of items){const note=document.querySelector(".liveTpAttNote[data-id='"+CSS.escape(el.dataset.id)+"']")?.value||"";await api("/api/attendance","POST",{student_id:el.dataset.id,date:d,class_name:c,status:el.value,note})}await load();toast("Attendance saved to the school database.");}catch(e){toast(e.message)}
  });
  $("#liveTpDiarySave")?.addEventListener("click",async()=>{
   const body={entry_date:$("#liveTpDiaryDate").value,class_name:$("#liveTpDiaryClass").value,subject:$("#liveTpDiarySubject").value,topic:$("#liveTpDiaryTopic").value.trim(),homework:$("#liveTpDiaryHomework").value.trim(),due_date:$("#liveTpDiaryDue").value||null};
   if(!body.entry_date||!body.class_name||!body.subject||!body.topic){toast("Complete the diary date, class, subject and topic.");return}
   if(body.due_date&&body.due_date<body.entry_date){toast("Homework due date cannot be before the lesson date.");return}
   try{await api("/api/diary","POST",body);await load();toast("Diary draft saved to the school database.");}catch(e){toast(e.message)}
  });
 }
 const oldPage=cbsModulePage;cbsModulePage=function(n){if(n==="Teacher Portal"&&window.CBSAuth?.token)return page();return oldPage(n)};
 const oldBind=cbsBind;cbsBind=function(){oldBind();if(current==="Teacher Portal"&&window.CBSAuth?.token){bind();if(!loaded)load()}};
 window.addEventListener("cbs:authenticated",()=>{loaded=false;if(current==="Teacher Portal")load()});
})();
