(function(){
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="16" fill="#C9F2B2"/><circle cx="58" cy="32" r="10" fill="#252A78"/><path d="M22 32 l8 9 l14 -18" fill="none" stroke="#0E102E" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const l = document.createElement("link"); l.rel = "icon"; l.type = "image/svg+xml";
  l.href = "data:image/svg+xml," + encodeURIComponent(svg); document.head.appendChild(l);
})();
const ME_INFO = { parent: { name: "Ramesh", role: "Parent" }, student: { name: "Riya", role: "Student" } };
const NAV = {
  parent: [ { id:"home", label:"Home" }, { id:"approvals", label:"Approvals" }, { id:"permit", label:"Permit" }, { id:"log", label:"Log" } ],
  student: [ { id:"home", label:"Home" }, { id:"ask", label:"Ask" }, { id:"requests", label:"My requests" }, { id:"permit", label:"Permit" } ]
};
const MOB = { home:"Home", ask:"Ask", approvals:"Approvals", requests:"Requests", permit:"Permit", log:"Log" };
let view = "home", busy = false, filter = "all";
const el = id => document.getElementById(id);
function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;"); }
function show(id){ ["s-landing","s-login","s-onboarding","s-app"].forEach(s => el(s).classList.toggle("on", s === id)); window.scrollTo(0,0); }
function toast(m){ const t = el("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 2400); }
function copyText(t, node){ try { if(navigator.clipboard) navigator.clipboard.writeText(t); } catch(e){} if(node){ const o = node.textContent; node.textContent = "Copied"; setTimeout(() => { node.textContent = o; }, 1200); } toast("Copied " + t + " to clipboard."); }

const CODES = { parent: "1200", student: "4821" };
let pendingRole = null;
function openApp(){ if(ME){ enterApp(); } else { backToPick(); show("s-login"); } }
function goHome(){ show("s-landing"); window.scrollTo(0,0); }
function pickRole(r){
  pendingRole = r;
  el("auth-pick").classList.add("hide"); el("auth-code").classList.remove("hide");
  el("auth-title").textContent = "Hi " + ME_INFO[r].name + ", enter your code";
  el("auth-sub").textContent = "Showcase ID " + (r === "parent" ? "PACT-P-1200" : "PACT-S-4821") + ". Your 4-digit code is in the box below.";
  el("auth-err").textContent = ""; el("auth-input").value = "";
  setTimeout(() => { try { el("auth-input").focus(); } catch(e){} }, 60);
}
function backToPick(){ el("auth-pick").classList.remove("hide"); el("auth-code").classList.add("hide"); el("auth-err").textContent = ""; }
function verifyCode(){
  const v = el("auth-input").value.trim();
  if(v !== CODES[pendingRole]){ el("auth-err").textContent = "That code is not right. Try again."; return; }
  ME = pendingRole;
  try { localStorage.setItem("pact_me", ME); } catch(e){}
  apiBoot().then(() => {
    if(ME === "parent" && !S.requests.length && !S.log.length){ openWizard(); return; }
    enterApp();
  });
}
function signOut(){ ME = null; try { localStorage.removeItem("pact_me"); localStorage.removeItem("pact_view"); } catch(e){} backToPick(); show("s-landing"); }

let wShops = [];
function openWizard(){
  wShops = ["Amazon","Flipkart","Myntra","Stationery"];
  el("wbudget").value = S.permit.budget; el("wcap").value = S.permit.cap; el("wauto").value = S.permit.auto;
  wStep(1); wPreview(); show("s-onboarding");
}
function wStep(n){
  [1,2,3].forEach(i => { el("wstep" + i).classList.toggle("hide", i !== n); el("wbar" + i).classList.toggle("on", i <= n); });
}
function wPreview(){
  el("wbudget-l").textContent = fmt(Number(el("wbudget").value) || 0);
  el("wcap-l").textContent = fmt(Number(el("wcap").value) || 0);
  el("wauto-l").textContent = fmt(Number(el("wauto").value) || 0);
  el("wshops").innerHTML = SHOPS.map(s => '<button class="chip ' + (wShops.includes(s) ? "on" : "") + '" onclick="wToggle(\'' + s + '\')">' + s + '</button>').join("");
}
function wToggle(s){ wShops = wShops.includes(s) ? wShops.filter(x => x !== s) : wShops.concat(s); wPreview(); }
function wNext(n){
  if(n === 2 && (Number(el("wbudget").value) || 0) < 200){ toast("Set a budget of at least ₹200."); return; }
  if(n === 3){
    const c = Number(el("wcap").value) || 0, a = Number(el("wauto").value) || 0;
    if(c < 100){ toast("Set a cap of at least ₹100."); return; }
    if(a > c){ toast("The auto limit must be the same or lower than the cap."); return; }
  }
  wStep(n);
}
function createPermit(){
  if(!wShops.length){ toast("Pick at least one shop."); return; }
  const p = S.permit;
  p.budget = Number(el("wbudget").value) || 2000; p.cap = Number(el("wcap").value) || 1500;
  p.auto = Math.min(Number(el("wauto").value) || 1200, p.cap); p.shops = wShops.slice(); p.set = true;
  save(); toast("Permit created. Riya can start asking."); enterApp();
}

function enterApp(){
  const info = ME_INFO[ME];
  el("side-who").textContent = info.name + " · " + info.role;
  el("nav").innerHTML = NAV[ME].map(n => '<button class="navbtn" id="nav-' + n.id + '" onclick="setView(\'' + n.id + '\')">' + n.label + '<span class="dot" id="dot-' + n.id + '"></span></button>').join("");
  el("mobilebar").innerHTML = NAV[ME].map(n => '<button id="mob-' + n.id + '" onclick="setView(\'' + n.id + '\')">' + MOB[n.id] + '<span class="dot" id="dot-m-' + n.id + '"></span></button>').join("");
  show("s-app");
  let last = "home";
  try { last = localStorage.getItem("pact_view") || "home"; } catch(e){}
  if(!NAV[ME].find(n => n.id === last)) last = "home";
  setView(last);
}
function setView(v){
  view = v;
  try { localStorage.setItem("pact_view", v); } catch(e){}
  NAV[ME].forEach(n => {
    el("nav-" + n.id).classList.toggle("on", n.id === v);
    el("mob-" + n.id).classList.toggle("on", n.id === v);
  });
  el("page-title").textContent = MOB[v];
  render(); window.scrollTo(0,0);
}

function waiting(){ return S.requests.filter(r => r.status === "waiting"); }
function tagOf(st){
  if(st === "paid") return '<span class="tag paid">Paid</span>';
  if(st === "waiting") return '<span class="tag wait">' + (ME === "parent" ? "Needs your yes" : "Waiting for Ramesh") + '</span>';
  return '<span class="tag no">Not paid</span>';
}
function permitCard(hero){
  const p = S.permit, pct = Math.max(0, Math.min(100, Math.round(left() / p.budget * 100)));
  return '<div class="' + (hero ? "hero-card" : "permit-live") + '"><div class="row1"><div><div class="lab">' + esc(p.student) + "'s permit, this month</div><div class=\"amt num\">" + fmt(left()) + '</div><div class="of">left of ' + fmt(p.budget) + ' · spent ' + fmt(spent()) + '</div></div><div class="pill">' + (p.paused ? "Paused" : "Active") + '</div></div>'
    + '<div class="bar" style="margin-top:16px"><i style="width:' + pct + '%"></i></div>'
    + '<div class="meta"><span>Small buys under <b class="num">' + fmt(p.auto) + '</b></span><span>Cap per buy <b class="num">' + fmt(p.cap) + '</b></span><span>Shops <b>' + p.shops.length + ' allowed</b></span></div></div>';
}
function reqCard(r, actions){
  let h = '<div class="card req-card"><div class="row"><div><div class="item">' + esc(r.item) + '</div><div class="meta mono">' + r.id + ' · ' + fmt(r.price) + ' at ' + esc(r.shop) + ' · ' + r.at + '</div></div>' + tagOf(r.status) + '</div><div class="why">' + esc(r.reason) + '</div>';
  if(r.status === "paid" && r.link) h += '<div class="linkrow"><span class="meta">One-use link</span><code>' + r.link + '</code><button class="btn sm ghost" onclick="copyText(\'' + r.link + '\',this)">Copy</button><span class="meta">Used and closed</span></div>';
  if(r.status === "paid") h += '<div class="pay-row"><span class="meta">Paid via</span><button onclick="payWith(\'' + r.id + '\',\'razorpay\')">Razorpay</button><button onclick="payWith(\'' + r.id + '\',\'stripe\')">Stripe</button><button onclick="payWith(\'' + r.id + '\',\'wallet\')">UPI wallet</button><span class="meta">· demo until keys are added</span></div>';
  if(r.status === "waiting" && actions && ME === "parent") h += '<div class="btns"><button class="btn green" onclick="onApprove(\'' + r.id + '\')">Yes, allow once</button><button class="btn danger" onclick="onReject(\'' + r.id + '\')">No</button></div>';
  if(r.status === "waiting" && ME === "student") h += '<div class="meta" style="margin-top:8px">Ramesh will get one request. If he says yes, it is paid once.</div>';
  if(r.alt) h += '<div class="altbox"><b>Cheaper option:</b> ' + esc(r.alt) + '</div>';
  return h + '</div>';
}
async function onApprove(id){
  if(API){ await apiApprove(id, "yes"); toast("Paid. Riya can see it now."); render(); return; }
  const r = approve(id); if(!r) return; render();
}
async function onReject(id){
  if(API){ await apiApprove(id, "no"); toast("Said no. Nothing was paid."); render(); return; }
  const r = reject(id); if(!r) return; render();
}
async function payWith(id, provider){
  if(!API){ toast("This is the offline demo. Payments are simulated."); return; }
  const name = provider === "wallet" ? "UPI wallet" : provider;
  toast("Starting " + name + " payment...");
  try {
    const r = await fetch("/api/pay", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ request_id:id, provider }) });
    const j = await r.json();
    if(j && j.payment) toast(j.payment.mode === "live" ? "Payment started with " + name + "." : "Demo payment with " + name + " started. No real money moved.");
    else toast("Could not start the payment. Check the keys on the server.");
  } catch(e){ toast("Could not reach the payment server."); }
}
function setPaused(v){
  if(API){ apiPermit({ paused:v }).then(() => { toast(v ? "Permit paused. Nothing will be paid." : "Permit resumed."); render(); }); return; }
  S.permit.paused = v; save(); render();
}
function resumeFromBanner(){ setPaused(false); }
function savePermit(){
  const p = S.permit;
  const b = Number(el("p-budget").value) || 0, c = Number(el("p-cap").value) || 0, a = Number(el("p-auto").value) || 0;
  if(b < spent()){ toast("Budget must be at least " + fmt(spent()) + ", which is already spent."); render(); return; }
  if(c < 100){ toast("Set a cap of at least ₹100."); return; }
  p.budget = b; p.cap = c; p.auto = Math.min(a, c);
  if(API){ apiPermit({ budget:b, cap:c, auto_under:p.auto }).then(() => { toast("Rules saved."); render(); }); return; }
  save(); toast("Rules saved."); render();
}
function toggleShop(s){
  const p = S.permit;
  const next = p.shops.includes(s) ? p.shops.filter(x => x !== s) : p.shops.concat(s);
  if(!next.length){ toast("Keep at least one shop allowed."); return; }
  p.shops = next;
  if(API){ apiPermit({ shops:p.shops }).then(() => render()); return; }
  save(); render();
}

