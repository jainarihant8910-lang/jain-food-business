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
    if(/^https:\/\//i.test(v)||/^\/(?!\/)/.test(v))return v;
    return "";
  };
  function apply(item){
    const map=targets[item.id];if(!map)return;
    const root=document.querySelector(map.root);if(!root)return;
    root.hidden=item.visible===false;
    const set=(selector,value)=>{if(!selector||value==null)return;const el=document.querySelector(selector);if(el)el.textContent=String(value)};
    set(map.eyebrow,item.eyebrow);set(map.title,item.title);set(map.body,item.body);
    const button=map.button?document.querySelector(map.button):null;
    if(button&&item.button){button.textContent=item.button;const href=safeUrl(item.buttonUrl);if(href)button.setAttribute("href",href)}
    if(item.background&&/^#[0-9a-f]{6}$/i.test(item.background))root.style.backgroundColor=item.background;
    if(Number.isFinite(Number(item.padding)))root.style.paddingBlock=Math.max(0,Math.min(220,Number(item.padding)))+"px";
    if(item.imageUrl&&/^https:\/\//i.test(item.imageUrl)){
      root.style.backgroundImage="linear-gradient(#102b4622,#102b4622),url("+JSON.stringify(item.imageUrl)+")";
      root.style.backgroundSize="cover";root.style.backgroundPosition="center";
    }
    if(item.align==="center")root.style.textAlign="center";
    else if(item.align==="left")root.style.textAlign="left";
    if(item.width){const content=root.querySelector(".hero-content,.intro-copy,.section-heading,.gallery-top,.notice-title,.admission-copy");if(content)content.style.maxWidth=Math.max(280,Math.min(1400,Number(item.width)||900))+"px"}
  }
  async function load(){
    try{
      const response=await fetch("/api/cms",{headers:{Accept:"application/json"},cache:"no-store"});
      if(!response.ok)return;
      const data=await response.json();
      if(Array.isArray(data.content))data.content.forEach(apply);
    }catch(error){/* Public site remains available if CMS is temporarily offline. */}
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load,{once:true});else load();
})();