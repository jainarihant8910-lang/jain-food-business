"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");

process.env.SUPABASE_URL="https://example.supabase.co";
process.env.SUPABASE_ANON_KEY="test-anon-key";

const teacherId="00000000-0000-4000-8000-000000000001";
const leaderId="00000000-0000-4000-8000-000000000002";
let activeRole="teacher";
const calls=[];
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json"}});

global.fetch=async(input,init={})=>{
 const url=String(input);
 calls.push({url,method:init.method||"GET",body:init.body?JSON.parse(init.body):undefined});
 if(url.includes("/auth/v1/user"))return json({id:activeRole==="teacher"?teacherId:leaderId});
 if(url.includes("/rest/v1/staff_profiles")&&url.includes("user_id=eq.")){
  return json([{user_id:activeRole==="teacher"?teacherId:leaderId,full_name:"Test User",role:activeRole,active:true}]);
 }
 if(url.includes("/rest/v1/staff_profiles")&&url.includes("active=eq.true")){
  return json([{user_id:teacherId,full_name:"Sample Teacher"},{user_id:leaderId,full_name:"Sample Leader"}]);
 }
 if(url.includes("/rest/v1/staff_leave_requests")){
  if(init.method==="POST")return json([{id:"leave-new",staff_user_id:teacherId,leave_type:"Casual Leave",date_from:"2027-02-01",date_to:"2027-02-02",reason:"Personal",status:"pending"}]);
  if(url.includes("select=id&limit=1"))return json([]);
  return json([{id:"leave-1",staff_user_id:teacherId,leave_type:"Casual Leave",date_from:"2027-02-01",date_to:"2027-02-02",reason:"Personal",status:"pending"}]);
 }
 if(url.includes("/rest/v1/audit_events"))return json([]);
 return json({message:"Unexpected request"},500);
};

const handler=require("../server-routes/staff-leave");
function response(){return {statusCode:200,headers:{},body:null,status(code){this.statusCode=code;return this},setHeader(name,value){this.headers[name]=value},end(value){this.body=JSON.parse(value);return this}}}
async function call(method="GET",body){
 const res=response();
 await handler({method,headers:{authorization:"Bearer test-token"},body},res);
 return res;
}

test("teacher leave history is scoped to the signed-in teacher",async()=>{
 activeRole="teacher";calls.length=0;
 const res=await call("GET");
 assert.equal(res.statusCode,200);
 assert.equal(res.body.items.length,1);
 const leaveQuery=calls.find(x=>x.url.includes("/rest/v1/staff_leave_requests"));
 assert.ok(leaveQuery.url.includes("staff_user_id=eq."+teacherId));
 assert.equal(calls.some(x=>x.url.includes("active=eq.true")),false);
});

for(const role of ["vice_principal","super_admin"]){
 test(role+" can load the staff leave approval queue with teacher names",async()=>{
  activeRole=role;calls.length=0;
  const res=await call("GET");
  assert.equal(res.statusCode,200);
  assert.equal(res.body.items[0].staff_name,"Sample Teacher");
  const leaveQuery=calls.find(x=>x.url.includes("/rest/v1/staff_leave_requests"));
  assert.ok(leaveQuery);
  assert.equal(leaveQuery.url.includes("staff_user_id=eq."),false);
  assert.ok(calls.some(x=>x.url.includes("/rest/v1/staff_profiles")&&x.url.includes("active=eq.true")));
 });
}

test("office cannot read staff leave reasons or approval queue",async()=>{
 activeRole="office";calls.length=0;
 const res=await call("GET");
 assert.equal(res.statusCode,403);
 assert.equal(calls.some(x=>x.url.includes("/rest/v1/staff_leave_requests")),false);
});

test("teacher can submit a leave request for their own account",async()=>{
 activeRole="teacher";calls.length=0;
 const res=await call("POST",{leave_type:"Casual Leave",date_from:"2027-02-01",date_to:"2027-02-02",reason:"Personal"});
 assert.equal(res.statusCode,201);
 assert.equal(res.body.item.id,"leave-new");
 const write=calls.find(x=>x.url.includes("/rest/v1/staff_leave_requests")&&x.method==="POST");
 assert.equal(write.body.staff_user_id,teacherId);
});

for(const role of ["vice_principal","super_admin"]){
 test(role+" cannot submit a leave request through the teacher-only endpoint",async()=>{
  activeRole=role;calls.length=0;
  const res=await call("POST",{leave_type:"Casual Leave",date_from:"2027-02-01",date_to:"2027-02-02",reason:"Personal"});
  assert.equal(res.statusCode,403);
  assert.equal(calls.some(x=>x.url.includes("/rest/v1/staff_leave_requests")),false);
 });
}

test("teachers cannot decide leave requests",async()=>{
 activeRole="teacher";calls.length=0;
 const res=await call("PATCH",{id:"leave-1",status:"approved"});
 assert.equal(res.statusCode,403);
 assert.equal(calls.some(x=>x.url.includes("/rest/v1/staff_leave_requests")),false);
});
