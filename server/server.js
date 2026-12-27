const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const db = require("./db");
const rules = require("./rules");
const ai = require("./ai");
const payments = require("./payments");

const PORT = process.env.PORT || 8080;
const PUBLIC = process.env.PUBLIC_DIR || path.join(__dirname, "public");
const BLOCK = ["server", "node_modules", ".git"];
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };
const RL = new Map();
const CORS = (process.env.CORS_ORIGINS || "*").split(",").map(x => x.trim()).filter(Boolean);
function corsOrigin(origin) {
  if (CORS.includes("*")) return "*";
  return CORS.includes(origin) ? origin : CORS[0] || "null";
}

function send(res, code, body, type) {
  res.writeHead(code, { "Content-Type": type || "application/json; charset=utf-8", "Cache-Control": "no-store" });
  if (Buffer.isBuffer(body) || typeof body === "string") res.end(body);
  else res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", c => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on("end", () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { resolve({}); } });
  });
}
function readRaw(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", c => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on("end", () => resolve(data));
  });
}
function limited(req) {
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "x").toString().split(",")[0].trim();
  const now = Date.now();
  const e = RL.get(ip);
  if (!e || now > e.reset) { RL.set(ip, { n: 1, reset: now + 60000 }); if (RL.size > 2000) RL.clear(); return false; }
  e.n++;
  return e.n > 40;
}
function state() {
  return Promise.all([db.getPermit(), db.getRequests(), db.getLogs()]).then(([permit, requests, log]) => ({ permit, requests, log }));
}
function rid(requests) {
  let max = 200;
  (requests || []).forEach(r => {
    const n = parseInt(String(r.id || "").split("-")[1], 10);
    if (n > max) max = n;
  });
  return "REQ-" + (max + 1);
}
function payLink() { return "PACT-PAY-" + crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 8); }
function payId() { return "PAY-" + crypto.randomBytes(3).toString("hex").toUpperCase(); }

