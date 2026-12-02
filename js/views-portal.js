import { db, byId, uid, nextNo, log, save, nowIso, totals, me } from './store.js';
import { SERVICES } from './seed.js';
import { carrierName } from './adapters.js';
import { esc, money, num, fmtDate, fmtDT, badge, opts, locOpts, input, selectF, textareaF, table, pageHead, crumb, toast, timeline, steps, itemsTable, addrLines, locName, go, notFound, forms, STATUS } from './ui.js';
import { docLinks, podBlock, lastEvent, invoiceDoc } from './views-ops.js';

const mine = coll => db[coll].filter(x => x.clientId === me().clientId);
const ownOr404 = (coll, id) => { const r = byId(coll, id); return r && r.clientId === me().clientId ? r : null; };

export function portalHome() {
  const c = byId('clients', me().clientId);
  const orders = mine('orders').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const ships = mine('shipments').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const invs = mine('invoices').filter(i => i.status !== 'draft');
  const reqs = mine('requests').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unpaid = invs.filter(i => i.status === 'sent').reduce((s, i) => s + totals(i.items, i.taxRate).total, 0);
  const moving = ships.filter(s => !['delivered'].includes(s.status)).length;
  return pageHead(`Welcome, ${me().name.split(' ')[0]}`, `${esc(c ? c.name : '')} · client portal`, '<a class="btn btn-primary" href="#/portal/request">Request a quote</a>') +
    `<div class="grid g4" style="margin-bottom:16px">
      <div class="card stat"><div class="label">Open orders</div><div class="value">${orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length}</div><div class="sub">${orders.length} total</div></div>
      <div class="card stat"><div class="label">Shipments on the way</div><div class="value">${moving}</div><div class="sub">${ships.length} total</div></div>
      <div class="card stat"><div class="label">Balance due</div><div class="value">${money(unpaid)}</div><div class="sub">${invs.length} invoices</div></div>
      <div class="card stat"><div class="label">Quote requests</div><div class="value">${reqs.length}</div><div class="sub">${reqs.filter(r => r.status === 'new').length} awaiting review</div></div></div>
    <div class="stack">
    <div class="card" id="orders"><div class="card-head"><h2>Orders</h2></div>${table([
      { label: 'Order', render: o => `<a href="#/portal/orders/${o.id}"><b>${esc(o.number)}</b></a>` }, { label: 'Ship to', render: o => esc(`${o.shipTo.name}, ${o.shipTo.city} ${o.shipTo.state}`) },
      { label: 'Status', render: o => badge('order', o.status) }, { label: 'Placed', render: o => fmtDate(o.createdAt) }], orders, { empty: 'No orders yet.' })}</div>
    <div class="card" id="shipments"><div class="card-head"><h2>Shipments</h2></div>${table([
      { label: 'Shipment', render: s => `<a href="#/portal/shipments/${s.id}"><b>${esc(s.number)}</b></a>` }, { label: 'Carrier', render: s => esc(carrierName(s.carrier)) },
      { label: 'Tracking', render: s => `<span class="mono">${esc(s.tracking)}</span>` }, { label: 'Status', render: s => badge('ship', s.status) }, { label: 'Last update', render: s => fmtDT(lastEvent(s).at) }], ships, { empty: 'No shipments yet.' })}</div>
    <div class="card" id="invoices"><div class="card-head"><h2>Invoices</h2></div>${table([
      { label: 'Invoice', render: i => `<a href="#/portal/invoices/${i.id}"><b>${esc(i.number)}</b></a>` }, { label: 'Status', render: i => badge('invoice', i.status) },
      { label: 'Due', render: i => fmtDate(i.due) }, { label: 'Total', cls: 'num', render: i => money(totals(i.items, i.taxRate).total) }], invs, { empty: 'No invoices yet.' })}</div>
    <div class="card" id="requests"><div class="card-head"><h2>Your quote requests</h2><a class="btn btn-sm" href="#/portal/request">+ New request</a></div>${table([
      { label: 'Request', render: r => `<b>${esc(r.number)}</b>` }, { label: 'Service', render: r => esc(r.service) }, { label: 'Volume', cls: 'num', render: r => num(r.volume) },
      { label: 'Status', render: r => badge('request', r.status) }, { label: 'Submitted', render: r => fmtDate(r.createdAt) }], reqs, { empty: 'No requests yet.' })}</div></div>`;
}
export function portalOrder({ id }) {
  const o = ownOr404('orders', id); if (!o) return notFound('Order');
  const ships = db.shipments.filter(s => s.orderId === o.id);
  return pageHead(`Order ${o.number}`, badge('order', o.status), '', crumb('#/portal', 'Portal')) +
    (o.status === 'cancelled' ? '' : `<div class="card card-pad" style="margin-bottom:16px">${steps(['new', 'picking', 'packed', 'shipped', 'delivered'], o.status, STATUS.order)}</div>`) +
    `<div class="split"><div class="card"><div class="card-head"><h2>Items</h2></div>${itemsTable(o.items)}</div><div class="stack"><div class="card"><div class="card-head"><h2>Delivery</h2></div><div class="card-body"><dl class="kv"><dt>Ships from</dt><dd>${esc(locName(o.location))}</dd><dt>Ship to</dt><dd>${addrLines(o.shipTo)}</dd><dt>Placed</dt><dd>${fmtDate(o.createdAt)}</dd></dl></div></div>
    <div class="card"><div class="card-head"><h2>Shipments</h2></div>${table([{ label: 'Shipment', render: s => `<a href="#/portal/shipments/${s.id}">${esc(s.number)}</a>` }, { label: 'Status', render: s => badge('ship', s.status) }], ships, { empty: 'Not shipped yet.' })}</div></div></div>`;
}
export function portalShipment({ id }) {
  const s = ownOr404('shipments', id); if (!s) return notFound('Shipment');
  const o = byId('orders', s.orderId);
  return pageHead(`Shipment ${s.number}`, badge('ship', s.status), docLinks(s, '#/portal/print'), crumb('#/portal', 'Portal')) +
    `<div class="split"><div class="card"><div class="card-head"><h2>Tracking timeline</h2><span class="mono">${esc(s.tracking)}</span></div><div class="card-body">${timeline(s.events)}</div></div>
    <div class="stack"><div class="card"><div class="card-head"><h2>Details</h2></div><div class="card-body"><dl class="kv"><dt>Order</dt><dd>${o ? `<a href="#/portal/orders/${o.id}">${esc(o.number)}</a>` : '—'}</dd><dt>Carrier</dt><dd>${esc(carrierName(s.carrier))} · ${esc(s.service)}</dd><dt>To</dt><dd>${addrLines(s.shipTo)}</dd><dt>Weight</dt><dd>${num(s.weight)} lb · ${num(s.pieces)} pc</dd></dl></div></div>
    <div class="card"><div class="card-head"><h2>Proof of delivery</h2></div><div class="card-body">${podBlock(s)}</div></div></div></div>`;
}
export function portalInvoice({ id }) {
  const inv = ownOr404('invoices', id); if (!inv || inv.status === 'draft') return notFound('Invoice');
  return pageHead(`Invoice ${inv.number}`, `${badge('invoice', inv.status)} · ${money(totals(inv.items, inv.taxRate).total)}`, `<a class="btn" href="#/portal/print/invoice/${inv.id}">Print / PDF</a>`, crumb('#/portal', 'Portal')) + invoiceDoc(inv);
}
export function portalRequest() {
  const u = me(); const c = byId('clients', u.clientId);
  return pageHead('Request a quote', 'Tell us what you need. Our team will review it and send pricing.', '', crumb('#/portal', 'Portal')) +
    `<div class="card" style="max-width:760px"><div class="card-body"><form data-form="portal-request"><div class="form-grid">
      ${input('contactName', 'Your name', { value: u.name, required: true })}${input('email', 'Email', { type: 'email', value: u.email, required: true })}
      ${selectF('service', 'Service', opts(SERVICES.map(s => [s, s])), { required: true })}${selectF('location', 'Preferred location', locOpts(c ? c.defaultLoc : 'cc'))}
      ${input('volume', 'Estimated volume (units)', { type: 'number', value: 500, required: true, attrs: 'min="1"' })}<span></span>
      ${textareaF('details', 'Details', { required: true, cls: 'full', attrs: 'placeholder="Products, packaging, timing…"' })}</div>
      <div class="form-actions"><a class="btn" href="#/portal">Cancel</a><button class="btn btn-primary" type="submit">Submit request</button></div></form></div></div>`;
}
forms['portal-request'] = d => {
  const u = me();
  const r = { id: uid('r'), number: nextNo('qr'), clientId: u.clientId, contactName: d.contactName.trim(), email: d.email.trim(), service: d.service, location: d.location, volume: +d.volume, details: d.details.trim(), status: 'new', source: 'portal', createdAt: nowIso() };
  db.requests.unshift(r);
  log(`Quote request ${r.number} submitted from the client portal`, { clientId: u.clientId, type: 'request', ref: `#/requests/${r.id}` });
  save(); toast(`Request ${r.number} submitted. Our team will be in touch.`); go('#/portal');
};
