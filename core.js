let S = loadState();
let USER = loadUser();
function loadState(){
  try{ const raw = localStorage.getItem("pact_v4"); if(raw) return JSON.parse(raw); }catch(e){}
  return { budget:2000, cap:1500, autoUnder:1200, paused:false, requests:[], log:[], chat:[
    {who:"ai", text:"Hi Riya. Tell me what you need and I will buy it inside your permit. If something is above your limits, I ask your parent."}
  ]};
}
function loadUser(){
  try{ const raw = localStorage.getItem("pact_user"); if(raw) return JSON.parse(raw); }catch(e){}
  return null;
}
function save(){ try{ localStorage.setItem("pact_v4", JSON.stringify(S)); }catch(e){} }
function rupees(n){ return "₹" + Number(n).toLocaleString("en-IN"); }
function now(){ return new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}); }
function spent(){ return S.requests.filter(r=>r.status==="paid").reduce((a,r)=>a+r.price,0); }
function left(){ return S.budget - spent(); }
function addMsg(who, text){ S.chat.push({who, text}); if(S.chat.length>40) S.chat.shift(); }
function addLog(r){
  S.log.unshift(r.at+" · "+r.id+" · "+r.item+", "+rupees(r.price)+" at "+r.shop+" · "+r.status.toUpperCase()+" · "+r.reason);
  if(S.log.length>60) S.log.length=60;
}
function finish(){ save(); render(); }
function go(path){
  if(location.hash.slice(1) === path){ route(); }
  else location.hash = path;
}
function signIn(role){
  USER = { role };
  try{ localStorage.setItem("pact_user", JSON.stringify(USER)); }catch(e){}
  go("/app/assistant");
}
function signOut(){
  USER = null;
  try{ localStorage.removeItem("pact_user"); }catch(e){}
  go("/");
}
function route(){
  let path = location.hash.slice(1) || "/";
  if(path.startsWith("/app") && !USER){ location.hash = "/login"; return; }
  const view = path.startsWith("/app") ? "app" : (path==="/login" ? "login" : "landing");
  ["landing","login","app"].forEach(v=>{
    document.getElementById("view-"+v).classList.toggle("on", v===view);
  });
  if(view==="app"){
    const pane = path.split("/")[2] || "assistant";
    ["assistant","requests","permit","log"].forEach(p=>{
      document.getElementById("pane-"+p).classList.toggle("hidden", p!==pane);
      document.getElementById("nav-"+p).classList.toggle("on", p===pane);
      document.getElementById("mob-"+p).classList.toggle("on", p===pane);
    });
    const titles = { assistant:"Assistant", requests:"Requests", permit:"Permit", log:"Decision log" };
    document.getElementById("page-title").textContent = titles[pane] || "Assistant";
    document.getElementById("side-who").textContent = "Signed in as " + (USER.role==="parent" ? "Parent" : "Student");
    document.getElementById("top-badge").textContent = (USER.role==="parent" ? "Parent view · " : "Student view · ") + "Riya's permit";
    render();
  }
  window.scrollTo(0,0);
}
window.addEventListener("hashchange", route);
function setAuto(v){ S.autoUnder = Math.max(0, Number(v)||0); finish(); }
function togglePause(){ S.paused = !S.paused; finish(); }
function say(t){ document.getElementById("in").value = t; send(); }
function send(){
  const inp = document.getElementById("in");
  const t = inp.value.trim();
  if(!t) return;
  inp.value = "";
  addMsg("me", t);
  const low = t.toLowerCase();
  if(/^(approve|yes|ok|allow|paid?)\b/.test(low)){
    const w = S.requests.filter(x=>x.status==="waiting");
    if(!w.length){ addMsg("ai", "Nothing is waiting for a yes right now."); }
    else {
      const r = w[w.length-1];
      if(r.price > left()){ r.status="blocked"; r.reason="Parent said yes, but only "+rupees(left())+" is left. I did not pay."; addMsg("ai", r.reason); }
      else { r.status="paid"; r.reason="Parent approved once. Paid, link used and closed."; addMsg("ai", "Approved. I paid "+rupees(r.price)+" for "+r.item.toLowerCase()+" at "+r.shop+". You have "+rupees(left())+" left."); }
      addLog(r);
    }
    return finish();
  }
  if(/^(reject|no|nope|don'?t|block|deny)\b/.test(low)){
    const w = S.requests.filter(x=>x.status==="waiting");
    if(!w.length){ addMsg("ai", "Nothing is waiting for a no right now."); }
    else {
      const r = w[w.length-1];
      r.status="blocked"; r.reason="Parent said no."; addLog(r);
      addMsg("ai", "Understood. I will not buy the "+r.item.toLowerCase()+". Nothing was paid.");
    }
    return finish();
  }
  const c = findItem(low);
  if(!c){ addMsg("ai", "I can help with a study lamp, notebook set, kurta, headphones or a gaming mouse. What do you need?"); return finish(); }
  const r = decide(c);
  addMsg("ai", replyFor(r, c));
  finish();
}
function parentYes(id){
  const r = S.requests.find(x=>x.id===id);
  if(!r || r.status!=="waiting") return;
  if(r.price > left()){ r.status="blocked"; r.reason="Only "+rupees(left())+" is left. Approved, but not paid."; }
  else { r.status="paid"; r.reason="Parent approved once. Paid, link used and closed."; }
  addLog(r); addMsg("ai", "Your parent said yes. I paid "+rupees(r.price)+" for "+r.item.toLowerCase()+". You have "+rupees(left())+" left.");
  finish();
}
function parentNo(id){
  const r = S.requests.find(x=>x.id===id);
  if(!r || r.status!=="waiting") return;
  r.status="blocked"; r.reason="Parent said no."; addLog(r);
  addMsg("ai", "Your parent said no to the "+r.item.toLowerCase()+". Nothing was paid.");
  finish();
}
