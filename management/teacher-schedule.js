(function(){
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=k=>{try{const x=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(x)?x:[]}catch(e){return []}};
let teacher=localStorage.getItem('cbs_teacher_portal_demo_teacher')||'Demo Teacher A';

let liveTeacherRows=[],liveSubRows=[],liveNotices=[],liveTeacherBusy=false,liveTeacherError="",liveTeacherDate=new Date().toISOString().slice(0,10),liveTeacherLoaded=false;
const teacherLive=()=>!!window.CBSAuth?.token;
async function teacherApi(path,method,body){
 const r=await fetch(path,{method:method||"GET",headers:{Authorization:"Bearer "+window.CBSAuth.token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store"});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Teacher schedule request failed.");return d;
}
function liveTeacherPage(){
 const id=window.CBSAuth?.user?.id,regular=liveTeacherRows.filter(x=>x.status==="published"&&(!x.effective_from||x.effective_from<=liveTeacherDate));
 const substitute=liveSubRows.filter(x=>x.substitute_teacher_user_id===id&&x.status==="approved");
 const assigned=regular.filter(x=>{const d=new Date(liveTeacherDate+"T00:00:00");return x.day===["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()]});
 const duty=substitute.filter(x=>x.duty_date===liveTeacherDate);
 const schedule=assigned.map(x=>({period:x.period,start:x.start_time,end:x.end_time,className:x.class_name,subject:x.subject,room:x.room,kind:"Regular period"})).concat(duty.map(x=>({period:x.period,start:x.start_time,end:x.end_time,className:x.class_name,subject:x.subject,room:x.room,kind:"Approved substitute duty"}))).sort((a,b)=>Number(a.period)-Number(b.period));
 const unread=liveNotices.filter(x=>!x.read_at).length;
 return (liveTeacherError?"<div class='notice' style='color:#963838'>"+esc(liveTeacherError)+"</div>":"")+(liveTeacherBusy?"<div class='notice'>Loading your school schedule…</div>":"")+
 "<div class='notice'><b>Authenticated teacher schedule.</b> Entries and substitution duties are retrieved using your staff account. You cannot switch to another teacher's identity.</div>"+
 "<div class='panel' style='margin-top:16px'><div class='panel-head'><div><h2>My daily timetable</h2><p>"+esc(window.CBSAuth?.profile?.full_name||"Staff member")+"</p></div></div><div class='toolbar'><div class='field'><label>Schedule date</label><input type='date' id='liveTeacherDate' value='"+esc(liveTeacherDate)+"'></div><button class='secondary' id='liveTeacherRefresh'>Refresh</button></div><div class='table-wrap' style='margin-top:14px'><table><thead><tr><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Room</th><th>Assignment</th></tr></thead><tbody>"+(schedule.map(x=>"<tr><td>"+esc(x.period)+"</td><td>"+esc(x.start)+"–"+esc(x.end)+"</td><td>"+esc(x.className)+"</td><td>"+esc(x.subject)+"</td><td>"+esc(x.room||"—")+"</td><td>"+esc(x.kind)+"</td></tr>").join("")||"<tr><td colspan='6'>No published periods or approved substitute duties for this date.</td></tr>")+"</tbody></table></div></div>"+
 "<div class='panel' style='margin-top:16px'><div class='panel-head'><div><h2>Staff notifications</h2><p>"+unread+" unread notification(s).</p></div></div>"+(liveNotices.map(x=>"<div class='module-card'><b>"+esc(x.title)+"</b><p>"+esc(x.message)+"</p><small>"+esc(x.created_at)+"</small>"+(x.read_at?"":" <button class='link-btn' data-live-teacher-read='"+esc(x.id)+"'>Mark read</button>")+"</div>").join("")||"<div class='empty'>No notifications.</div>")+"</div>";
}
async function loadLiveTeacher(){
 liveTeacherBusy=true;liveTeacherError="";renderView();
 try{const q=encodeURIComponent(liveTeacherDate),data=await Promise.all([teacherApi("/api/timetable"),teacherApi("/api/substitutions?date="+q),teacherApi("/api/notifications")]);liveTeacherRows=data[0].items||[];liveSubRows=data[1].items||[];liveNotices=data[2].items||[];liveTeacherLoaded=true}
 catch(e){liveTeacherError=e.message;liveTeacherLoaded=false}
 liveTeacherBusy=false;renderView();
}
function bindLiveTeacher(){
 document.getElementById("liveTeacherDate")?.addEventListener("change",e=>{liveTeacherDate=e.target.value||new Date().toISOString().slice(0,10);loadLiveTeacher()});
 document.getElementById("liveTeacherRefresh")?.addEventListener("click",loadLiveTeacher);
 document.querySelectorAll("[data-live-teacher-read]").forEach(b=>b.onclick=async()=>{try{await teacherApi("/api/notifications","PATCH",{id:b.dataset.liveTeacherRead});await loadLiveTeacher()}catch(e){toast(e.message)}});
 if(!liveTeacherLoaded&&!liveTeacherBusy)loadLiveTeacher();
}

function page(){
if(teacherLive())return liveTeacherPage();
const people=[...new Set([...read('cbs_exam_assignments').map(x=>x.teacher),...read('cbs_timetable_v1').map(x=>x.teacher),...read('cbs_substitutions').flatMap(x=>[x.teacher,x.substitute]),...read('cbs_timetable_changes_v1').flatMap(x=>[x.originalTeacher,x.newTeacher]),'Demo Teacher A','Demo Teacher B','Demo Teacher C'])].filter(Boolean);
if(!people.includes(teacher))teacher=people[0]||'Demo Teacher A';
const selected=document.getElementById('tspDate')?.value||new Date().toISOString().slice(0,10);
const day=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(selected+'T00:00:00').getDay()];
const changes=read('cbs_timetable_changes_v1').filter(x=>x.status==='Approved'&&x.dateFrom<=selected&&x.dateTo>=selected);
const rows=[];
read('cbs_timetable_v1').filter(x=>x.status==='Published'&&(!x.effectiveFrom||x.effectiveFrom<=selected)).forEach(x=>{
 const change=changes.find(c=>c.periodId===x.id);
 const effectiveTeacher=change&&change.type==='Teacher change'?change.newTeacher:x.teacher;
 const effectiveRoom=change&&change.type==='Room change'?change.newRoom:x.room;
 const effectiveDay=change&&change.type==='Period change'?change.newDay:x.day;
 const effectivePeriod=change&&change.type==='Period change'?change.newPeriod:x.period;
 if(effectiveTeacher===teacher&&effectiveDay===day)rows.push({...x,day:effectiveDay,period:effectivePeriod,room:effectiveRoom||'',assignment:change?'Approved temporary '+change.type:'Regular period',temporary:!!change});
});
read('cbs_substitutions').filter(x=>x.substitute===teacher&&x.date===selected&&['Approved','Published'].includes(x.status)).forEach(x=>rows.push({day,date:x.date,period:x.period,startTime:x.startTime||'',endTime:x.endTime||'',className:x.className,subject:x.subject,room:x.room||'',assignment:'Approved substitute duty',temporary:true}));
rows.sort((a,b)=>String(a.period).localeCompare(String(b.period),undefined,{numeric:true}));
const options=people.map(x=>'<option '+(x===teacher?'selected':'')+'>'+esc(x)+'</option>').join('');
const body=rows.map(x=>'<tr><td>'+esc(x.period)+'</td><td>'+esc(x.startTime)+'–'+esc(x.endTime)+'</td><td>'+esc(x.className)+'</td><td>'+esc(x.subject)+'</td><td>'+esc(x.room||'—')+'</td><td>'+esc(x.assignment)+'</td></tr>').join('');
const inbox=read('cbs_teacher_notifications').filter(x=>x.teacher===teacher).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));const unread=inbox.filter(x=>!x.read).length;const notices=inbox.map(x=>'<div class="module-card"><b>'+esc(x.message)+'</b><p>'+esc(x.date)+' · Period '+esc(x.period)+' · '+esc(x.className)+' · '+esc(x.subject)+'</p><p>'+esc(x.room||'')+' · '+esc(x.createdAt||'')+'</p>'+(x.read?'':'<button class="link-btn" data-tsp-read="'+esc(x.id)+'">Mark read</button>')+'</div>').join('');
return '<div class="notice"><b>Teacher schedule preview.</b> Demo identity only. Schedule includes approved temporary timetable changes and approved substitute duties for the selected date.</div><div class="panel" style="margin-top:16px"><div class="panel-head"><div><h2>My daily timetable</h2><p>Regular periods with approved temporary arrangements applied.</p></div></div><div class="toolbar"><div class="field"><label>Demo teacher</label><select id="tspTeacher">'+options+'</select></div><div class="field"><label>Schedule date</label><input id="tspDate" type="date" value="'+esc(selected)+'"></div></div><div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Room</th><th>Assignment</th></tr></thead><tbody>'+(body||'<tr><td colspan="6">No published schedule entries or approved substitute duties for this teacher on this date.</td></tr>')+'</tbody></table></div></div><div class="panel" style="margin-top:16px"><div class="panel-head"><div><h2>Substitution notifications</h2><p>'+unread+' unread notification(s) for this demo teacher.</p></div><button class="secondary" id="tspReadAll">Mark all read</button></div>'+(notices||'<div class="empty">No notifications.</div>')+'</div>'
}
const oldPage=cbsModulePage;cbsModulePage=function(n){return n==='Teacher Schedule'?page():oldPage(n)};
const oldBind=cbsBind;cbsBind=function(){oldBind();if(current==='Teacher Schedule'){if(teacherLive()){bindLiveTeacher();return}document.getElementById('tspTeacher')?.addEventListener('change',e=>{teacher=e.target.value;localStorage.setItem('cbs_teacher_portal_demo_teacher',teacher);renderView()});document.getElementById('tspDate')?.addEventListener('change',()=>renderView())}document.querySelectorAll('[data-tsp-read]').forEach(b=>b.onclick=()=>{const ns=read('cbs_teacher_notifications');const n=ns.find(x=>x.id===b.dataset.tspRead&&x.teacher===teacher);if(n)n.read=true;localStorage.setItem('cbs_teacher_notifications',JSON.stringify(ns));renderView()});document.getElementById('tspReadAll')?.addEventListener('click',()=>{const ns=read('cbs_teacher_notifications');ns.forEach(n=>{if(n.teacher===teacher)n.read=true});localStorage.setItem('cbs_teacher_notifications',JSON.stringify(ns));renderView()})};
navItems.push(['Teacher Schedule','◷']);descriptions['Teacher Schedule']='View published daily schedules and approved temporary changes.';renderNav();
})();