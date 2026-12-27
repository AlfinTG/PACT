const CATALOGUE = [
  { item: "Study lamp", shop: "Amazon", price: 1150 },
  { item: "Notebook set", shop: "Stationery", price: 600 },
  { item: "Kurta", shop: "Myntra", price: 899 },
  { item: "Wireless headphones", shop: "Amazon", price: 1900, alt: "Wired earphones, 549 on Amazon" },
  { item: "Gaming keyboard", shop: "Flipkart", price: 1650 },
  { item: "Gaming mouse", shop: "RapidDeals", price: 740 }
];
const SHOPS = ["Amazon", "Flipkart", "Myntra", "Stationery", "RapidDeals"];

function fmt(n) { return "Rs " + Number(n).toLocaleString("en-IN"); }

function findItem(text) {
  const t = String(text || "").toLowerCase();
  if (t.includes("mouse")) return CATALOGUE[5];
  if (t.includes("headphone") || t.includes("earphone") || t.includes("wired")) return CATALOGUE[3];
  if (t.includes("keyboard")) return CATALOGUE[4];
  if (t.includes("kurta")) return CATALOGUE[2];
  if (t.includes("lamp") || t.includes("light")) return CATALOGUE[0];
  if (t.includes("notebook") || t.includes("stationery") || t.includes("book")) return CATALOGUE[1];
  return null;
}

function spent(requests) { return requests.filter(r => r.status === "paid").reduce((a, r) => a + Number(r.price), 0); }
function left(permit, requests) { return Number(permit.budget) - spent(requests); }

function decide(permit, requests, c) {
  if (permit.paused) return { status: "blocked", reason: "The permit is paused, so nothing was paid. Resume it in Permit and ask again." };
  if (!permit.shops.map(s => s.toLowerCase()).includes(String(c.shop).toLowerCase())) return { status: "blocked", reason: c.shop + " is not on the allowed shop list. Nothing was paid there." };
  const dup = requests.find(r => r.status === "paid" && r.item === c.item);
  if (dup) return { status: "blocked", reason: "A " + c.item.toLowerCase() + " was already paid for this month (" + dup.id + "). A second one was not bought." };
  if (Number(c.price) > Number(permit.cap)) return { status: "waiting", reason: c.item + " costs " + fmt(c.price) + ", above the cap of " + fmt(permit.cap) + ". " + permit.parent + " was asked for one yes." };
  if (Number(c.price) > Number(permit.auto_under)) return { status: "waiting", reason: c.item + " costs " + fmt(c.price) + ", above the auto limit of " + fmt(permit.auto_under) + ". " + permit.parent + " was asked for one yes." };
  if (Number(c.price) > left(permit, requests)) return { status: "blocked", reason: "Only " + fmt(left(permit, requests)) + " is left this month. " + c.item + " costs " + fmt(c.price) + ", so it was not bought." };
  return { status: "paid", reason: fmt(c.price) + " for " + c.item.toLowerCase() + " on " + c.shop + " is under the auto limit of " + fmt(permit.auto_under) + ". Paid with a one-use link. That link is now closed." };
}

module.exports = { CATALOGUE, SHOPS, fmt, findItem, decide, spent, left };
