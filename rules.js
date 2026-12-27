const SHOPS = ["Amazon","Flipkart","Myntra","Stationery"];
const CATALOGUE = [
  {key:"lamp", keys:["lamp","study","light"], item:"Study lamp", shop:"Amazon", price:1150},
  {key:"notebook", keys:["notebook","notes","stationery","pen"], item:"Notebook set", shop:"Stationery", price:600},
  {key:"kurta", keys:["kurta","dress","farewell","shirt"], item:"Kurta", shop:"Myntra", price:899},
  {key:"mouse", keys:["mouse","gaming mouse"], item:"Gaming mouse", shop:"RapidDeals", price:740},
  {key:"keyboard", keys:["keyboard"], item:"Gaming keyboard", shop:"Flipkart", price:1650},
  {key:"headphones", keys:["headphone","headset","earphone","audio"], item:"Wireless headphones", shop:"Amazon", price:1900, alt:"earbuds"},
  {key:"earbuds", keys:["earbud","wired","cheap ear"], item:"Wired earphones", shop:"Amazon", price:549}
];

function findItem(t){
  const w = (t||"").toLowerCase();
  for(const c of CATALOGUE){ if(c.keys.some(k=>w.includes(k))) return c; }
  return null;
}

function decide(c){
  const r = { id:"REQ-"+Math.floor(1000+Math.random()*9000), item:c.item, shop:c.shop, price:c.price, at:now(), status:"new", reason:"" };
  const already = S.requests.some(x=>x.item===r.item && x.status==="paid");
  if(S.paused){
    r.status="blocked"; r.reason="The permit is paused, so I did not pay. Resume it in the Permit tab.";
  } else if(!SHOPS.includes(r.shop)){
    r.status="blocked"; r.reason=r.shop+" is not on your allowed shop list, so I did not pay.";
  } else if(already){
    r.status="blocked"; r.reason="You already bought this item this month. I stopped a second one.";
  } else if(r.price > S.cap){
    r.status="waiting"; r.reason="This costs more than your "+rupees(S.cap)+" cap, so it needs your parent.";
  } else if(r.price > S.autoUnder){
    r.status="waiting"; r.reason="Above your auto-approve limit of "+rupees(S.autoUnder)+", so it needs your parent.";
  } else if(r.price > left()){
    r.status="blocked"; r.reason="Only "+rupees(left())+" is left this month. This costs "+rupees(r.price)+", so I did not pay.";
  } else {
    r.status="paid"; r.reason="Inside your rules. I paid "+rupees(r.price)+" to "+r.shop+". Link created, used and closed.";
  }
  S.requests.unshift(r); addLog(r); return r;
}

function replyFor(r, c){
  const a = c ? (CATALOGUE.find(x=>x.key===c.alt) || null) : null;
  if(r.status==="paid"){
    return "Done. I paid "+rupees(r.price)+" for the "+r.item.toLowerCase()+" at "+r.shop+". One link, one use, now closed.\nYou have "+rupees(left())+" left this month.";
  }
  if(r.status==="waiting"){
    let t = r.item+" is "+rupees(r.price)+" at "+r.shop+". That is above your rules, so I sent it to your parent for one yes.\n"+r.reason;
    if(a) t += "\nA cheaper option: "+a.item+" at "+rupees(a.price)+", which I could pay right now.";
    return t;
  }
  let t = "I did not pay. "+r.reason;
  if(a && r.price <= left()) t += "\nA cheaper option: "+a.item+" at "+rupees(a.price)+". Say \""+a.key+"\" and I will handle it.";
  return t;
}
