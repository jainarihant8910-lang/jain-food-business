(() => {
  const cfg = window.JFF_CONFIG || {};
  const db = cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase?.createClient
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
  const $ = (id) => document.getElementById(id);
  const money = (n) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(n)||0);
  const today = () => new Date().toISOString().slice(0,10);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const state = { user:null, role:null, customers:[], orders:[], payments:[], expenses:[], followups:[], reportFrom:"", reportTo:"" };
  const toast = (msg) => { const el=$("toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); };
  const setMessage = (id,msg,ok=false) => { const el=$(id); if(el){el.textContent=msg;el.classList.toggle("success",ok);} };
  const openDialog = (id) => $(id)?.showModal();
  const closeDialogs = () => document.querySelectorAll("dialog[open]").forEach(d=>d.close());
  const customerName = (id) => state.customers.find(c=>c.id===id)?.name || "Walk-in customer";
  const orderCode = (o) => o.order_number || "JT-"+String(o.id).slice(0,6).toUpperCase();
  const orderPaid = (id) => state.payments.filter(p=>p.order_id===id).reduce((sum,p)=>sum+(p.entry_type==="refund"?-Number(p.amount):Number(p.amount)),0);
  const orderDue = (o) => Math.max(0,Number(o.total_amount)-orderPaid(o.id));
  const orderStatus = (o) => { if(o.status==="Cancelled") return "Cancelled"; const due=orderDue(o); if(due<=0.009) return "Paid"; const latest=state.followups.filter(f=>f.order_id===o.id).sort((a,b)=>String(b.followup_date).localeCompare(String(a.followup_date))||String(b.created_at).localeCompare(String(a.created_at)))[0]; if(latest?.response==="refused") return "Refused"; if(latest?.response==="disputed") return "Disputed"; if(o.payment_due_date&&o.payment_due_date<today()) return "Overdue"; if(orderPaid(o.id)>0) return "Partial"; return "Unpaid"; };
  async function loadAll(){
    const tables=["customers","orders","payments","expenses","payment_followups"];
    const results=await Promise.all(tables.map(t=>db.from(t).select("*").order(t==="orders"?"order_date":t==="expenses"?"expense_date":t==="payments"?"paid_at":t==="payment_followups"?"followup_date":"created_at",{ascending:false})));
    const err=results.find(r=>r.error); if(err) throw err.error;
    [state.customers,state.orders,state.payments,state.expenses,state.followups]=results.map(r=>r.data||[]);
    render();
  }
  function render(){
    const sales=state.orders.filter(o=>o.status==="Delivered").reduce((s,o)=>s+Number(o.total_amount),0);
    const collected=state.payments.reduce((s,p)=>s+(p.entry_type==="refund"?-Number(p.amount):Number(p.amount)),0);
    const expenses=state.expenses.reduce((s,e)=>s+Number(e.amount),0);
    const dues=state.orders.filter(o=>o.status!=="Cancelled").reduce((s,o)=>s+orderDue(o),0);
    $("metric-sales").textContent=money(sales);$("metric-collected").textContent=money(collected);$("metric-dues").textContent=money(dues);$("metric-expenses").textContent=money(expenses);$("metric-profit").textContent=money(sales-expenses);$("metric-orders").textContent=state.orders.length;$("metric-recovery").textContent=state.followups.filter(f=>["refused","disputed","no_response"].includes(f.response)).length;
    fillSelects(); renderOrders();renderCustomers();renderPayments();renderExpenses();renderRecovery();renderReports();
  }
  function fillSelects(){
    const opts=state.customers.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}${c.phone?" · "+esc(c.phone):""}</option>`).join("");
    $("order-customer").innerHTML='<option value="">Walk-in / not saved</option>'+opts;
    const orderOpts=state.orders.filter(o=>o.status!=="Cancelled").map(o=>`<option value="${esc(o.id)}">${esc(orderCode(o))} · ${esc(customerName(o.customer_id))} · ${money(o.total_amount)}</option>`).join("");
    $("payment-order").innerHTML=orderOpts;$("expense-order").innerHTML='<option value="">General business expense</option>'+orderOpts;
  }
  function renderOrders(){
    const q=($("order-search").value||"").toLowerCase(),filter=$("order-filter").value;
    const rows=state.orders.filter(o=>(filter==="all"||o.status===filter)&&[orderCode(o),customerName(o.customer_id),o.description].join(" ").toLowerCase().includes(q));
    $("orders-table").innerHTML=rows.map(o=>`<tr><td><strong>${esc(orderCode(o))}</strong><br><small>${esc(o.description||"")}</small></td><td>${esc(customerName(o.customer_id))}</td><td>${esc(o.order_type)}</td><td>${esc(o.order_date)}</td><td>${money(o.total_amount)}</td><td>${money(orderPaid(o.id))}</td><td><strong>${money(orderDue(o))}</strong></td><td><span class="pill ${o.status.toLowerCase()}">${esc(o.status)}</span></td><td><button class="text-action" data-edit-order="${esc(o.id)}">Edit</button></td></tr>`).join("")||'<tr><td colspan="9" class="empty">No orders recorded yet.</td></tr>';
  }
  function renderCustomers(){
    const q=($("customer-search").value||"").toLowerCase();
    const rows=state.customers.filter(c=>(c.name+" "+(c.phone||"")).toLowerCase().includes(q));
    $("customers-table").innerHTML=rows.map(c=>{const orders=state.orders.filter(o=>o.customer_id===c.id),due=orders.reduce((s,o)=>s+orderDue(o),0),billed=orders.filter(o=>o.status!=="Cancelled").reduce((s,o)=>s+Number(o.total_amount),0);return `<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(c.phone||"—")}</td><td>${orders.length}</td><td>${money(billed)}</td><td>${money(due)}</td><td></td></tr>`;}).join("")||'<tr><td colspan="6" class="empty">No customers added yet.</td></tr>';
  }
  function renderPayments(){
    const filter=$("due-filter").value;
    const rows=state.orders.filter(o=>o.status!=="Cancelled").filter(o=>{const st=orderStatus(o);return filter==="all"||(filter==="due"&&orderDue(o)>0)||(filter==="refused"&&st==="Refused")||(filter==="disputed"&&st==="Disputed");});
    $("dues-table").innerHTML=rows.map(o=>`<tr><td><strong>${esc(orderCode(o))}</strong></td><td>${esc(customerName(o.customer_id))}</td><td>${money(o.total_amount)}</td><td>${money(orderPaid(o.id))}</td><td><strong>${money(orderDue(o))}</strong></td><td><span class="pill ${orderStatus(o).toLowerCase()}">${orderStatus(o)}</span></td><td><button class="text-action" data-record-payment="${esc(o.id)}">Add payment</button></td></tr>`).join("")||'<tr><td colspan="7" class="empty">No matching balances.</td></tr>';
    $("payments-table").innerHTML=state.payments.slice(0,100).map(p=>{const o=state.orders.find(x=>x.id===p.order_id);return `<tr><td>${esc(p.paid_at)}</td><td>${esc(o?orderCode(o):"—")}</td><td>${esc(p.entry_type)}</td><td>${esc(p.method)}</td><td>${money(p.amount)}</td><td>${esc(p.note||"")}</td></tr>`;}).join("")||'<tr><td colspan="6" class="empty">No payment entries yet.</td></tr>';
  }
  function renderExpenses(){
    const f=$("expense-filter").value;
    const rows=state.expenses.filter(e=>f==="all"||(f==="general"&&!e.order_id)||(f==="order"&&e.order_id));
    $("expenses-table").innerHTML=rows.map(e=>{const o=state.orders.find(x=>x.id===e.order_id);return `<tr><td>${esc(e.expense_date)}</td><td>${esc(e.category)}</td><td>${esc(e.description)}</td><td>${o?esc(orderCode(o)):"General"}</td><td>${esc(e.method)}</td><td><strong>${money(e.amount)}</strong></td></tr>`;}).join("")||'<tr><td colspan="6" class="empty">No expenses recorded yet.</td></tr>';
  }
  function renderRecovery(){
    const rows=state.orders.filter(o=>o.status!=="Cancelled"&&orderDue(o)>0);
    $("recovery-table").innerHTML=rows.map(o=>{const fs=state.followups.filter(f=>f.order_id===o.id).sort((a,b)=>b.followup_date.localeCompare(a.followup_date));const last=fs[0];return `<tr><td><strong>${esc(orderCode(o))}</strong></td><td>${esc(customerName(o.customer_id))}</td><td>${money(orderDue(o))}</td><td><span class="pill ${orderStatus(o).toLowerCase()}">${orderStatus(o)}</span></td><td>${esc(o.payment_due_date||"—")}</td><td>${last?esc(last.followup_date):"—"}</td><td><button class="text-action" data-followup="${esc(o.id)}">Follow up</button></td></tr>`;}).join("")||'<tr><td colspan="7" class="empty">No outstanding orders.</td></tr>';
    $("followups-table").innerHTML=state.followups.map(f=>{const o=state.orders.find(x=>x.id===f.order_id);return `<tr><td>${esc(f.followup_date)}</td><td>${esc(o?orderCode(o):"—")} · ${esc(customerName(o?.customer_id))}</td><td>${esc(f.response.replaceAll("_"," "))}</td><td>${esc(f.notes||"")}</td><td>${esc(f.next_followup_date||"—")}</td></tr>`;}).join("")||'<tr><td colspan="5" class="empty">No follow-ups recorded.</td></tr>';
  }
  function reportData(){
    const inRange=(d)=>{if(state.reportFrom&&d<state.reportFrom)return false;if(state.reportTo&&d>state.reportTo)return false;return true;};
    const orders=state.orders.filter(o=>o.status==="Delivered"&&inRange(o.order_date));
    const payments=state.payments.filter(p=>inRange(p.paid_at));
    const expenses=state.expenses.filter(e=>inRange(e.expense_date));
    const sales=orders.reduce((s,o)=>s+Number(o.total_amount),0),received=payments.reduce((s,p)=>s+(p.entry_type==="refund"?-Number(p.amount):Number(p.amount)),0),cost=expenses.reduce((s,e)=>s+Number(e.amount),0);
    return {orders,payments,expenses,sales,received,cost,profit:sales-cost};
  }
  function renderReports(){
    const r=reportData();$("report-summary").innerHTML=[["Completed sales",money(r.sales)],["Collections",money(r.received)],["Expenses",money(r.cost)],["Estimated operating profit",money(r.profit)],["Orders delivered",r.orders.length],["Expense entries",r.expenses.length]].map(([k,v])=>`<article class="report-card"><span>${k}</span><strong>${v}</strong></article>`).join("");
  }
  async function save(table,data,id){
    let result=id?await db.from(table).update(data).eq("id",id):await db.from(table).insert(data);
    if(result.error)throw result.error;
  }
  async function requireSession(){
    if(!db){$("login-message").textContent="Supabase is not configured. Check config.js.";return;}
    const {data:{session}}=await db.auth.getSession();
    if(session) await activate(session.user);
  }
  async function activate(user){
    state.user=user;
    const {data:member,error}=await db.from("finance_members").select("role,display_name").eq("user_id",user.id).maybeSingle();
    if(error||!member){await db.auth.signOut();$("login-message").textContent="This account is not authorised for Jain Tiffin Finance. Ask the owner to add your account.";return;}
    state.role=member.role;$("user-label").textContent=member.display_name||user.email;$("login-panel").hidden=true;$("app-panel").hidden=false;$("signout").hidden=false;
    try{await loadAll();}catch(e){toast("Could not load records: "+e.message);}
  }
  $("login-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);setMessage("login-message","Signing in…");const {data,error}=await db.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});if(error){setMessage("login-message",error.message);return;}await activate(data.user);});
  $("signout").addEventListener("click",async()=>{await db.auth.signOut();location.reload();});
  document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".tab-panel").forEach(x=>x.hidden=x.id!=="panel-"+b.dataset.tab);}));
  document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>{const d=$(b.dataset.open);d.querySelector("form")?.reset();d.querySelectorAll("input[type=date]").forEach(x=>{if(!x.value)x.value=today();});openDialog(d.id);}));
  document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDialogs));
  $("quick-order").addEventListener("click",()=>{ $("order-form").reset();$("order-form").elements.order_date.value=today();openDialog("order-dialog");});
  $("order-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),id=f.get("id");const data={customer_id:f.get("customer_id")||null,order_type:f.get("order_type"),order_date:f.get("order_date"),delivery_date:f.get("delivery_date")||null,status:f.get("status"),payment_due_date:f.get("payment_due_date")||null,description:f.get("description"),notes:f.get("notes"),total_amount:Number(f.get("total_amount")),created_by:state.user.id};try{await save("orders",data,id);closeDialogs();toast("Order saved");await loadAll();}catch(err){setMessage("order-message",err.message);}});
  $("customer-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await save("customers",{name:f.get("name"),phone:f.get("phone"),address:f.get("address"),notes:f.get("notes"),created_by:state.user.id});closeDialogs();toast("Customer saved");await loadAll();}catch(err){setMessage("customer-message",err.message);}});
  $("payment-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await save("payments",{order_id:f.get("order_id"),entry_type:f.get("entry_type"),amount:Number(f.get("amount")),method:f.get("method"),paid_at:f.get("paid_at"),reference:f.get("reference"),note:f.get("note"),created_by:state.user.id});closeDialogs();toast("Payment entry saved");await loadAll();}catch(err){setMessage("payment-message",err.message);}});
  $("expense-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await save("expenses",{category:f.get("category"),amount:Number(f.get("amount")),expense_date:f.get("expense_date"),method:f.get("method"),order_id:f.get("order_id")||null,description:f.get("description"),created_by:state.user.id});closeDialogs();toast("Expense saved");await loadAll();}catch(err){setMessage("expense-message",err.message);}});
  $("recovery-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await save("payment_followups",{order_id:f.get("order_id"),response:f.get("response"),followup_date:f.get("followup_date"),next_followup_date:f.get("next_followup_date")||null,notes:f.get("notes"),created_by:state.user.id});closeDialogs();toast("Follow-up saved");await loadAll();}catch(err){setMessage("recovery-message",err.message);}});
  $("orders-table").addEventListener("click",e=>{const b=e.target.closest("[data-edit-order]");if(!b)return;const o=state.orders.find(x=>x.id===b.dataset.editOrder);if(!o)return;const f=$("order-form");for(const [k,v] of Object.entries(o))if(f.elements[k])f.elements[k].value=v??"";$("order-dialog-title").textContent="Edit order";openDialog("order-dialog");});
  $("dues-table").addEventListener("click",e=>{const b=e.target.closest("[data-record-payment]");if(!b)return;$("payment-form").reset();$("payment-order").value=b.dataset.recordPayment;$("payment-form").elements.paid_at.value=today();openDialog("payment-dialog");});
  $("recovery-table").addEventListener("click",e=>{const b=e.target.closest("[data-followup]");if(!b)return;$("recovery-form").reset();$("recovery-form").elements.order_id.value=b.dataset.followup;$("recovery-form").elements.followup_date.value=today();openDialog("recovery-dialog");});
  $("order-search").addEventListener("input",renderOrders);$("order-filter").addEventListener("change",renderOrders);$("customer-search").addEventListener("input",renderCustomers);$("due-filter").addEventListener("change",renderPayments);$("expense-filter").addEventListener("change",renderExpenses);
  $("apply-report").addEventListener("click",()=>{state.reportFrom=$("report-from").value;state.reportTo=$("report-to").value;renderReports();});
  $("export-csv").addEventListener("click",()=>{const r=reportData(),lines=[["record_type","date","order","customer","description","amount","method"],...r.orders.map(o=>["sale",o.order_date,orderCode(o),customerName(o.customer_id),o.description,o.total_amount,""]),...r.payments.map(p=>[p.entry_type,p.paid_at,orderCode(state.orders.find(o=>o.id===p.order_id)||{}),"",p.note,p.amount,p.method]),...r.expenses.map(x=>["expense",x.expense_date,orderCode(state.orders.find(o=>o.id===x.order_id)||{}),"",x.description,x.amount,x.method])];const csv=lines.map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="jain-tiffin-finance-report.csv";a.click();URL.revokeObjectURL(a.href);});
  $("print-report").addEventListener("click",()=>window.print());
  document.querySelectorAll("input[type=date]").forEach(x=>{if(!x.value)x.value=today();});
  requireSession();
})();