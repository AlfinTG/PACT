(function () {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="16" fill="#C9F2B2"/><circle cx="58" cy="32" r="10" fill="#252A78"/><path d="M22 32 l8 9 l14 -18" fill="none" stroke="#0E102E" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const l = document.createElement("link");
  l.rel = "icon"; l.type = "image/svg+xml";
  l.href = "data:image/svg+xml," + encodeURIComponent(svg);
  document.head.appendChild(l);
})();
const NAV = [
  { id:"overview", label:"Overview" },
  { id:"assistant", label:"Assistant" },
  { id:"requests", label:"Requests" },
  { id:"permit", label:"Permit" },
  { id:"log", label:"Decision log" }
];
let view = "overview";
let filter = "all";
let busy = false;

function el(id){ return document.getElementById(id); }
function show(id){
  ["s-landing","s-login","s-onboarding","s-app"].forEach(s => el(s).classList.toggle("on", s === id));
  window.scrollTo(0,0);
}
function toast(msg){
  const t = el("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 2200);
}
function showLogin(){ backToPick(); show("s-login"); }
function openApp(){ if(ME){ enterApp(); } else { backToPick(); show("s-login"); } }
function goHome(){ show("s-landing"); window.scrollTo(0, 0); }
const CODES = { parent:"1200", student:"4821" };
let pendingRole = null;
function pickRole(r){
  pendingRole = r;
  el("auth-pick").classList.add("hide"); el("auth-code").classList.remove("hide");
  el("auth-title").textContent = r === "parent" ? "Sign in as Ramesh" : "Sign in as Riya";
  el("auth-sub").textContent = "Enter the 4-digit code for ID " + (r === "parent" ? "PACT-P-1200" : "PACT-S-4821") + ".";
  el("auth-err").textContent = ""; el("auth-input").value = "";
  setTimeout(() => { try { el("auth-input").focus(); } catch(e){} }, 60);
}
function backToPick(){
  el("auth-pick").classList.remove("hide"); el("auth-code").classList.add("hide");
  el("auth-err").textContent = "";
}
function verifyCode(){
  const v = el("auth-input").value.trim();
  if(v !== CODES[pendingRole]){ el("auth-err").textContent = "That code is not right. Try again."; return; }
  ME = pendingRole;
  try { localStorage.setItem("pact_me", ME); } catch(e){}
  apiBoot().then(() => {
    if(ME === "parent" && !S.permit.set && !S.requests.length && !S.log.length){ openWizard(); return; }
    enterApp();
  });
}
function copyText(t){
  try { if(navigator.clipboard) navigator.clipboard.writeText(t); } catch(e){}
  toast("Copied " + t + " to clipboard.");
}
function signOut(){
  ME = null;
  try { localStorage.removeItem("pact_me"); } catch(e){}
  backToPick(); show("s-landing");
}

/* ---------- onboarding ---------- */
let wShops = [];
function openWizard(){
  wShops = ["Amazon","Flipkart","Myntra","Stationery"];
  el("wbudget").value = S.permit.budget; el("wcap").value = S.permit.cap; el("wauto").value = S.permit.auto;
  wStep(1); wPreview(); show("s-onboarding");
}
function wStep(n){
  [1,2,3].forEach(i => {
    el("wstep" + i).classList.toggle("hide", i !== n);
    el("wbar" + i).classList.toggle("on", i <= n);
  });
}
function wPreview(){
  const b = Number(el("wbudget").value) || 0, c = Number(el("wcap").value) || 0, a = Number(el("wauto").value) || 0;
  el("wbudget-l").textContent = fmt(b); el("wcap-l").textContent = fmt(c); el("wauto-l").textContent = fmt(a);
  renderWShops();
}
function renderWShops(){
  el("wshops").innerHTML = SHOPS.map(s => '<button class="chip ' + (wShops.includes(s) ? "on" : "") + '" onclick="wToggle(\'' + s + '\')">' + s + '</button>').join("");
}
function wToggle(s){
  wShops = wShops.includes(s) ? wShops.filter(x => x !== s) : wShops.concat(s);
  renderWShops();
}
function wNext(n){
  if(n === 2){
    const b = Number(el("wbudget").value) || 0;
    if(b < 200){ toast("Set a budget of at least ₹200."); return; }
  }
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
  p.budget = Number(el("wbudget").value) || 2000;
  p.cap = Number(el("wcap").value) || 1500;
  p.auto = Number(el("wauto").value) || 1200;
  if(p.auto > p.cap) p.auto = p.cap;
  p.shops = wShops.slice();
  p.set = true;
  save();
  toast("Permit created for Riya.");
  enterApp();
}

/* ---------- app shell ---------- */
function enterApp(){
  el("side-who").textContent = (ME === "parent" ? "Ramesh, parent" : "Riya, student") + " · " + S.permit.id;
  el("nav").innerHTML = NAV.map(n => '<button class="navbtn" id="nav-' + n.id + '" onclick="setView(\'' + n.id + '\')">' + n.label + '<span class="dot" id="dot-' + n.id + '"></span></button>').join("");
  el("mobilebar").innerHTML = ["overview","assistant","requests","permit","log"].map(id => {
    return '<button id="mob-' + id + '" onclick="setView(\'' + id + '\')">' + (id === "overview" ? "Home" : (id === "assistant" ? "Chat" : (id === "requests" ? "Requests" : (id === "permit" ? "Permit" : "Log")))) + '</button>';
  }).join("");
  show("s-app");
  let last = "overview";
  try { last = localStorage.getItem("pact_view") || "overview"; } catch(e){}
  if(!NAV.find(n => n.id === last)) last = "overview";
  setView(last);
}
function setView(v){
  view = v;
  try { localStorage.setItem("pact_view", v); } catch(e){}
  NAV.forEach(n => {
    el("nav-" + n.id).classList.toggle("on", n.id === v);
    el("mob-" + n.id).classList.toggle("on", n.id === v);
  });
  el("page-title").textContent = NAV.find(n => n.id === v).label;
  render(); window.scrollTo(0,0);
}

/* ---------- render helpers ---------- */
function tagHTML(st){
  if(st === "paid") return '<span class="tag paid">Paid</span>';
  if(st === "waiting") return '<span class="tag wait">Needs ' + (ME === "parent" ? "you" : "Ramesh") + '</span>';
  return '<span class="tag no">Not paid</span>';
}
function reqCard(r, actions){
  let h = '<div class="card"><div class="row"><div><div class="item">' + r.item + '</div><div class="meta mono">' + r.id + ' · ' + fmt(r.price) + ' at ' + r.shop + ' · ' + r.at + '</div></div>' + tagHTML(r.status) + '</div><div class="why">' + r.reason + '</div>';
  if(r.status === "paid" && r.link) h += '<div class="meta mono" style="margin-top:8px">Link ' + r.link + ' · used, closed</div>';
  if(r.status === "paid") h += '<div class="pay-row"><span class="meta">Pay with</span><button onclick="payWith(\'' + r.id + '\',\'razorpay\')">Razorpay</button><button onclick="payWith(\'' + r.id + '\',\'stripe\')">Stripe</button><button onclick="payWith(\'' + r.id + '\',\'wallet\')">UPI wallet</button></div>';
  if(r.status === "waiting" && actions && ME === "parent") h += '<div class="btns"><button class="btn green" onclick="onApprove(\'' + r.id + '\')">Approve once</button><button class="btn danger" onclick="onReject(\'' + r.id + '\')">Reject</button></div>';
  if(r.status === "waiting" && r.alt) h += '<div class="meta" style="margin-top:8px">A cheaper option: ' + r.alt + '</div>';
  return h + '</div>';
}
async function onApprove(id){
  if(API){ await apiApprove(id, "yes"); toast("Parent said yes."); render(); return; }
  const r = approve(id);
  if(!r) return;
  toast(r.status === "paid" ? "Paid " + fmt(r.price) + " to " + r.shop + "." : "Could not pay. " + r.reason);
  render();
}
async function onReject(id){
  if(API){ await apiApprove(id, "no"); toast("Rejected. Nothing was paid."); render(); return; }
  const r = reject(id);
  if(!r) return;
  toast("Rejected. Nothing was paid.");
  render();
}
async function payWith(id, provider){
  if(!API){ toast("This is the offline demo. Payments are simulated."); return; }
  const name = provider === "wallet" ? "UPI wallet" : provider;
  toast("Starting " + name + " payment...");
  try {
    const r = await fetch("/api/pay", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ request_id:id, provider }) });
    const j = await r.json();
    if(j && j.payment){ toast(j.payment.mode === "live" ? "Payment started with " + name + "." : "Demo payment with " + name + " started. No real money moved."); render(); }
    else toast("Could not start the payment. Check the keys on the server.");
  } catch(e){ toast("Could not reach the payment server."); }
}
function setPaused(v){
  if(API){ apiPermit({ paused:v }).then(() => { toast(v ? "Permit paused. The assistant will stop paying." : "Permit resumed."); render(); }); return; }
  S.permit.paused = v; save();
  toast(v ? "Permit paused. The assistant will stop paying." : "Permit resumed.");
  render();
}
function resumeFromBanner(){ setPaused(false); }
function savePermit(){
  const p = S.permit;
  const b = Number(el("p-budget").value) || 0, c = Number(el("p-cap").value) || 0, a = Number(el("p-auto").value) || 0;
  if(b < spent()){ toast("Budget is below what is already spent (" + fmt(spent()) + ")."); render(); return; }
  p.budget = b; p.cap = c; p.auto = Math.min(a, c);
  if(API){ apiPermit({ budget:b, cap:c, auto_under:p.auto }).then(() => { toast("Permit updated."); render(); }); return; }
  save(); toast("Permit updated."); render();
}
function toggleShop(s){
  const p = S.permit;
  p.shops = p.shops.includes(s) ? p.shops.filter(x => x !== s) : p.shops.concat(s);
  if(API){ apiPermit({ shops:p.shops }).then(() => render()); return; }
  save(); render();
}

