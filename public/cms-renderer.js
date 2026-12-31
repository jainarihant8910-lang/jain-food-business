/* Public CBS homepage renderer for approved, published CMS content. */
(function(){
  const targets={
    home:{root:".hero",eyebrow:".eyebrow-line",title:".hero-content h1",body:".hero-copy",button:".hero-actions .button"},
    about:{root:".intro",eyebrow:".intro-copy .eyebrow",title:".intro-copy h2",body:".intro-lead",button:".intro-foot a"},
    academics:{root:".pillars",eyebrow:".section-heading .eyebrow",title:".section-heading h2",body:".section-heading>p",button:null},
    life:{root:".gallery-section",eyebrow:".gallery-top .eyebrow",title:".gallery-top h2",body:".gallery-note",button:".gallery-top a"},
    notices:{root:".notice-band",eyebrow:".notice-title .eyebrow",title:".notice-title h2",body:".notice-title>p:not(.eyebrow)",button:".notice-title>a"},
    admissions:{root:".admissions",eyebrow:".admission-copy .eyebrow",title:".admission-copy h2",body:".admission-copy>p:not(.eyebrow)",button:".admission-copy>.button"}
  };
  const safeUrl=value=>{
    const v=String(value||"").trim();
    if(/^https:\/\//i.test(v)||/^\/(?!\/)/.test(v)||/^#[a-zA-Z0-9_-]+$/.test(v))return v;
    return "";
  };
  const pageSlug=location.pathname.replace(/\/$/,"").split("/").pop().replace(/\.html$/,"");
  const pageName=!pageSlug||pageSlug==="index"?"home":pageSlug;
  function apply(item){
    let map=targets[item.id];
    if(item.id&&item.id.startsWith("page-")&&item.page===pageName)map={root:".page-hero",eyebrow:".hero-inner .eyebrow",title:".hero-inner h1",body:".hero-inner>p",button:null};
    if(!map||((item.page||"home")!==pageName))return;
    const root=document.querySelector(map.root);if(!root)return;
    root.hidden=item.visible===false;
    const set=(selector,value)=>{if(!selector||value==null||String(value)==="")return;const el=document.querySelector(selector);if(el)el.textContent=String(value)};
    set(map.eyebrow,item.eyebrow);set(map.title,item.title);set(map.body,item.body);
    const button=map.button?document.querySelector(map.button):null;
    if(button&&item.button){button.textContent=item.button;const href=safeUrl(item.buttonUrl);if(href)button.setAttribute("href",href)}
    if(item.background&&/^#[0-9a-f]{6}$/i.test(item.background))root.style.backgroundColor=item.background;
    if(item.textColor&&/^#[0-9a-f]{6}$/i.test(item.textColor))root.style.color=item.textColor;
    if(item.titleSize){const heading=root.querySelector(map.title);if(heading)heading.style.fontSize=Math.max(20,Math.min(96,Number(item.titleSize)))+"px"}
    if(item.buttonColor&&/^#[0-9a-f]{6}$/i.test(item.buttonColor)){const action=map.button?document.querySelector(map.button):null;if(action){action.style.backgroundColor=item.buttonColor;action.style.borderColor=item.buttonColor}}
    if(item.padding!==null&&item.padding!==undefined&&item.padding!==""&&Number.isFinite(Number(item.padding)))root.style.paddingBlock=Math.max(0,Math.min(220,Number(item.padding)))+"px";
    if(item.imageUrl&&/^https:\/\//i.test(item.imageUrl)){
      root.style.backgroundImage="linear-gradient(#102b4622,#102b4622),url("+JSON.stringify(item.imageUrl)+")";
      root.style.backgroundSize="cover";root.style.backgroundPosition="center";
    }
    if(item.align==="center")root.style.textAlign="center";
    else if(item.align==="left")root.style.textAlign="left";
    if(item.width){const content=root.querySelector(".hero-content,.intro-copy,.section-heading,.gallery-top,.notice-title,.admission-copy");if(content)content.style.maxWidth=Math.max(280,Math.min(1400,Number(item.width)||900))+"px"}
  }
  function addCustom(item){
    if(!item.custom||item.visible===false||item.page!==pageName||document.querySelector("[data-cbs-custom-id='"+String(item.id).replace(/[^a-zA-Z0-9_-]/g,"")+"']"))return;
    const section=document.createElement("section");section.className="cbs-managed-section";section.dataset.cbsCustomId=String(item.id).replace(/[^a-zA-Z0-9_-]/g,"");
    section.style.cssText="padding:"+Math.max(0,Math.min(220,Number(item.padding)||70))+"px 6%;background:"+( /^#[0-9a-f]{6}$/i.test(item.background||"")?item.background:"#ffffff")+";text-align:"+(item.align==="center"?"center":"left");
    if(item.imageUrl&&/^https:\/\//i.test(item.imageUrl)){section.style.backgroundImage="linear-gradient(#102b4633,#102b4633),url("+JSON.stringify(item.imageUrl)+")";section.style.backgroundSize="cover";section.style.backgroundPosition="center"}
    const inner=document.createElement("div");inner.style.maxWidth=Math.max(280,Math.min(1400,Number(item.width)||900))+"px";inner.style.margin=item.align==="center"?"0 auto":"0";
    if(item.eyebrow){const eyebrow=document.createElement("p");eyebrow.className="eyebrow";eyebrow.textContent=item.eyebrow;inner.append(eyebrow)}
    if(item.title){const title=document.createElement("h2");title.textContent=item.title;inner.append(title)}
    if(item.body){const body=document.createElement("p");body.textContent=item.body;inner.append(body)}
    const href=safeUrl(item.buttonUrl);
    if(item.button&&href){const link=document.createElement("a");link.className="button";link.href=href;link.textContent=item.button;if(item.buttonColor&&/^#[0-9a-f]{6}$/i.test(item.buttonColor))link.style.backgroundColor=item.buttonColor;if(item.textColor&&/^#[0-9a-f]{6}$/i.test(item.textColor))link.style.color=item.textColor;inner.append(link)}
    if(item.textColor&&/^#[0-9a-f]{6}$/i.test(item.textColor))inner.style.color=item.textColor;
    if(item.titleSize){const heading=inner.querySelector("h2");if(heading)heading.style.fontSize=Math.max(20,Math.min(96,Number(item.titleSize)))+"px"}
    section.append(inner);const main=document.querySelector("main");const footer=document.querySelector(".site-footer");if(main)main.insertBefore(section,footer&&footer.parentElement===main?footer:null);
  }
  async function load(){
    try{
      const response=await fetch("/api/cms",{headers:{Accept:"application/json"},cache:"no-store"});
      if(!response.ok)return;
      const data=await response.json();
      if(Array.isArray(data.content)){data.content.forEach(apply);data.content.forEach(addCustom)}
    }catch(error){/* Public site remains available if CMS is temporarily offline. */}
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load,{once:true});else load();
})();