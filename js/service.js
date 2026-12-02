/**
 * Data/service layer. The app has no server, so this layer plays the server's role:
 * every mutation of quote requests, quotes, orders, shipments and invoices goes through here,
 * re-checks the signed-in user's permission, validates the record's current state and input,
 * and throws a UserError with a clear message when a call is not allowed.
 */
import { db, byId, uid, nextNo, log, save, nowIso, totals, onHand, moveStock, me } from './store.js';
import { can, ROLES } from './perms.js';
import { adapter } from './adapters.js';
import { RATE_CARD, SERVICES } from './seed.js';
import { fail, need } from './errors.js';

const LABEL = { request: 'Quote request', quote: 'Quote', order: 'Order', invoice: 'Invoice', shipment: 'Shipment' };
const COLL = { request: 'requests', quote: 'quotes', order: 'orders', invoice: 'invoices', shipment: 'shipments' };
const NAMES = {
  request: { new: 'New', reviewing: 'Reviewing', quoted: 'Quoted', declined: 'Declined' },
  quote: { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', declined: 'Declined', ordered: 'Converted to order' },
  order: { new: 'New', picking: 'Picking', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' },
  invoice: { draft: 'Draft', sent: 'Sent', paid: 'Paid', void: 'Void' },
};
// allowed[kind][to] = statuses it may come from
const ALLOWED = {
  request: { reviewing: ['new', 'declined'], declined: ['new', 'reviewing'] },
  quote: { sent: ['draft'], accepted: ['sent'], declined: ['sent'], draft: ['declined'] },
  order: { picking: ['new'], cancelled: ['new', 'picking'], new: ['cancelled'] },
  invoice: { sent: ['draft'], void: ['draft', 'sent'] },
};
export function assertPerm(perm, what) {
  const u = me();
  if (!u) fail('Please sign in first.');
  if (!can(perm, u)) fail(`Not allowed: ${ROLES[u.role]} users cannot ${what}.`);
}
const get = (kind, id) => { const r = byId(COLL[kind], id); need(r, `${LABEL[kind]} not found.`); return r; };
function transition(kind, rec, to) {
  const from = rec.status;
  need(NAMES[kind][to], `Unknown status "${to}".`);
  need(from !== to, `${LABEL[kind]} ${rec.number} is already ${NAMES[kind][to]}.`);
  need((ALLOWED[kind][to] || []).includes(from), `${LABEL[kind]} ${rec.number} is ${NAMES[kind][from]} and cannot be marked ${NAMES[kind][to]}.`);
  rec.status = to;
}
const text = (v, label) => { const s = String(v ?? '').trim(); need(s, `${label} is required.`); return s; };
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const ref = (kind, r) => `#/${COLL[kind]}/${r.id}`;

export function validateItems(items, { allowEmpty = false, sku = true } = {}) {
  need(Array.isArray(items), 'Line items are missing.');
  need(allowEmpty || items.length, 'Add at least one line item.');
  return items.map((i, k) => {
    const desc = text(i.desc, `Line ${k + 1} description`);
    const qty = +i.qty; const unitPrice = Math.round((+i.unitPrice || 0) * 100) / 100;
    need(Number.isFinite(qty) && qty > 0, `Line ${k + 1}: quantity must be above zero.`);
    need(Number.isFinite(unitPrice) && unitPrice >= 0, `Line ${k + 1}: price cannot be negative.`);
    const skuId = sku && i.skuId ? i.skuId : null;
    if (skuId) { need(byId('skus', skuId), `Line ${k + 1}: SKU not found.`); need(Number.isInteger(qty), `Line ${k + 1}: SKU quantities must be whole units (got ${qty}).`); }
    return sku ? { desc, skuId, qty, unitPrice } : { desc, qty, unitPrice };
  });
}
const validTax = v => { const t = +v || 0; need(t >= 0 && t <= 100, 'Tax rate must be between 0 and 100%.'); return t; };

/* ---------- quote requests ---------- */
export function saveRequest(id, d) {
  assertPerm('requests.edit', 'edit quote requests');
  need(byId('clients', d.clientId), 'Pick a valid client.');
  need(SERVICES.includes(d.service), 'Pick a valid service.');
  const volume = +d.volume; need(Number.isInteger(volume) && volume > 0, 'Estimated volume must be a whole number above zero.');
  const fields = { clientId: d.clientId, contactName: text(d.contactName, 'Contact name'), email: text(d.email, 'Contact email'), service: d.service, location: d.location === 'br' ? 'br' : 'cc', volume, details: String(d.details || '').trim() };
  let r;
  if (id) { r = get('request', id); Object.assign(r, fields); log(`Quote request ${r.number} updated`, { clientId: r.clientId, ref: ref('request', r) }); }
  else { r = { id: uid('r'), number: nextNo('qr'), ...fields, status: 'new', source: 'internal', createdAt: nowIso() }; db.requests.unshift(r); log(`Quote request ${r.number} created`, { clientId: r.clientId, type: 'request', ref: ref('request', r) }); }
  save(); return r;
}
export function setRequestStatus(id, to) {
  assertPerm('requests.edit', 'change quote request status');
  const r = get('request', id); transition('request', r, to);
  log(`Quote request ${r.number} marked ${NAMES.request[to]}`, { clientId: r.clientId, type: 'request', ref: ref('request', r) });
  save(); return r;
}
export function quoteFromRequest(id) {
  assertPerm('quotes.edit', 'create quotes');
  const r = get('request', id);
  need(r.status === 'new' || r.status === 'reviewing', `Request ${r.number} is ${NAMES.request[r.status]}; a quote cannot be created from it now.`);
  const rate = RATE_CARD.find(x => x.service === r.service) || RATE_CARD[0];
  const qt = { id: uid('q'), number: nextNo('q'), requestId: r.id, clientId: r.clientId, status: 'draft', taxRate: db.settings.defaultTaxRate || 0,
    validUntil: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), notes: '', items: [{ desc: rate.desc, skuId: null, qty: r.volume, unitPrice: rate.unitPrice }], createdAt: nowIso(), location: r.location };
  db.quotes.unshift(qt); r.status = 'quoted';
  log(`Quote ${qt.number} created from request ${r.number}`, { clientId: r.clientId, type: 'quote', ref: ref('quote', qt) });
  save(); return qt;
}

/* ---------- quotes ---------- */
export function createQuote(d) {
  assertPerm('quotes.edit', 'create quotes');
  need(byId('clients', d.clientId), 'Pick a valid client.');
  const qt = { id: uid('q'), number: nextNo('q'), requestId: null, clientId: d.clientId, location: d.location === 'br' ? 'br' : 'cc', status: 'draft', taxRate: validTax(d.taxRate),
    validUntil: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), notes: '', items: [], createdAt: nowIso() };
  db.quotes.unshift(qt); log(`Quote ${qt.number} drafted`, { clientId: qt.clientId, type: 'quote', ref: ref('quote', qt) });
  save(); return qt;
}
export function saveQuote(id, d) {
  assertPerm('quotes.edit', 'edit quotes');
  const qt = get('quote', id);
  need(qt.status === 'draft' || qt.status === 'sent', `Quote ${qt.number} is ${NAMES.quote[qt.status]} and can no longer be edited.`);
  const items = validateItems(d.items, { allowEmpty: qt.status === 'draft' });
  need(!d.validUntil || isDate(d.validUntil), 'Valid-until date is not valid.');
  Object.assign(qt, { items, taxRate: validTax(d.taxRate), validUntil: d.validUntil || qt.validUntil, notes: String(d.notes || '').trim() });
  log(`Quote ${qt.number} updated`, { clientId: qt.clientId, type: 'quote', ref: ref('quote', qt) });
  save(); return qt;
}
export function setQuoteStatus(id, to) {
  assertPerm('quotes.edit', 'change quote status');
  const qt = get('quote', id);
  if (to === 'sent' || to === 'accepted') need(qt.items.length, 'Add at least one line item and save before sending.');
  transition('quote', qt, to); if (to === 'sent') qt.sentAt = nowIso();
  log(`Quote ${qt.number} marked ${NAMES.quote[to]}`, { clientId: qt.clientId, type: 'quote', ref: ref('quote', qt) });
  save(); return qt;
}
export function convertQuote(id) {
  assertPerm('orders.edit', 'create orders');
  const qt = get('quote', id);
  need(qt.status !== 'ordered', `Quote ${qt.number} was already converted.`);
  need(qt.status === 'accepted', `Quote ${qt.number} must be accepted before it becomes an order.`);
  need(qt.items.length, `Quote ${qt.number} has no line items.`);
  const c = byId('clients', qt.clientId); need(c, 'The client on this quote no longer exists.');
  const req = qt.requestId && byId('requests', qt.requestId);
  const o = { id: uid('o'), number: nextNo('so'), quoteId: qt.id, clientId: qt.clientId, location: qt.location || (req && req.location) || c.defaultLoc || 'cc', status: 'new', taxRate: qt.taxRate,
    shipTo: { name: c.name, ...c.address }, items: qt.items.map(i => ({ ...i })), createdAt: nowIso() };
  db.orders.unshift(o); qt.status = 'ordered'; qt.orderId = o.id;
  log(`Quote ${qt.number} converted to order ${o.number}`, { clientId: o.clientId, type: 'order', ref: ref('order', o) });
  save(); return o;
}