function render(){
  const w = waiting().length;
  const dot = el("dot-approvals"); if(dot){ dot.textContent = w; dot.classList.toggle("show", w > 0); }
  const mdot = el("dot-m-approvals"); if(mdot){ mdot.textContent = w; mdot.classList.toggle("show", w > 0); }
  el("pause-banner").classList.toggle("show", S.permit.paused);
  el("when").textContent = today() + ", " + clock();
  el("permit-chip").textContent = S.permit.id + (S.permit.paused ? " · paused" : " · active");
  if(view === "home") ME === "parent" ? renderParentHome() : renderStudentHome();
  else if(view === "ask") renderAsk();
  else if(view === "approvals") renderApprovals();
  else if(view === "requests") renderStudentRequests();
  else if(view === "permit") renderPermit();
  else if(view === "log") renderLog();
}
function greeting(){ const h = new Date().getHours(); return h < 12 ? "Good morning" : (h < 17 ? "Good afternoon" : "Good evening"); }

function renderParentHome(){
  const w = waiting();
  let h = '<div class="hello"><h2>' + greeting() + ', Ramesh.</h2><p>' + (w.length ? ('<b>' + w.length + ' request' + (w.length > 1 ? 's need' : ' needs') + ' your yes.</b> Riya is waiting.') : "Nothing needs your yes right now. Small buys are paid alone inside your rules.") + '</p></div>';
  h += permitCard(true);
  h += '<div class="home-grid"><div><h3 class="sh">Needs your yes</h3>';
  h += w.length ? w.map(r => reqCard(r, true)).join("") : '<div class="card empty"><b>All clear.</b><span>When Riya asks for something above ' + fmt(S.permit.auto) + ', it lands here.</span></div>';
  h += '</div><div><h3 class="sh">Latest decisions</h3>';
  const recent = S.log.slice(-4).reverse();
  h += recent.length ? '<div class="card ticker">' + recent.map(l => '<div class="tk" onclick="setView(\'log\')"><div><b>' + esc(l.item) + '</b><span class="meta">' + esc(l.shop || "") + ' · ' + (l.at || "") + '</span></div><div class="tk-r"><span class="num">' + fmt(l.price || 0) + '</span>' + tagOf(l.status) + '</div></div>').join("") + '</div>' : '<div class="card empty"><b>No decisions yet.</b><span>Ask Riya to try the assistant.</span></div>';
  h += '<div class="tipcard"><b>How to read this</b><p>Green means paid inside your rules. "Needs your yes" waits for you. "Not paid" shows the exact rule that stopped it.</p><button class="btn sm ghost" onclick="setView(\'log\')">Open full log</button></div>';
  h += '</div></div>';
  el("view").innerHTML = h;
}

