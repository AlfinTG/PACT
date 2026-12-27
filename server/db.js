const URL = process.env.DATABASE_URL || "";
let pool = null;
let mem = null;
const PERMIT = { id: "PACT-RIYA-01", student: "Riya", parent: "Ramesh", budget: 2000, cap: 1500, auto_under: 800, shops: ["Amazon", "Flipkart", "Myntra", "Stationery"], paused: false };

function usingDB() { return !!URL; }

async function init() {
  if (!URL) { mem = { permit: Object.assign({}, PERMIT), requests: [], logs: [], payments: [] }; return; }
  const { Pool } = require("pg");
  pool = new Pool({ connectionString: URL, ssl: { rejectUnauthorized: false }, max: 4 });
  await pool.query(`create table if not exists permits (
    id text primary key, student text, parent text, budget int, cap int, auto_under int, shops text[], paused boolean, updated_at timestamptz default now())`);
  await pool.query(`create table if not exists requests (
    id text primary key, permit_id text, item text, shop text, price int, status text, reason text, pay_link text, alt text, redeemed boolean default false, created_at timestamptz default now())`);
  await pool.query(`alter table requests add column if not exists redeemed boolean default false`);
  await pool.query(`create table if not exists logs (
    id bigserial primary key, permit_id text, request_id text, item text, shop text, price int, status text, reason text, created_at timestamptz default now())`);
  await pool.query(`create table if not exists payments (
    id text primary key, permit_id text, request_id text, provider text, mode text, external_id text, link text, amount int, status text, created_at timestamptz default now())`);
  const rows = await pool.query("select * from permits where id = $1", [PERMIT.id]);
  if (!rows.rows.length) {
    await pool.query("insert into permits (id,student,parent,budget,cap,auto_under,shops,paused) values ($1,$2,$3,$4,$5,$6,$7,false)",
      [PERMIT.id, PERMIT.student, PERMIT.parent, PERMIT.budget, PERMIT.cap, PERMIT.auto_under, PERMIT.shops]);
  }
}

async function getPermit() {
  if (!usingDB()) return mem.permit;
  const r = await pool.query("select * from permits where id = $1", [PERMIT.id]);
  return r.rows[0];
}
async function getRequests() {
  if (!usingDB()) return mem.requests.slice();
  const r = await pool.query("select * from requests where permit_id = $1 order by created_at desc limit 100", [PERMIT.id]);
  return r.rows;
}
async function getLogs() {
  if (!usingDB()) return mem.logs.slice();
  const r = await pool.query("select * from logs where permit_id = $1 order by created_at desc limit 100", [PERMIT.id]);
  return r.rows;
}
async function addRequest(req) {
  if (!usingDB()) { mem.requests.unshift(Object.assign({ redeemed: false }, req)); return req; }
  await pool.query("insert into requests (id,permit_id,item,shop,price,status,reason,pay_link,alt,redeemed) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    [req.id, PERMIT.id, req.item, req.shop, req.price, req.status, req.reason, req.pay_link || null, req.alt || null, !!req.redeemed]);
  return req;
}
async function updateRequest(id, patch) {
  if (!usingDB()) {
    const r = mem.requests.find(x => x.id === id);
    if (r) Object.assign(r, patch);
    return r;
  }
  const keys = Object.keys(patch), vals = keys.map(k => patch[k]);
  const sets = keys.map((k, i) => k + " = $" + (i + 1)).join(", ");
  const r = await pool.query("update requests set " + sets + " where id = $" + (keys.length + 1) + " returning *", vals.concat([id]));
  return r.rows[0];
}
async function updatePermit(patch) {
  if (!usingDB()) { Object.assign(mem.permit, patch); return mem.permit; }
  const keys = Object.keys(patch), vals = keys.map(k => patch[k]);
  const sets = keys.map((k, i) => k + " = $" + (i + 1)).join(", ");
  const r = await pool.query("update permits set " + sets + ", updated_at = now() where id = $" + (keys.length + 1) + " returning *", vals.concat([PERMIT.id]));
  return r.rows[0];
}
async function addLog(entry) {
  if (!usingDB()) {
    mem.logs.unshift(Object.assign({ at: new Date().toISOString() }, entry));
    if (mem.logs.length > 100) mem.logs.pop();
    return;
  }
  await pool.query("insert into logs (permit_id,request_id,item,shop,price,status,reason) values ($1,$2,$3,$4,$5,$6,$7)",
    [PERMIT.id, entry.request_id, entry.item, entry.shop, entry.price, entry.status, entry.reason]);
}

async function addPayment(p) {
  if (!usingDB()) { mem.payments.unshift(Object.assign({ created_at: new Date().toISOString() }, p)); return p; }
  await pool.query("insert into payments (id,permit_id,request_id,provider,mode,external_id,link,amount,status) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    [p.id, PERMIT.id, p.request_id, p.provider, p.mode, p.external_id || null, p.link || null, p.amount, p.status]);
  return p;
}
async function listPayments() {
  if (!usingDB()) return mem.payments.slice();
  const r = await pool.query("select * from payments where permit_id = $1 order by created_at desc limit 100", [PERMIT.id]);
  return r.rows;
}
async function findPayment(idOrExternal) {
  const all = await listPayments();
  return all.find(p => p.id === idOrExternal || p.external_id === idOrExternal);
}
async function updatePayment(id, patch) {
  if (!usingDB()) {
    const p = mem.payments.find(x => x.id === id);
    if (p) Object.assign(p, patch);
    return p;
  }
  const keys = Object.keys(patch), vals = keys.map(k => patch[k]);
  const sets = keys.map((k, i) => k + " = $" + (i + 1)).join(", ");
  const r = await pool.query("update payments set " + sets + " where id = $" + (keys.length + 1) + " returning *", vals.concat([id]));
  return r.rows[0];
}

async function clearAll() {
  if (!usingDB()) {
    mem.requests = []; mem.logs = []; mem.payments = [];
    Object.assign(mem.permit, PERMIT);
    return;
  }
  for (const t of ["payments", "logs", "requests"]) await pool.query("delete from " + t + " where permit_id = $1", [PERMIT.id]);
  await pool.query("update permits set budget=$2, cap=$3, auto_under=$4, shops=$5, paused=false, updated_at=now() where id=$1", [PERMIT.id, PERMIT.budget, PERMIT.cap, PERMIT.auto_under, PERMIT.shops]);
}

module.exports = { init, clearAll, getPermit, getRequests, getLogs, addRequest, updateRequest, updatePermit, addLog, addPayment, listPayments, findPayment, updatePayment, usingDB, PERMIT_ID: PERMIT.id };
