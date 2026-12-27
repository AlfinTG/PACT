const http = require("http");
const fs = require("fs");
const path = require("path");
const db = require("./db");
const rules = require("./rules");
const ai = require("./ai");
const payments = require("./payments");

const PORT = process.env.PORT || 8080;
const PUBLIC = process.env.PUBLIC_DIR || path.join(__dirname, "public");
const BLOCK = ["server", "node_modules", ".git"];
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };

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
function payLink() { return "PACT-PAY-" + Math.random().toString(36).slice(2, 8).toUpperCase(); }

async function chat(text) {
  const permit = await db.getPermit();
  const requests = await db.getRequests();
  let parsed = (await ai.askGemini(text, permit)) || ai.keywordParse(text);
  const note = parsed.reply ? parsed.reply + " " : "";

  if (parsed.action === "approve" || parsed.action === "reject") {
    const waiting = requests.find(r => r.status === "waiting");
    if (!waiting) return { reply: "Nothing is waiting for a yes right now." };
    if (parsed.action === "reject") {
      const r = await db.updateRequest(waiting.id, { status: "blocked", reason: "Parent said no. Nothing was paid." });
      await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: r.status, reason: r.reason });
      return { reply: "Your father said no to the " + r.item.toLowerCase() + ". Nothing was paid." };
    }
    const left = rules.left(permit, requests);
    if (permit.paused || Number(waiting.price) > left) {
      const why = permit.paused ? "the permit is paused" : "only " + rules.fmt(left) + " is left";
      const r = await db.updateRequest(waiting.id, { status: "blocked", reason: "Parent said yes, but " + why + ". Not paid." });
      await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: r.status, reason: r.reason });
      return { reply: r.reason };
    }
    const r = await db.updateRequest(waiting.id, { status: "paid", pay_link: payLink(), reason: "Parent approved once. Paid " + rules.fmt(waiting.price) + " to " + waiting.shop + ". The link is used and closed." });
    await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: r.status, reason: r.reason });
    return { reply: "Your father said yes. Paid " + rules.fmt(r.price) + " for the " + r.item.toLowerCase() + ". " + rules.fmt(rules.left(permit, requests.concat([r]))) + " is left." };
  }

  const c = rules.findItem(parsed.keyword || text) || rules.findItem(text);
  if (!c) return { reply: note + "I can help with a study lamp, notebook set, kurta, wireless headphones, gaming keyboard or gaming mouse. What do you need?" };
  const out = rules.decide(permit, requests, c);
  const req = { id: rid(requests), item: c.item, shop: c.shop, price: c.price, status: out.status, reason: out.reason, pay_link: out.status === "paid" ? payLink() : null, alt: c.alt || null };
  await db.addRequest(req);
  await db.addLog({ request_id: req.id, item: req.item, shop: req.shop, price: req.price, status: req.status, reason: req.reason });
  return { reply: note + out.reason, request: req };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;
  try {
    if (p === "/api/health") return send(res, 200, { ok: true, db: db.usingDB() ? "neon" : "memory", ai: ai.hasAI() ? "gemini" : "rules", payments: payments.list().filter(x => x.live).map(x => x.id) });
    if (p === "/api/state") return send(res, 200, await state());
    if (p === "/api/chat" && req.method === "POST") {
      const body = await readBody(req);
      const out = await chat(String(body.text || ""));
      return send(res, 200, Object.assign({ reply: out.reply }, await state()));
    }
    if (p === "/api/approve" && req.method === "POST") {
      const body = await readBody(req);
      const id = String(body.id || "");
      const permit = await db.getPermit(), requests = await db.getRequests();
      const r = requests.find(x => x.id === id);
      if (!r || r.status !== "waiting") return send(res, 404, { error: "no_waiting_request" });
      let patch;
      const left = rules.left(permit, requests);
      if (body.decision === "no") patch = { status: "blocked", reason: "Parent said no. Nothing was paid." };
      else if (permit.paused) patch = { status: "blocked", reason: "Parent said yes, but the permit is paused. Not paid." };
      else if (Number(r.price) > left) patch = { status: "blocked", reason: "Parent said yes, but only " + rules.fmt(left) + " is left. Not paid." };
      else patch = { status: "paid", pay_link: payLink(), reason: "Parent approved once. Paid " + rules.fmt(r.price) + " to " + r.shop + ". The link is used and closed." };
      const updated = await db.updateRequest(id, patch);
      await db.addLog({ request_id: id, item: r.item, shop: r.shop, price: r.price, status: patch.status, reason: patch.reason });
      return send(res, 200, { request: updated, state: await state() });
    }
    if (p === "/api/permit" && req.method === "POST") {
      const body = await readBody(req);
      const patch = {};
      ["budget", "cap", "auto_under"].forEach(k => { if (body[k] != null) patch[k] = Number(body[k]); });
      if (body.shops) patch.shops = body.shops;
      if (body.paused != null) patch.paused = !!body.paused;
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
      const pay = Object.assign({ id: "PAY-" + require("crypto").randomBytes(3).toString("hex").toUpperCase(), request_id: r.id, amount: r.price, status: out.status }, out);
      await db.addPayment(pay);
      await db.addLog({ request_id: r.id, item: r.item, shop: r.shop, price: r.price, status: "paid", reason: "Payment started with " + provider + " (" + out.mode + " mode)." });
      return send(res, 200, { payment: pay });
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
        { id: "REQ-201", item: "Study lamp", shop: "Amazon", price: 1150, status: "waiting", reason: "Rs 1,150 is above the auto limit of Rs 800 but inside the cap of Rs 1,500. Ramesh was asked for one yes." },
        { id: "REQ-202", item: "Notebook set", shop: "Stationery", price: 600, status: "paid", reason: "Rs 600 for notebook set on Stationery is under the auto limit of Rs 800. Paid with a one-use link. That link is now closed." },
        { id: "REQ-203", item: "Kurta", shop: "Ajio", price: 899, status: "blocked", reason: "Ajio is not on the allowed shop list. Nothing was paid there." },
        { id: "REQ-204", item: "Gaming mouse", shop: "RapidDeals", price: 740, status: "blocked", reason: "RapidDeals is not on the allowed shop list. Nothing was paid there." },
        { id: "REQ-205", item: "Wireless headphones", shop: "Amazon", price: 1900, status: "blocked", reason: "Rs 1,900 is above the cap of Rs 1,500 on one buy. Not paid. Raise the cap in Permit to allow it." },
        { id: "REQ-206", item: "Notebook set", shop: "Stationery", price: 600, status: "blocked", reason: "A notebook set was already paid for this month (REQ-202). A second one was not bought." },
        { id: "REQ-207", item: "Gaming keyboard", shop: "Flipkart", price: 1650, status: "blocked", reason: "Rs 1,650 is above the cap of Rs 1,500 on one buy. Not paid. Raise the cap in Permit to allow it." }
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
