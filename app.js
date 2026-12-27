function escapeHtml(s){ return String(s).replace(/[&<>]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])); }
function cardHTML(r){
  const tag = r.status==="paid" ? '<span class="tag paid">Paid</span>'
    : r.status==="waiting" ? '<span class="tag wait">Needs you</span>'
    : '<span class="tag no">Not paid</span>';
  return '<div class="card"><div class="row"><div><div class="item">'+r.item+'</div><div class="meta">'+rupees(r.price)+' at '+r.shop+' · '+r.id+'</div></div>'+tag+'</div><div class="why">'+escapeHtml(r.reason)+'</div>'
    + (r.status==="paid" ? '<div class="paidbox">'+rupees(r.price)+' paid to '+r.shop+'. This link is now closed.</div>' : '') + '</div>';
}
function render(){
  if(!document.getElementById("left")) return;
  document.getElementById("left").textContent = rupees(left());
  document.getElementById("summary").textContent = "Spent " + rupees(spent()) + " of " + rupees(S.budget) + " in " + S.requests.filter(r=>r.status==="paid").length + " buys." + (S.paused ? " Permit is paused." : "");
  document.getElementById("money-sub").innerHTML = "left of " + rupees(S.budget) + "<br>cap " + rupees(S.cap) + " per buy<br>auto under " + rupees(S.autoUnder);
  document.getElementById("pausebtn").textContent = S.paused ? "Resume permit" : "Pause permit";
  document.getElementById("auto").value = S.autoUnder;
  const w = S.requests.filter(r=>r.status==="waiting");
  const waitingHTML = w.map(r=>
    '<div class="card"><div class="row"><div><div class="item">'+r.item+', '+rupees(r.price)+'</div><div class="meta">'+r.shop+' · waiting for you</div></div><span class="tag wait">Needs you</span></div><div class="why">'+r.reason+'</div><div class="btns"><button class="btn" onclick="parentYes(\''+r.id+'\')">Approve once</button><button class="btn ghost" onclick="parentNo(\''+r.id+'\')">Reject</button></div></div>').join("");
  document.getElementById("pending").innerHTML = waitingHTML;
  document.getElementById("requests-waiting").innerHTML = waitingHTML;
  const dot = document.getElementById("dot-requests");
  dot.textContent = w.length;
  dot.classList.toggle("show", w.length > 0);
  const last = S.requests[0];
  document.getElementById("last").innerHTML = last ? cardHTML(last) : "";
  document.getElementById("chat").innerHTML = S.chat.map(m=>'<div class="msg '+m.who+'">'+escapeHtml(m.text)+'</div>').join("");
  const chatBox = document.getElementById("chat");
  if(S.chat.length && chatBox.lastElementChild) chatBox.lastElementChild.scrollIntoView({block:"nearest"});
  document.getElementById("requests").innerHTML = S.requests.length ? S.requests.map(cardHTML).join("") : '<div class="card"><div class="meta">No requests yet. Ask the assistant for a study lamp.</div></div>';
  document.getElementById("log-body").innerHTML = S.log.length ? S.log.map(l=>'<div>'+escapeHtml(l)+'</div>').join("") : '<div>No decisions yet.</div>';
}
function boot(){
  fetch("landing.html").then(r=>r.text()).then(t=>{
    document.getElementById("view-landing").innerHTML = t;
    route();
  }).catch(()=>route());
}
boot();
