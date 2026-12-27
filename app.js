let S = load();

function load(){
  try{ const raw = localStorage.getItem("pact_v3"); if(raw) return JSON.parse(raw); }catch(e){}
  return { budget:2000, cap:1500, autoUnder:1200, paused:false, requests:[], log:[], chat:[
    {who:"ai", text:"Hi Riya. Tell me what you need and I will buy it inside your permit. If something is above your limits, I ask your parent."}
  ]};
}
function save(){ try{ localStorage.setItem("pact_v3", JSON.stringify(S)); }catch(e){} }
function rupees(n){ return "₹" + Number(n).toLocaleString("en-IN"); }
function now(){ return new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}); }
function spent(){ return S.requests.filter(r=>r.status==="paid").reduce((a,r)=>a+r.price,0); }
function left(){ return S.budget - spent(); }

function show(name){
  ["home","permit","log"].forEach(n=>{
    document.getElementById("view-"+n).classList.toggle("hidden", n!==name);
    document.getElementById("tab-"+n).classList.toggle("on", n===name);
  });
  render();
}
function setAuto(v){ S.autoUnder = Math.max(0, Number(v)||0); save(); render(); }
function togglePause(){ S.paused = !S.paused; save(); render(); }
function addMsg(who, text){ S.chat.push({who, text}); if(S.chat.length>40) S.chat.shift(); }
function addLog(r){
  S.log.unshift(r.at+" · "+r.id+" · "+r.item+", "+rupees(r.price)+" at "+r.shop+" · "+r.status.toUpperCase()+" · "+r.reason);
  if(S.log.length>60) S.log.length=60;
}
function say(t){ document.getElementById("in").value = t; send(); }
function finish(){ save(); render(); }

function send(){
  const inp = document.getElementById("in");
  const t = inp.value.trim();
  if(!t) return;
  inp.value="";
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

function escapeHtml(s){ return String(s).replace(/[&<>]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])); }

function cardHTML(r){
  const tag = r.status==="paid" ? '<span class="tag paid">Paid</span>'
    : r.status==="waiting" ? '<span class="tag wait">Needs you</span>'
    : '<span class="tag no">Not paid</span>';
  return '<div class="card"><div class="row"><div><div class="item">'+r.item+'</div><div class="meta">'+rupees(r.price)+' at '+r.shop+' · '+r.id+'</div></div>'+tag+'</div><div class="why">'+escapeHtml(r.reason)+'</div>'
    + (r.status==="paid" ? '<div class="paidbox">'+rupees(r.price)+' paid to '+r.shop+'. This link is now closed.</div>' : '') + '</div>';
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

function render(){
  document.getElementById("left").textContent = rupees(left());
  document.getElementById("summary").textContent = "Spent " + rupees(spent()) + " of " + rupees(S.budget) + " in " + S.requests.filter(r=>r.status==="paid").length + " buys." + (S.paused ? " Permit is paused." : "");
  document.getElementById("pausebtn").textContent = S.paused ? "Resume permit" : "Pause permit";
  document.getElementById("auto").value = S.autoUnder;
  const w = S.requests.filter(r=>r.status==="waiting");
  document.getElementById("pending").innerHTML = w.map(r=>
    '<div class="card"><div class="row"><div><div class="item">'+r.item+', '+rupees(r.price)+'</div><div class="meta">'+r.shop+' · waiting for you</div></div><span class="tag wait">Needs you</span></div><div class="why">'+r.reason+'</div><div class="btns"><button class="btn" onclick="parentYes(\''+r.id+'\')">Approve once</button><button class="btn ghost" onclick="parentNo(\''+r.id+'\')">Reject</button></div></div>').join("");
  const last = S.requests[0];
  document.getElementById("last").innerHTML = last ? cardHTML(last) : "";
  document.getElementById("chat").innerHTML = S.chat.map(m=>'<div class="msg '+m.who+'">'+escapeHtml(m.text)+'</div>').join("");
  const chatBox = document.getElementById("chat");
  if(S.chat.length) chatBox.lastElementChild.scrollIntoView({block:"nearest"});
  document.getElementById("requests").innerHTML = S.requests.length ? S.requests.map(cardHTML).join("") : '<div class="card"><div class="meta">No requests yet.</div></div>';
  document.getElementById("log-body").innerHTML = S.log.length ? S.log.map(l=>'<div>'+escapeHtml(l)+'</div>').join("") : '<div>No decisions yet.</div>';
}

render();
