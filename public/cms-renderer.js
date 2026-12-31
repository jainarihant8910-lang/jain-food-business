/* Public CBS homepage renderer for approved, published CMS content. */
(function(){
  const targets={
    home:{root:".hero",eyebrow:".eyebrow-line",title:".hero-content h1",body:".hero-copy",button:".hero-actions .button"},
    ticker:{root:".ticker",eyebrow:null,title:null,body:null,button:null},
    about:{root:".intro",eyebrow:".intro-copy .eyebrow",title:".intro-copy h2",body:".intro-lead",button:".intro-foot a"},
    manifesto:{root:".manifesto",eyebrow:".manifesto-copy .eyebrow",title:".manifesto-copy h2",body:".manifesto-copy>p:not(.eyebrow)",button:".manifesto-copy>.button"},
    academics:{root:".pillars",eyebrow:".section-heading .eyebrow",title:".section-heading h2",body:".section-heading>p",button:null},
    campus:{root:".campus",eyebrow:".campus-content .eyebrow",title:".campus-content h2",body:".campus-content>p:not(.eyebrow)",button:null},
    life:{root:".gallery-section",eyebrow:".gallery-top .eyebrow",title:".gallery-top h2",body:".gallery-note",button:".gallery-top a"},
    leadership:{root:".leadership",eyebrow:".leadership-heading .eyebrow",title:".leadership-heading h2",body:".leadership-heading>p:not(.eyebrow)",button:null},
    notices:{root:".notice-band",eyebrow:".notice-title .eyebrow",title:".notice-title h2",body:".notice-title>p:not(.eyebrow)",button:".notice-title>a"},
    admissions:{root:".admissions",eyebrow:".admission-copy .eyebrow",title:".admission-copy h2",body:".admission-copy>p:not(.eyebrow)",button:".admission-copy>.button"}
  };
  const safeUrl=value=>{
    const v=String(value||"").trim();
    if(/^https:\/\//i.test(v)||/^\/(?!\/)/.test(v)||/^#[a-zA-Z0-9_-]+$/.test(v))return v;
    return "";
  };
  const pageSlug=location.pathname.replace(/\/$/,"").split("/").pop().replace(/\.html$/,"");
  const pageQuery=new URLSearchParams(location.search);
  const pageName=pageSlug==="content"?(pageQuery.get("slug")||"home"):(!pageSlug||pageSlug==="index"?"home":pageSlug);
  function applyGlobal(item){
    const brandName=String(item.brandName||"CBS Public School").slice(0,100);
    const brandLine=String(item.brandLine||"").slice(0,100);
    document.querySelectorAll(".brand-name").forEach(el=>{el.textContent=brandName;const small=document.createElement("small");small.textContent=brandLine;el.append(small)});
    document.querySelectorAll(".site-brand strong,.footer-grid>div:first-child h3").forEach(el=>el.textContent=brandName);
    const tagline=String(item.tagline||"").slice(0,240);
    document.querySelectorAll(".footer-main>p,.footer-grid>div:first-child p:last-child").forEach(el=>el.textContent=tagline);
    const phone=String(item.phone||"").trim(),digits=phone.replace(/\\D/g,"");
    if(digits.length>=10&&digits.length<=15)document.querySelectorAll('a[href^="tel:"]').forEach(el=>{el.href="tel:+"+digits;el.textContent=phone});
    const email=String(item.email||"").trim();
    if(/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))document.querySelectorAll('a[href^="mailto:"]').forEach(el=>{el.href="mailto:"+email;el.textContent=email});
    try{
      const links=JSON.parse(item.navLinks||"[]");
      if(Array.isArray(links)&&links.length<=30)document.querySelectorAll("#nav,.site-nav").forEach(nav=>{
        nav.replaceChildren();
        links.forEach(entry=>{
          if(!entry||typeof entry.label!=="string"||!entry.label.trim())return;
          const href=safeUrl(entry.href);if(!href)return;
          const a=document.createElement("a");a.href=href;a.textContent=entry.label.slice(0,80);
          if(entry.cta)a.className=nav.classList.contains("site-nav")?"nav-cta":"portal-link";
          nav.append(a);
        });
      });
    }catch(error){/* Invalid stored navigation never breaks the public site. */}
    if(item.footerLine)document.querySelectorAll(".footer-bottom span:first-child").forEach(el=>el.textContent=String(item.footerLine).slice(0,180));
  }
  function apply(item){
    if(item.id==="site-settings"){applyGlobal(item);return}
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
    renderElements(root,item.elements);
  }
  function renderElements(parent,elements){
    if(!Array.isArray(elements))return;
    Array.from(parent.children).filter(x=>x.classList.contains("cbs-cms-elements")).forEach(x=>x.remove());
    const valid=elements.filter(e=>e&&["heading","paragraph","image","button","divider","spacer"].includes(e.type));
    if(!valid.length)return;
    const holder=document.createElement("div");holder.className="cbs-cms-elements";
    valid.forEach(e=>{
      const item=document.createElement("div");item.className="cbs-cms-element";
      item.style.maxWidth=Math.max(10,Math.min(100,Number(e.width)||100))+"%";
      item.style.margin=e.align==="center"?"0 auto":"0";
      item.style.textAlign=e.align==="center"?"center":"left";
      if(e.type==="heading"&&e.text){const node=document.createElement("h3");node.textContent=String(e.text).slice(0,3000);item.append(node)}
      else if(e.type==="paragraph"&&e.text){const node=document.createElement("p");node.textContent=String(e.text).slice(0,3000);item.append(node)}
      else if(e.type==="image"&&/^https:\/\//i.test(e.imageUrl||"")){const node=document.createElement("img");node.src=e.imageUrl;node.alt=String(e.alt||"").slice(0,160);node.loading="lazy";node.decoding="async";node.style.maxWidth="100%";node.style.height="auto";item.append(node)}
      else if(e.type==="button"&&e.text){const href=safeUrl(e.url);if(!href)return;const node=document.createElement("a");node.className="button";node.href=href;node.textContent=String(e.text).slice(0,160);item.append(node)}
      else if(e.type==="divider"){const node=document.createElement("hr");item.append(node)}
      else if(e.type==="spacer"){item.style.height=Math.max(0,Math.min(600,Number(e.height)||28))+"px"}
      else return;
      holder.append(item);
    });
    if(holder.childElementCount)parent.append(holder);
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
    renderElements(inner,item.elements);
    section.append(inner);const main=document.querySelector("main");const footer=document.querySelector(".site-footer");if(main)main.insertBefore(section,footer&&footer.parentElement===main?footer:null);
  }
  function reorderManagedSections(items){
    const main=document.querySelector("main");
    if(!main)return;
    const ordered=(Array.isArray(items)?items:[]).slice().sort((a,b)=>Number(a.order||0)-Number(b.order||0));
    const nodes=[],seen=new Set();
    ordered.forEach(item=>{
      if(!item||item.visible===false||(item.page||"home")!==pageName)return;
      let node=null;
      if(item.custom){
        const id=String(item.id||"").replace(/[^a-zA-Z0-9_-]/g,"");
        if(id)node=main.querySelector("[data-cbs-custom-id='"+id+"']");
      }else if(item.id&&item.id.startsWith("page-")){
        node=main.querySelector(".page-hero");
      }else if(targets[item.id]){
        node=main.querySelector(targets[item.id].root);
      }
      if(node&&node.parentElement===main&&!seen.has(node)){nodes.push(node);seen.add(node)}
    });
    if(!nodes.length)return;
    const fragment=document.createDocumentFragment();
    nodes.forEach(node=>fragment.appendChild(node));
    main.insertBefore(fragment,main.firstChild);
  }
  async function load(){
    try{
      const response=await fetch("/api/cms",{headers:{Accept:"application/json"},cache:"no-store"});
      if(!response.ok)return;
      const data=await response.json();
      if(Array.isArray(data.content)){data.content.forEach(apply);data.content.forEach(addCustom);reorderManagedSections(data.content)}
    }catch(error){/* Public site remains available if CMS is temporarily offline. */}
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load,{once:true});else load();
})();