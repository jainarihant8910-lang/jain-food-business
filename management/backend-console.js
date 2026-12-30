/* CBS backend console: reads real server-backed records; no demo localStorage fallback. */
(function(){
 const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function request(path){const token=window.CBSAuth?.token;if(!token)throw new Error("Staff session missing. Sign in again.");const r=await fetch(path,{headers:{Authorization:"Bearer "+token},cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Backend request failed.");return d}
 function page(){return "<div class='notice'><b>Live backend connection.</b> These records are retrieved from the Supabase database, not browser demo storage. Only authorised staff roles can read them.</div><div class='grid-two' style='margin-top:15px'><div class='panel'><div class='panel-head'><div><h2>Backend status</h2><p>API and database configuration.</p></div><button class='secondary' id='backendRefresh'>Refresh</button></div><div id='backendHealth'>Checking…</div></div><div class='panel'><h2>Live data overview</h2><p>Current records available to your account.</p><div class='stats-grid' id='backendCounts'><div class='stat'><small>Enquiries</small><b>—</b></div><div class='stat'><small>Applications</small><b>—</b></div><div class='stat'><small>Students</small><b>—</b></div></div></div></div><div class='panel' style='margin-top:15px'><div class='panel-head'><div><h2>Admission enquiries</h2><p>Latest records from the server.</p></div></div><div id='backendEnquiries'>Loading…</div></div><div class='panel' style='margin-top:15px'><div class='panel-head'><div><h2>Admission applications</h2><p>Latest applications from the server.</p></div></div><div id='backendApplications'>Loading…</div></div><div class='panel' style='margin-top:15px'><div class='panel-head'><div><h2>Student records</h2><p>Live database records. This phase provides read-only display here.</p></div></div><div id='backendStudents'>Loading…</div></div>"}
 function table(rows,cols,empty){if(!rows.length)return "<p class='empty'>"+empty+"</p>";return "<div style='overflow:auto'><table><thead><tr>"+cols.map(c=>"<th>"+c[1]+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+cols.map(c=>"<td>"+esc(r[c[0]]||"—")+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>"}
 async function load(){
  const health=document.getElementById("backendHealth");if(!health)return;
  health.innerHTML="Connecting…";
  try{
   const h=await fetch("/api/health",{cache:"no-store"}).then(r=>r.json());
   health.innerHTML="<div class='notice'>API: "+esc(h.status)+" · Database configured: "+(h.databaseConfigured?"Yes":"No")+"</div>";
   const [e,a,s]=await Promise.all([request("/api/enquiries"),request("/api/applications"),request("/api/students")]);
   document.getElementById("backendCounts").innerHTML=[["Enquiries",e.items.length],["Applications",a.items.length],["Students",s.items.length]].map(x=>"<div class='stat'><small>"+x[0]+"</small><b>"+x[1]+"</b></div>").join("");
   document.getElementById("backendEnquiries").innerHTML=table(e.items,[["reference","Reference"],["student_name","Student"],["parent_name","Parent"],["class_requested","Class"],["phone","Phone"],["status","Status"],["created_at","Received"]],"No server enquiries yet.");
   document.getElementById("backendApplications").innerHTML=table(a.items,[["reference","Reference"],["student_name","Student"],["parent_name","Parent"],["class_requested","Class"],["phone","Phone"],["status","Status"],["created_at","Received"]],"No server applications yet.");
   document.getElementById("backendStudents").innerHTML=table(s.items,[["admission_number","Admission ID"],["full_name","Student"],["class_name","Class"],["section","Section"],["guardian_name","Guardian"],["status","Status"]],"No server student records yet.");
  }catch(err){health.innerHTML="<div class='notice' style='border-color:#d9a5a5;color:#9b3030'>"+esc(err.message)+"</div>"}
 }
 const prev=cbsModulePage;cbsModulePage=function(n){return n==="Backend & Data"?page():prev(n)};
 const old=cbsBind;cbsBind=function(){old();if(current!=="Backend & Data")return;document.getElementById("backendRefresh")?.addEventListener("click",load);load()};
 if(!navItems.some(x=>x[0]==="Backend & Data"))navItems.push(["Backend & Data","◉"]);
})();