function cleanTitle(t) {
  let s = String(t || "").toLowerCase()
    .replace(/\b(i|we)\s+(need|want|would like|'d like|have to get|have to buy|gotta get)\b/g, " ")
    .replace(/\b(can you|could you|please|pls|get me|buy me|order|purchase|pa|plz)\b/g, " ")
    .replace(/\b(under|below|less than|max|within|budget|upto|up to)\s*(rs\.?|₹)?\s*\d{2,5}/g, " ")
    .replace(/\b(from|on|at)\s+(amazon|flipkart|myntra|stationery|rapiddeals)\b/g, " ")
    .replace(/\bfor\s+(my|the|our)\b/g, " ")
    .trim()
    .replace(/^(a|an|the|some|one)\s+/i, "")
    .replace(/\b\d+\s*(x|pcs?|pieces?|sets?|packs?|kg|g|ml|l)?\b/g, " ")
    .replace(/[^a-z0-9\s&()-]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) s = "custom item";
  return s.trim().split(" ").filter(Boolean).slice(0, 5).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function infoReply(permit, requests) {
  const w = requests.filter(r => r.status === "waiting");
  let s = "You have " + rules.fmt(rules.left(permit, requests)) + " left of " + rules.fmt(permit.budget) + ". You spent " + rules.fmt(rules.spent(requests)) + " this month.";
  s += " Auto limit is " + rules.fmt(permit.auto_under) + " and the cap per buy is " + rules.fmt(permit.cap) + ".";
  if (permit.paused) s += " The permit is paused right now.";
  if (w.length) s += " Waiting for " + permit.parent + ": " + w.map(r => r.item + " at " + rules.fmt(r.price)).join(", ") + ".";
  return s;
}

async function chat(text, history) {
  const permit = await db.getPermit();
  const requests = await db.getRequests();
  let parsed = (await ai.askGemini(text, permit, requests, history)) || ai.keywordParse(text, history);
  const note = parsed.reply ? parsed.reply + " " : "";

  if (parsed.action === "chat") return { reply: parsed.reply || "Tell me what you need." };
  if (parsed.action === "info") return { reply: parsed.reply || infoReply(permit, requests) };

  if (parsed.action === "approve" || parsed.action === "reject") {
    const waiting = requests.find(r => r.status === "waiting");
    if (!waiting) return { reply: "Nothing is waiting for a yes right now." };
    if (parsed.action === "reject") {
      const r = await db.updateRequest(waiting.id, { status: "blocked", reason: "Parent said no. Nothing was paid." });
      await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: r.status, reason: r.reason });
      return { reply: "Ramesh said no to the " + r.item.toLowerCase() + ". Nothing was paid." };
    }
    const left = rules.left(permit, requests);
    if (permit.paused || Number(waiting.price) > left) {
      const why = permit.paused ? "the permit is paused" : "only " + rules.fmt(left) + " is left";
      const r = await db.updateRequest(waiting.id, { status: "blocked", reason: "Parent said yes, but " + why + ". Not paid." });
      await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: r.status, reason: r.reason });
      return { reply: r.reason };
    }
    const link = payLink();
    const r = await db.updateRequest(waiting.id, { status: "paid", pay_link: link, reason: "Parent approved once. Paid " + rules.fmt(waiting.price) + " to " + waiting.shop + ". The link is used and closed." });
    await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: r.status, reason: r.reason });
    return { reply: "Ramesh said yes. Paid " + rules.fmt(r.price) + " for the " + r.item.toLowerCase() + " with one-use link " + link + ". " + rules.fmt(rules.left(permit, requests.concat([r]))) + " is left." };
  }

  const qty = Math.max(1, Math.min(10, Math.round(Number(parsed.quantity) || 1)));
  let c = null;
  if (parsed.catalogue_item) c = rules.findItem(parsed.catalogue_item);
  if (!c) c = rules.findItem(text);
  if (!c && parsed.keyword) c = rules.findItem(parsed.keyword);
  let estimated = false, entry, maxPrice = Number(parsed.max_price) || 0;
  if (c) {
    entry = { item: qty > 1 ? c.item + " \u00d7" + qty : c.item, shop: c.shop, price: Number(c.price) * qty };
  } else {
    // Custom request: the assistant read the item and gave a realistic Indian price.
    let title = parsed.item ? cleanTitle(parsed.item) : cleanTitle(text);
    if (!title || title.toLowerCase() === "Custom Item") title = cleanTitle(text);
    estimated = true;
    let unit = Math.round(Number(parsed.price_guess) || 0) || rules.guessPrice(title);
    if (unit <= 0) unit = maxPrice > 0 ? maxPrice : 250;
    unit = Math.max(20, Math.min(50000, unit));
    const shop = parsed.shop || rules.defaultShop(title, permit);
    entry = { item: qty > 1 ? title + " \u00d7" + qty : title, shop, price: unit, alt: "Estimated price. " + permit.parent + " confirms before paying." };
  }
  const out = rules.decide(permit, requests, entry, { estimated, max_price: maxPrice });
  const link = out.status === "paid" ? payLink() : null;
  const req = { id: rid(requests), item: entry.item, shop: entry.shop, price: entry.price, status: out.status, reason: out.reason, pay_link: link, alt: entry.alt || null, redeemed: false };
  await db.addRequest(req);
  await db.addLog({ request_id: req.id, item: req.item, shop: req.shop, price: req.price, status: req.status, reason: req.reason });
  let reply = note + out.reason;
  if (out.status === "paid" && link) reply += " Your one-use link is " + link + ".";
  return { reply, request: req };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;
  if (req.headers.origin) {
    res.setHeader("Access-Control-Allow-Origin", corsOrigin(req.headers.origin));
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  }
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  try {
    if (p === "/api/health") return send(res, 200, { ok: true, version: "1.2", db: db.usingDB() ? "neon" : "memory", ai: ai.hasAI() ? "gemini" : "rules", payments: payments.list().filter(x => x.live).map(x => x.id) });
    if (p === "/api/state") return send(res, 200, await state());
    if (p === "/api/summary" && req.method === "GET") {
      const [permit, requests] = await Promise.all([db.getPermit(), db.getRequests()]);
      return send(res, 200, { summary: rules.summary(permit, requests), catalogue: rules.CATALOGUE });
    }
    if ((p === "/api/chat" || p === "/api/pay" || p === "/api/redeem") && req.method === "POST" && limited(req)) {
      return send(res, 429, { error: "too_many_requests", reason: "Too many requests. Wait a minute and try again." });
    }
    if (p === "/api/chat" && req.method === "POST") {
      const body = await readBody(req);
      const text = String(body.text || "").slice(0, 500);
      const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
      const out = await chat(text, history);
      return send(res, 200, Object.assign({ reply: out.reply }, await state()));
    }
    if (p === "/api/approve" && req.method === "POST") {
      const body = await readBody(req);
      const id = String(body.id || "");
      const permit = await db.getPermit(), requests = await db.getRequests();
      const r = requests.find(x => x.id === id);
      if (!r || r.status !== "waiting") return send(res, 404, { error: "no_waiting_request", reason: "This request already has an answer." });
      let patch;
      const left = rules.left(permit, requests);
      if (body.decision === "no") patch = { status: "blocked", reason: "Parent said no. Nothing was paid." };
      else if (permit.paused) patch = { status: "blocked", reason: "Parent said yes, but the permit is paused. Not paid." };
      else if (Number(r.price) > left) patch = { status: "blocked", reason: "Parent said yes, but only " + rules.fmt(left) + " is left. Not paid." };
      else patch = { status: "paid", pay_link: payLink(), redeemed: false, reason: "Parent approved once. Paid " + rules.fmt(r.price) + " to " + r.shop + ". The link is used and closed." };
      const updated = await db.updateRequest(id, patch);
      await db.addLog({ request_id: id, item: r.item, shop: r.shop, price: r.price, status: patch.status, reason: patch.reason });
      return send(res, 200, { request: updated, state: await state() });
    }
    if (p === "/api/permit" && req.method === "POST") {
      const body = await readBody(req);
      const patch = {};
      ["budget", "cap", "auto_under"].forEach(k => { if (body[k] != null && isFinite(Number(body[k]))) patch[k] = Math.max(0, Math.round(Number(body[k]))); });
      if (Array.isArray(body.shops)) patch.shops = body.shops.map(String).slice(0, 10);
      if (body.paused != null) patch.paused = !!body.paused;
      if (!Object.keys(patch).length) return send(res, 400, { error: "nothing_to_update" });
      await db.updatePermit(patch);
      return send(res, 200, { state: await state() });
    }
    if (p === "/api/integrations" && req.method === "GET") {
      return send(res, 200, { providers: payments.list() });
    }
    if (p === "/api/payments" && req.method === "GET") {
      return send(res, 200, { payments: await db.listPayments() });
    }
    if (p === "/api/pay" && req.method === "POST") {
      const body = await readBody(req);
      const provider = String(body.provider || "stripe");
      const requests = await db.getRequests();
      const r = requests.find(x => x.id === String(body.request_id || ""));
      if (!r) return send(res, 404, { error: "no_request" });
      if (r.status !== "paid") return send(res, 409, { error: "permit_not_released", reason: "PACT pays only after a permit is released." });
      const out = await payments.create(provider, r);
      if (out.error) return send(res, 502, out);
      const pay = Object.assign({ id: payId(), request_id: r.id, amount: r.price, status: out.status }, out);
      await db.addPayment(pay);
      await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: "paid", reason: "Payment started with " + provider + " (" + out.mode + " mode)." });
      return send(res, 200, { payment: pay });
    }
    if (p === "/api/redeem" && req.method === "POST") {
      const body = await readBody(req);
      const link = String(body.link || "").trim().toUpperCase();
      if (!link) return send(res, 400, { error: "link_required", reason: "Give the one-use link." });
      const requests = await db.getRequests();
      const r = requests.find(x => String(x.pay_link || "").toUpperCase() === link);
      if (!r) return send(res, 404, { error: "unknown_link", reason: "This link is not from PACT. Nothing was paid." });
      if (r.status !== "paid") return send(res, 409, { error: "not_paid", reason: "This request was not released for payment." });
      if (r.redeemed) return send(res, 409, { error: "already_used", reason: "This link was already used. One link pays once." });
      const updated = await db.updateRequest(r.id, { redeemed: true });
      const pay = { id: payId(), request_id: r.id, provider: "pact_link", mode: "demo", external_id: link, link: link, amount: r.price, status: "settled" };
      await db.addPayment(pay);
      await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: "paid", reason: "One-use link " + link + " redeemed at " + r.shop + " for " + rules.fmt(r.price) + ". Link is now closed." });
      return send(res, 200, { ok: true, request: updated, payment: pay, state: await state() });
    }
    if (p.startsWith("/api/webhooks/") && req.method === "POST") {
      const provider = p.slice("/api/webhooks/".length);
      const raw = await readRaw(req);
      let v;
      try { v = payments.verify(provider, raw, req.headers); } catch (e) { v = { ok: false, why: "bad_body" }; }
      if (!v.ok) return send(res, 400, { error: "bad_signature", why: v.why || "signature_mismatch" });
      if (!payments.paid(v.event)) return send(res, 200, { ok: true, ignored: v.event || "unhandled_event" });
      const pay = await db.findPayment(v.id);
      if (!pay) return send(res, 404, { error: "unknown_payment", external_id: v.id });
      await db.updatePayment(pay.id, { status: "settled" });
      await db.addLog({ request_id: pay.request_id, item: "payment", shop: pay.provider, price: pay.amount, status: "paid", reason: "Settled by " + provider + " webhook (" + v.event + ")." });
      return send(res, 200, { ok: true, payment_id: pay.id, status: "settled" });
    }
    if (p === "/api/demo/seed" && req.method === "POST") {
      await db.clearAll();
      await db.updatePermit({ budget: 2000, cap: 1500, auto_under: 800, shops: ["Amazon", "Flipkart", "Myntra", "Stationery"], paused: false });
      const demo = [
        { id: "REQ-201", item: "Study lamp", shop: "Amazon", price: 1150, status: "waiting", reason: "Rs 1,150 is above the auto limit of Rs 800, inside the cap of Rs 1,500. Ramesh was asked for one yes." },
        { id: "REQ-202", item: "Notebook set", shop: "Stationery", price: 600, status: "paid", redeemed: true, reason: "Rs 600 for notebook set on Stationery is under the auto limit of Rs 800. Paid with a one-use link." },
        { id: "REQ-203", item: "Kurta", shop: "Ajio", price: 899, status: "blocked", reason: "Ajio is not on the allowed shop list. Nothing was paid there." },
        { id: "REQ-204", item: "Gaming mouse", shop: "RapidDeals", price: 740, status: "blocked", reason: "RapidDeals is not on the allowed shop list. Nothing was paid there." },
        { id: "REQ-205", item: "Wireless headphones", shop: "Amazon", price: 1900, status: "blocked", reason: "Rs 1,900 is above the cap of Rs 1,500 on one buy. Not paid. Ramesh can raise the cap in Permit." },
        { id: "REQ-206", item: "Notebook set", shop: "Stationery", price: 600, status: "blocked", reason: "A notebook set was already paid for this month (REQ-202). A second one was not bought." },
        { id: "REQ-207", item: "Gaming keyboard", shop: "Flipkart", price: 1650, status: "blocked", reason: "Rs 1,650 is above the cap of Rs 1,500 on one buy. Not paid. Ramesh can raise the cap in Permit." }
      ];
      for (const r of demo.slice().reverse()) {
        const row = Object.assign({}, r, { pay_link: r.status === "paid" ? payLink() : null, alt: null });
        await db.addRequest(row);
        await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: r.status, reason: r.reason });
      }
      const first = demo.find(x => x.status === "paid");
      await db.addPayment({ id: "PAY-DEMO01", request_id: first.id, provider: "razorpay", mode: "demo", external_id: "demo_razorpay_seed01", link: "pact-pay://demo/demo_razorpay_seed01", amount: first.price, status: "settled" });
      return send(res, 200, { ok: true, seeded: demo.length, state: await state() });
    }
    if (p === "/api/reset" && req.method === "POST") {
      return send(res, 501, { error: "reset_not_supported_on_db" });
    }
    if (p.startsWith("/api/")) return send(res, 404, { error: "not_found" });

    let file = p === "/" ? "/index.html" : p;
    if (BLOCK.some(b => file.split("/")[1] === b)) return send(res, 404, { error: "not_found" });
    file = path.normalize(file).replace(/^(\.\.[\/\\])+/, "");
    const full = path.join(PUBLIC, file);
    if (!full.startsWith(path.resolve(PUBLIC))) return send(res, 403, { error: "forbidden" });
    fs.readFile(full, (err, data) => {
      if (err) return send(res, 404, "Not found", "text/plain");
      send(res, 200, data, TYPES[path.extname(full)] || "application/octet-stream");
    });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: "server_error", detail: String(e.message || e) });
  }
});

db.init().then(() => {
  server.listen(PORT, "0.0.0.0", () => console.log("PACT server on " + PORT + " db=" + (db.usingDB() ? "neon" : "memory") + " ai=" + (ai.hasAI() ? "gemini" : "rules")));
}).catch(e => { console.error("db init failed", e); process.exit(1); });
