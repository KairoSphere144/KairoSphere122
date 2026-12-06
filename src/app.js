import { configured, supabase } from "./core/supabase.js";
import { modules } from "./modules/registry.js";
import { listRecords, createRecord, createOrganization, getOrganizations } from "./data/records.js";
import { validate } from "./domain/workflow.js";
import { dashboard } from "./modules/dashboard.js";
import { createSessionRequestGuard, runSessionMutation } from "./core/session-guard.js";
import { subscribeToProcurementEvents } from "./core/procurement-realtime.js";

const root=document.querySelector("#app");
const state={user:null,org:null,route:location.hash.slice(1)||"dashboard"};
const sessionGuard=createSessionRequestGuard();
let activeSessionTicket=sessionGuard.activate(null).ticket;
let procurementChannel=null;
function stopProcurementRealtime(){const previous=procurementChannel;procurementChannel=null;if(previous&&supabase)void supabase.removeChannel(previous);}
function connectProcurementRealtime(ticket,organizationId){
 stopProcurementRealtime();
 const userId=state.user?.id;
 const statusNode=document.querySelector("#realtime-status");
 if(!statusNode||!userId||!isCurrentSession(ticket,userId))return;
 statusNode.textContent="Connecting live updates…";
 procurementChannel=subscribeToProcurementEvents(supabase,organizationId,event=>{
  if(!isCurrentSession(ticket,userId)||state.org?.id!==organizationId)return;
  const label=event?.event==="approval.recorded"?"Approval recorded":"Purchase order status changed";
  const currentStatus=document.querySelector("#realtime-status");
  if(currentStatus)currentStatus.textContent="Live · "+label;
  void render(ticket);
 },(status,error)=>{
  if(!isCurrentSession(ticket,userId)||state.org?.id!==organizationId)return;
  const currentStatus=document.querySelector("#realtime-status");
  if(!currentStatus)return;
  currentStatus.textContent=status==="SUBSCRIBED"?"Live updates connected":status==="CHANNEL_ERROR"||status==="TIMED_OUT"?"Live updates unavailable":"Live updates "+String(status).toLowerCase();
  if(error)console.error("Procurement Realtime subscription error:",error.message||error);
 });
}
function isCurrentSession(ticket,userId=state.user?.id){return Boolean(userId)&&state.user?.id===userId&&sessionGuard.isCurrent(ticket);}
const el=(tag,attrs={},children=[])=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==="text")n.textContent=v;else if(k==="className")n.className=v;else if(k.startsWith("on"))n.addEventListener(k.slice(2).toLowerCase(),v);else if(v!=null)n.setAttribute(k,v);}for(const c of children)n.append(c instanceof Node?c:document.createTextNode(String(c)));return n;};
const msg=(node,text)=>{node.textContent=text;};
function authScreen(){
 root.replaceChildren();const card=el("section",{className:"auth-card"});
 card.append(el("div",{className:"brand large"},[el("span",{className:"brand-mark",text:"K"}),el("span",{text:"KairoSphere"})]),el("p",{className:"eyebrow",text:"INDUSTRIAL TRADE OPERATIONS"}),el("h1",{text:"The supply chain, in one workspace."}),el("p",{className:"muted",text:"Supplier intelligence, sourcing, procurement, receiving and inventory control."}));
 const form=el("form",{className:"auth-form"}),email=el("input",{type:"email",name:"email",placeholder:"Email",required:"required"}),pass=el("input",{type:"password",name:"password",placeholder:"Password",minlength:"8",required:"required"}),submit=el("button",{className:"primary",type:"submit",text:"Sign in"}),toggle=el("button",{className:"text-button",type:"button",text:"Create account"}),feedback=el("p",{className:"feedback"});
 let mode="signin";toggle.addEventListener("click",()=>{mode=mode==="signin"?"signup":"signin";submit.textContent=mode==="signup"?"Create account":"Sign in";toggle.textContent=mode==="signup"?"Back to sign in":"Create account";});
 form.append(email,pass,submit,toggle,feedback);form.addEventListener("submit",async e=>{e.preventDefault();submit.disabled=true;try{const c={email:email.value.trim(),password:pass.value};const r=mode==="signup"?await supabase.auth.signUp({...c,options:{emailRedirectTo:new URL(import.meta.env.BASE_URL,location.origin).href}}):await supabase.auth.signInWithPassword(c);if(r.error)throw r.error;if(mode==="signup"&&!r.data.session)msg(feedback,"Verify your email, then sign in.");}catch(err){msg(feedback,err.message);}finally{submit.disabled=false;}});
 card.append(form);root.append(el("div",{className:"auth-shell"},[card]));
}
function organizationScreen(ticket){
 root.replaceChildren();const card=el("section",{className:"auth-card"});card.append(el("div",{className:"brand large"},[el("span",{className:"brand-mark",text:"K"}),el("span",{text:"KairoSphere"})]),el("p",{className:"eyebrow",text:"WORKSPACE INITIALIZATION"}),el("h1",{text:"Create your organization"}),el("p",{className:"muted",text:"Operational records will be isolated inside this organization."}));
 const form=el("form",{className:"auth-form"}),name=el("input",{name:"name",placeholder:"Organization name",required:"required",maxlength:"140"}),submit=el("button",{className:"primary",type:"submit",text:"Create workspace"}),feedback=el("p",{className:"feedback"});form.append(name,submit,feedback);
 form.addEventListener("submit",async e=>{e.preventDefault();const userId=state.user?.id;if(!isCurrentSession(ticket,userId))return;submit.disabled=true;try{await runSessionMutation({operation:()=>createOrganization(supabase,name.value.trim(),userId),isCurrent:()=>isCurrentSession(ticket,userId),onSuccess:()=>{void loadWorkspace(ticket);},onError:err=>msg(feedback,err.message)});}finally{submit.disabled=false;}});card.append(form);root.append(el("div",{className:"auth-shell"},[card]));
}
function shell(){
 root.replaceChildren();const frame=el("div",{className:"frame"}),side=el("aside",{className:"sidebar"});
 side.append(el("a",{className:"brand",href:"#dashboard"},[el("span",{className:"brand-mark",text:"K"}),el("span",{text:"KairoSphere"})]),el("p",{className:"side-label",text:"OPERATIONS"}));
 const nav=el("nav",{className:"nav"});for(const [key,item] of Object.entries(modules)){nav.append(el("a",{className:"nav-link"+(state.route===key?" active":""),href:"#"+key},[el("span",{className:"nav-icon",text:item.icon}),el("span",{text:item.label})]));}side.append(nav,el("div",{className:"side-foot"},[el("span",{text:state.org?.name||"Workspace"}),el("button",{className:"text-button",text:"Sign out",onClick:()=>supabase.auth.signOut()})]));
 const main=el("main",{className:"main"});main.append(el("header",{className:"topbar"},[el("strong",{text:modules[state.route]?.label||"Overview"}),el("span",{className:"realtime-status",id:"realtime-status","aria-live":"polite",text:"Live updates connecting…"}),el("span",{className:"user",text:state.user?.email||""})]),el("section",{className:"content",id:"content"}));frame.append(side,main);root.append(frame);
}
function field(spec){const label=el("label",{className:"field"});label.append(el("span",{text:spec.label+(spec.required?" *":"")}));let input;if(spec.type==="textarea")input=el("textarea",{name:spec.name,required:spec.required?"required":null,rows:"3"});else if(spec.type==="select"){input=el("select",{name:spec.name});for(const x of spec.options)input.append(el("option",{value:x,text:x.replaceAll("_"," ")}));}else input=el("input",{name:spec.name,type:spec.type||"text",required:spec.required?"required":null,min:spec.min,max:spec.max,maxlength:spec.maxLength,step:spec.step});label.append(input);return label;}
async function moduleView(key,ticket){
 const item=modules[key];
 if(!item)throw new Error("Unknown workspace module.");
 const panel=el("div",{className:"panel"});
 if(key==="dashboard"){panel.innerHTML=await dashboard(supabase,state.org.id);return panel;}
 panel.append(el("div",{className:"section-head"},[el("div",{},[el("p",{className:"eyebrow",text:"WORKFLOW REGISTER"}),el("h1",{text:item.label}),el("p",{className:"muted",text:item.description})])]));
 const layout=el("div",{className:"module-layout"});
 const records=el("div",{className:"records"});
 if(!item.readOnly){
  const form=el("form",{className:"record-form"});
  const feedback=el("p",{className:"feedback"});
  for(const spec of item.fields)form.append(field(spec));
  const submit=el("button",{className:"primary",type:"submit",text:"Create record"});
  form.append(submit,feedback);
  form.addEventListener("submit",async e=>{
   e.preventDefault();
   const userId=state.user?.id;
   const organizationId=state.org?.id;
   if(!organizationId||!isCurrentSession(ticket,userId))return;
   submit.disabled=true;
   try{
    const raw=Object.fromEntries(new FormData(form));
    const values=validate(key,raw);
    await runSessionMutation({
     operation:()=>createRecord(supabase,item.table,organizationId,userId,values),
     isCurrent:()=>isCurrentSession(ticket,userId)&&state.org?.id===organizationId,
     onSuccess:()=>{form.reset();msg(feedback,"Record created.");void render(ticket);},
     onError:err=>msg(feedback,err.message)
    });
   }finally{submit.disabled=false;}
  });
  layout.append(records,el("aside",{className:"form-panel"},[el("p",{className:"eyebrow",text:"NEW RECORD"}),el("h2",{text:"Add "+item.label.toLowerCase()}),form]));
 }else{
  layout.append(records,el("aside",{className:"form-panel"},[el("p",{className:"eyebrow",text:"LEDGER CONTROL"}),el("h2",{text:"Posting is controlled"}),el("p",{className:"muted",text:"Read-only movement history. Receipt posting, issues and adjustments are not yet automated; stock balances are derived only from movements already recorded. Direct stock edits are disabled."})]));
 }
 try{
  const rows=await listRecords(supabase,item.table,state.org.id,item.orderBy);
  if(!rows.length)records.append(el("p",{className:"empty",text:"No records yet."}));
  else{
   const table=el("table"),thead=el("tr");
   for(const c of item.columns)thead.append(el("th",{text:c[1]}));
   table.append(el("thead",{},[thead]));
   const body=el("tbody");
   for(const row of rows){
    const tr=el("tr");
    for(const c of item.columns)tr.append(el("td",{text:typeof row[c[0]]==="boolean"?(row[c[0]]?"Yes":"No"):row[c[0]]??"—"}));
    body.append(tr);
   }
   table.append(body);records.append(el("div",{className:"table-scroll"},[table]));
  }
 }catch(err){records.append(el("p",{className:"notice error",text:err.message}));}
 return panel.append(layout),panel;
}
async function render(ticket=activeSessionTicket){const target=document.querySelector("#content");if(!target||!isCurrentSession(ticket))return;target.replaceChildren(el("p",{className:"muted",text:"Loading…"}));try{const panel=await moduleView(state.route,ticket);if(!isCurrentSession(ticket)||target!==document.querySelector("#content"))return;target.replaceChildren(panel);}catch(err){if(isCurrentSession(ticket))target.replaceChildren(el("p",{className:"notice error",text:err.message}));}}
async function loadWorkspace(ticket){const orgs=await getOrganizations(supabase);if(!isCurrentSession(ticket))return;state.org=orgs[0]||null;if(!state.org){stopProcurementRealtime();organizationScreen(ticket);return;}shell();connectProcurementRealtime(ticket,state.org.id);await render(ticket);}
async function start(user){stopProcurementRealtime();const {ticket}=sessionGuard.activate(user?.id??null);activeSessionTicket=ticket;state.user=user;state.org=null;root.replaceChildren();if(!user){authScreen();return;}root.append(el("p",{className:"muted",text:"Loading workspace…"}));try{await loadWorkspace(ticket);}catch(err){if(isCurrentSession(ticket,user.id))root.replaceChildren(el("p",{className:"notice error",text:err.message}));}}
window.addEventListener("hashchange",()=>{state.route=location.hash.slice(1)||"dashboard";if(state.user&&state.org){shell();void render(activeSessionTicket);}});
async function boot(){if(!configured){root.textContent="Supabase configuration is required.";return;}const {data:{session}}=await supabase.auth.getSession();await start(session?.user||null);supabase.auth.onAuthStateChange((_event,session)=>queueMicrotask(()=>void start(session?.user||null)));}
void boot();