function renderStudentHome(){
  const w = S.requests.filter(r => r.status === "waiting").length;
  let h = '<div class="hello"><h2>' + greeting() + ', Riya.</h2><p>' + (w ? ('<b>' + w + ' request' + (w > 1 ? 's are' : ' is') + ' with Ramesh.</b> You will see the answer here.') : "Ask for something you need. The assistant checks the rules and answers right away.") + '</p></div>';
  h += permitCard(true);
  h += '<div class="askbox"><label for="home-ask">What do you need?</label><div class="askrow"><input id="home-ask" type="text" autocomplete="off" placeholder="Try: study lamp, notebook set, headphones..." onkeydown="if(event.key===\'Enter\')homeAsk(this.value)"><button class="btn green" onclick="homeAsk(el(\'home-ask\').value)">Ask</button></div><div class="sugg">' + ["Study lamp","Notebook set","Kurta","Wireless headphones","Gaming mouse"].map(s => '<button class="chip" onclick="homeAsk(\'' + s + '\')">' + s + '</button>').join("") + '</div><div class="meta" style="margin-top:10px">Small buys under ' + fmt(S.permit.auto) + ' at an allowed shop are paid at once. Bigger ones go to Ramesh.</div></div>';
  h += '<h3 class="sh">Your recent asks</h3>';
  h += S.requests.length ? S.requests.slice(0, 3).map(r => reqCard(r, false)).join("") : '<div class="card empty"><b>Nothing yet.</b><span>Type what you need above. A study lamp is a good first try.</span></div>';
  el("view").innerHTML = h;
}
function homeAsk(t){ t = String(t || "").trim(); if(!t) return; setView("ask"); el("inp").value = t; sendMsg(); }

