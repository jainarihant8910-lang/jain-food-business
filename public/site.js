async function cbsSubmit(form,endpoint,messageId,successLabel){
 const message=document.getElementById(messageId),button=form.querySelector("button[type='submit']");
 const data=Object.fromEntries(new FormData(form));
 data.website=form.querySelector("[name='website']")?.value||"";
 if(endpoint==="/api/applications")data.documents=[...form.querySelectorAll("input[name='documents']:checked")].map(x=>x.value);
 if(button){button.disabled=true;button.textContent="Submitting…"}
 message.textContent="";
 try{
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||"Submission failed. Please try again.");
  message.textContent=successLabel+(result.reference?" Reference: "+result.reference:"");
  form.reset();
 }catch(error){message.textContent=error.message+" Please contact the school office if this continues."}
 finally{if(button){button.disabled=false;button.textContent=endpoint==="/api/enquiries"?"Submit enquiry":"Submit application"}}
}
const menuButton=document.getElementById("menu"),siteNav=document.getElementById("nav");
menuButton?.addEventListener("click",()=>{const opened=siteNav?.classList.toggle("open")||false;menuButton.setAttribute("aria-expanded",String(opened));menuButton.setAttribute("aria-label",opened?"Close navigation":"Open navigation")});
siteNav?.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{siteNav.classList.remove("open");menuButton?.setAttribute("aria-expanded","false");menuButton?.setAttribute("aria-label","Open navigation")}));
document.getElementById("enquiryForm")?.addEventListener("submit",e=>{e.preventDefault();cbsSubmit(e.target,"/api/enquiries","formMessage","Your enquiry was submitted to the admissions system.")});
document.getElementById("applicationForm")?.addEventListener("submit",e=>{e.preventDefault();cbsSubmit(e.target,"/api/applications","applicationMessage","Your application was submitted to the admissions system.")});
(async function(){
 try{
  let data=null;
  try{const remote=await fetch("/api/cms",{cache:"no-store"});if(remote.ok){const payload=await remote.json();data=payload.content}}catch(e){}
  if(!Array.isArray(data))data=JSON.parse(localStorage.getItem("cbs_website_cms_v1")||"null");
  if(!Array.isArray(data))return;
  const main=document.querySelector("main");if(!main)return;
  const map={home:".hero",about:"#about",academics:"#academics",life:"#life",notices:"#notices",admissions:"#admissions","apply-online":"#apply-online"};
  const ordered=[];
  data.slice().sort((a,b)=>Number(a.order)-Number(b.order)).forEach(s=>{
   let el=map[s.id]?main.querySelector(map[s.id]):null;
   if(!el&&s.custom){el=document.createElement("section");el.className="section cms-custom";el.id=s.id;el.innerHTML="<div class='section-heading'><p class='kicker dark'></p><h2></h2><p></p><a class='text-link'></a></div>";}
   if(!el)return;
   el.hidden=s.visible===false;
   el.style.backgroundColor=s.background||"";
   el.style.textAlign=s.align==="center"?"center":"left";
   el.style.paddingTop=Math.max(0,Math.min(220,Number(s.padding)||0))+"px";
   el.style.paddingBottom=Math.max(0,Math.min(220,Number(s.padding)||0))+"px";
   if(s.width)el.style.setProperty("--cms-content-width",Math.max(280,Math.min(1400,Number(s.width)))+"px");
   if(s.imageUrl&&/^https:\/\//i.test(s.imageUrl)){el.style.backgroundImage="linear-gradient(#102b4622,#102b4622),url("+JSON.stringify(s.imageUrl)+")";el.style.backgroundSize="cover";el.style.backgroundPosition="center";}
   const eyebrow=el.querySelector(".kicker"),heading=el.querySelector("h1,h2"),body=el.querySelector(".hero-copy,.lead,.feature-copy>p:not(.kicker),.section-heading>p:not(.kicker),.admissions>div>p:not(.kicker)");
   if(eyebrow&&s.eyebrow!==undefined)eyebrow.textContent=s.eyebrow;
   if(heading&&s.title!==undefined)heading.textContent=s.title;
   if(body&&s.body!==undefined)body.textContent=s.body;
   if(s.button){
    let btn=el.querySelector(".hero-actions .gold,.feature-copy .gold,.admissions form button,.application-form button,.text-link");
    if(!btn&&s.custom)btn=el.querySelector(".text-link");
    if(btn){btn.textContent=s.button;const url=/^(https:\/\/|http:\/\/|#[a-zA-Z0-9_-]+|\/)/.test(s.buttonUrl||"")?s.buttonUrl:"";if(btn.tagName==="A"&&url)btn.href=url;}
   }
   if(s.custom){const k=el.querySelector(".kicker"),h=el.querySelector("h2"),p=el.querySelector(".section-heading>p:not(.kicker)");if(k)k.textContent=s.eyebrow||"";if(h)h.textContent=s.title||"";if(p)p.textContent=s.body||"";}
   ordered.push(el);
  });
  ordered.forEach(el=>main.appendChild(el));
 }catch(e){console.warn("CBS website CMS configuration could not be applied.",e)}
})();;;
