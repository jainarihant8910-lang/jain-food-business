/* Live admissions workspace. Authenticated staff only; server APIs enforce role access. */
(function(){
 const $=id=>document.getElementById(id);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const docs=["Birth certificate","Student photograph","Previous report card","Transfer certificate"];
 const roles=["super_admin","principal","vice_principal","admissions","office"];
 let records=[],busy=false,error="",loaded=false,filter="all";
 const api=async(path,method="GET",body)=>{
  const token=window.CBSAuth?.token;if(!token)throw new Error("Staff session missing.");
  const r=await fetch(path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Admissions request failed.");return d;
 };
 const mapApp=x=>({...x,kind:"application",student:x.student_name,parent:x.parent_name,cls:x.class_requested,phone:x.phone,when:x.created_at});
 const mapEnq=x=>({...x,kind:"enquiry",student:x.student_name,parent:x.parent_name,cls:x.class_requested,phone:x.phone,when:x.created_at});
 async function load(){
  busy=true;error="";
  try{const [a,e]=await Promise.all([api("/api/applications"),api("/api/enquiries")]);records=[...(a.items||[]).map(mapApp),...(e.items||[]).map(mapEnq)].sort((x,y)=>String(y.when).localeCompare(String(x.when)));loaded=true}
  catch(err){error=err.message;loaded=true}
  finally{busy=false;if(current==="Admissions & Enquiries")renderView()}
 }
 const labelStatus=s=>({received:"Application received",under_review:"Under review",shortlisted:"Shortlisted",offer_made:"Offer made",admitted:"Admitted",rejected:"Rejected",withdrawn:"Withdrawn",new:"New enquiry",contacted:"Contacted",converted:"Converted",closed:"Closed"}[s]||s);
 function rows(){
  const list=records.filter(x=>filter==="all"||x.kind===filter);
  return list.length?list.map(x=>"<tr><td><b>"+esc(x.student||"—")+"</b><small style='display:block'>"+esc(x.reference)+" · "+(x.kind==="application"?"Application":"Website enquiry")+"</small></td><td>"+esc(x.parent)+"</td><td>"+esc(x.cls)+"</td><td>"+esc(x.phone)+"</td><td><span class='pill'>"+esc(labelStatus(x.status))+"</span></td><td><button class='link-btn' data-live-adm='"+esc(x.kind)+"|"+esc(x.id)+"'>Review</button></td></tr>").join(""):"<tr><td colspan='6'>No matching records found in the school database.</td></tr>";
 }
 function page(){
  const apps=records.filter(x=>x.kind==="application"),enqs=records.filter(x=>x.kind==="enquiry");
  return "<div class='notice'><b>Live admissions register.</b> Website applications and enquiries are loaded from the school database. Changes are recorded by the authenticated staff member and checked by server-side permissions.</div>"+
   (error?"<div class='notice' style='color:#963838'>"+esc(error)+"</div>":"")+
   "<div class='stats'><div class='stat'><span>TOTAL RECORDS</span><strong>"+records.length+"</strong><small>Database records</small></div><div class='stat'><span>APPLICATIONS</span><strong>"+apps.length+"</strong><small>Initial applications</small></div><div class='stat'><span>ENQUIRIES</span><strong>"+enqs.length+"</strong><small>Website enquiries</small></div><div class='stat'><span>AWAITING REVIEW</span><strong>"+records.filter(x=>["new","received","under_review"].includes(x.status)).length+"</strong><small>New / in progress</small></div></div>"+
   "<div class='panel'><div class='panel-head'><div><h2>Admissions pipeline</h2><p>Records submitted through the public website.</p></div><div class='toolbar'><a class='button' href='../pages/enquiry.html' target='_blank' rel='noopener'>Open enquiry form ↗</a><button class='secondary' id='liveAdmRefresh'>Refresh</button><button class='secondary' id='liveAdmExport'>Export CSV</button></div></div>"+
   "<div class='toolbar'><label>Record type <select id='liveAdmFilter'><option value='all' "+(filter==="all"?"selected":"")+">All records</option><option value='application' "+(filter==="application"?"selected":"")+">Applications</option><option value='enquiry' "+(filter==="enquiry"?"selected":"")+">Enquiries</option></select></label></div>"+
   "<div class='table-wrap'><table><thead><tr><th>Applicant / enquiry</th><th>Parent / guardian</th><th>Class</th><th>Contact</th><th>Stage</th><th>Action</th></tr></thead><tbody>"+(busy?"<tr><td colspan='6'>Loading school records…</td></tr>":rows())+"</tbody></table></div></div>"+
   "<div class='notice' style='margin-top:14px'>Document checklist entries are metadata only. File uploads and private document storage are not enabled. Do not store identity documents in this system yet.</div>";
 }
 function openRecord(kind,id){
  const x=records.find(r=>r.kind===kind&&r.id===id);if(!x)return;
  const statuses=kind==="application"?["received","under_review","shortlisted","offer_made","admitted","rejected","withdrawn"]:["new","contacted","converted","closed"];
  document.body.insertAdjacentHTML("beforeend","<div class='modal-backdrop' id='liveAdmModal'><div class='modal'><div class='modal-head'><h2>"+(kind==="application"?"Application review":"Enquiry review")+"</h2><button class='close' id='liveAdmClose'>×</button></div>"+
   "<div class='notice'><b>"+esc(x.reference)+"</b><br>"+esc(x.student||"Student not specified")+" · "+esc(x.parent)+" · "+esc(x.phone)+"</div>"+
   "<div class='form-grid' style='margin-top:12px'><div class='field'><label>Class requested</label><input value='"+esc(x.cls)+"' readonly></div><div class='field'><label>Email</label><input value='"+esc(x.email||"")+"' readonly></div><div class='field'><label>Submitted</label><input value='"+esc(x.when?new Date(x.when).toLocaleString():"")+"' readonly></div><div class='field'><label>Workflow status</label><select id='liveAdmStatus'>"+statuses.map(s=>"<option value='"+s+"' "+(x.status===s?"selected":"")+">"+esc(labelStatus(s))+"</option>").join("")+"</select></div></div>"+
   (kind==="application"?"<div class='panel' style='margin-top:12px;padding:14px'><h3>Document checklist</h3>"+docs.map(d=>"<label style='display:flex;gap:8px;margin:8px 0'><input type='checkbox' class='liveAdmDoc' value='"+esc(d)+"' "+((x.documents_ready||[]).includes(d)?"checked":"")+">"+esc(d)+"</label>").join("")+"</div>":"<div class='panel' style='margin-top:12px;padding:14px'><h3>Enquiry details</h3><p>"+esc(x.enquiry_type||"General")+"</p><p style='white-space:pre-wrap'>"+esc(x.message||"")+"</p></div>")+
   "<div class='modal-actions'><button class='secondary' id='liveAdmCancel'>Cancel</button><button class='primary' id='liveAdmSave'>Save review</button></div></div></div>");
  const close=()=>$("#liveAdmModal")?.remove();$("#liveAdmClose").onclick=$("#liveAdmCancel").onclick=close;
  $("#liveAdmSave").onclick=async()=>{
   const status=$("#liveAdmStatus").value,body={id:x.id,status};
   if(kind==="application")body.documents_ready=[...document.querySelectorAll(".liveAdmDoc:checked")].map(el=>el.value);
   const b=$("#liveAdmSave");b.disabled=true;b.textContent="Saving…";
   try{await api(kind==="application"?"/api/applications":"/api/enquiries","PATCH",body);close();await load();toast("Admissions record updated in the database.")}
   catch(err){toast(err.message);b.disabled=false;b.textContent="Save review"}
  };
 }
 function exportCsv(){
  if(!records.length){toast("No records to export.");return}
  const cols=["kind","reference","student","parent","cls","phone","email","status","when"];
  const csv=[cols.join(","),...records.map(r=>cols.map(k=>'"'+String(r[k]??"").replace(/"/g,'""')+'"').join(","))].join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="CBS-admissions-register.csv";a.click();URL.revokeObjectURL(a.href);
 }
 const oldPage=cbsModulePage;cbsModulePage=function(n){if(n==="Admissions & Enquiries"&&window.CBSAuth?.token){if(roles.includes(window.CBSAuth.profile?.role))return page();return "<div class='notice'>Your staff role does not have access to admissions records.</div>"}return oldPage(n)};
 const oldBind=cbsBind;cbsBind=function(){if(current==="Admissions & Enquiries"&&window.CBSAuth?.token&&!roles.includes(window.CBSAuth.profile?.role))return;oldBind();if(current!=="Admissions & Enquiries"||!window.CBSAuth?.token||!roles.includes(window.CBSAuth.profile?.role))return;
  $("#liveAdmRefresh")?.addEventListener("click",load);$("#liveAdmExport")?.addEventListener("click",exportCsv);$("#liveAdmFilter")?.addEventListener("change",e=>{filter=e.target.value;renderView()});
  document.querySelectorAll("[data-live-adm]").forEach(b=>b.onclick=()=>{const [kind,id]=b.dataset.liveAdm.split("|");openRecord(kind,id)});
  if(!loaded)load();
 };
 window.addEventListener("cbs:authenticated",()=>{loaded=false;if(current==="Admissions & Enquiries")load()});
})();
