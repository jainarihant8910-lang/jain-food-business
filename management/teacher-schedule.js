(function(){
const esc=v=>String(v==null?'':v).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
const read=k=>{try{const x=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(x)?x:[]}catch(e){return []}};
let teacher=localStorage.getItem('cbs_teacher_portal_demo_teacher')||'Demo Teacher A';
function page(){
const people=[...new Set([...read('cbs_exam_assignments').map(x=>x.teacher),...read('cbs_timetable_v1').map(x=>x.teacher),...read('cbs_substitutions').flatMap(x=>[x.teacher,x.substitute]),'Demo Teacher A','Demo Teacher B','Demo Teacher C'])].filter(Boolean);
if(!people.includes(teacher))teacher=people[0]||'Demo Teacher A';
const changes=read('cbs_substitutions').filter(x=>x.substitute&&['Approved','Published'].includes(x.status));const rows=[];
read('cbs_timetable_v1').filter(x=>x.status==='Published'&&x.teacher===teacher).forEach(x=>{const ch=changes.find(y=>y.className===x.className&&y.subject===x.subject&&String(y.period).toLowerCase()===String(x.period).toLowerCase()&&y.teacher===teacher);rows.push({...x,assignment:ch?'Covered by '+ch.substitute:'Regular period',temporary:!!ch})});
changes.filter(x=>x.substitute===teacher).forEach(x=>rows.push({day:x.day||'',date:x.date||'',period:x.period,startTime:x.startTime||'',endTime:x.endTime||'',className:x.className,subject:x.subject,room:x.room||'',assignment:'Approved substitute duty',temporary:true}));
const order=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];rows.sort((a,b)=>order.indexOf(a.day)-order.indexOf(b.day)||String(a.period).localeCompare(String(b.period),undefined,{numeric:true}));
let options=people.map(x=>'<option '+(x===teacher?'selected':'')+'>'+esc(x)+'</option>').join('');
let body=rows.map(x=>'<tr><td>'+esc(x.day||x.date||'—')+'</td><td>'+esc(x.period)+'</td><td>'+esc(x.startTime)+'–'+esc(x.endTime)+'</td><td>'+esc(x.className)+'</td><td>'+esc(x.subject)+'</td><td>'+esc(x.room||'—')+'</td><td>'+esc(x.assignment)+'</td></tr>').join('');
return '<div class="notice"><b>Teacher schedule preview.</b> Identity selection is simulated. Only published periods and approved/published substitute records are shown.</div><div class="panel" style="margin-top:16px"><div class="panel-head"><div><h2>My period-wise schedule</h2><p>Regular periods and temporary approved changes.</p></div></div><div class="field"><label>Demo teacher</label><select id="tspTeacher">'+options+'</select></div><div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Day / Date</th><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Room</th><th>Assignment</th></tr></thead><tbody>'+(body||'<tr><td colspan="7">No published schedule entries or approved substitute duties for this teacher.</td></tr>')+'</tbody></table></div></div>'
}
const oldPage=cbsModulePage;cbsModulePage=function(n){return n==='Teacher Schedule'?page():oldPage(n)};
const oldBind=cbsBind;cbsBind=function(){oldBind();if(current==='Teacher Schedule')document.getElementById('tspTeacher')?.addEventListener('change',e=>{teacher=e.target.value;localStorage.setItem('cbs_teacher_portal_demo_teacher',teacher);renderView()})};
navItems.push(['Teacher Schedule','◷']);descriptions['Teacher Schedule']='View published period-wise teaching schedules and approved temporary duties.';renderNav();
})();