function renderAsk(){
  let h = '<div class="chat" id="chat">' + S.chat.map(m => '<div class="msg ' + m.who + '">' + esc(m.text) + '</div>').join("") + '</div>'
    + '<div class="sugg">' + ["Study lamp","Notebook set","Kurta","Wireless headphones","Gaming keyboard","Gaming mouse"].map(s => '<button class="chip" onclick="quick(\'' + s + '\')">' + s + '</button>').join("") + '</div>'
    + '<div class="composer"><input id="inp" type="text" placeholder="Ask for something you need" autocomplete="off" onkeydown="if(event.key===\'Enter\')sendMsg()"><button class="btn green" onclick="sendMsg()">Send</button></div>'
    + '<div class="note">The assistant never sees a card or bank details. It only asks PACT. Payments are simulated until a payment partner key is added.</div>';
  el("view").innerHTML = h;
  const c = el("chat"); c.scrollTop = c.scrollHeight;
}
function quick(t){ const i = el("inp"); if(!i){ setView("ask"); setTimeout(() => { el("inp").value = t; sendMsg(); }, 20); return; } i.value = t; sendMsg(); }
function sendMsg(){
  if(busy) return;
  const inp = el("inp"); const text = inp.value.trim(); if(!text) return;
  inp.value = ""; say("me", text); save(); renderAsk();
  const c = el("chat"); c.insertAdjacentHTML("beforeend", '<div class="msg ai typing" id="typing"><span class="dots"><i></i><i></i><i></i></span></div>');
  c.scrollTop = c.scrollHeight; busy = true;
  setTimeout(() => { busy = false; respond(text); }, 420);
}
async function respond(text){
  if(API){ const reply = await apiChat(text); say("ai", reply); save(); renderAsk(); return; }
  const c = findItem(text);
  if(!c){ say("ai", "I can help with a study lamp, notebook set, kurta, wireless headphones, gaming keyboard or gaming mouse. What do you need?"); save(); renderAsk(); return; }
  const r = submit(c);
  say("ai", r.reason + (r.status === "paid" ? " You have " + fmt(left()) + " left this month." : ""));
  save(); renderAsk();
}

