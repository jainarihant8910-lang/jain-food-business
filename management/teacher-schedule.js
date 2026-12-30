(function(){
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=k=>{try{const x=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(x)?x:[]}catch(e){return []}};
let teacher=localStorage.getItem('cbs_teacher_portal_demo_teacher')||'Demo Teacher A';
function page(){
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
const oldBind=cbsBind;cbsBind=function(){oldBind();if(current==='Teacher Schedule'){document.getElementById('tspTeacher')?.addEventListener('change',e=>{teacher=e.target.value;localStorage.setItem('cbs_teacher_portal_demo_teacher',teacher);renderView()});document.getElementById('tspDate')?.addEventListener('change',()=>renderView())}document.querySelectorAll('[data-tsp-read]').forEach(b=>b.onclick=()=>{const ns=read('cbs_teacher_notifications');const n=ns.find(x=>x.id===b.dataset.tspRead&&x.teacher===teacher);if(n)n.read=true;localStorage.setItem('cbs_teacher_notifications',JSON.stringify(ns));renderView()});document.getElementById('tspReadAll')?.addEventListener('click',()=>{const ns=read('cbs_teacher_notifications');ns.forEach(n=>{if(n.teacher===teacher)n.read=true});localStorage.setItem('cbs_teacher_notifications',JSON.stringify(ns));renderView()})};
navItems.push(['Teacher Schedule','◷']);descriptions['Teacher Schedule']='View published daily schedules and approved temporary changes.';renderNav();
})();