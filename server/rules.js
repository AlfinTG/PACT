const CATALOGUE = [
  { item: "Study lamp", shop: "Amazon", price: 1150 },
  { item: "Wired earphones", shop: "Amazon", price: 549 },
  { item: "Notebook set", shop: "Stationery", price: 600 },
  { item: "Kurta", shop: "Myntra", price: 899 },
  { item: "Wireless headphones", shop: "Amazon", price: 1900, alt: "Wired earphones, ₹549 on Amazon" },
  { item: "Gaming keyboard", shop: "Flipkart", price: 1650 },
  { item: "Gaming mouse", shop: "RapidDeals", price: 740 },
  { item: "USB-C charger", shop: "Amazon", price: 799 },
  { item: "Power bank", shop: "Amazon", price: 1199 },
  { item: "Steel water bottle", shop: "Amazon", price: 349 },
  { item: "Backpack", shop: "Amazon", price: 899 },
  { item: "Umbrella", shop: "Amazon", price: 499 },
  { item: "Alarm clock", shop: "Amazon", price: 449 },
  { item: "Extension board", shop: "Amazon", price: 549 },
  { item: "Phone stand", shop: "Amazon", price: 249 },
  { item: "Desk fan", shop: "Amazon", price: 1299 },
  { item: "Geometry box", shop: "Flipkart", price: 299 },
  { item: "Bedsheet", shop: "Flipkart", price: 699 },
  { item: "Hangers (pack of 6)", shop: "Flipkart", price: 249 },
  { item: "House slippers", shop: "Flipkart", price: 399 },
  { item: "Mouse pad", shop: "Flipkart", price: 199 },
  { item: "T-shirt", shop: "Myntra", price: 599 },
  { item: "Socks (pack of 3)", shop: "Myntra", price: 249 },
  { item: "Towel", shop: "Myntra", price: 349 },
  { item: "Cap", shop: "Myntra", price: 399 },
  { item: "Gel pens (pack of 5)", shop: "Stationery", price: 120 },
  { item: "Highlighter set", shop: "Stationery", price: 180 },
  { item: "Sticky notes", shop: "Stationery", price: 90 },
  { item: "Exam answer pads", shop: "Stationery", price: 150 },
  { item: "Drawing book", shop: "Stationery", price: 220 },
  { item: "Stapler", shop: "Stationery", price: 110 },
  { item: "Scientific calculator", shop: "Stationery", price: 599 },
  { item: "File folder", shop: "Stationery", price: 85 },
  { item: "Printed notes", shop: "Stationery", price: 160 },
  { item: "Lab coat", shop: "Stationery", price: 650 },
  { item: "ID card holder", shop: "Stationery", price: 60 },
  { item: "Correction pen", shop: "Stationery", price: 70 }
];
const SHOPS = ["Amazon", "Flipkart", "Myntra", "Stationery", "RapidDeals"];

function fmt(n) { return "Rs " + Number(n).toLocaleString("en-IN"); }