/* ---------- views ---------- */
function render(){
  const waiting = S.requests.filter(r => r.status === "waiting");
  const dot = el("dot-requests"); if(dot){ dot.textContent = waiting.length; dot.classList.toggle("show", waiting.length > 0); }
  el("pause-banner").classList.toggle("show", S.permit.paused);
  el("when").textContent = today() + ", " + clock();
  if(view === "overview") renderOverview(waiting);
  else if(view === "assistant") renderAssistant();
  else if(view === "requests") renderRequests(waiting);
  else if(view === "permit") renderPermit();
  else renderLog();
}
function renderOverview(waiting){
  const p = S.permit;
  const pct = Math.max(0, Math.min(100, Math.round(left() / p.budget * 100)));
  let h = '<div class="hero-card"><div class="row1"><div><div class="lab">' + p.student + "'s permit, this month</div><div class=\"amt num\">" + fmt(left()) + '</div><div class="of">left of ' + fmt(p.budget) + '</div></div><div class="pill">' + (p.paused ? "Paused" : "Active") + '</div></div>'
    + '<div class="bar" style="margin-top:18px"><i style="width:' + pct + '%"></i></div>'
    + '<div class="meta"><span>Spent<b class="num">' + fmt(spent()) + '</b></span><span>Cap per buy<b class="num">' + fmt(p.cap) + '</b></span><span>Auto under<b class="num">' + fmt(p.auto) + '</b></span><span>Shops<b>' + p.shops.length + ' allowed</b></span></div></div>';
  h += '<div class="tiles"><div class="st"><div class="k">Paid this month</div><div class="v num green">' + fmt(spent()) + '</div></div><div class="st"><div class="k">Waiting for a yes</div><div class="v num ' + (waiting.length ? "amber" : "") + '">' + waiting.length + '</div></div><div class="st"><div class="k">Requests</div><div class="v num">' + S.requests.length + '</div></div></div>';
  h += '<h2 class="sh">Needs a yes from you</h2>';
  h += waiting.length ? waiting.map(r => reqCard(r, true)).join("") : '<div class="card"><div class="meta">Nothing is waiting. Small buys are paid alone inside the rules.</div></div>';
  h += '<h2 class="sh">Recent activity</h2>';
  h += S.requests.length ? S.requests.slice(0, 3).map(r => reqCard(r, false)).join("") : '<div class="card"><div class="meta">No requests yet. Open the Assistant and ask for a study lamp.</div></div>';
  el("view").innerHTML = h;
}
function renderAssistant(){
  let h = '<div class="chat" id="chat">' + S.chat.map(m => '<div class="msg ' + m.who + '">' + m.text + '</div>').join("") + '</div>'
    + '<div class="sugg">' + ["study lamp","notebook set","kurta","headphones","gaming mouse"].map(s => '<button class="chip" onclick="quick(\'' + s + '\')">' + s + '</button>').join("") + '</div>'
    + '<div class="composer"><input id="inp" type="text" placeholder="Ask for something, or say approve or no" autocomplete="off" onkeydown="if(event.key===\'Enter\')sendMsg()"><button class="btn green" onclick="sendMsg()">Send</button></div>'
    + '<div class="note">Every request is checked against the permit rules. Payments are simulated until a payment partner key is added.</div>';
  el("view").innerHTML = h;
  const c = el("chat"); c.scrollTop = c.scrollHeight;
}
function renderRequests(waiting){
  const all = S.requests;
  const counts = { all: all.length, paid: all.filter(r => r.status === "paid").length, waiting: waiting.length, blocked: all.filter(r => r.status === "blocked").length };
  const list = filter === "all" ? all : all.filter(r => r.status === filter);
  let h = '<div class="filters">' + [["all","All"],["paid","Paid"],["waiting","Needs a yes"],["blocked","Not paid"]].map(f =>
    '<button class="' + (filter === f[0] ? "on" : "") + '" onclick="setFilter(\'' + f[0] + '\')">' + f[1] + ' ' + counts[f[0]] + '</button>').join("") + '</div>';
  if(filter === "waiting" && ME !== "parent") h += '<div class="card"><div class="meta">Only Ramesh can approve. Sign in as the parent to tap yes or no.</div></div>';
  h += list.length ? list.map(r => reqCard(r, filter === "waiting" || ME === "parent")).join("") : '<div class="card"><div class="meta">Nothing here yet.</div></div>';
  el("view").innerHTML = h;
}
function setFilter(f){ filter = f; render(); }
function renderPermit(){
  const p = S.permit;
  let h = '<div class="card"><div class="row"><div><div class="item">Permit for ' + p.student + '</div><div class="meta">' + (ME === "parent" ? "You control this permit." : "Set by Ramesh. Only he can change it.") + '</div></div><button class="switch ' + (p.paused ? "on" : "") + '" ' + (ME === "parent" ? 'onclick="setPaused(' + (!p.paused) + ')"' : 'disabled') + ' aria-label="Pause permit"><i></i></button></div>'
    + '<div class="meta" style="margin-top:8px">' + (p.paused ? "Paused. The assistant will not pay anything." : "Active. The assistant pays inside these rules.") + '</div></div>';
  h += '<div class="card"><div class="row" style="margin-bottom:6px"><div class="item">Rules</div><span class="meta mono">' + p.id + '</span></div>';
  if(ME === "parent"){
    h += '<div class="field" style="margin-top:12px"><label>Monthly budget</label><input id="p-budget" type="number" value="' + p.budget + '" min="200" step="100"></div>'
      + '<div class="field"><label>Cap on one buy</label><input id="p-cap" type="number" value="' + p.cap + '" min="100" step="100"></div>'
      + '<div class="field"><label>Auto-approve under</label><input id="p-auto" type="number" value="' + p.auto + '" min="0" step="50"></div>'
      + '<button class="btn" onclick="savePermit()">Save rules</button>';
  } else {
    h += '<div class="kv"><span class="meta">Monthly budget</span><b class="num">' + fmt(p.budget) + '</b></div>'
      + '<div class="kv"><span class="meta">Cap on one buy</span><b class="num">' + fmt(p.cap) + '</b></div>'
      + '<div class="kv"><span class="meta">Auto-approve under</span><b class="num">' + fmt(p.auto) + '</b></div>'
      + '<div class="kv"><span class="meta">Spent so far</span><b class="num">' + fmt(spent()) + '</b></div>';
  }
  h += '</div><div class="card"><div class="item" style="margin-bottom:10px">Allowed shops</div><div class="chips">'
    + SHOPS.map(s => '<button class="chip ' + (p.shops.includes(s) ? "on" : "") + '" ' + (ME === "parent" ? 'onclick="toggleShop(\'' + s + '\')"' : 'disabled') + '>' + s + '</button>').join("")
    + '</div><div class="meta" style="margin-top:10px">Any shop not picked is blocked with a clear reason.</div></div>';
  h += '<div class="card"><div class="row"><div><div class="item">Reset showcase data</div><div class="meta">Clear all requests, log and chat. Rules go back to the first set.</div></div><button class="btn sm danger" onclick="resetDemo()">Reset</button></div></div>';
  el("view").innerHTML = h;
}
function resetDemo(){
  resetAll(); S.permit.set = true; save(); save();
  filter = "all"; toast("Showcase data cleared."); render();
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
  const th = (key, label) => '<th class="' + (logView.sort === key ? 'on' : '') + '" onclick="logSort(\'' + key + '\')">' + label + '</th>';
  const chip = (id, label, n) => '<button class="' + (logView.f === id ? 'on' : '') + '" onclick="logFilter(\'' + id + '\')">' + label + ' <span class="n">' + n + '</span></button>';
  let h = '<div class="log-head"><div><div class="log-title">Audit log</div><div class="meta">Every request, every answer and the reason behind it. Open a row to read the full decision.</div></div>' + (S.log.length ? '<button class="btn sm ghost" onclick="exportCSV()">Download CSV</button>' : '') + '</div>';
  h += '<div class="card log-card">';
  if(!S.log.length){ el("view").innerHTML = h + '<div class="log-empty"><b>No decisions yet.</b><span class="meta">Ask the assistant for a study lamp. Each decision will appear here with its time, amount and reason.</span></div></div>'; return; }
  h += '<div class="log-tools"><input id="log-q" class="log-search" type="search" placeholder="Search item, shop, reason or ID" value="' + String(logView.q).replace(/"/g, '&quot;') + '" oninput="logSearch(this.value)"><div class="filters log-filters">' + chip("all", "All", counts.all) + chip("paid", "Paid", counts.paid) + chip("waiting", "Waiting", counts.waiting) + chip("blocked", "Blocked", counts.blocked) + '</div></div>';
  if(!rows.length){ el("view").innerHTML = h + '<div class="log-empty"><b>No entries match.</b><span class="meta">Try another word or pick All.</span></div></div>'; return; }
  h += '<div class="log-wrap"><table class="log-tbl"><thead><tr>' + th("time", "When") + th("item", "Item") + th("shop", "Shop") + th("price", "Amount") + th("status", "Status") + '<th>Reason</th></tr></thead><tbody>';
  rows.forEach(x => {
    const l = x.l, kind = logKind(l.status), open = logView.open === x.i;
    const label = kind === "waiting" ? "Waiting" : kind === "paid" ? "Paid" : "Blocked";
    const tagCls = kind === "paid" ? "paid" : kind === "waiting" ? "wait" : "no";
    h += '<tr class="lg-row ' + kind + (open ? ' open' : '') + '" onclick="logToggle(' + x.i + ')" tabindex="0" onkeydown="if(event.key===\'Enter\')logToggle(' + x.i + ')">'
      + '<td class="lg-when"><b>' + (l.at || "") + '</b><span>' + (l.date || "") + '</span></td>'
      + '<td class="lg-item">' + l.item + '<span class="lg-id">' + (l.id || "") + '</span></td>'
      + '<td>' + l.shop + '</td>'
      + '<td class="lg-amt">' + fmt(l.price) + '</td>'
      + '<td><span class="tag ' + tagCls + '">' + label + '</span></td>'
      + '<td class="lg-reason">' + l.reason + '</td></tr>';
    if(open) h += '<tr class="lg-detail"><td colspan="6"><div class="lg-detail-box"><b>' + (l.item || "") + ' at ' + (l.shop || "") + '</b><span>' + (l.reason || "") + '</span><span class="meta">' + (l.id || "") + ' · ' + (l.date || "") + ' ' + (l.at || "") + ' · ' + fmt(l.price) + '</span></div></td></tr>';
  });
  h += '</tbody></table></div><div class="meta log-foot">Showing ' + rows.length + ' of ' + all.length + ' entries</div></div>';
  el("view").innerHTML = h;
}

/* ---------- assistant flow ---------- */
function quick(t){ el("inp").value = t; sendMsg(); }
function sendMsg(){
  if(busy) return;
  const inp = el("inp"); const text = inp.value.trim(); if(!text) return;
  inp.value = ""; say("me", text); save(); renderAssistant();
  busy = true;
  const chat = el("chat");
  chat.insertAdjacentHTML("beforeend", '<div class="msg ai typing" id="typing"><span class="dots"><i></i><i></i><i></i></span></div>');
  chat.scrollTop = chat.scrollHeight;
  setTimeout(() => { busy = false; respond(text); }, 520);
}
async function respond(text){
  if(API){ const reply = await apiChat(text); say("ai", reply); save(); renderAssistant(); return; }
  const t = text.toLowerCase();
  if(/^(approve|yes|ok|allow|paid?)\b/.test(t)){
    const w = S.requests.find(r => r.status === "waiting");
    if(!w) say("ai", "Nothing is waiting for a yes right now.");
    else { const r = approve(w.id); if(r) toast(r.status === "paid" ? "Paid " + fmt(r.price) + "." : "Could not pay."); }
    save(); renderAssistant(); return;
  }
  if(/^(reject|no|nope|don'?t|deny|block)\b/.test(t)){
    const w = S.requests.find(r => r.status === "waiting");
    if(!w) say("ai", "Nothing is waiting for a no right now.");
    else { reject(w.id); toast("Rejected. Nothing was paid."); }
    save(); renderAssistant(); return;
  }
  const c = findItem(t);
  if(!c){ say("ai", "I can help with a study lamp, notebook set, kurta, headphones, gaming keyboard or gaming mouse. What do you need?"); save(); renderAssistant(); return; }
  const r = submit(c);
  say("ai", r.reason + (r.status === "paid" ? " You have " + fmt(left()) + " left this month." : ""));
  if(r.status === "paid") toast("Paid " + fmt(r.price) + " to " + r.shop + ".");
  if(r.status === "waiting") toast("Sent to Ramesh for a yes.");
  save(); renderAssistant();
}
function exportCSV(){
  const rows = [["Time","Date","Request","Item","Price","Shop","Status","Reason"]].concat(S.log.map(l => [l.at, l.date, l.id, l.item, l.price, l.shop, l.status, l.reason]));
  const csv = rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type:"text/csv" }));
  a.download = "pact-statement-" + S.permit.id + ".csv";
  document.body.appendChild(a); a.click(); a.remove();
  toast("Statement downloaded.");
}
function endSplash(){ const s = el("splash"); if(s && !s.classList.contains("done")){ s.classList.add("done"); setTimeout(() => { if(s.parentNode) s.parentNode.removeChild(s); }, 700); } }
setTimeout(endSplash, 2100);
document.addEventListener("keydown", e => { if(e.key === "Escape" && el("splash")) endSplash(); });
try {
  if(sessionStorage.getItem("pact_splash_seen")){ const sp = el("splash"); if(sp) sp.remove(); }
  else { sessionStorage.setItem("pact_splash_seen", "1"); }
} catch(e){}
try { const saved = localStorage.getItem("pact_me"); if(saved === "parent" || saved === "student"){ ME = saved; apiBoot().then(() => enterApp()); } } catch(e){}