function renderApprovals(){
  const w = waiting(), done = S.requests.filter(r => r.status !== "waiting").slice(0, 4);
  let h = '<div class="hello"><h2>' + (w.length ? w.length + ' request' + (w.length > 1 ? 's need' : ' needs') + ' your yes' : 'No requests need your yes') + '</h2><p>Say yes once and PACT pays that exact item at that exact price. Say no and nothing is paid. Both answers are saved with the reason.</p></div>';
  h += w.length ? w.map(r => reqCard(r, true)).join("") : '<div class="card empty"><b>Nothing is waiting.</b><span>Riya can ask the assistant for small things alone. Anything above ' + fmt(S.permit.auto) + ' comes to you here.</span></div>';
  if(done.length){ h += '<h3 class="sh">Already decided</h3>' + done.map(r => reqCard(r, false)).join(""); }
  el("view").innerHTML = h;
}
function renderStudentRequests(){
  const all = S.requests;
  const counts = { all: all.length, paid: all.filter(r => r.status === "paid").length, waiting: all.filter(r => r.status === "waiting").length, blocked: all.filter(r => r.status === "blocked").length };
  const list = filter === "all" ? all : all.filter(r => r.status === filter);
  let h = '<div class="filters">' + [["all","All"],["paid","Paid"],["waiting","Waiting"],["blocked","Not paid"]].map(f => '<button class="' + (filter === f[0] ? "on" : "") + '" onclick="filter=\'' + f[0] + '\';render()">' + f[1] + ' ' + counts[f[0]] + '</button>').join("") + '</div>';
  h += list.length ? list.map(r => reqCard(r, false)).join("") : '<div class="card empty"><b>Nothing here.</b><span>Ask the assistant and your requests will show up.</span></div>';
  el("view").innerHTML = h;
}