// Match a catalogue item from free text. Longer and more specific names win.
function findItem(text) {
  const t = String(text || "").toLowerCase().replace(/[^a-z0-9\s()-]/g, " ");
  if (!t.trim()) return null;
  let best = null, bestScore = 0;
  for (const c of CATALOGUE) {
    const base = c.item.toLowerCase().replace(/\(.*?\)/g, "").trim();
    let score = 0;
    if (t.includes(base)) score += 10 + base.length;
    else {
      const words = base.split(/\s+/).filter(w => w.length > 2);
      const hits = words.filter(w => t.includes(w) || t.includes(w.replace(/s$/, ""))).length;
      if (hits) score += hits * 2 + 4;
      if (words.length && hits === words.length) score += 4;
    }
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return bestScore >= 5 ? best : null;
}

// Pick the shop when the student does not name one.
function defaultShop(item, permit) {
  const name = String(item || "").toLowerCase();
  let want = "Amazon";
  if (/notebook|pen|pencil|highlighter|note|pad|book|folder|stapler|calculator|lab coat|id card|correction|geometry|drawing/.test(name)) want = "Stationery";
  else if (/kurta|shirt|tee|sock|towel|cap|jeans|hoodie/.test(name)) want = "Myntra";
  else if (/keyboard|mouse|bedsheet|hanger|slipper|charger|fan/.test(name)) want = "Flipkart";
  const pick = (permit.shops || []).find(s => s.toLowerCase() === want.toLowerCase());
  if (pick) return pick;
  return (permit.shops || [])[0] || "Amazon";
}

function spent(requests) { return requests.filter(r => r.status === "paid").reduce((a, r) => a + Number(r.price), 0); }
function left(permit, requests) { return Number(permit.budget) - spent(requests); }
function baseItem(name) { return String(name || "").replace(/\s*×(?:\d+)\s*$/, "").trim(); }

function decide(permit, requests, c, opts) {
  opts = opts || {};
  const label = c.item;
  if (permit.paused) return { status: "blocked", reason: "The permit is paused, so nothing was paid. Resume it in Permit and ask again." };
  if (!permit.shops.map(s => s.toLowerCase()).includes(String(c.shop).toLowerCase())) return { status: "blocked", reason: c.shop + " is not on the allowed shop list. Nothing was paid there." };
  if (opts.max_price && Number(c.price) > Number(opts.max_price)) return { status: "blocked", reason: "The closest price is " + fmt(c.price) + ", above your " + fmt(opts.max_price) + " budget for it. Nothing was paid." };
  const dup = requests.find(r => r.status === "paid" && baseItem(r.item).toLowerCase() === baseItem(c.item).toLowerCase());
  if (dup) return { status: "blocked", reason: "A " + baseItem(c.item).toLowerCase() + " was already paid for this month (" + dup.id + "). A second one was not bought." };
  if (Number(c.price) > Number(permit.cap)) return { status: "blocked", reason: label + " costs " + fmt(c.price) + ", above the cap of " + fmt(permit.cap) + " on one buy. Not paid. " + permit.parent + " can raise the cap in Permit." };
  if (Number(c.price) > left(permit, requests)) return { status: "blocked", reason: "Only " + fmt(left(permit, requests)) + " is left this month. " + label + " costs " + fmt(c.price) + ", so it was not bought." };
  if (opts.estimated) {
    return { status: "waiting", reason: label + " is not in the store catalogue. The AI estimates " + fmt(c.price) + " at " + c.shop + ". " + permit.parent + " must confirm this price once." };
  }
  if (Number(c.price) > Number(permit.auto_under)) {
    return { status: "waiting", reason: label + " costs " + fmt(c.price) + ", above the auto limit of " + fmt(permit.auto_under) + ". " + permit.parent + " was asked for one yes." };
  }
  return { status: "paid", reason: fmt(c.price) + " for " + label + " on " + c.shop + " is under the auto limit of " + fmt(permit.auto_under) + ". Paid with a one-use link." };
}

function summary(permit, requests) {
  const paid = requests.filter(r => r.status === "paid");
  const blocked = requests.filter(r => r.status === "blocked");
  const waiting = requests.filter(r => r.status === "waiting");
  return {
    budget: Number(permit.budget),
    spent: spent(requests),
    left: left(permit, requests),
    paidCount: paid.length,
    waitingCount: waiting.length,
    waitingAmount: waiting.reduce((a, r) => a + Number(r.price), 0),
    blockedCount: blocked.length,
    stoppedAmount: blocked.reduce((a, r) => a + Number(r.price), 0),
    openLinks: paid.filter(r => r.pay_link && !r.redeemed).length,
    autoPaid: paid.length,
    requests: requests.length
  };
}

module.exports = { CATALOGUE, SHOPS, fmt, findItem, defaultShop, baseItem, decide, spent, left, summary };
