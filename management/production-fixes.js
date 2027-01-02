/* CBS operational UX fixes: real student records, predictable actions, and honest dashboard states. */
(function(){
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const api=async(path,method="GET",body)=>{
  const token=window.CBSAuth?.token;
  if(!token)throw new Error("Your staff session has expired. Sign in again.");
  const r=await fetch(path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store"});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||"The school database request failed.");
  return d;
 };
 let studentCache=[];
 function studentsPage(){
  return "<div class='panel'><div class='panel-head'><div><h2>Student register</h2><p>Live records from the CBS school database. Access is controlled by your staff role.</p></div><div class='toolbar'><button class='secondary' id='liveStudentRefresh'>Refresh</button><button class='primary' id='liveStudentAdd'>＋ Add student</button></div></div><div class='toolbar'><input class='search' id='liveStudentSearch' placeholder='Search student, admission number or class…'></div><div class='table-wrap' id='liveStudentRows'><div class='empty'>Loading authorised student records…</div></div><p class='form-note'>Only authorised staff can view or create student records. Do not enter real student information for demonstrations.</p></div>";
 }
 function studentTable(rows){
  if(!rows.length)return "<div class='empty'>No student records found in the school database.</div>";
  return "<table><thead><tr><th>Student</th><th>Admission number</th><th>Class</th><th>Guardian</th><th>Status</th></tr></thead><tbody>"+rows.map(s=>"<tr><td><b>"+esc(s.full_name)+"</b></td><td>"+esc(s.admission_number)+"</td><td>"+esc(s.class_name)+(s.section?"-"+esc(s.section):"")+"</td><td>"+esc(s.guardian_name||"—")+"</td><td><span class='pill'>"+esc(s.status)+"</span></td></tr>").join("")+"</tbody></table>";
 }
 async function loadStudents(){
  const target=document.getElementById("liveStudentRows");if(target)target.innerHTML="<div class='empty'>Loading records…</div>";
  try{const d=await api("/api/students");studentCache=d.items||[];renderStudentRows();}
  catch(e){if(target)target.innerHTML="<div class='notice'>"+esc(e.message)+"</div>";}
 }
 function renderStudentRows(){
  const target=document.getElementById("liveStudentRows");if(!target)return;
  const q=(document.getElementById("liveStudentSearch")?.value||"").toLowerCase();
  target.innerHTML=studentTable(studentCache.filter(s=>[s.full_name,s.admission_number,s.class_name,s.section,s.guardian_name].join(" ").toLowerCase().includes(q)));
 }
 function studentModal(){
  const html="<div class='modal-backdrop' id='liveStudentModal'><div class='modal'><div class='modal-head'><h2>Add student record</h2><button class='close' id='liveStudentClose'>✕</button></div><form id='liveStudentForm'><div class='form-grid'>"+
  field("Admission number","admission_number","text",true)+field("Student full name","full_name","text",true)+field("Class","class_name","text",true)+field("Section","section")+field("Date of birth","date_of_birth","date")+field("Parent / guardian","guardian_name")+field("Guardian phone (10 digits)","guardian_phone","tel")+field("Address","address")+
  "</div><div class='modal-actions'><button type='button' class='secondary' id='liveStudentCancel'>Cancel</button><button class='primary' type='submit'>Save student record</button></div></form></div></div>";
  document.body.insertAdjacentHTML("beforeend",html);
  const close=()=>document.getElementById("liveStudentModal")?.remove();
  document.getElementById("liveStudentClose").onclick=document.getElementById("liveStudentCancel").onclick=close;
  document.getElementById("liveStudentForm").onsubmit=async e=>{
   e.preventDefault();const b=e.target.querySelector("button[type=submit]");b.disabled=true;b.textContent="Saving…";
   try{const d=Object.fromEntries(new FormData(e.target));await api("/api/students","POST",d);close();await loadStudents();toast("Student record saved to the school database.");}
   catch(err){toast(err.message);b.disabled=false;b.textContent="Save student record";}
  };
 }
 function field(label,name,type="text",required=false){return "<div class='field'><label>"+label+"</label><input name='"+name+"' type='"+type+"' "+(required?"required":"")+(name==="guardian_phone"?" inputmode='numeric' pattern='[0-9]{10}'":"")+"></div>";}
 const oldPage=cbsModulePage;
 cbsModulePage=function(n){if(n==="Students")return studentsPage();return oldPage(n);};
 const oldBind=cbsBind;
 cbsBind=function(){
  oldBind();
  if(current==="Students"){
   document.getElementById("liveStudentAdd")?.addEventListener("click",studentModal);
   document.getElementById("liveStudentRefresh")?.addEventListener("click",loadStudents);
   document.getElementById("liveStudentSearch")?.addEventListener("input",renderStudentRows);
   loadStudents();
  }
 };
 action.onclick=function(){
  if(current==="Overview"||current==="Students"){
   if(current!=="Students")go("Students");
   studentModal();
   return;
  }
  if(current==="Staff Management"){document.getElementById("liveStaffAdd")?.click();return;}
  toast("Open the relevant module before using its actions.");
 };
 function professionalDashboard(){
  return "<div class='panel' style='padding:28px'><div class='eyebrow'>CBS PUBLIC SCHOOL · ADMINISTRATION</div><h2 style='font-family:Georgia,serif;font-size:30px;font-weight:500;margin:10px 0'>School operations</h2><p style='max-width:650px;color:#687785;line-height:1.7'>Use the workspace to manage verified school records, staff access, admissions, academics and the public website. Live counts appear as records are entered and connected.</p><div class='module-grid' style='margin-top:24px'>"+
  [["Students","Student register and class records"],["Staff Management","Teacher accounts, roles and leave"],["Admissions & Enquiries","Applications and admissions workflow"],["Website Editor","Public pages, navigation and media"],["Timetable","Class schedules and approvals"],["Exams & Results","Marks entry and result processing"]].map(x=>"<button class='module-card' data-open-module='"+esc(x[0])+"' style='text-align:left;cursor:pointer'><h3>"+esc(x[0])+"</h3><p>"+esc(x[1])+"</p><span>Open workspace →</span></button>").join("")+"</div></div>";
 }
 dashboard=professionalDashboard;
 const priorRender=renderView;
 renderView=function(){priorRender();};
 document.addEventListener("click",e=>{const b=e.target.closest("[data-open-module]");if(b)go(b.dataset.openModule);});
 if(current==="Overview")renderView();
})();
