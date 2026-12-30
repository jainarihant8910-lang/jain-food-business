/* CBS Website CMS — visual settings, local draft history and preview publishing. */
(function(){
 const PKEY="cbs_website_cms_v1",DKEY="cbs_website_cms_draft_v1",VKEY="cbs_website_cms_versions_v1";
 const base=[
 {id:"home",name:"Homepage hero",visible:true,order:0,eyebrow:"LEARN · GROW · LEAD",title:"Building confident minds. Shaping brighter futures.",body:"A learning community where curiosity is encouraged, character is nurtured and every student is supported to grow.",button:"Explore admissions",buttonUrl:"#admissions",background:"#173b53",align:"left",padding:80,width:690,imageUrl:""},
 {id:"about",name:"About CBS",visible:true,order:1,eyebrow:"WELCOME TO CBS",title:"A place to discover what you can become.",body:"At CBS Public School, learning goes beyond the classroom. We aim to create an environment where students develop strong foundations, independent thinking, confidence and respect for others.",button:"Explore our approach",buttonUrl:"#academics",background:"#ffffff",align:"left",padding:100,width:900,imageUrl:""},
 {id:"academics",name:"Academics",visible:true,order:2,eyebrow:"LEARNING THAT LASTS",title:"Strong foundations. Endless possibilities.",body:"Structured academics, meaningful activities and opportunities to learn through experience help students build skills for a changing world.",button:"Begin your journey",buttonUrl:"#admissions",background:"#102d45",align:"left",padding:90,width:900,imageUrl:""},
 {id:"life",name:"School life",visible:true,order:3,eyebrow:"LIFE AT CBS",title:"Every day is an opportunity to learn something new.",body:"School life is shaped by the people, experiences and moments that help students find their strengths.",button:"",buttonUrl:"",background:"#f7f8f8",align:"left",padding:100,width:900,imageUrl:""},
 {id:"notices",name:"Notices",visible:true,order:4,eyebrow:"KEEP INFORMED",title:"Notices & announcements",body:"Official announcements and school updates.",button:"",buttonUrl:"",background:"#173b53",align:"left",padding:85,width:900,imageUrl:""},
 {id:"admissions",name:"Admissions",visible:true,order:5,eyebrow:"ADMISSIONS",title:"Take the first step towards a bright future.",body:"Share your details with the school office. The admissions team can guide you through the next steps.",button:"Submit enquiry",buttonUrl:"#admissions",background:"#f6f7f6",align:"left",padding:95,width:900,imageUrl:""},
 {id:"apply-online",name:"Online application",visible:true,order:6,eyebrow:"ONLINE APPLICATION",title:"Apply for admission",body:"Submit the applicant's details and note which documents are ready for the school office.",button:"Submit demo application",buttonUrl:"#apply-online",background:"#ffffff",align:"left",padding:80,width:900,imageUrl:""}
 ];
 const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const read=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}};
 const safeUrl=v=>{v=String(v||"").trim();return /^(https?:\/\/|#[a-zA-Z0-9_-]+|\/)/.test(v)?v:""};
 const get=()=>{const x=read(DKEY)||read(PKEY);if(!Array.isArray(x))return base.map(o=>({...o}));const by=new Map(x.map(o=>[o.id,o]));return base.map(o=>({...o,...(by.get(o.id)||{})})).concat(x.filter(o=>!base.some(b=>b.id===o.id)))};
 const sorted=()=>get().sort((a,b)=>Number(a.order)-Number(b.order));
 let selected="home",undo=[],redo=[];
 const snap=()=>JSON.stringify(sorted());
 const remember=()=>{undo.push(snap());if(undo.length>30)undo.shift();redo=[]};
 const num=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number(v)||lo));
 function form(s){return "<div class='form-grid'>"+
 field("Section name","cmsName",s.name)+field("Eyebrow / small heading","cmsEyebrow",s.eyebrow)+
 "<div class='field full'><label>Main heading</label><textarea id='cmsTitle' rows='2'>"+esc(s.title)+"</textarea></div>"+
 "<div class='field full'><label>Supporting text</label><textarea id='cmsBody' rows='4'>"+esc(s.body)+"</textarea></div>"+
 field("Button label","cmsButton",s.button)+field("Button destination (e.g. #admissions)","cmsButtonUrl",s.buttonUrl||"")+
 "<div class='field'><label>Background colour</label><input id='cmsBackground' type='color' value='"+(/^#[0-9a-f]{6}$/i.test(s.background)?s.background:"#ffffff")+"'></div>"+
 "<div class='field'><label>Text alignment</label><select id='cmsAlign'><option value='left' "+(s.align==="left"?"selected":"")+">Left</option><option value='center' "+(s.align==="center"?"selected":"")+">Centre</option></select></div>"+
 numberField("Vertical padding (px)","cmsPadding",s.padding||80,0,220)+numberField("Content max width (px)","cmsWidth",s.width||900,280,1400)+
 "<div class='field full'><label>Background image URL (optional, HTTPS only)</label><input id='cmsImage' type='url' placeholder='https://…' value='"+esc(s.imageUrl||"")+"'></div>"+
 "<div class='field'><label>Visibility</label><select id='cmsVisible'><option value='true' "+(s.visible?"selected":"")+">Visible</option><option value='false' "+(!s.visible?"selected":"")+">Hidden</option></select></div>"+
 "</div>"}
 function field(label,id,value){return "<div class='field full'><label>"+label+"</label><input id='"+id+"' value='"+esc(value||"")+"'></div>"}
 function numberField(label,id,value,min,max){return "<div class='field'><label>"+label+"</label><input id='"+id+"' type='number' min='"+min+"' max='"+max+"' value='"+num(value,min,max)+"'></div>"}
 function page(){
  const list=sorted(),s=list.find(x=>x.id===selected)||list[0];selected=s.id;
  const items=list.map((x,i)=>"<div class='module-card' style='margin:8px 0;border-color:"+(x.id===selected?"#57849a":"var(--line)")+"'><div style='display:flex;align-items:center;justify-content:space-between;gap:8px'><button class='link-btn' data-cms-select='"+esc(x.id)+"'>"+String(i+1).padStart(2,"0")+" · "+esc(x.name)+"</button><span class='pill "+(x.visible?"":"amber")+"'>"+(x.visible?"Visible":"Hidden")+"</span></div><div class='toolbar'><button class='secondary' data-cms-up='"+esc(x.id)+"' "+(i===0?"disabled":"")+">↑ Up</button><button class='secondary' data-cms-down='"+esc(x.id)+"' "+(i===list.length-1?"disabled":"")+">↓ Down</button>"+(x.custom?"<button class='secondary' data-cms-delete='"+esc(x.id)+"'>Delete</button>":"")+"</div></div>").join("");
  return "<div class='notice'><b>Visual website editor · prototype.</b> Edit content, links, background images, spacing and section width. Reorder sections and manage local draft versions. These controls affect this browser only.</div>"+
  "<div class='grid-two' style='margin-top:15px'><div class='panel'><div class='panel-head'><div><h2>Page structure</h2><p>Select a section to edit.</p></div><button class='primary' id='cmsAdd'>＋ Add section</button></div>"+items+"</div>"+
  "<div class='panel'><div class='panel-head'><div><h2>Section settings</h2><p>Content, links and layout.</p></div></div><div id='cmsEditor'>"+form(s)+"</div><div class='toolbar' style='margin-top:14px'><button class='primary' id='cmsApply'>Apply settings</button><button class='secondary' id='cmsPreview'>Preview</button></div><div class='editor-preview' id='cmsPreviewBox' style='margin-top:14px;background:"+esc(s.background)+";padding:"+num(s.padding||80,0,220)+"px;text-align:"+esc(s.align)+";background-image:"+(s.imageUrl?"linear-gradient(#102b4666,#102b4666),url("+esc(s.imageUrl)+")":"none")+";background-size:cover;background-position:center'><div class='eyebrow'>"+esc(s.eyebrow)+"</div><h2>"+esc(s.title)+"</h2><p>"+esc(s.body)+"</p><b>"+esc(s.button)+"</b></div></div></div>"+
  "<div class='panel' style='margin-top:15px'><div class='panel-head'><div><h2>Draft and publishing</h2><p>Local version history and preview publishing.</p></div><div class='toolbar'><button class='secondary' id='cmsUndo' "+(!undo.length?"disabled":"")+">↶ Undo</button><button class='secondary' id='cmsRedo' "+(!redo.length?"disabled":"")+">↷ Redo</button><button class='secondary' id='cmsSave'>Save draft</button><button class='primary' id='cmsPublish'>Publish preview</button><button class='secondary' id='cmsReset'>Discard draft</button></div></div><div class='notice'>Local browser storage is not secure multi-user publishing. A hosted production CMS needs authenticated server-side storage and permissions.</div><div id='cmsVersions' style='margin-top:12px'>"+versionsHtml()+"</div></div>";
 }
 function versionsHtml(){const v=read(VKEY)||[];if(!v.length)return "<p class='empty'>No published versions saved in this browser yet.</p>";return v.slice().reverse().slice(0,8).map((x,i)=>"<div class='activity-item'><div><b>"+esc(new Date(x.at).toLocaleString())+"</b><small>"+x.count+" sections · local snapshot</small></div><button class='secondary' data-cms-restore='"+(v.length-1-i)+"'>Restore</button></div>").join("")}
 function saveEditor(){
  const list=sorted(),s=list.find(x=>x.id===selected);if(!s)return false;
  remember();
  s.name=$("cmsName").value.trim()||s.name;s.eyebrow=$("cmsEyebrow").value;s.title=$("cmsTitle").value;s.body=$("cmsBody").value;s.button=$("cmsButton").value;s.buttonUrl=safeUrl($("cmsButtonUrl").value);s.background=$("cmsBackground").value;s.align=$("cmsAlign").value;s.visible=$("cmsVisible").value==="true";s.padding=num($("cmsPadding").value,0,220);s.width=num($("cmsWidth").value,280,1400);s.imageUrl=safeUrl($("cmsImage").value);
  localStorage.setItem(DKEY,JSON.stringify(list));return true;
 }
 function $(id){return document.getElementById(id)}
 const prevPage=cbsModulePage;cbsModulePage=function(n){return n==="Website Editor"?page():prevPage(n)};
 const prevBind=cbsBind;cbsBind=function(){prevBind();if(current!=="Website Editor")return;
  document.querySelectorAll("[data-cms-select]").forEach(b=>b.onclick=()=>{saveEditor();selected=b.dataset.cmsSelect;renderView()});
  document.querySelectorAll("[data-cms-up],[data-cms-down]").forEach(b=>b.onclick=()=>{saveEditor();const list=sorted(),i=list.findIndex(x=>x.id===(b.dataset.cmsUp||b.dataset.cmsDown)),j=i+(b.dataset.cmsUp?-1:1);if(i<0||j<0||j>=list.length)return;remember();const t=list[i].order;list[i].order=list[j].order;list[j].order=t;localStorage.setItem(DKEY,JSON.stringify(list));renderView()});
  document.querySelectorAll("[data-cms-delete]").forEach(b=>b.onclick=()=>{if(!confirm("Delete this custom section from the draft?"))return;remember();const list=sorted().filter(x=>x.id!==b.dataset.cmsDelete);localStorage.setItem(DKEY,JSON.stringify(list));selected=list[0]?.id||"home";renderView()});
  $("cmsApply")?.addEventListener("click",()=>{saveEditor();toast("Section settings applied to draft.");renderView()});
  $("cmsPreview")?.addEventListener("click",()=>{saveEditor();const s=sorted().find(x=>x.id===selected);const box=$("cmsPreviewBox");box.style.backgroundColor=s.background;box.style.backgroundImage=s.imageUrl?"linear-gradient(#102b4666,#102b4666),url("+s.imageUrl+")":"none";box.style.backgroundSize="cover";box.style.textAlign=s.align;box.style.padding=s.padding+"px";box.innerHTML="<div class='eyebrow'>"+esc(s.eyebrow)+"</div><h2>"+esc(s.title)+"</h2><p>"+esc(s.body)+"</p><b>"+esc(s.button)+"</b>";toast("Preview updated.")});
  $("cmsSave")?.addEventListener("click",()=>{saveEditor();toast("Draft saved locally.")});
  $("cmsPublish")?.addEventListener("click",()=>{saveEditor();const list=sorted(),v=read(VKEY)||[];v.push({at:new Date().toISOString(),count:list.length,data:list});localStorage.setItem(VKEY,JSON.stringify(v.slice(-20)));localStorage.setItem(PKEY,JSON.stringify(list));localStorage.removeItem(DKEY);toast("Published to this browser's public preview.");renderView()});
  $("cmsReset")?.addEventListener("click",()=>{if(confirm("Discard the current local draft?")){localStorage.removeItem(DKEY);undo=[];redo=[];renderView();toast("Draft discarded.")}});
  $("cmsUndo")?.addEventListener("click",()=>{if(!undo.length)return;redo.push(snap());const previous=undo.pop();localStorage.setItem(DKEY,previous);renderView()});
  $("cmsRedo")?.addEventListener("click",()=>{if(!redo.length)return;undo.push(snap());localStorage.setItem(DKEY,redo.pop());renderView()});
  $("cmsAdd")?.addEventListener("click",()=>{saveEditor();remember();const list=sorted(),id="custom-"+Date.now();list.push({id,name:"New content section",visible:true,order:list.length,eyebrow:"CBS PUBLIC SCHOOL",title:"Add your heading",body:"Write your content here.",button:"",buttonUrl:"",background:"#ffffff",align:"left",padding:70,width:900,imageUrl:"",custom:true});localStorage.setItem(DKEY,JSON.stringify(list));selected=id;renderView()});
  document.querySelectorAll("[data-cms-restore]").forEach(b=>b.onclick=()=>{const v=read(VKEY)||[],item=v[Number(b.dataset.cmsRestore)];if(!item||!Array.isArray(item.data))return;if(!confirm("Restore this snapshot as a new draft?"))return;remember();localStorage.setItem(DKEY,JSON.stringify(item.data));renderView();toast("Version restored as a draft.")});
 };
})();