/* Live overview dashboard. Avoids displaying fabricated prototype statistics after sign-in. */
(function(){
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let data={},busy=false,error="",loaded=false;
 const api=async(path)=>{const r=await fetch(path,{headers:{Authorization:"Bearer "+window.CBSAuth.token},cache:"no-store"});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Request failed");return d};
 async function load(){
  busy=true;error="";
  const role=window.CBSAuth?.profile?.role||"";
  const tasks={notifications:api("/api/notifications")};
  if(["super_admin","principal","vice_principal","teacher","office","admissions"].includes(role))tasks.students=api("/api/students");
  if(["super_admin","principal","vice_principal","admissions","office"].includes(role)){tasks.applications=api("/api/applications");tasks.enquiries=api("/api/enquiries")}
  if(["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2","teacher"].includes(role))tasks.timetable=api("/api/timetable");
  if(["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2","office"].includes(role))tasks.staff=api("/api/staff-directory");
  if(["super_admin","principal","vice_principal","office"].includes(role))tasks.fees=api("/api/fees");
  const keys=Object.keys(tasks),values=await Promise.all(keys.map(k=>tasks[k].catch(e=>({error:e.message}))));
  data={};keys.forEach((k,i)=>data[k]=values[i]);const failed=values.filter(v=>v.error);if(failed.length)error="Some dashboard summaries could not be loaded: "+failed.map(x=>x.error).join("; ");
  loaded=true;busy=false;if(current==="Overview")renderView();
 }
 const count=(key)=>Array.isArray(data[key]?.items)?data[key].items.length:"—";
 function stat(label,value,sub){return "<div class='stat'><span>"+label+"</span><strong>"+value+"</strong><small>"+esc(sub)+"</small></div>"}
 function page(){
  const role=window.CBSAuth?.profile?.role||"staff";
  if(busy)return "<div class='notice'>Loading live school information…</div>";
  if(!loaded)return "<div class='notice'>Preparing live dashboard…</div>";
  const parts=[];
  if(data.students)parts.push(stat("STUDENT RECORDS",count("students"),"Authorised student records"));
  if(data.staff)parts.push(stat("STAFF PROFILES",count("staff"),"Active and inactive staff accounts"));
  if(data.applications)parts.push(stat("APPLICATIONS",count("applications"),"Admission applications"));
  if(data.enquiries)parts.push(stat("ENQUIRIES",count("enquiries"),"Website enquiries"));
  if(data.timetable)parts.push(stat("TIMETABLE PERIODS",count("timetable"),"Visible schedule records"));
  if(data.fees)parts.push(stat("FEE ACCOUNTS",count("fees"),"School fee accounts"));
  parts.push(stat("NOTIFICATIONS",count("notifications"),"Your staff notifications"));
  const links=[
   ["Students","Students",!!data.students],
   ["Admissions & Enquiries","Admissions",!!data.applications],
   ["Exams & Results","Examinations",["super_admin","principal","vice_principal","teacher","office"].includes(role)],
   ["Timetable","Timetable",!!data.timetable],
   ["Attendance","Attendance",["super_admin","principal","vice_principal","teacher","office"].includes(role)],
   ["Fees & Accounts","Fees",!!data.fees],
   ["Staff Management","Staff",!!data.staff],
   ["Homework & Diary","Diary",["super_admin","principal","vice_principal","timetable_admin_1","timetable_admin_2","teacher","office","admissions"].includes(role)],
   ["Website Editor","Website CMS",["super_admin","principal","vice_principal","admissions","office"].includes(role)]
  ];
  const available=links.filter(x=>x[2]);
  return "<div class='notice'><b>Live school overview.</b> Signed in as "+esc(window.CBSAuth?.profile?.full_name||"Staff")+" · "+esc(role.replace(/_/g," "))+". Counts below come from the school database, not sample figures.</div>"+
   (error?"<div class='notice' style='color:#8a4c24'>"+esc(error)+"</div>":"")+
   "<div class='stats'>"+parts.join("")+"</div><div class='grid-two'><div class='panel'><div class='panel-head'><div><h2>School workspace</h2><p>Open a module to continue your authorised work.</p></div></div>"+available.map(([n,l])=>"<button class='secondary' data-live-dash-open='"+esc(n)+"' style='margin:5px'>"+esc(l)+" ↗</button>").join("")+"</div><div class='panel'><div class='panel-head'><div><h2>Latest notifications</h2><p>Updates addressed to your staff account.</p></div></div>"+(data.notifications?.items?.length?data.notifications.items.slice(0,6).map(x=>"<div class='activity-item'><i class='activity-dot'></i><div><b>"+esc(x.title)+"</b><small>"+esc(x.message)+"</small></div></div>").join(""):"<div class='empty'>No notifications yet.</div>")+"</div></div><div class='panel' style='margin-top:14px'><div class='panel-head'><div><h2>Modules still in development</h2><p>Do not use these screens for official school records yet.</p></div></div><ul><li>Student and parent portals: verified family-account linking is not active.</li><li>Academic planning, session promotion, class allocation and student exit: browser-local prototypes.</li><li>Certificates, document register and private file storage: not connected to secure database storage.</li><li>Annual reports and advanced result analytics: not yet generated from authoritative database records.</li><li>Temporary timetable changes and automated full-day absence handling: incomplete.</li></ul></div><div class='toolbar' style='margin-top:14px'><button class='secondary' id='liveDashRefresh'>Refresh dashboard</button></div>";
 }
 const oldPage=cbsModulePage;cbsModulePage=function(n){if(n==="Overview"&&window.CBSAuth?.token)return page();return oldPage(n)};
 const oldBind=cbsBind;cbsBind=function(){oldBind();if(!window.CBSAuth?.token)return;
  const role=window.CBSAuth.profile?.role||"";
  const canEditStudents=["super_admin","principal","vice_principal","office"].includes(role);
  const canAdmissions=["super_admin","principal","vice_principal","admissions","office"].includes(role);
  if(action){
   action.style.display=current==="Overview"?(canEditStudents?"inline-block":"none"):current==="Students"?(canEditStudents?"inline-block":"none"):current==="Admissions & Enquiries"?(canAdmissions?"inline-block":"none"):"none";
   if(current==="Overview")action.onclick=()=>{current="Students";renderView();document.getElementById("liveSisAdd")?.click()};
   else if(current==="Students")action.onclick=()=>document.getElementById("liveSisAdd")?.click();
   else if(current==="Admissions & Enquiries")action.onclick=()=>window.open("../pages/enquiry.html","_blank","noopener");
  }
  if(current!=="Overview")return;
  document.querySelectorAll("[data-live-dash-open]").forEach(b=>b.onclick=()=>go(b.dataset.liveDashOpen));
  document.getElementById("liveDashRefresh")?.addEventListener("click",load);
  if(!loaded)load();
 };
 window.addEventListener("cbs:authenticated",()=>{loaded=false;if(current==="Overview")load()});
})();
