let API = null;
/* Set window.PACT_API_BASE before this file loads to point the frontend at another server, e.g. "https://pact-giix.onrender.com". Empty means same origin. */
function apiUrl(path){ var b = (typeof window !== "undefined" && window.PACT_API_BASE) ? String(window.PACT_API_BASE).replace(/\/$/, "") : ""; return b + path; }
function apiTime(ts){ try { return new Date(ts).toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" }); } catch(e){ return ""; } }
function apiDate(ts){ try { return new Date(ts).toLocaleDateString("en-IN", { day:"numeric", month:"short" }); } catch(e){ return ""; } }
function apiMap(s){
  const keepChat = (typeof S !== "undefined" && S && S.chat) ? S.chat : [];
  const p = s.permit || {};
  return {
    permit: { id:p.id, student:p.student, parent:p.parent, budget:Number(p.budget), cap:Number(p.cap), auto:Number(p.auto_under), shops:p.shops || [], paused:!!p.paused, set:true },
    requests: (s.requests || []).map(r => ({ id:r.id, item:r.item, shop:r.shop, price:Number(r.price), status:r.status, reason:r.reason, link:r.pay_link || null, redeemed:!!r.redeemed, alt:r.alt || null, at:apiTime(r.created_at), date:apiDate(r.created_at) })),
    log: (s.log || []).map(l => ({ at:apiTime(l.created_at), date:apiDate(l.created_at), id:l.request_id || "", item:l.item, price:Number(l.price), shop:l.shop, status:l.status, reason:l.reason })),
    chat: keepChat
  };
}
async function apiBoot(){
  try {
    const r = await fetch(apiUrl("/api/health"), { cache:"no-store" });
    if(!r.ok) return false;
    const j = await r.json();
    if(!j || !j.ok) return false;
    API = j;
    const s = await (await fetch(apiUrl("/api/state"), { cache:"no-store" })).json();
    S = apiMap(s);
    return true;
  } catch(e){ return false; }
}
async function apiChat(text){
  const res = await fetch(apiUrl("/api/chat"), { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ text }) });
  const s = await res.json();
  if(!res.ok || !s || s.error) return (s && s.reason) || "The server is busy. Try again in a moment.";
  S = apiMap(s); save();
  return s.reply || "Done.";
}
async function apiApprove(id, decision){
  const s = await (await fetch(apiUrl("/api/approve"), { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ id, decision }) })).json();
  if(s && s.state) S = apiMap(s.state);
  save();
  return s;
}
async function apiPermit(patch){
  const s = await (await fetch(apiUrl("/api/permit"), { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(patch) })).json();
  if(s && s.state) S = apiMap(s.state);
  save();
  return s;
}