function renderPermit(){
  const p = S.permit, isP = ME === "parent";
  let h = '<div class="card permit-top"><div class="row"><div><div class="item">Permit for ' + esc(p.student) + '</div><div class="meta">' + (isP ? "You control this permit. Changes apply at once." : "Set by Ramesh. Only he can change it.") + '</div></div><button class="switch ' + (p.paused ? "on" : "") + '" ' + (isP ? 'onclick="setPaused(' + (!p.paused) + ')"' : 'disabled') + ' aria-label="Pause permit"><i></i></button></div>'
    + '<div class="' + (p.paused ? "statebox off" : "statebox") + '"><b>' + (p.paused ? "Paused" : "Active") + '</b><span>' + (p.paused ? "Nothing will be paid until you resume it." : "The assistant pays inside these rules.") + '</span></div></div>';
  h += '<div class="card"><div class="row" style="margin-bottom:6px"><div class="item">Rules</div><span class="meta mono">' + p.id + '</span></div>';
  if(isP){
    h += '<div class="field"><label>Monthly budget</label><input id="p-budget" type="number" value="' + p.budget + '" min="200" step="100"><div class="hint">Already spent: ' + fmt(spent()) + '.</div></div>'
      + '<div class="field"><label>Cap on one buy</label><input id="p-cap" type="number" value="' + p.cap + '" min="100" step="100"><div class="hint">No single buy above this, even with a yes.</div></div>'
      + '<div class="field"><label>Auto-approve under</label><input id="p-auto" type="number" value="' + p.auto + '" min="0" step="50"><div class="hint">Below this, paid without asking you.</div></div>'
      + '<button class="btn" onclick="savePermit()">Save rules</button>';
  } else {
    h += '<div class="kv"><span class="meta">Monthly budget</span><b class="num">' + fmt(p.budget) + '</b></div><div class="kv"><span class="meta">Spent so far</span><b class="num">' + fmt(spent()) + '</b></div><div class="kv"><span class="meta">Left</span><b class="num">' + fmt(left()) + '</b></div><div class="kv"><span class="meta">Cap on one buy</span><b class="num">' + fmt(p.cap) + '</b></div><div class="kv"><span class="meta">Auto-approve under</span><b class="num">' + fmt(p.auto) + '</b></div>';
  }
  h += '</div><div class="card"><div class="item" style="margin-bottom:10px">Allowed shops</div><div class="chips">'
    + SHOPS.map(s => '<button class="chip ' + (p.shops.includes(s) ? "on" : "") + '" ' + (isP ? 'onclick="toggleShop(\'' + s + '\')"' : 'disabled') + '>' + s + '</button>').join("")
    + '</div><div class="meta" style="margin-top:10px">Any shop not picked is blocked with a clear reason.</div></div>';
  if(isP) h += '<div class="card"><div class="row"><div><div class="item">Reset showcase data</div><div class="meta">Clear requests and log, and reload the demo month. Use this before a demo.</div></div><button class="btn sm danger" onclick="resetDemo()">Reset</button></div></div>';
  el("view").innerHTML = h;
}
function resetDemo(){
  if(API){ fetch("/api/demo/seed", { method:"POST" }).then(r => r.json()).then(j => { if(j && j.state) S = apiMap(j.state); filter = "all"; logView.open = null; toast("Demo month loaded."); render(); }).catch(() => toast("Could not reset. Try again.")); return; }
  resetAll(); filter = "all"; toast("Showcase data cleared."); render();
}