/* ---------- orders ---------- */
const shipTo = d => ({ name: text(d.name, 'Ship-to name'), line1: text(d.line1, 'Street address'), city: text(d.city, 'City'), state: text(d.state, 'State').toUpperCase(), zip: text(d.zip, 'ZIP') });
export function createOrder(d) {
  assertPerm('orders.edit', 'create orders');
  need(byId('clients', d.clientId), 'Pick a valid client.');
  const o = { id: uid('o'), number: nextNo('so'), quoteId: null, clientId: d.clientId, location: d.location === 'br' ? 'br' : 'cc', status: 'new', taxRate: db.settings.defaultTaxRate || 0, shipTo: shipTo(d.shipTo || {}), items: [], createdAt: nowIso() };
  db.orders.unshift(o); log(`Order ${o.number} created`, { clientId: o.clientId, type: 'order', ref: ref('order', o) });
  save(); return o;
}
export function saveOrder(id, d) {
  assertPerm('orders.edit', 'edit orders');
  const o = get('order', id);
  need(o.status === 'new', `Order ${o.number} is ${NAMES.order[o.status]} and can no longer be edited.`);
  const items = validateItems(d.items, { allowEmpty: true });
  items.forEach(i => { if (i.skuId) need(byId('skus', i.skuId).clientId === o.clientId, `SKU on "${i.desc}" belongs to another client.`); });
  Object.assign(o, { items, location: d.location === 'br' ? 'br' : 'cc', shipTo: shipTo(d.shipTo || {}) });
  log(`Order ${o.number} updated`, { clientId: o.clientId, type: 'order', ref: ref('order', o) });
  save(); return o;
}
/** Total quantity needed per SKU across ALL lines of the order. */
export function pickNeeds(o) {
  const m = new Map();
  o.items.filter(i => i.skuId).forEach(i => m.set(i.skuId, (m.get(i.skuId) || 0) + (+i.qty || 0)));
  return [...m].map(([skuId, qty]) => { const s = byId('skus', skuId); return { skuId, s, qty, have: s ? onHand(s, o.location) : 0 }; });
}
export function setOrderStatus(id, to) {
  const o = get('order', id);
  if (to === 'picking') assertPerm('orders.fulfill', 'pick orders'); else assertPerm('orders.edit', to === 'new' ? 'reopen orders' : 'cancel orders');
  if (to === 'picking') need(o.items.some(i => i.skuId), 'Add at least one SKU line before picking.');
  transition('order', o, to);
  log(`Order ${o.number} ${to === 'new' ? 'reopened' : NAMES.order[to].toLowerCase()}`, { clientId: o.clientId, type: 'order', ref: ref('order', o) });
  save(); return o;
}
export function pickPack(id) {
  assertPerm('orders.fulfill', 'pick and pack orders');
  const o = get('order', id);
  need(o.status === 'new' || o.status === 'picking', `Order ${o.number} is ${NAMES.order[o.status]}; it cannot be picked again.`);
  const needs = pickNeeds(o);
  need(needs.length, 'This order has no SKU lines to pick.');
  const short = needs.filter(n => !n.s || n.have < n.qty);
  need(!short.length, `Not enough stock at ${o.location === 'br' ? 'Brunswick, OH' : 'Cathedral City, CA'}: ${short.map(n => `${n.s ? n.s.sku : '?'} (need ${n.qty}, have ${n.have})`).join(', ')}`);
  needs.forEach(n => moveStock(n.s, o.location, -n.qty, 'pick', o.number));
  o.status = 'packed'; o.packedAt = nowIso();
  log(`Order ${o.number} picked and packed (${needs.reduce((s, n) => s + n.qty, 0)} units)`, { clientId: o.clientId, type: 'order', ref: ref('order', o) });
  save(); return o;
}
export async function createShipment(orderId, d) {
  assertPerm('shipments.edit', 'create shipments');
  const o = get('order', orderId);
  need(o.status === 'packed', o.status === 'shipped' || o.status === 'delivered' ? `Order ${o.number} already has a shipment.` : `Order ${o.number} must be packed before it ships.`);
  const a = adapter(d.carrier); need(a && a.kind === 'carrier' && db.settings.adapters[a.id], 'Pick an enabled carrier.');
  need(a.services.includes(d.service), 'Pick a valid service.');
  const weight = +d.weight, pieces = +d.pieces;
  need(weight > 0, 'Weight must be above zero.'); need(Number.isInteger(pieces) && pieces > 0, 'Pieces must be a whole number above zero.');
  o.status = 'shipping'; // reserve the order while the (mock) carrier call is in flight
  let lbl;
  try { lbl = await a.createLabel({ weight }); } catch (e) { o.status = 'packed'; throw e; }
  const at = nowIso();
  const s = { id: uid('h'), number: nextNo('sh'), orderId: o.id, clientId: o.clientId, carrier: a.id, service: d.service, tracking: lbl.tracking, weight, pieces,
    from: o.location, shipTo: { ...o.shipTo }, status: 'label_created', events: [{ id: uid('e'), at, status: 'label_created', location: o.location === 'br' ? 'Brunswick, OH' : 'Cathedral City, CA', note: `Label created via ${a.name} (mock)` }], pod: null, createdAt: at };
  db.shipments.unshift(s); o.status = 'shipped';
  log(`Shipment ${s.number} created for ${o.number} (${a.name}, ${s.tracking})`, { clientId: o.clientId, type: 'shipment', ref: ref('shipment', s) });
  save(); return s;
}
export function invoiceFromOrder(id) {
  assertPerm('invoices.edit', 'create invoices');
  const o = get('order', id);
  const existing = db.invoices.find(i => i.orderId === o.id && i.status !== 'void');
  if (existing) return existing;
  need(o.status !== 'cancelled', `Order ${o.number} is cancelled.`);
  need(o.items.length, `Order ${o.number} has no line items to invoice.`);
  const inv = { id: uid('i'), number: nextNo('inv'), orderId: o.id, clientId: o.clientId, status: 'draft', taxRate: o.taxRate || 0,
    items: o.items.map(i => ({ desc: i.desc, qty: i.qty, unitPrice: i.unitPrice })), issued: new Date().toISOString().slice(0, 10), due: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), sentAt: null, paidAt: null, payment: null, createdAt: nowIso() };
  db.invoices.unshift(inv); log(`Invoice ${inv.number} drafted for order ${o.number}`, { clientId: o.clientId, type: 'invoice', ref: ref('invoice', inv) });
  save(); return inv;
}

