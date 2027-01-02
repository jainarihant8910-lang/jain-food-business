/* CBS visual website builder extension.
   Adds a responsive visual canvas and direct canvas-based element selection/reordering
   while keeping the authenticated CMS draft/publish pipeline as the source of truth. */
(function(){
  "use strict";
  const DKEY="cbs_website_cms_draft_v1", PKEY="cbs_website_cms_v1";
  const esc=value=>String(value==null?"":value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeColor=value=>/^#[0-9a-f]{6}$/i.test(String(value||""))?value:"#ffffff";
  const read=()=>{try{const value=JSON.parse(localStorage.getItem(DKEY)||localStorage.getItem(PKEY)||"null");return Array.isArray(value)?value:[]}catch(e){return []}};
  const field=id=>document.getElementById(id)?.value??"";
  const fromEditor=id=>({
    id,
    name:field("cmsName")||field("cmsBrandName")||id,
    page:field("cmsPage")||"home",
    eyebrow:field("cmsEyebrow"),
    title:field("cmsTitle")||field("cmsBrandName"),
    body:field("cmsBody")||field("cmsTagline"),
    button:field("cmsButton"),
    background:field("cmsBackground"),
    textColor:field("cmsTextColor"),
    align:field("cmsAlign"),
    padding:field("cmsPadding"),
    titleSize:field("cmsTitleSize"),
    imageUrl:field("cmsImage")
  });
  let viewport="desktop",dragIndex=null;
  function selectedId(){
    const cards=[...document.querySelectorAll("[data-cms-drag]")];
    const active=cards.find(card=>(card.getAttribute("style")||"").includes("#57849a"));
    return active?.dataset.cmsDrag||cards[0]?.dataset.cmsDrag||"home";
  }
  function render(){
    const host=document.getElementById("cbsVisualBuilder");if(!host)return;
    const items=read().sort((a,b)=>Number(a.order||0)-Number(b.order||0));
    const id=selectedId(),section=items.find(x=>x.id===id)||fromEditor(id);
    const elements=Array.isArray(section.elements)?section.elements:[];
    const deviceWidth={desktop:"100%",tablet:"768px",mobile:"390px"}[viewport];
    const image=/^https:\/\//i.test(section.imageUrl||"") ? "background-image:url(&quot;"+esc(section.imageUrl)+"&quot;);" : "";
    const elementHtml=elements.map((e,i)=>{
      const width=Math.max(10,Math.min(100,Number(e.width)||100));
      let inner="";
      if(e.type==="heading")inner="<strong>"+esc(e.text||"Heading")+"</strong>";
      else if(e.type==="paragraph")inner="<span>"+esc(e.text||"Text block")+"</span>";
      else if(e.type==="image")inner=/^https:\/\//i.test(e.imageUrl||"")?"<img src='"+esc(e.imageUrl)+"' alt='"+esc(e.alt||"")+"' loading='lazy'>":"<span>Image placeholder</span>";
      else if(e.type==="button")inner="<span class='vb-button'>"+esc(e.text||"Button")+"</span>";
      else if(e.type==="divider")inner="<hr>";
      else if(e.type==="spacer")inner="<span class='vb-spacer'>Spacer · "+Math.max(0,Math.min(600,Number(e.height)||28))+" px</span>";
      return "<div class='vb-element' draggable='true' data-vb-element='"+i+"' style='width:"+width+"%;text-align:"+(e.align==="center"?"center":"left")+"'><span class='vb-handle'>⠿</span>"+inner+"<small>"+(i+1)+" · "+esc(e.type||"element")+" · "+width+"%</small></div>";
    }).join("");
    host.innerHTML="<div class='vb-top'><div><h2>Visual page canvas</h2><p>Preview the selected section, select content directly, and drag blocks to reorder them.</p></div><div class='vb-devices' role='group' aria-label='Preview size'>"+
      ["desktop","tablet","mobile"].map(x=>"<button type='button' data-vb-device='"+x+"' class='"+(viewport===x?"active":"")+"'>"+({desktop:"Desktop",tablet:"Tablet",mobile:"Mobile"}[x])+"</button>").join("")+
      "</div></div><div class='vb-stage'><div class='vb-page' style='width:"+deviceWidth+";max-width:100%;background:"+safeColor(section.background)+";"+image+"background-size:cover;background-position:center;color:"+safeColor(section.textColor||"#172b38")+";padding:"+Math.max(0,Math.min(220,Number(section.padding)||60))+"px 6%;text-align:"+(section.align==="center"?"center":"left")+"'>"+
      "<div class='vb-section-label'>"+esc(section.name||section.page||"Selected section")+"</div>"+
      (section.eyebrow?"<p class='vb-eyebrow'>"+esc(section.eyebrow)+"</p>":"")+
      (section.title?"<h2 style='font-size:clamp(22px,"+Math.max(20,Math.min(96,Number(section.titleSize)||42))+"px,6vw)'>"+esc(section.title)+"</h2>":"<h2 class='vb-empty'>Your section heading</h2>")+
      (section.body?"<p class='vb-copy'>"+esc(section.body)+"</p>":"")+
      (section.button?"<span class='vb-button'>"+esc(section.button)+"</span>":"")+
      "<div class='vb-elements'>"+(elementHtml||"<div class='vb-empty-elements'>No individual elements yet. Use “Add element” in Section settings.</div>")+"</div>"+
      "</div></div><div class='vb-foot'><span>Draft canvas · changes are not public until published</span><button type='button' class='secondary' id='vbRefresh'>Refresh canvas</button></div>";
    host.querySelectorAll("[data-vb-device]").forEach(button=>button.addEventListener("click",()=>{viewport=button.dataset.vbDevice;render()}));
    host.querySelector("#vbRefresh")?.addEventListener("click",render);
    host.querySelectorAll("[data-vb-element]").forEach(card=>{
      card.addEventListener("click",()=>{
        const select=document.getElementById("cmsElementSelect");if(!select)return;
        select.value=card.dataset.vbElement;select.dispatchEvent(new Event("change",{bubbles:true}));
      });
      card.addEventListener("dragstart",event=>{dragIndex=Number(card.dataset.vbElement);event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",String(dragIndex));card.classList.add("dragging")});
      card.addEventListener("dragover",event=>{event.preventDefault();card.classList.add("drop-target")});
      card.addEventListener("dragleave",()=>card.classList.remove("drop-target"));
      card.addEventListener("dragend",()=>{dragIndex=null;host.querySelectorAll(".vb-element").forEach(x=>x.classList.remove("dragging","drop-target"))});
      card.addEventListener("drop",event=>{
        event.preventDefault();
        const from=Number.isInteger(dragIndex)?dragIndex:Number(event.dataTransfer.getData("text/plain"));
        const to=Number(card.dataset.vbElement),all=read(),target=all.find(x=>x.id===selectedId());
        if(!target||!Array.isArray(target.elements)||from===to||from<0||to<0||from>=target.elements.length||to>=target.elements.length)return;
        const moved=target.elements.splice(from,1)[0];target.elements.splice(to,0,moved);
        localStorage.setItem(DKEY,JSON.stringify(all));
        if(typeof window.renderView==="function")window.renderView();
        setTimeout(()=>{
          const picker=document.querySelector("[data-cms-element-pick='"+to+"']");
          picker?.click();
        },0);
      });
    });
  }
  const previousPage=window.cbsModulePage;
  if(typeof previousPage==="function"){
    window.cbsModulePage=function(name){
      const html=previousPage(name);
      return name==="Website Editor"?html+"<section id='cbsVisualBuilder' class='panel vb-panel' aria-label='Visual page builder'></section>":html;
    };
  }
  const previousBind=window.cbsBind;
  if(typeof previousBind==="function"){
    window.cbsBind=function(){
      previousBind();
      if(window.current!=="Website Editor"&&document.getElementById("pageCrumb")?.textContent!=="Website Editor")return;
      render();
      ["cmsApply","cmsElementAdd","cmsElementDelete","cmsElementUp","cmsElementDown","cmsSave","cmsPublish"].forEach(id=>{
        document.getElementById(id)?.addEventListener("click",()=>setTimeout(render,0));
      });
      document.querySelectorAll("[data-cms-select]").forEach(button=>button.addEventListener("click",()=>setTimeout(render,0)));
    };
  }
  /* The earlier shell still routed Website Editor to its static demo markup.
     Route this one protected module through the authenticated CMS page and binder. */
  const priorRender=window.renderView;
  if(typeof priorRender==="function"){
    window.renderView=function(){
      if(window.current==="Website Editor" || document.getElementById("pageCrumb")?.textContent==="Website Editor"){
        const target=document.getElementById("view");
        if(target&&typeof window.cbsModulePage==="function"){
          target.innerHTML=window.cbsModulePage("Website Editor");
          if(typeof window.cbsBind==="function")window.cbsBind();
          return;
        }
      }
      return priorRender();
    };
  }
  const style=document.createElement("style");
  style.textContent=`
    .vb-panel{margin-top:16px;overflow:hidden}
    .vb-top{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
    .vb-top h2{margin:0 0 5px}.vb-top p{margin:0;color:#84908f;font-size:11px}
    .vb-devices{display:flex;gap:6px;padding:4px;background:#f1f4f1;border-radius:7px}
    .vb-devices button{border:0;background:transparent;color:#536a68;padding:8px 11px;border-radius:5px;cursor:pointer;font-size:11px}
    .vb-devices button.active{background:#234653;color:white}
    .vb-stage{margin-top:16px;padding:18px;background:#e9eeeb;border:1px solid #e0e7e1;border-radius:8px;overflow:auto}
    .vb-page{box-sizing:border-box;min-height:260px;margin:0 auto;border:1px solid #d8dfda;border-radius:4px;box-shadow:0 12px 32px #203a3214;background-size:cover;background-position:center;transition:width .2s}
    .vb-section-label{font-size:9px;text-transform:uppercase;letter-spacing:1px;color:#71837c;margin-bottom:16px}
    .vb-eyebrow{font-size:10px;letter-spacing:1.4px;text-transform:uppercase;opacity:.75}
    .vb-page h2{line-height:1.1;margin:12px 0;font-family:Georgia,serif}
    .vb-copy{max-width:680px;line-height:1.7;font-size:13px}
    .vb-button{display:inline-block;margin:10px 0;padding:10px 15px;background:#b68a4c;color:white;border-radius:4px;font-size:11px}
    .vb-elements{display:grid;gap:10px;margin-top:18px}
    .vb-element{position:relative;box-sizing:border-box;padding:12px 12px 9px;border:1px dashed #82988f;background:#ffffffa8;color:#263d3c;min-height:38px;cursor:grab;overflow-wrap:anywhere}
    .vb-element:hover{border:1px solid #376d68;background:#fff}
    .vb-element.dragging{opacity:.45}.vb-element.drop-target{outline:2px solid #b68a4c}
    .vb-element img{display:block;max-width:100%;max-height:260px;object-fit:contain;margin:0 auto}
    .vb-element small{display:block;margin-top:7px;font-size:9px;color:#7b8983}
    .vb-handle{position:absolute;top:3px;right:7px;color:#71837c;font-size:14px}
    .vb-element hr{border:0;border-top:1px solid #9ca9a2}
    .vb-spacer{color:#87958e;font-size:10px}
    .vb-empty,.vb-empty-elements{color:#85938c;font-weight:400}.vb-empty-elements{padding:14px;border:1px dashed #b7c2bb;font-size:11px}
    .vb-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;color:#84908f;font-size:10px;flex-wrap:wrap}
    @media(max-width:700px){.vb-stage{padding:8px}.vb-page{padding-left:18px!important;padding-right:18px!important}}
  `;
  document.head.append(style);
})();