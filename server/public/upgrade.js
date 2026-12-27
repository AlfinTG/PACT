/* v1.1: one-use link redemption on top of the base UI */
(function(){
  var orig = window.reqCard;
  window.reqCard = function(r, actions){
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
  window.redeemLink = async function(link){
    try {
      var r = await fetch("/api/redeem", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ link: link }) });
      var j = await r.json();
      if(j && j.ok && j.state){ S = apiMap(j.state); toast("Link used once. " + fmt(j.request.price) + " paid to " + j.request.shop + ". Link closed."); render(); }
      else toast((j && j.reason) || "Could not use this link.");
    } catch(e){ toast("Could not reach the server."); }
  };
})();
