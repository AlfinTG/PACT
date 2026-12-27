const SHOPS = ["Amazon","Flipkart","Myntra","Stationery","RapidDeals"];
const CATALOGUE = [
  {item:"Study lamp", shop:"Amazon", price:1150},
  {item:"Notebook set", shop:"Stationery", price:600},
  {item:"Kurta", shop:"Myntra", price:899},
  {item:"Wireless headphones", shop:"Amazon", price:1900, alt:"Wired earphones, ₹549 on Amazon"},
  {item:"Gaming keyboard", shop:"Flipkart", price:1650},
  {item:"Gaming mouse", shop:"RapidDeals", price:740}
];
const KEY = "pact_final_v1";
let ME = null;

function freshState(){
  return {
    permit: { id:"PACT-RIYA-01", student:"Riya", parent:"Ramesh", budget:2000, cap:1500, auto:1200,
      shops:["Amazon","Flipkart","Myntra","Stationery"], paused:false },
    requests: [], log: [],
    chat: [{ who:"ai", text:"Hi Riya. Tell me what you need and I will buy it inside your permit. If it is above your limits, I ask your father." }]
  };
}
let S = load();
function load(){
  try { const raw = localStorage.getItem(KEY); if(raw){ const s = JSON.parse(raw); if(s && s.permit) return s; } } catch(e){}
  return freshState();
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
function resetAll(){ S = freshState(); save(); }
function fmt(n){ return "₹" + Number(n).toLocaleString("en-IN"); }
function spent(){ return S.requests.filter(r=>r.status==="paid").reduce((a,r)=>a+r.price,0); }
function left(){ return S.permit.budget - spent(); }
function clock(){ return new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}); }
function today(){ return new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short"}); }
function rid(){ return "REQ-" + String(100 + S.requests.length + 1); }
function say(who, text){ S.chat.push({ who, text }); if(S.chat.length > 50) S.chat.shift(); }
function logAdd(r){
  S.log.unshift({ at: clock(), date: today(), id: r.id, item: r.item, price: r.price, shop: r.shop, status: r.status, reason: r.reason });
  if(S.log.length > 80) S.log.pop();
}
function findItem(text){
  const t = text.toLowerCase();
  if(t.includes("mouse") || t.includes("headphone") || t.includes("earphone") || t.includes("wired")) return t.includes("mouse") ? CATALOGUE[5] : CATALOGUE[3];
  if(t.includes("keyboard")) return CATALOGUE[4];
  if(t.includes("kurta")) return CATALOGUE[2];
  if(t.includes("lamp") || t.includes("light")) return CATALOGUE[0];
  if(t.includes("notebook") || t.includes("stationery") || t.includes("book")) return CATALOGUE[1];
  return null;
}
function decide(c){
  const p = S.permit;
  if(p.paused) return "blocked|The permit is paused, so I did not pay anything. Resume it in Permit and ask me again.";
  if(!p.shops.includes(c.shop)) return "blocked|" + c.shop + " is not on the allowed shop list. I did not pay there.";
  const dup = S.requests.find(r => r.status === "paid" && r.item === c.item);
  if(dup) return "blocked|I already paid for a " + c.item.toLowerCase() + " this month (" + dup.id + "). I did not buy a second one.";
  if(c.price > p.cap) return "waiting|" + c.item + " costs " + fmt(c.price) + ", above the cap of " + fmt(p.cap) + ". I asked " + p.parent + " for one yes.";
  if(c.price <= p.auto){ if(c.price > left()) return "blocked|Only " + fmt(left()) + " is left this month. " + c.item + " costs " + fmt(c.price) + ", so I did not buy it."; return "paid|" + fmt(c.price) + " for " + c.item.toLowerCase() + " on " + c.shop + " is under the auto limit of " + fmt(p.auto) + ". Paid with a one-use link. That link is now closed."; }
  return "waiting|" + c.item + " costs " + fmt(c.price) + ", above the auto limit of " + fmt(p.auto) + ". I asked " + p.parent + " for one yes.";
}
function submit(c){
  const parts = decide(c).split("|");
  const status = parts[0], reason = parts[1];
  const r = { id: rid(), item:c.item, shop:c.shop, price:c.price, status, reason, at: clock(), date: today(), link: status === "paid" ? "PACT-PAY-" + Math.random().toString(36).slice(2,8).toUpperCase() : null, alt: c.alt || null };
  S.requests.unshift(r);
  logAdd(r);
  return r;
}
function approve(id){
  const r = S.requests.find(x => x.id === id);
  if(!r || r.status !== "waiting") return null;
  if(S.permit.paused){ r.status = "blocked"; r.reason = "Parent said yes, but the permit is paused. Not paid."; }
  else if(r.price > left()){ r.status = "blocked"; r.reason = "Parent said yes, but only " + fmt(left()) + " is left. Not paid."; }
  else { r.status = "paid"; r.link = "PACT-PAY-" + Math.random().toString(36).slice(2,8).toUpperCase(); r.reason = "Parent approved once. Paid " + fmt(r.price) + " to " + r.shop + ". The link is used and closed."; }
  logAdd(r);
  say("ai", "Your father said " + (r.status === "paid" ? "yes. I paid " + fmt(r.price) + " for the " + r.item.toLowerCase() + ". You have " + fmt(left()) + " left." : "yes, but I could not pay: " + r.reason.toLowerCase()));
  save();
  return r;
}
function reject(id){
  const r = S.requests.find(x => x.id === id);
  if(!r || r.status !== "waiting") return null;
  r.status = "blocked"; r.reason = "Parent said no. Nothing was paid.";
  logAdd(r);
  say("ai", "Your father said no to the " + r.item.toLowerCase() + ". Nothing was paid.");
  save();
  return r;
}
