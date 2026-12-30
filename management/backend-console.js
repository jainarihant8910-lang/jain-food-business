/* CBS backend console: displays server-backed records only. */
(function(){
 const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function request(path){const token=window.CBSAuth?.token;if(!token)throw new Error("Staff session missing. Sign in again.");const r=await fetch(path,{headers:{Authorization:"Bearer "+token},cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Not permitted for this role.");return d}
 function page(){
  const panels=[["Enquiries","backendEnquiries"],["Applications","backendApplications"],["Students","backendStudents"],["Attendance","backendAttendance"],["Fees & payments","backendFees"],["Timetable","backendTimetable"],["Exam marks","backendExams"],["Substitutions","backendSubstitutions"],["Staff leave","backendLeave"],["My notifications","backendNotifications"]];
  return "<div class='notice'><b>Live backend workspace.</b> Data below is fetched from the server. Each section is independently permission-checked; unavailable sections remain hidden behind role restrictions.</div><div class='grid-two' style='margin-top:15px'><div class='panel'><div class='panel-head'><div><h2>Backend status</h2><p>API and database configuration.</p></div><button class='secondary' id='backendRefresh'>Refresh</button></div><div id='backendHealth'>Checking…</div></div><div class='panel'><h2>Accessible data overview</h2><p>Counts from endpoints your account can access.</p><div class='stats-grid' id='backendCounts'><div class='stat'><small>Loading</small><b>—</b></div></div></div></div>"+panels.map(([name,id])=>"<div class='panel' style='margin-top:15px'><div class='panel-head'><div><h2>"+name+"</h2><p>Live server records.</p></div></div><div id='"+id+"'>Loading…</div></div>").join("");
 }
 function table(rows,cols,empty){if(!rows.length)return "<p class='empty'>"+empty+"</p>";return "<div style='overflow:auto'><table><thead><tr>"+cols.map(c=>"<th>"+c[1]+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+cols.map(c=>"<td>"+esc(c[2]?c[2](r):r[c[0]]||"—")+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>"}
 async function load(){
  const health=document.getElementById("backendHealth");if(!health)return;
  health.innerHTML="Connecting…";
  try{const h=await fetch("/api/health",{cache:"no-store"}).then(r=>r.json());health.innerHTML="<div class='notice'>API: "+esc(h.status)+" · Database configured: "+(h.databaseConfigured?"Yes":"No")+"</div>"}catch(e){health.textContent="Health endpoint unavailable."}
  const jobs=[
   ["Enquiries","/api/enquiries","backendEnquiries",[["reference","Reference"],["student_name","Student"],["parent_name","Parent"],["class_requested","Class"],["phone","Phone"],["status","Status"]]],
   ["Applications","/api/applications","backendApplications",[["reference","Reference"],["student_name","Student"],["parent_name","Parent"],["class_requested","Class"],["phone","Phone"],["status","Status"]]],
   ["Students","/api/students","backendStudents",[["admission_number","Admission ID"],["full_name","Student"],["class_name","Class"],["section","Section"],["status","Status"]]],
   ["Attendance","/api/attendance","backendAttendance",[["attendance_date","Date"],["class_name","Class"],["student_id","Student ID"],["status","Status"]]],
   ["Fees & payments","/api/fees","backendFees",[["student_id","Student ID"],["title","Fee"],["amount","Amount"],["concession","Concession"],["due_date","Due date"],["fee_payments","Payments",r=>(r.fee_payments||[]).length]]],
   ["Timetable","/api/timetable","backendTimetable",[["day","Day"],["period","Period"],["class_name","Class"],["subject","Subject"],["teacher_name","Teacher"],["room","Room"],["status","Status"]]],
   ["Exam marks","/api/exams","backendExams",[["exam_name","Exam"],["class_name","Class"],["student_id","Student ID"],["subject","Subject"],["marks","Marks"],["max_marks","Out of"],["status","Status"]]],
   ["Substitutions","/api/substitutions","backendSubstitutions",[["duty_date","Date"],["class_name","Class"],["subject","Subject"],["period","Period"],["substitute_teacher_user_id","Substitute user"],["status","Status"]]],
   ["Staff leave","/api/staff-leave","backendLeave",[["staff_user_id","Staff user"],["leave_type","Type"],["date_from","From"],["date_to","To"],["status","Status"],["reason","Reason"]]],
   ["My notifications","/api/notifications","backendNotifications",[["title","Notification"],["message","Message"],["category","Category"],["created_at","Created"],["read_at","Read"]]]
  ];
  const results=await Promise.all(jobs.map(async j=>{try{const d=await request(j[1]);return {job:j,data:d.items||[]}}catch(e){return {job:j,error:e.message}}}));
  let counts=[];
  for(const result of results){const [name,url,id,cols]=result.job,el=document.getElementById(id);if(!el)continue;if(result.error){el.innerHTML="<p class='empty'>Not available: "+esc(result.error)+"</p>";continue}const rows=result.data;counts.push([name,rows.length]);el.innerHTML=table(rows,cols,"No server records yet.")+(rows.length>=1000?"<p class='empty'>Showing up to the first 1,000 records.</p>":"")}
  const notificationResult=results.find(x=>x.job[2]==="backendNotifications");
  const notificationHost=document.getElementById("backendNotifications");
  if(notificationResult&&!notificationResult.error&&notificationHost){
   const unread=notificationResult.data.filter(x=>!x.read_at);
   notificationHost.innerHTML=table(notificationResult.data,notificationResult.job[3],"No notifications.")+(unread.length?"<div class='toolbar' style='margin-top:10px'>"+unread.map(x=>"<button class='secondary' data-mark-notification='"+esc(x.id)+"'>Mark read: "+esc(x.title)+"</button>").join("")+"</div>":"");
   notificationHost.querySelectorAll("[data-mark-notification]").forEach(button=>button.addEventListener("click",async()=>{try{const r=await fetch("/api/notifications",{method:"PATCH",headers:{Authorization:"Bearer "+window.CBSAuth.token,"Content-Type":"application/json"},body:JSON.stringify({id:button.dataset.markNotification})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not update notification.");button.disabled=true;button.textContent="Marked read";load()}catch(e){alert(e.message)}}));
  }
  document.getElementById("backendCounts").innerHTML=counts.map(x=>"<div class='stat'><small>"+esc(x[0])+"</small><b>"+x[1]+"</b></div>").join("")||"<p class='empty'>No accessible data.</p>";
 }
 const prev=cbsModulePage;cbsModulePage=function(n){return n==="Backend & Data"?page():prev(n)};
 const old=cbsBind;cbsBind=function(){old();if(current!=="Backend & Data")return;document.getElementById("backendRefresh")?.addEventListener("click",load);load()};
 if(!navItems.some(x=>x[0]==="Backend & Data"))navItems.push(["Backend & Data","◉"]);
})();