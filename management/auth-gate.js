/* CBS staff sign-in gate. Supabase access tokens remain in sessionStorage only. */
(function(){
 const style=document.createElement("style");
 style.textContent=".app-shell{display:none!important}.cbs-auth-screen{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:20px;background:#eef2f5;font-family:inherit}.cbs-auth-card{width:min(440px,100%);background:#fff;border:1px solid #dce3e8;border-radius:18px;padding:28px;box-shadow:0 20px 60px #102b4620}.cbs-auth-card h1{margin:0 0 8px;color:#173b53;font-size:25px}.cbs-auth-card p{color:#607181;line-height:1.5}.cbs-auth-card label{display:block;margin:14px 0 6px;font-weight:600}.cbs-auth-card input{width:100%;padding:12px;border:1px solid #ccd6dd;border-radius:8px;font:inherit}.cbs-auth-card button{width:100%;margin-top:18px;padding:12px;border:0;border-radius:8px;background:#173b53;color:white;font-weight:700}.cbs-auth-error{color:#a32626!important;min-height:20px;font-size:13px}.cbs-auth-meta{font-size:12px;color:#71808c!important}";
 document.head.appendChild(style);
 const screen=document.createElement("section");screen.className="cbs-auth-screen";screen.innerHTML="<div class='cbs-auth-card'><div style='font-weight:800;letter-spacing:2px;color:#b1843e'>CBS PUBLIC SCHOOL</div><h1>Staff sign in</h1><p>Use the school-issued staff account. Public registration is disabled.</p><form id='cbsLoginForm'><label for='cbsEmail'>School email</label><input id='cbsEmail' type='email' autocomplete='username' required><label for='cbsPassword'>Password</label><input id='cbsPassword' type='password' autocomplete='current-password' required><button id='cbsLoginButton' type='submit'>Sign in securely</button></form><p class='cbs-auth-error' id='cbsAuthError' role='status'></p><p class='cbs-auth-meta' id='cbsAuthMeta'>Connecting to CBS backend…</p></div>";
 document.body.appendChild(screen);
 const $=id=>document.getElementById(id),meta=$("cbsAuthMeta"),error=$("cbsAuthError");
 let config=null,refreshTimer=null;
 const ACCESS_KEY="cbs_staff_access_token",REFRESH_KEY="cbs_staff_refresh_token";
 function clearSession(){sessionStorage.removeItem(ACCESS_KEY);sessionStorage.removeItem(REFRESH_KEY);window.CBSAuth=null;if(refreshTimer)clearTimeout(refreshTimer)}
 function scheduleRefresh(expiresIn){if(refreshTimer)clearTimeout(refreshTimer);const seconds=Number(expiresIn);if(!Number.isFinite(seconds)||seconds<120)return;refreshTimer=setTimeout(refreshSession,Math.max(60000,(seconds-300)*1000))}
 async function loadConfig(){try{const r=await fetch("/api/config",{cache:"no-store"});config=await r.json();if(!r.ok||!config.ready)throw new Error(config.message||"Backend configuration is pending.");meta.textContent="Secure sign-in service ready.";const token=sessionStorage.getItem(ACCESS_KEY);const refreshToken=sessionStorage.getItem(REFRESH_KEY);if(refreshToken)await refreshSession();else if(token)await verify(token)}catch(e){meta.textContent="Backend setup required: add the Supabase environment variables in Vercel.";error.textContent=e.message}}
 async function verify(token,expiresIn){try{const r=await fetch("/api/me",{headers:{Authorization:"Bearer "+token},cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Sign-in required.");window.CBSAuth={token,profile:d.staff,user:d.user,logout};scheduleRefresh(expiresIn);window.dispatchEvent(new Event("cbs:authenticated"));screen.remove();style.remove();document.querySelector(".app-shell").style.removeProperty("display");const name=document.querySelector(".side-bottom .profile b");const role=document.querySelector(".side-bottom .profile small");if(name)name.textContent=d.staff.full_name;if(role)role.textContent=d.staff.role.replace(/_/g," ");const rolePages={super_admin:["Overview","Students","Admissions & Enquiries","Teacher Portal","Exams & Results","Timetable","Substitution Desk","Attendance","Teacher Attendance","Staff Leave","Staff Management","Fees & Accounts","Website Editor"],principal:["Overview"],vice_principal:["Overview","Teacher Portal","Exams & Results","Timetable","Substitution Desk","Attendance","Teacher Attendance","Staff Leave"],timetable_admin_1:["Overview"],timetable_admin_2:["Overview"],teacher:["Teacher Portal"],office:["Overview","Students","Admissions & Enquiries","Exams & Results","Teacher Attendance","Substitution Desk","Staff Management"],admissions:["Overview","Admissions & Enquiries","Website Editor"],fee_counter:["Fees & Accounts"]};const allowedPages=rolePages[d.staff.role]??["Overview"];document.querySelectorAll("#navigation button").forEach(item=>{if(allowedPages&&!allowedPages.includes(item.dataset.page))item.remove()});const primaryAction=document.querySelector("#primaryAction");if(primaryAction&&!["super_admin","office"].includes(d.staff.role))primaryAction.style.display="none";if(d.staff.role==="teacher"||d.staff.role==="fee_counter"){const firstPage=d.staff.role==="teacher"?"Teacher Portal":"Fees & Accounts";document.querySelector("#navigation button[data-page=\""+firstPage+"\"]")?.click()}if(d.staff.role==="teacher"){const teacherNav=document.querySelector("#navigation");if(teacherNav){teacherNav.querySelectorAll("button").forEach(item=>{if(item.dataset.page!=="Teacher Portal")item.remove()})}const primary=document.querySelector("#primaryAction");if(primary)primary.style.display="none";const pageTitle=document.querySelector("#pageTitle");if(pageTitle)pageTitle.textContent="Teacher workspace";const pageDesc=document.querySelector("#pageDesc");if(pageDesc)pageDesc.textContent="Your assigned teaching work, timetable and leave requests."}const readiness=document.querySelector(".demo-tag");if(readiness)readiness.textContent="LIVE CORE · SOME MODULES IN DEMO";const bottom=document.querySelector(".side-bottom");if(bottom&&!document.getElementById("cbsLogout")){const b=document.createElement("button");b.id="cbsLogout";b.className="secondary";b.textContent="Sign out";b.style.marginTop="10px";b.onclick=logout;bottom.appendChild(b)}}catch(e){clearSession();error.textContent=e.message;return false}}
 async function refreshSession(){
  const refreshToken=sessionStorage.getItem(REFRESH_KEY);
  if(!config?.ready||!refreshToken)return false;
  try{
   const r=await fetch(config.supabaseUrl.replace(/\/$/,"")+"/auth/v1/token?grant_type=refresh_token",{
    method:"POST",
    headers:{apikey:config.supabaseAnonKey,"Content-Type":"application/json"},
    body:JSON.stringify({refresh_token:refreshToken})
   });
   const d=await r.json();
   if(!r.ok||!d.access_token||!d.refresh_token){
    clearSession();
    if(!screen.isConnected)location.reload();
    else error.textContent=d.msg||d.message||"Your session expired. Sign in again.";
    return false;
   }
   sessionStorage.setItem(ACCESS_KEY,d.access_token);
   sessionStorage.setItem(REFRESH_KEY,d.refresh_token);
   const ok=await verify(d.access_token,d.expires_in);
   if(!ok&&!screen.isConnected)location.reload();
   return ok;
  }catch(e){
   if(refreshTimer)clearTimeout(refreshTimer);
   refreshTimer=setTimeout(refreshSession,30000);
   return false;
  }
 }
 async function logout(){
  const token=sessionStorage.getItem(ACCESS_KEY);
  try{
   if(config?.ready&&token)await fetch(config.supabaseUrl.replace(/\/$/,"")+"/auth/v1/logout",{
    method:"POST",
    headers:{apikey:config.supabaseAnonKey,Authorization:"Bearer "+token}
   });
  }catch(e){}
  clearSession();
  location.reload();
 }
 $("cbsLoginForm").addEventListener("submit",async e=>{e.preventDefault();if(!config?.ready){error.textContent="Backend is not configured yet.";return}const button=$("cbsLoginButton");button.disabled=true;button.textContent="Signing in…";error.textContent="";try{const r=await fetch(config.supabaseUrl.replace(/\/$/,"")+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:config.supabaseAnonKey,"Content-Type":"application/json"},body:JSON.stringify({email:$("cbsEmail").value.trim(),password:$("cbsPassword").value})});const d=await r.json();if(!r.ok||!d.access_token)throw new Error(d.msg||d.message||"Email or password was not accepted.");sessionStorage.setItem(ACCESS_KEY,d.access_token);if(d.refresh_token)sessionStorage.setItem(REFRESH_KEY,d.refresh_token);const verified=await verify(d.access_token,d.expires_in);if(!verified||!window.CBSAuth)throw new Error("This account is not an active CBS staff profile. Contact the school administrator.")}catch(e){error.textContent=e.message;clearSession()}finally{button.disabled=false;button.textContent="Sign in securely"}});
 loadConfig();
})();