// Local persistence for the DFS demo. Everything lives in this browser's localStorage.
import { seed } from './seed.js';
import { fail } from './errors.js';

export const STORAGE_KEY = 'dfsShipDemo.v1';
export const SCHEMA_VERSION = 1;
export const COLLECTIONS = ['users', 'clients', 'contacts', 'leads', 'tasks', 'notes', 'activity', 'requests',
  'quotes', 'orders', 'shipments', 'skus', 'moves', 'invoices'];

export let db = null;

export function load() {
  try { db = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { db = null; }
  if (!isObj(db) || db.version !== SCHEMA_VERSION) { db = seed(); save(); }
  else normalize(db);
  return db;
}
// Repair a stored database in place so missing settings/counters can never crash a page.
function normalize(d) {
  const def = seed();
  for (const c of COLLECTIONS) if (!Array.isArray(d[c])) d[c] = [];
  if (!isObj(d.settings)) d.settings = def.settings;
  const st = d.settings;
  if (!isStr(st.company)) st.company = def.settings.company;
  if (!isNum(st.defaultTaxRate)) st.defaultTaxRate = 0;
  if (!isObj(st.adapters)) st.adapters = def.settings.adapters;
  if (!isObj(st.backup)) st.backup = def.settings.backup;
  const b = st.backup;
  if (!Array.isArray(b.destinations)) b.destinations = [];
  b.destinations = b.destinations.filter(x => isObj(x) && isStr(x.target)).slice(0, 2);
  if (!['off', 'daily', 'weekly'].includes(b.schedule)) b.schedule = 'off';
  if (!isStr(b.time)) b.time = '02:00';
  if (!Array.isArray(b.history)) b.history = [];
  if (!isObj(d.counters)) d.counters = {};
  const MAP = { qr: 'requests', q: 'quotes', so: 'orders', sh: 'shipments', inv: 'invoices' };
  for (const [k, c] of Object.entries(MAP)) d.counters[k] = Math.max(Number.isInteger(d.counters[k]) ? d.counters[k] : 1000, ...d[c].map(r => +String(r.number || '').split('-')[1] || 0));
  d.orders.forEach(o => { if (o.status === 'shipping') o.status = 'packed'; }); // an interrupted shipment call
}
export let saveCount = 0;
export function save() { saveCount++; localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }

export function resetDemo() {
  const keepUser = db && db.session && db.session.userId;
  db = seed();
  if (keepUser && db.users.some(u => u.id === keepUser && u.active)) db.session = { userId: keepUser };
  save();
}

/* ---------- import validation (schema + shape). Returns an error message, or null when the file is usable. ---------- */
const ST = {
  role: ['admin', 'manager', 'warehouse', 'sales', 'client'], lead: ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'], client: ['active', 'prospect', 'inactive'],
  request: ['new', 'reviewing', 'quoted', 'declined'], quote: ['draft', 'sent', 'accepted', 'declined', 'ordered'], order: ['new', 'picking', 'packed', 'shipping', 'shipped', 'delivered', 'cancelled'],
  ship: ['label_created', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'exception'], invoice: ['draft', 'sent', 'paid', 'void'],
};
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = v => typeof v === 'string';
const isNum = v => typeof v === 'number' && Number.isFinite(v);
export function validateImport(obj) {
  try { checkImport(obj); return null; } catch (e) { if (e && e.importError) return e.message; return 'The file could not be read as a DFS export.'; }
}
function checkImport(obj) {
  const bad = msg => { const e = new Error(msg); e.importError = true; throw e; };
  const req = (cond, msg) => { if (!cond) bad(msg); };
  req(isObj(obj), 'File is not a JSON object.');
  req(obj.app === 'dfs-ship-crm', 'This file is not a DFS Ship & CRM export.');
  req(obj.version === SCHEMA_VERSION, `Unsupported export version (${obj.version}).`);
  for (const c of COLLECTIONS) req(Array.isArray(obj[c]), `Missing "${c}" list in the file.`);
  req(isObj(obj.settings), 'Settings are missing or not an object.');
  req(isObj(obj.counters), 'Counters are missing or not an object.');
  const ids = {};
  for (const c of COLLECTIONS) {
    ids[c] = new Set();
    obj[c].forEach((r, k) => {
      req(isObj(r), `${c}[${k}] is not a record.`);
      req(isStr(r.id) && r.id.trim(), `${c}[${k}] has no id.`);
      req(!ids[c].has(r.id), `${c} has a duplicate id "${r.id}".`);
      ids[c].add(r.id);
    });
  }
  const has = (c, id) => ids[c].has(id);
  const str = (v, where) => req(isStr(v), `${where} must be text.`);
  const oneOf = (v, list, where) => req(list.includes(v), `${where} has an invalid value "${v}".`);
  const items = (arr, where, sku) => { req(Array.isArray(arr), `${where}.items must be a list.`); arr.forEach((i, k) => { const w = `${where}.items[${k}]`; req(isObj(i), `${w} is not a line item.`); str(i.desc, `${w}.desc`); req(isNum(i.qty) && i.qty >= 0, `${w}.qty must be a number ≥ 0.`); req(isNum(i.unitPrice) && i.unitPrice >= 0, `${w}.unitPrice must be a number ≥ 0.`); if (sku && i.skuId != null) req(has('skus', i.skuId), `${w} points to a missing SKU.`); }); };
  const addr = (a, where) => { req(isObj(a), `${where} must be an address.`); ['line1', 'city', 'state', 'zip'].forEach(f => req(a[f] == null || isStr(a[f]), `${where}.${f} must be text.`)); };
  const numbered = (c, prefix) => { const seen = new Set(); obj[c].forEach((r, k) => { req(isStr(r.number) && new RegExp(`^${prefix}-\\d+$`).test(r.number), `${c}[${k}].number must look like ${prefix}-1001.`); req(!seen.has(r.number), `${c} has a duplicate number ${r.number}.`); seen.add(r.number); }); };
  obj.users.forEach((u, k) => { const w = `users[${k}]`; str(u.name, `${w}.name`); str(u.email, `${w}.email`); oneOf(u.role, ST.role, `${w}.role`); req(typeof u.active === 'boolean', `${w}.active must be true or false.`); if (u.role === 'client') req(has('clients', u.clientId), `${w} is a portal user without a valid client.`); });
  req(obj.users.some(u => u.role === 'admin' && u.active), 'The file has no active Admin user.');
  obj.clients.forEach((c, k) => { str(c.name, `clients[${k}].name`); addr(c.address, `clients[${k}].address`); oneOf(c.status, ST.client, `clients[${k}].status`); oneOf(c.defaultLoc, ['cc', 'br'], `clients[${k}].defaultLoc`); });
  obj.contacts.forEach((p, k) => { str(p.name, `contacts[${k}].name`); req(has('clients', p.clientId), `contacts[${k}] points to a missing client.`); });
  obj.leads.forEach((l, k) => { str(l.company, `leads[${k}].company`); oneOf(l.stage, ST.lead, `leads[${k}].stage`); req(isNum(+l.value), `leads[${k}].value must be a number.`); });
  obj.tasks.forEach((t, k) => { str(t.title, `tasks[${k}].title`); req(isStr(t.due) && /^\d{4}-\d{2}-\d{2}$/.test(t.due), `tasks[${k}].due must be a date.`); req(typeof t.done === 'boolean', `tasks[${k}].done must be true or false.`); });
  obj.notes.forEach((n, k) => str(n.body, `notes[${k}].body`));
  obj.activity.forEach((a, k) => { str(a.text, `activity[${k}].text`); str(a.at, `activity[${k}].at`); });
  numbered('requests', 'QR'); numbered('quotes', 'Q'); numbered('orders', 'SO'); numbered('shipments', 'SH'); numbered('invoices', 'INV');
  obj.requests.forEach((r, k) => { req(has('clients', r.clientId), `requests[${k}] points to a missing client.`); oneOf(r.status, ST.request, `requests[${k}].status`); req(isNum(r.volume), `requests[${k}].volume must be a number.`); });
  obj.quotes.forEach((q, k) => { req(has('clients', q.clientId), `quotes[${k}] points to a missing client.`); oneOf(q.status, ST.quote, `quotes[${k}].status`); items(q.items, `quotes[${k}]`, true); req(isNum(q.taxRate), `quotes[${k}].taxRate must be a number.`); });
  obj.orders.forEach((o, k) => { req(has('clients', o.clientId), `orders[${k}] points to a missing client.`); oneOf(o.status, ST.order, `orders[${k}].status`); oneOf(o.location, ['cc', 'br'], `orders[${k}].location`); items(o.items, `orders[${k}]`, true); addr(o.shipTo, `orders[${k}].shipTo`); });
  obj.shipments.forEach((s, k) => { const w = `shipments[${k}]`; req(has('orders', s.orderId), `${w} points to a missing order.`); oneOf(s.status, ST.ship, `${w}.status`); str(s.carrier, `${w}.carrier`); str(s.tracking, `${w}.tracking`); addr(s.shipTo, `${w}.shipTo`); req(Array.isArray(s.events) && s.events.length, `${w}.events must be a non-empty list.`); s.events.forEach((e, j) => { req(isObj(e) && isStr(e.at) && !Number.isNaN(Date.parse(e.at)), `${w}.events[${j}].at must be a date.`); oneOf(e.status, ST.ship, `${w}.events[${j}].status`); }); req(s.pod == null || (isObj(s.pod) && isStr(s.pod.signer) && isStr(s.pod.date)), `${w}.pod is malformed.`); });
  obj.skus.forEach((s, k) => { const w = `skus[${k}]`; str(s.sku, `${w}.sku`); str(s.name, `${w}.name`); req(has('clients', s.clientId), `${w} points to a missing client.`); req(isObj(s.onHand) && ['cc', 'br'].every(l => Number.isInteger(s.onHand[l]) && s.onHand[l] >= 0), `${w}.onHand must have whole, non-negative cc and br counts.`); req(Array.isArray(s.bom), `${w}.bom must be a list.`); s.bom.forEach((b, j) => req(isObj(b) && has('skus', b.skuId) && Number.isInteger(b.qty) && b.qty > 0, `${w}.bom[${j}] is malformed.`)); });
  obj.moves.forEach((m, k) => { req(has('skus', m.skuId), `moves[${k}] points to a missing SKU.`); req(isNum(m.qty), `moves[${k}].qty must be a number.`); oneOf(m.location, ['cc', 'br'], `moves[${k}].location`); });
  obj.invoices.forEach((i, k) => { req(has('clients', i.clientId), `invoices[${k}] points to a missing client.`); oneOf(i.status, ST.invoice, `invoices[${k}].status`); items(i.items, `invoices[${k}]`, false); req(isNum(i.taxRate), `invoices[${k}].taxRate must be a number.`); str(i.issued, `invoices[${k}].issued`); str(i.due, `invoices[${k}].due`); });
  const st = obj.settings;
  str(st.company, 'settings.company');
  req(isNum(st.defaultTaxRate), 'settings.defaultTaxRate must be a number.');
  req(isObj(st.adapters) && Object.values(st.adapters).every(v => typeof v === 'boolean'), 'settings.adapters must map adapter ids to true/false.');
  const b = st.backup;
  req(isObj(b), 'settings.backup is missing.');
  req(Array.isArray(b.destinations) && b.destinations.length <= 2, 'settings.backup.destinations must be a list of at most 2.');
  b.destinations.forEach((x, k) => { req(isObj(x) && isStr(x.id) && ['gdrive', 'dropbox', 'server'].includes(x.type) && isStr(x.target) && x.target.trim() && typeof x.enabled === 'boolean', `settings.backup.destinations[${k}] is malformed.`); });
  oneOf(b.schedule, ['off', 'daily', 'weekly'], 'settings.backup.schedule');
  req(isStr(b.time) && /^\d{2}:\d{2}$/.test(b.time), 'settings.backup.time must be HH:MM.');
  req(Array.isArray(b.history), 'settings.backup.history must be a list.');
  const MAP = { qr: 'requests', q: 'quotes', so: 'orders', sh: 'shipments', inv: 'invoices' };
  for (const [k, c] of Object.entries(MAP)) {
    const v = obj.counters[k];
    req(Number.isInteger(v) && v >= 1000, `counters.${k} must be a whole number (got ${JSON.stringify(v)}).`);
    const max = Math.max(1000, ...obj[c].map(r => +String(r.number).split('-')[1] || 0));
    req(v >= max, `counters.${k} (${v}) is behind existing ${c} numbers (${max}); new records would get duplicate numbers.`);
  }
}
export function replaceDb(obj) {
  normalize(obj);
  const keepUser = db && db.session && db.session.userId;
  db = obj;
  db.session = keepUser && db.users.some(u => u.id === keepUser && u.active) ? { userId: keepUser } : null;
  save();
}
export function exportData() {
  const copy = JSON.parse(JSON.stringify(db));
  delete copy.session;
  copy.exportedAt = new Date().toISOString();
  return copy;
}

let n = 0;
export const uid = p => p + Date.now().toString(36).slice(-5) + (n++).toString(36) + Math.random().toString(36).slice(2, 5);
const PREFIX = { qr: 'QR', q: 'Q', so: 'SO', sh: 'SH', inv: 'INV' };
export function nextNo(kind) { db.counters[kind] = (db.counters[kind] || 1000) + 1; return `${PREFIX[kind]}-${db.counters[kind]}`; }
export const byId = (coll, id) => db[coll].find(x => x.id === id);
export const me = () => (db && db.session ? byId('users', db.session.userId) : null);
export const nowIso = () => new Date().toISOString();

export function log(text, { clientId = null, leadId = null, type = 'info', ref = null } = {}) {
  db.activity.unshift({ id: uid('a'), at: nowIso(), text, clientId, leadId, type, ref, userId: me() ? me().id : null });
  if (db.activity.length > 600) db.activity.length = 600;
}

export function totals(items, taxRate = 0) {
  const sub = Math.round(items.reduce((s, i) => s + (+i.qty || 0) * (+i.unitPrice || 0), 0) * 100) / 100;
  const tax = Math.round(sub * (+taxRate || 0)) / 100;
  return { sub, tax, total: Math.round((sub + tax) * 100) / 100 };
}

export const LOCATIONS = { cc: 'Cathedral City, CA', br: 'Brunswick, OH' };
export const onHand = (sku, loc) => (sku.onHand && sku.onHand[loc]) || 0;
export const totalOnHand = sku => onHand(sku, 'cc') + onHand(sku, 'br');
export const isLow = sku => totalOnHand(sku) <= (+sku.reorderPoint || 0);

export function moveStock(sku, loc, qty, type, ref = '', note = '') {
  // invariant: stock is whole units and never goes negative
  if (!Number.isInteger(qty)) fail(`Stock moves must be whole units (got ${qty}).`);
  if (onHand(sku, loc) + qty < 0) fail(`${sku.sku}: not enough stock at ${LOCATIONS[loc]} (need ${-qty}, have ${onHand(sku, loc)}).`);
  sku.onHand[loc] = onHand(sku, loc) + qty;
  db.moves.unshift({ id: uid('m'), skuId: sku.id, location: loc, qty, type, ref, note, at: nowIso(), userId: me() ? me().id : null });
}
