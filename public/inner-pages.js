const toggle=document.querySelector('.nav-toggle'),nav=document.querySelector('.site-nav');
if(nav){
 const links=[
  ["Home","../index.html"],["Our School","about.html"],["Academics","academics.html"],["Syllabus","syllabus.html"],
  ["Campus & Facilities","facilities.html"],["School Life","activities.html"],["Our Teachers","staff.html"],
  ["Gallery","gallery.html"],["Notices","notices.html"],["Examination Schedule","competition-schedule.html"],
  ["Mandatory Disclosure","disclosure.html"],["Admissions","admissions.html"],["Online Enquiry","enquiry.html"],
  ["Contact","contact.html"],["Staff Login","../management/index.html"]
 ];
 const current=location.pathname.split("/").pop();
 nav.replaceChildren(...links.map(([label,href])=>{const a=document.createElement("a");a.href=href;a.textContent=label;if(href===current)a.setAttribute("aria-current","page");if(label==="Staff Login")a.className="nav-cta";return a}));
}toggle?.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'×':'☰'});nav?.addEventListener('click',e=>{if(!e.target.closest('a'))return;nav.classList.remove('open');toggle?.setAttribute('aria-expanded','false');if(toggle)toggle.textContent='☰'});document.querySelectorAll('form[data-endpoint]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const button=form.querySelector('button[type=submit]'),status=form.querySelector('[role=status]');button.disabled=true;button.textContent='Sending…';status.textContent='';try{const payload=Object.fromEntries(new FormData(form));const res=await fetch(form.dataset.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await res.json();if(!res.ok)throw new Error(data.error||'Submission could not be completed.');status.textContent='Thank you. Your submission has been received.';form.reset()}catch(err){status.textContent=err.message+' Please contact the school office.'}finally{button.disabled=false;button.textContent=form.dataset.endpoint.includes('applications')?'Submit application':'Send enquiry'}}));