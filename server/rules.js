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

// Match a catalogue item from free text. Clear aliases first, then exact words.
function findItem(text) {
  const t = " " + String(text || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim() + " ";
  if (t.trim().length < 2) return null;
  const has = re => re.test(t);
  if (has(/mouse pad/)) return CATALOGUE.find(c => c.item === "Mouse pad");
  if (has(/\b(mouse)\b/)) return CATALOGUE.find(c => c.item === "Gaming mouse");
  if (has(/\b(keyboard)\b/)) return CATALOGUE.find(c => c.item === "Gaming keyboard");
  if (has(/wireless\s+(headphone|earphone|earbud)|headphone|headset/)) return CATALOGUE.find(c => c.item === "Wireless headphones");
  if (has(/earphone|earbud|wired/)) return CATALOGUE.find(c => c.item === "Wired earphones");
  if (has(/notebook|note book|register/)) return CATALOGUE.find(c => c.item === "Notebook set");
  if (has(/\b(kurta|kurti)\b/)) return CATALOGUE.find(c => c.item === "Kurta");
  if (has(/\b(lamp|table light|study light|desk light)\b/)) return CATALOGUE.find(c => c.item === "Study lamp");
  if (has(/umbrella|rain coat|raincoat/)) return CATALOGUE.find(c => c.item === "Umbrella");
  if (has(/water bottle|bottle/)) return CATALOGUE.find(c => c.item === "Steel water bottle");
  if (has(/power ?bank/)) return CATALOGUE.find(c => c.item === "Power bank");
  if (has(/usb|type c|charger/)) return CATALOGUE.find(c => c.item === "USB-C charger");
  if (has(/backpack|bag\b/)) return CATALOGUE.find(c => c.item === "Backpack");
  if (has(/alarm clock|clock/)) return CATALOGUE.find(c => c.item === "Alarm clock");
  if (has(/extension|extension board|power strip|plug board/)) return CATALOGUE.find(c => c.item === "Extension board");
  if (has(/phone stand|mobile stand/)) return CATALOGUE.find(c => c.item === "Phone stand");
  if (has(/desk fan|table fan/)) return CATALOGUE.find(c => c.item === "Desk fan");
  if (has(/geometry box|compass box/)) return CATALOGUE.find(c => c.item === "Geometry box");
  if (has(/bedsheet|bed sheet/)) return CATALOGUE.find(c => c.item === "Bedsheet");
  if (has(/hanger/)) return CATALOGUE.find(c => c.item === "Hangers (pack of 6)");
  if (has(/slipper|chappal|flip flop/)) return CATALOGUE.find(c => c.item === "House slippers");
  if (has(/t shirt|tshirt|tee\b/)) return CATALOGUE.find(c => c.item === "T-shirt");
  if (has(/\bsocks?\b/)) return CATALOGUE.find(c => c.item === "Socks (pack of 3)");
  if (has(/\btowel\b/)) return CATALOGUE.find(c => c.item === "Towel");
  if (has(/\bcap\b/)) return CATALOGUE.find(c => c.item === "Cap");
  if (has(/gel pen|\bpen\b|pens\b/)) return CATALOGUE.find(c => c.item === "Gel pens (pack of 5)");
  if (has(/highlighter/)) return CATALOGUE.find(c => c.item === "Highlighter set");
  if (has(/sticky note|post it/)) return CATALOGUE.find(c => c.item === "Sticky notes");
  if (has(/answer pad|exam pad|answer sheet/)) return CATALOGUE.find(c => c.item === "Exam answer pads");
  if (has(/drawing book|sketch book/)) return CATALOGUE.find(c => c.item === "Drawing book");
  if (has(/\bstapler\b/)) return CATALOGUE.find(c => c.item === "Stapler");
  if (has(/calculator/)) return CATALOGUE.find(c => c.item === "Scientific calculator");
  if (has(/\bfolder\b|file cover/)) return CATALOGUE.find(c => c.item === "File folder");
  if (has(/printed notes|notes\b|photocopy/)) return CATALOGUE.find(c => c.item === "Printed notes");
  if (has(/lab coat|apron/)) return CATALOGUE.find(c => c.item === "Lab coat");
  if (has(/id card|id holder/)) return CATALOGUE.find(c => c.item === "ID card holder");
  if (has(/correction/)) return CATALOGUE.find(c => c.item === "Correction pen");
  let best = null, bestScore = 0;
  const low = t.trim();
  for (const c of CATALOGUE) {
    const base = c.item.toLowerCase().replace(/\(.*?\)/g, "").trim();
    let score = 0;
    if (low.includes(base)) score += 10 + base.length;
    else {
      const words = base.split(/\s+/).filter(w => w.length > 2);
      const hits = words.filter(w => low.includes(w) || low.includes(w.replace(/s$/, ""))).length;
      if (words.length > 1 && hits === words.length) score += hits * 3 + 4;
    }
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return bestScore >= 8 ? best : null;
}

// Rough Indian price for items outside the catalogue. Used only when the LLM gives no price.
const GUESS = [
  [/bucket|mug|cup\b/, 199], [/phone cover|mobile cover|phone case/, 199], [/protein|whey/, 1499],
  [/toothpaste|tooth ?brush/, 99], [/soap|detergent|shampoo|conditioner/, 149], [/mirror/, 199],
  [/\block\b/, 249], [/screwdriver|tool ?kit/, 399], [/tiffin|lunch box/, 399], [/broom|dustbin|dust pan/, 199],
  [/bedsheet|pillow cover/, 599], [/charger cable|cable\b/, 249], [/earbuds?|tws/, 1199],
  [/snacks|chips|biscuit|maggi|noodles|coffee|tea\b/, 120], [/crepe|stationery set/, 199]
];
function guessPrice(item) {
  const t = String(item || "").toLowerCase();
  for (const [re, p] of GUESS) if (re.test(t)) return p;
  return 0;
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
    return { status: "waiting", reason: label + " is not in the store catalogue. PACT estimates " + fmt(c.price) + " at " + c.shop + " from its price guide. " + permit.parent + " must confirm this price once." };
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

module.exports = { CATALOGUE, SHOPS, fmt, findItem, guessPrice, defaultShop, baseItem, decide, spent, left, summary };
