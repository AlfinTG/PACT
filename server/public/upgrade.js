/* PACT client layer: brand v2 (Permit Ring), craft layer, one-use link redemption, copy clean-up */
(function(){
  if(typeof document !== "undefined" && !document.getElementById("pact-brand")){
    var link = document.createElement("link");
    link.id = "pact-brand"; link.rel = "stylesheet"; link.href = "brand.css";
    document.head.appendChild(link);
  }
  if(typeof document !== "undefined" && !document.getElementById("pact-craft")){
    var cl = document.createElement("link");
    cl.id = "pact-craft"; cl.rel = "stylesheet"; cl.href = "craft.css";
    document.head.appendChild(cl);
    var cj = document.createElement("script");
    cj.id = "pact-craft-js"; cj.src = "craft.js";
    if(document.body) document.body.appendChild(cj);
    else document.addEventListener("DOMContentLoaded", function(){ document.body.appendChild(cj); });
  }

  var MARK = '<svg viewBox="0 0 40 40" role="img" aria-label="PACT">' +
    '<defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4A2363"/><stop offset="1" stop-color="#1A0B2E"/></linearGradient></defs>' +
    '<rect width="40" height="40" rx="12" fill="url(#pg)"/>' +
    '<circle cx="20" cy="20" r="9.2" fill="none" stroke="#D9F76B" stroke-width="2.6"/>' +
    '<path d="M15.6 20.4l3.1 3.2 5.9-6.9" fill="none" stroke="#D9F76B" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';
  var BIG = '<svg class="sp-mark" viewBox="0 0 64 64" width="88" height="88" aria-hidden="true">' +
    '<rect x="4" y="4" width="56" height="56" rx="18" fill="#2B1240" stroke="#D9F76B" stroke-opacity=".25" stroke-width="2"/>' +
    '<circle cx="32" cy="32" r="15" fill="none" stroke="#D9F76B" stroke-width="4"/>' +
    '<path d="M25 32.5l5 5 9.5-11" fill="none" stroke="#F6F2FB" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';
  function brandify(root){
    (root || document).querySelectorAll(".logo .mark").forEach(function(el){
      if(el.getAttribute("data-brand") === "1") return;
      el.setAttribute("data-brand", "1");
      el.innerHTML = MARK;
    });
    var w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, null);
    var n;
    while((n = w.nextNode())){
      if(!n.nodeValue) continue;
      var v = n.nodeValue;
      if(v.indexOf(" \u00b7 ") !== -1) v = v.split(" \u00b7 ").join(", ");
      if(v === "SHOWCASE ACCESS") v = "Showcase access";
      if(v.indexOf("Rs ") !== -1) v = v.replace(/\bRs (?=\d)/g, "\u20b9");
      if(v === "Green means paid inside your rules. \"Needs your yes\" waits for you. \"Not paid\" shows the exact rule that stopped it.") v = "Paid means inside your rules. \"Needs your yes\" waits for you. \"Not paid\" shows the exact rule that stopped it.";
      if(v !== n.nodeValue) n.nodeValue = v;
    }
  }
  function favicon(){
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="12" fill="#1A0B2E"/><circle cx="20" cy="20" r="9.2" fill="none" stroke="#D9F76B" stroke-width="2.6"/><path d="M15.6 20.4l3.1 3.2 5.9-6.9" fill="none" stroke="#D9F76B" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var old = document.querySelector('link[rel="icon"]');
    if(old) old.remove();
    var l = document.createElement("link"); l.rel = "icon"; l.type = "image/svg+xml";
    l.href = "data:image/svg+xml," + encodeURIComponent(svg);
    document.head.appendChild(l);
  }
  function start(){
    var sp = document.querySelector("#splash .sp-mark");
    if(sp && !sp.getAttribute("data-brand")){ sp.outerHTML = BIG; document.querySelector("#splash .sp-mark").setAttribute("data-brand", "1"); }
    brandify(document);
    favicon();
    try {
      var mo = new MutationObserver(function(){ brandify(document); });
      mo.observe(document.body, { childList:true, subtree:true });
    } catch(e){}
  }
  if(typeof document !== "undefined"){
    if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  }

  function attachRedeem(){
    var orig = window.reqCard;
    if(!orig || orig._pactBrand) return;
    var wrapped = function(r, actions){
      var h = orig(r, actions);
      if(r.status === "paid" && r.link){
        if(r.redeemed){
          h = h.replace('<span class="meta">Used and closed</span>', '<span class="meta">Used once, now closed</span>');
        } else {
          h = h.replace('<span class="meta">Used and closed</span>', '<button class="btn sm green" onclick="redeemLink(\'' + r.link + '\')">Use link now</button><span class="meta">Open, pays once</span>');
        }
      }
      return h;
    };
    wrapped._pactBrand = true;
    window.reqCard = wrapped;
  }
  attachRedeem();
  window.redeemLink = async function(link){
    try {
      var r = await fetch((typeof apiUrl === "function" ? apiUrl("/api/redeem") : "/api/redeem"), { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ link: link }) });
      var j = await r.json();
      if(j && j.ok && j.state){ if(typeof S !== "undefined") S = apiMap(j.state); toast("Link used once. " + fmt(j.request.price) + " paid to " + j.request.shop + ". Link closed."); render(); }
      else toast((j && j.reason) || "Could not use this link.");
    } catch(e){ toast("Could not reach the server."); }
  };
})();