let logView = { q:"", f:"all", sort:"time", dir:-1, open:null };
function logKind(s){ return s === "paid" ? "paid" : (s === "waiting" ? "waiting" : "blocked"); }
function logSearch(v){ logView.q = v; renderLog(); const i = el("log-q"); if(i){ i.focus(); try { i.setSelectionRange(v.length, v.length); } catch(e){} } }
function logFilter(f){ logView.f = f; logView.open = null; renderLog(); }
function logSort(k){ if(logView.sort === k) logView.dir = -logView.dir; else { logView.sort = k; logView.dir = (k === "time" || k === "price") ? -1 : 1; } renderLog(); }
function logToggle(i){ logView.open = logView.open === i ? null : i; renderLog(); }
function renderLog(){
  const all = (S.log || []).map((l, i) => ({ l, i }));
  const counts = { all: all.length, paid:0, waiting:0, blocked:0 };
  all.forEach(x => { counts[logKind(x.l.status)]++; });
  const q = logView.q.trim().toLowerCase();
  const rows = all.filter(x => {
    const l = x.l;
    if(logView.f !== "all" && logKind(l.status) !== logView.f) return false;
    if(!q) return true;
    return [l.item, l.shop, l.reason, l.id, l.date].join(" ").toLowerCase().includes(q);
  });
  const k = logView.sort, d = logView.dir;
  rows.sort((a, b) => {
    let x, y;
    if(k === "price"){ x = Number(a.l.price); y = Number(b.l.price); }
    else if(k === "item"){ x = a.l.item || ""; y = b.l.item || ""; }
    else if(k === "shop"){ x = a.l.shop || ""; y = b.l.shop || ""; }
    else if(k === "status"){ x = logKind(a.l.status); y = logKind(b.l.status); }
    else { x = (a.l.date || "") + " " + (a.l.at || ""); y = (b.l.date || "") + " " + (b.l.at || ""); }
    return (x > y ? 1 : x < y ? -1 : 0) * d;
  });
  const th = (key, label) => '<th class="' + (logView.sort === key ? "on" : "") + '" onclick="logSort(\'' + key + '\')">' + label + '</th>';
  const chip = (id, label, n) => '<button class="' + (logView.f === id ? "on" : "") + '" onclick="logFilter(\'' + id + '\')">' + label + ' <span class="n">' + n + '</span></button>';
  let h = '<div class="log-head"><div><div class="log-title">Every decision, with its reason</div><div class="meta">Newest first. Tap a row to read the full note. This is the action log MeitY asked for.</div></div>' + (S.log.length ? '<button class="btn sm ghost" onclick="exportCSV()">Download CSV</button>' : '') + '</div>';
  h += '<div class="card log-card">';
  if(!S.log.length){ el("view").innerHTML = h + '<div class="log-empty"><b>No decisions yet.</b><span class="meta">When Riya asks for something, each answer appears here with time, amount and reason.</span></div></div>'; return; }
  h += '<div class="log-tools"><input id="log-q" class="log-search" type="search" placeholder="Search item, shop, reason or ID" value="' + esc(logView.q) + '" oninput="logSearch(this.value)"><div class="filters log-filters">' + chip("all", "All", counts.all) + chip("paid", "Paid", counts.paid) + chip("waiting", "Waiting", counts.waiting) + chip("blocked", "Blocked", counts.blocked) + '</div></div>';
  if(!rows.length){ el("view").innerHTML = h + '<div class="log-empty"><b>No entries match.</b><span class="meta">Try another word or pick All.</span></div></div>'; return; }
  h += '<div class="log-wrap"><table class="log-tbl"><thead><tr>' + th("time", "When") + th("item", "Item") + th("shop", "Shop") + th("price", "Amount") + th("status", "Status") + '<th>Reason</th></tr></thead><tbody>';
  rows.forEach(x => {
    const l = x.l, kind = logKind(l.status), open = logView.open === x.i;
    const label = kind === "waiting" ? "Waiting" : kind === "paid" ? "Paid" : "Blocked";
    const tagCls = kind === "paid" ? "paid" : kind === "waiting" ? "wait" : "no";
    h += '<tr class="lg-row ' + kind + (open ? " open" : "") + '" onclick="logToggle(' + x.i + ')" tabindex="0" onkeydown="if(event.key===\'Enter\')logToggle(' + x.i + ')">'
      + '<td class="lg-when"><b>' + (l.at || "") + '</b><span>' + (l.date || "") + '</span></td>'
      + '<td class="lg-item">' + esc(l.item) + '<span class="lg-id">' + (l.id || "") + '</span></td>'
      + '<td>' + esc(l.shop) + '</td><td class="lg-amt">' + fmt(l.price) + '</td>'
      + '<td><span class="tag ' + tagCls + '">' + label + '</span></td><td class="lg-reason">' + esc(l.reason) + '</td></tr>';
    if(open) h += '<tr class="lg-detail"><td colspan="6"><div class="lg-detail-box"><b>' + esc(l.item) + ' at ' + esc(l.shop) + '</b><span>' + esc(l.reason) + '</span><span class="meta">' + (l.id || "") + ' · ' + (l.date || "") + ' ' + (l.at || "") + ' · ' + fmt(l.price) + '</span></div></td></tr>';
  });
  h += '</tbody></table></div><div class="meta log-foot">Showing ' + rows.length + ' of ' + all.length + ' entries</div></div>';
  el("view").innerHTML = h;
}
function exportCSV(){
  const rows = [["Time","Date","Request","Item","Price","Shop","Status","Reason"]].concat(S.log.map(l => [l.at, l.date, l.id, l.item, l.price, l.shop, l.status, l.reason]));
  const csv = rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type:"text/csv" }));
  a.download = "pact-statement-" + S.permit.id + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  toast("Statement downloaded.");
}

function endSplash(){ const s = el("splash"); if(s && !s.classList.contains("done")){ s.classList.add("done"); setTimeout(() => { if(s.parentNode) s.parentNode.removeChild(s); }, 700); } }
setTimeout(endSplash, 1900);
document.addEventListener("keydown", e => { if(e.key === "Escape") endSplash(); });
try { if(sessionStorage.getItem("pact_splash_seen")){ const sp = el("splash"); if(sp) sp.remove(); } else sessionStorage.setItem("pact_splash_seen", "1"); } catch(e){}
try {
  const saved = localStorage.getItem("pact_me");
  if(saved === "parent" || saved === "student"){ ME = saved; apiBoot().then(() => enterApp()); }
} catch(e){}
