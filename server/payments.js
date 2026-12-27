// Payment partners PACT can plug into: Stripe, Razorpay, and UPI wallets.
// Live calls happen only when the provider keys are set. Otherwise PACT runs in demo mode
// and returns a clearly labelled simulated payment, so the demo never claims real money moved.
const crypto = require("crypto");

function configured(provider) {
  if (provider === "stripe") return !!process.env.STRIPE_SECRET_KEY;
  if (provider === "razorpay") return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  if (provider === "wallet") return !!process.env.WALLET_API_URL;
  return false;
}
function list() {
  return [
    { id: "stripe", name: "Stripe", kind: "card and global", live: configured("stripe"), env: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"] },
    { id: "razorpay", name: "Razorpay", kind: "cards, UPI, netbanking", live: configured("razorpay"), env: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"] },
    { id: "wallet", name: "UPI wallets", kind: "PhonePe, Paytm, GPay through one UPI link", live: configured("wallet"), env: ["WALLET_API_URL", "WALLET_API_KEY", "WALLET_WEBHOOK_SECRET"] }
  ];
}
function demo(provider, req) {
  const id = "demo_" + provider + "_" + crypto.randomBytes(4).toString("hex");
  return Promise.resolve({ provider, mode: "demo", external_id: id, link: "pact-pay://demo/" + id, status: "pending" });
}

async function create(provider, req) {
  if (!list().some(p => p.id === provider)) return { error: "unknown_provider" };
  const amount = Math.round(Number(req.price) * 100);
  if (!configured(provider)) return demo(provider, req);
  try {
    if (provider === "stripe") {
      const body = new URLSearchParams({ amount: String(amount), currency: "inr", capture_method: "manual", description: "PACT permit " + req.id + ": " + req.item + " at " + req.shop, "metadata[request_id]": req.id, "metadata[permit_id]": "PACT-RIYA-01" });
      const r = await fetch("https://api.stripe.com/v1/payment_intents", { method: "POST", headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded" }, body });
      const j = await r.json();
      if (!r.ok) return { error: "stripe_error", detail: j.error && j.error.message };
      return { provider, mode: "live", external_id: j.id, link: null, client_secret: j.client_secret, status: "pending" };
    }
    if (provider === "razorpay") {
      const auth = Buffer.from(process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET).toString("base64");
      const r = await fetch("https://api.razorpay.com/v1/payment_links", { method: "POST", headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" }, body: JSON.stringify({ amount, currency: "INR", description: "PACT permit " + req.id + ": " + req.item + " at " + req.shop, notes: { request_id: req.id }, callback_url: (process.env.PUBLIC_URL || "") + "/?paid=" + req.id, callback_method: "get" }) });
      const j = await r.json();
      if (!r.ok) return { error: "razorpay_error", detail: j.error && j.error.description };
      return { provider, mode: "live", external_id: j.id, link: j.short_url, status: "pending" };
    }
    if (provider === "wallet") {
      const r = await fetch(process.env.WALLET_API_URL, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (process.env.WALLET_API_KEY || "") }, body: JSON.stringify({ amount_paise: amount, currency: "INR", reference: req.id, note: "PACT permit: " + req.item + " at " + req.shop }) });
      const j = await r.json();
      if (!r.ok) return { error: "wallet_error", detail: j.message || "wallet refused" };
      return { provider, mode: "live", external_id: j.id || j.order_id, link: j.link || j.payment_url || null, status: "pending" };
    }
  } catch (e) {
    return { error: "provider_unreachable", detail: String(e.message || e) };
  }
}

// Webhooks: each partner signs the raw body. A bad signature is rejected.
function verify(provider, raw, headers) {
  if (provider === "razorpay") {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
    if (!secret) return { ok: false, why: "no_webhook_secret" };
    const want = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    const j = JSON.parse(raw);
    const p = j.payload || {};
    const ent = (p.payment && p.payment.entity) || (p.payment_link && p.payment_link.entity) || {};
    return { ok: want === (headers["x-razorpay-signature"] || ""), event: j.event, id: ent.id };
  }
  if (provider === "stripe") {
    const secret = process.env.STRIPE_WEBHOOK_SECRET || "";
    const sig = headers["stripe-signature"] || "";
    const parts = {}; sig.split(",").forEach(kv => { const i = kv.indexOf("="); if (i > 0) parts[kv.slice(0, i)] = kv.slice(i + 1); });
    if (!secret || !parts.t || !parts.v1) return { ok: false, why: "bad_signature_header" };
    const want = crypto.createHmac("sha256", secret).update(parts.t + "." + raw).digest("hex");
    const same = want.length === parts.v1.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(parts.v1));
    const ev = JSON.parse(raw);
    return { ok: same, event: ev.type, id: ev.data && ev.data.object && ev.data.object.id };
  }
  if (provider === "wallet") {
    const secret = process.env.WALLET_WEBHOOK_SECRET || "";
    const want = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    const ev = JSON.parse(raw);
    return { ok: !!secret && want === (headers["x-pact-signature"] || ""), event: ev.status, id: ev.id };
  }
  return { ok: false, why: "unknown_provider" };
}
function paid(event) {
  const e = String(event || "").toLowerCase();
  return ["payment_link.paid", "payment.captured", "payment_intent.succeeded", "payment_intent.amount_capturable_updated", "paid", "success", "captured"].includes(e);
}

module.exports = { list, create, verify, paid, configured };