/* ---------- shipments ---------- */
const SHIP = { label_created: 'Label created', picked_up: 'Picked up', in_transit: 'In transit', out_for_delivery: 'Out for delivery', delivered: 'Delivered', exception: 'Exception' };
export const latestEvent = s => s.events.map((e, k) => [e, k]).sort((a, b) => b[0].at.localeCompare(a[0].at) || b[1] - a[1]).map(x => x[0])[0];
function markOrderDelivered(s) {
  const o = byId('orders', s.orderId);
  if (o && o.status !== 'delivered') { o.status = 'delivered'; log(`Order ${o.number} delivered`, { clientId: o.clientId, type: 'order', ref: ref('order', o) }); }
}
export function addShipmentEvent(id, d) {
  assertPerm('shipments.edit', 'add tracking events');
  const s = get('shipment', id);
  need(SHIP[d.status], 'Pick a valid status.');
  need(!s.pod, `Shipment ${s.number} was delivered with proof of delivery (signed by ${s.pod && s.pod.signer}). Tracking is closed${d.status === 'exception' ? ', so a new Exception cannot be added' : ''}.`);
  const at = d.at && !Number.isNaN(Date.parse(d.at)) ? new Date(d.at).toISOString() : nowIso();
  s.events.push({ id: uid('e'), at, status: d.status, location: String(d.location || '').trim(), note: String(d.note || '').trim() });
  s.status = latestEvent(s).status;
  if (d.status === 'delivered') markOrderDelivered(s);
  log(`Shipment ${s.number}: ${SHIP[d.status]}${d.location ? ' at ' + String(d.location).trim() : ''}`, { clientId: s.clientId, type: 'shipment', ref: ref('shipment', s) });
  save(); return s;
}
export function savePod(id, d) {
  assertPerm('shipments.edit', 'capture proof of delivery');
  const s = get('shipment', id);
  need(!s.pod, `Proof of delivery for ${s.number} is already captured.`);
  need(isDate(d.date), 'Delivery date is required.');
  s.pod = { signer: text(d.signer, 'Signer name'), date: d.date, signature: d.signature || null, capturedAt: nowIso(), capturedBy: me().id };
  if (s.status !== 'delivered') { s.events.push({ id: uid('e'), at: nowIso(), status: 'delivered', location: `${s.shipTo.city}, ${s.shipTo.state}`, note: `Delivered, signed by ${s.pod.signer}` }); s.status = 'delivered'; }
  markOrderDelivered(s);
  log(`Shipment ${s.number} delivered, POD signed by ${s.pod.signer}`, { clientId: s.clientId, type: 'shipment', ref: ref('shipment', s) });
  save(); return s;
}

/* ---------- invoices ---------- */
export function saveInvoice(id, d) {
  assertPerm('invoices.edit', 'edit invoices');
  const inv = get('invoice', id);
  need(inv.status === 'draft', `Invoice ${inv.number} is ${NAMES.invoice[inv.status]} and can no longer be edited.`);
  need(isDate(d.issued) && isDate(d.due), 'Issue and due dates are required.');
  need(d.due >= d.issued, 'Due date cannot be before the issue date.');
  Object.assign(inv, { items: validateItems(d.items, { sku: false }), taxRate: validTax(d.taxRate), issued: d.issued, due: d.due });
  log(`Invoice ${inv.number} updated`, { clientId: inv.clientId, type: 'invoice', ref: ref('invoice', inv) });
  save(); return inv;
}
export function setInvoiceStatus(id, to) {
  assertPerm('invoices.edit', 'change invoice status');
  const inv = get('invoice', id);
  if (to === 'sent') need(inv.items.length, 'Add line items first.');
  transition('invoice', inv, to); if (to === 'sent') inv.sentAt = nowIso();
  log(`Invoice ${inv.number} marked ${NAMES.invoice[to]}`, { clientId: inv.clientId, type: 'invoice', ref: ref('invoice', inv) });
  save(); return inv;
}
export async function recordPayment(id, { adapterId, method, date }) {
  assertPerm('invoices.edit', 'record payments');
  const inv = get('invoice', id);
  need(inv.status !== 'paid', `Invoice ${inv.number} is already paid.`);
  need(inv.status === 'sent', `Invoice ${inv.number} must be sent before payment is recorded.`);
  need(!inv.paying, `A payment for ${inv.number} is already being recorded.`);
  const a = adapter(adapterId); need(a && a.kind === 'payment' && db.settings.adapters[a.id] && a.methods.includes(method), 'Pick an enabled payment method.');
  need(isDate(date), 'Payment date is required.');
  inv.paying = true;
  let r;
  try { r = await a.recordPayment(inv, totals(inv.items, inv.taxRate).total, method); } finally { delete inv.paying; }
  inv.status = 'paid'; inv.paidAt = new Date(date + 'T12:00:00').toISOString(); inv.payment = { method, ref: r.transactionId, adapter: a.id };
  log(`Invoice ${inv.number} paid (${method}, ${r.transactionId})`, { clientId: inv.clientId, type: 'invoice', ref: ref('invoice', inv) });
  save(); return { inv, r };
}
