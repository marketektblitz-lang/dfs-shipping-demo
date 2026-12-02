import { db, byId, uid, nextNo, log, save, nowIso, totals, onHand, moveStock } from './store.js';
import { can } from './perms.js';
import { RATE_CARD, SERVICES } from './seed.js';
import * as SV from './service.js';
import { ADAPTERS, adapter, enabledAdapters, carrierName } from './adapters.js';
import {
  actions, forms, changes, esc, money, num, fmtDate, badge, pill, opts, statusOpts, clientOpts, locOpts, input, selectF, textareaF, submitRow,
  table, searchBox, pageHead, crumb, toast, modal, closeModal, itemsEditor, readItems, itemsTable, totalsBlock, steps, clientName, locName,
  go, denied, notFound, today, STATUS, addrLines,
} from './ui.js';

const newest = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '');
export const statusFilter = (group, value) => `<select aria-label="Filter by status" data-change="filter" data-param="status"><option value="">All statuses</option>${value && value.includes(',') ? `<option value="${esc(value)}" selected>${esc(value.split(',').map(v => STATUS[group][v] || v).join(' + '))}</option>` : ''}${statusOpts(group, value)}</select>`;
export const inStatus = (st, q) => !q.status || q.status.split(',').includes(st);

/* ================= QUOTE REQUESTS ================= */
export function requestsList(p, q) {
  const rows = db.requests.filter(r => !q.status || r.status === q.status).sort(newest);
  return pageHead('Quote requests', 'Requests from the client portal and the sales team.', can('requests.edit') ? '<button class="btn btn-primary" data-action="request-new">+ New request</button>' : '') +
    `<div class="card"><div class="card-head"><div class="toolbar" style="margin:0">${searchBox('Search requests')}${statusFilter('request', q.status)}</div><small>${rows.length} shown</small></div>` +
    table([
      { label: 'Request', render: r => `<a href="#/requests/${r.id}"><b>${esc(r.number)}</b></a>` },
      { label: 'Client', render: r => esc(clientName(r.clientId)) },
      { label: 'Service', render: r => esc(r.service) },
      { label: 'Location', render: r => esc(locName(r.location)) },
      { label: 'Source', render: r => r.source === 'portal' ? pill('Client portal', 'reviewing') : pill('Internal', 'new') },
      { label: 'Status', render: r => badge('request', r.status) },
      { label: 'Received', render: r => fmtDate(r.createdAt) },
    ], rows, { empty: 'No quote requests match.' }) + '</div>';
}
function requestForm(r = {}) {
  return `<form data-form="request-save"><input type="hidden" name="id" value="${esc(r.id || '')}"><div class="form-grid">
    ${selectF('clientId', 'Client', clientOpts(r.clientId), { required: true, cls: 'full' })}
    ${input('contactName', 'Contact name', { value: r.contactName, required: true })}
    ${input('email', 'Contact email', { type: 'email', value: r.email, required: true })}
    ${selectF('service', 'Service', opts(SERVICES.map(s => [s, s]), r.service), { required: true })}
    ${selectF('location', 'Location', locOpts(r.location))}
    ${input('volume', 'Estimated volume (units)', { type: 'number', value: r.volume || 100, required: true, attrs: 'min="1"' })}
    ${textareaF('details', 'Details', { value: r.details, cls: 'full' })}
  </div>${submitRow(r.id ? 'Save request' : 'Create request')}</form>`;
}
actions['request-new'] = () => can('requests.edit') ? modal('New quote request', requestForm()) : denied();
actions['request-edit'] = el => can('requests.edit') ? modal('Edit quote request', requestForm(byId('requests', el.dataset.id))) : denied();
forms['request-save'] = d => {
  const r = SV.saveRequest(d.id, d);
  closeModal(); toast(`Quote request ${r.number} saved`); go(`#/requests/${r.id}`);
};
export function requestDetail({ id }) {
  const r = byId('requests', id); if (!r) return notFound('Quote request');
  const quotes = db.quotes.filter(x => x.requestId === r.id);
  const ed = can('requests.edit');
  const acts = ed ? [
    r.status === 'new' ? `<button class="btn" data-action="request-status" data-id="${r.id}" data-status="reviewing">Mark reviewing</button>` : '',
    r.status !== 'declined' && r.status !== 'quoted' ? `<button class="btn btn-danger" data-action="request-status" data-id="${r.id}" data-status="declined">Decline</button>` : '',
    r.status === 'declined' ? `<button class="btn" data-action="request-status" data-id="${r.id}" data-status="reviewing">Reopen</button>` : '',
    `<button class="btn" data-action="request-edit" data-id="${r.id}">Edit</button>`,
 (r.status === 'new' || r.status === 'reviewing') && can('quotes.edit') ? `<button class="btn btn-primary" data-action="request-quote" data-id="${r.id}">Create quote →</button>` : '',
  ].join('') : '';
  return pageHead(`Request ${r.number}`, `${esc(clientName(r.clientId))} · ${badge('request', r.status)}`, acts, crumb('#/requests', 'Quote requests')) +
    `<div class="split"><div class="card"><div class="card-head"><h2>Request details</h2>${r.source === 'portal' ? pill('Submitted in client portal', 'reviewing') : ''}</div><div class="card-body"><dl class="kv">
      <dt>Client</dt><dd><a href="#/clients/${r.clientId}">${esc(clientName(r.clientId))}</a></dd>
      <dt>Contact</dt><dd>${esc(r.contactName)} · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a></dd>
      <dt>Service</dt><dd>${esc(r.service)}</dd><dt>Location</dt><dd>${esc(locName(r.location))}</dd>
      <dt>Est. volume</dt><dd>${num(r.volume)} units</dd><dt>Received</dt><dd>${fmtDate(r.createdAt)}</dd>
      <dt>Details</dt><dd>${esc(r.details) || '—'}</dd></dl></div></div>
    <div class="card"><div class="card-head"><h2>Quotes from this request</h2></div>${table([
      { label: 'Quote', render: x => `<a href="#/quotes/${x.id}">${esc(x.number)}</a>` },
      { label: 'Status', render: x => badge('quote', x.status) },
      { label: 'Total', cls: 'num', render: x => money(totals(x.items, x.taxRate).total) }], quotes, { empty: 'No quote yet.' })}</div></div>`;
}
actions['request-status'] = el => {
  const r = SV.setRequestStatus(el.dataset.id, el.dataset.status);
  toast(`${r.number} marked ${STATUS.request[r.status].toLowerCase()}`); go(location.hash);
};
actions['request-quote'] = el => {
  const qt = SV.quoteFromRequest(el.dataset.id);
  toast(`Quote ${qt.number} created. Review the pricing and send it.`); go(`#/quotes/${qt.id}`);
};

/* ================= QUOTES ================= */
export function quotesList(p, q) {
  const rows = db.quotes.filter(x => !q.status || x.status === q.status).sort(newest);
  return pageHead('Quotes', 'Price, send and convert quotes to orders.', can('quotes.edit') ? '<button class="btn btn-primary" data-action="quote-new">+ New quote</button>' : '') +
    `<div class="card"><div class="card-head"><div class="toolbar" style="margin:0">${searchBox('Search quotes')}${statusFilter('quote', q.status)}</div><small>${rows.length} shown</small></div>` +
    table([
      { label: 'Quote', render: x => `<a href="#/quotes/${x.id}"><b>${esc(x.number)}</b></a>` },
      { label: 'Client', render: x => esc(clientName(x.clientId)) },
      { label: 'Status', render: x => badge('quote', x.status) },
      { label: 'Valid until', render: x => fmtDate(x.validUntil) },
      { label: 'Total', cls: 'num', render: x => money(totals(x.items, x.taxRate).total) },
    ], rows, { empty: 'No quotes match.' }) + '</div>';
}
actions['quote-new'] = () => {
  if (!can('quotes.edit')) return denied();
  modal('New quote', `<form data-form="quote-new"><div class="form-grid">${selectF('clientId', 'Client', clientOpts(), { required: true, cls: 'full' })}${selectF('location', 'Location', locOpts())}${input('taxRate', 'Tax rate %', { type: 'number', value: db.settings.defaultTaxRate || 0, attrs: 'min="0" step="0.01"' })}</div>${submitRow('Create draft')}</form>`);
};
forms['quote-new'] = d => {
  const qt = SV.createQuote(d);
  closeModal(); toast(`Draft ${qt.number} created. Add line items.`); go(`#/quotes/${qt.id}`);
};
export function quoteDetail({ id }) {
  const qt = byId('quotes', id); if (!qt) return notFound('Quote');
  const ed = can('quotes.edit');
  const editable = ed && (qt.status === 'draft' || qt.status === 'sent');
  const acts = ed ? [
    qt.status === 'draft' ? `<button class="btn" data-action="quote-status" data-id="${qt.id}" data-status="sent">Mark sent</button>` : '',
    qt.status === 'sent' ? `<button class="btn btn-danger" data-action="quote-status" data-id="${qt.id}" data-status="declined">Mark declined</button><button class="btn" data-action="quote-status" data-id="${qt.id}" data-status="accepted">Mark accepted</button>` : '',
    qt.status === 'declined' ? `<button class="btn" data-action="quote-status" data-id="${qt.id}" data-status="draft">Reopen as draft</button>` : '',
    qt.status === 'accepted' && can('orders.edit') ? `<button class="btn btn-primary" data-action="quote-convert" data-id="${qt.id}">Convert to order →</button>` : '',
  ].join('') : '';
  const req = qt.requestId && byId('requests', qt.requestId);
  const order = qt.orderId && byId('orders', qt.orderId);
  const flow = ['draft', 'sent', 'accepted', 'ordered'];
  const body = editable
    ? `<form data-form="quote-save"><input type="hidden" name="id" value="${qt.id}">${itemsEditor(qt.items.length ? qt.items : [{ desc: '', qty: 1, unitPrice: 0 }], { clientId: qt.clientId, taxRate: qt.taxRate })}
       <div class="form-grid" style="margin-top:14px">${input('taxRate', 'Tax rate %', { type: 'number', value: qt.taxRate, attrs: 'min="0" step="0.01" data-li-tax-input' })}${input('validUntil', 'Valid until', { type: 'date', value: qt.validUntil })}${textareaF('notes', 'Notes for client', { value: qt.notes, cls: 'full' })}</div>
       <div class="form-actions"><button class="btn btn-primary" type="submit">Save quote</button></div></form>`
    : `${itemsTable(qt.items)}<div class="card-body">${totalsBlock(qt.items, qt.taxRate)}${qt.notes ? `<p class="muted" style="margin-top:10px">${esc(qt.notes)}</p>` : ''}</div>`;
  return pageHead(`Quote ${qt.number}`, `${esc(clientName(qt.clientId))} · ${badge('quote', qt.status)}`, acts, crumb('#/quotes', 'Quotes')) +
    `<div class="card card-pad" style="margin-bottom:16px">${steps(flow, qt.status === 'declined' ? 'sent' : qt.status, { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', ordered: 'Order' })}</div>
    <div class="split"><div class="card"><div class="card-head"><h2>Line items</h2>${editable ? '<small>Edit, then save</small>' : ''}</div><div class="${editable ? 'card-body' : ''}">${body}</div></div>
    <div class="card"><div class="card-head"><h2>Summary</h2></div><div class="card-body"><dl class="kv">
      <dt>Client</dt><dd><a href="#/clients/${qt.clientId}">${esc(clientName(qt.clientId))}</a></dd>
      <dt>Total</dt><dd><b>${money(totals(qt.items, qt.taxRate).total)}</b></dd>
      <dt>Valid until</dt><dd>${fmtDate(qt.validUntil)}</dd>
      <dt>Request</dt><dd>${req ? `<a href="#/requests/${req.id}">${esc(req.number)}</a>` : '—'}</dd>
      <dt>Order</dt><dd>${order ? `<a href="#/orders/${order.id}">${esc(order.number)}</a>` : '—'}</dd>
      <dt>Created</dt><dd>${fmtDate(qt.createdAt)}</dd></dl></div></div></div>`;
}
forms['quote-save'] = (d, f) => {
  const qt = SV.saveQuote(d.id, { ...d, items: readItems(f) });
  toast(`Quote ${qt.number} saved: ${money(totals(qt.items, qt.taxRate).total)}`); go(location.hash);
};
actions['quote-status'] = el => {
  const qt = SV.setQuoteStatus(el.dataset.id, el.dataset.status);
  toast(`Quote ${qt.number}: ${STATUS.quote[qt.status]}`); go(location.hash);
};
actions['quote-convert'] = el => {
  const o = SV.convertQuote(el.dataset.id);
  toast(`Order ${o.number} created from ${byId('quotes', o.quoteId).number}`); go(`#/orders/${o.id}`);
};

/* ================= ORDERS ================= */
export function ordersList(p, q) {
  const rows = db.orders.filter(o => inStatus(o.status, q) && (!q.loc || o.location === q.loc)).sort(newest);
  return pageHead('Orders', 'Fulfillment orders across Cathedral City and Brunswick.', can('orders.edit') ? '<button class="btn btn-primary" data-action="order-new">+ New order</button>' : '') +
    `<div class="card"><div class="card-head"><div class="toolbar" style="margin:0">${searchBox('Search orders')}${statusFilter('order', q.status)}<select aria-label="Filter by location" data-change="filter" data-param="loc"><option value="">All locations</option>${locOpts(q.loc)}</select></div><small>${rows.length} shown</small></div>` +
    table([
      { label: 'Order', render: o => `<a href="#/orders/${o.id}"><b>${esc(o.number)}</b></a>` },
      { label: 'Client', render: o => esc(clientName(o.clientId)) },
      { label: 'Ship to', render: o => esc(`${o.shipTo.name}, ${o.shipTo.city} ${o.shipTo.state}`) },
      { label: 'Location', render: o => esc(locName(o.location)) },
      { label: 'Status', render: o => badge('order', o.status) },
      { label: 'Total', cls: 'num', render: o => money(totals(o.items, o.taxRate || 0).total) },
      { label: 'Created', render: o => fmtDate(o.createdAt) },
    ], rows, { empty: 'No orders match.' }) + '</div>';
}
function shipToFields(s = {}) {
  return `${input('stName', 'Ship-to name', { value: s.name, required: true, cls: 'full' })}${input('stLine1', 'Street address', { value: s.line1, required: true, cls: 'full' })}
  ${input('stCity', 'City', { value: s.city, required: true })}<div class="form-grid" style="gap:12px">${input('stState', 'State', { value: s.state, required: true, attrs: 'maxlength="2"' })}${input('stZip', 'ZIP', { value: s.zip, required: true })}</div>`;
}
const sv = v => String(v ?? '').trim();
const readShipTo = d => ({ name: sv(d.stName), line1: sv(d.stLine1), city: sv(d.stCity), state: sv(d.stState).toUpperCase(), zip: sv(d.stZip) });
actions['order-new'] = () => {
  if (!can('orders.edit')) return denied();
  modal('New order', `<form data-form="order-new"><div class="form-grid">${selectF('clientId', 'Client', clientOpts(), { required: true })}${selectF('location', 'Ship from', locOpts())}${shipToFields()}</div>${submitRow('Create order')}</form>`);
};
forms['order-new'] = d => {
  const o = SV.createOrder({ ...d, shipTo: readShipTo(d) });
  closeModal(); toast(`Order ${o.number} created. Add the SKUs to pick.`); go(`#/orders/${o.id}`);
};
export function pickRows(o) {
  // one row per SKU, quantities summed across every line of that SKU
  return SV.pickNeeds(o).map(n => ({ i: { desc: n.s ? n.s.name : '?', qty: n.qty }, s: n.s, have: n.have }));
}
export function orderDetail({ id }) {
  const o = byId('orders', id); if (!o) return notFound('Order');
  const edit = can('orders.edit') && o.status === 'new';
  const ful = can('orders.fulfill');
  const ships = db.shipments.filter(s => s.orderId === o.id);
  const inv = db.invoices.find(i => i.orderId === o.id && i.status !== 'void');
  const picks = pickRows(o);
  const acts = [
    ful && o.status === 'new' ? `<button class="btn" data-action="order-status" data-id="${o.id}" data-status="picking">Start picking</button>` : '',
    ful && (o.status === 'new' || o.status === 'picking') ? `<button class="btn btn-primary" data-action="order-pickpack" data-id="${o.id}">Pick &amp; pack</button>` : '',
    ful && can('shipments.edit') && o.status === 'packed' ? `<button class="btn btn-primary" data-action="order-ship" data-id="${o.id}">Create shipment</button>` : '',
    inv && can('invoices') ? `<a class="btn" href="#/invoices/${inv.id}">Invoice ${esc(inv.number)}</a>` : '',
    !inv && can('invoices.edit') && o.status !== 'cancelled' && o.items.length ? `<button class="btn" data-action="order-invoice" data-id="${o.id}">Create invoice</button>` : '',
    can('orders.edit') && (o.status === 'new' || o.status === 'picking') ? `<button class="btn btn-danger" data-action="order-status" data-id="${o.id}" data-status="cancelled">Cancel order</button>` : '',
    can('orders.edit') && o.status === 'cancelled' ? `<button class="btn" data-action="order-status" data-id="${o.id}" data-status="new">Reopen order</button>` : '',
  ].join('');
  const flow = ['new', 'picking', 'packed', 'shipped', 'delivered'];
  const itemsHtml = edit
    ? `<div class="card-body"><form data-form="order-save"><input type="hidden" name="id" value="${o.id}">${itemsEditor(o.items.length ? o.items : [{ desc: '', qty: 1, unitPrice: 0 }], { clientId: o.clientId })}
      <h3 style="margin:16px 0 8px">Ship to</h3><div class="form-grid">${selectF('location', 'Ship from', locOpts(o.location))}<span></span>${shipToFields(o.shipTo)}</div>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Save order</button></div></form></div>`
    : `${itemsTable(o.items)}<div class="card-body">${totalsBlock(o.items, o.taxRate || 0)}</div>`;
  return pageHead(`Order ${o.number}`, `${esc(clientName(o.clientId))} · ${badge('order', o.status)}`, acts, crumb('#/orders', 'Orders')) +
    (o.status === 'cancelled' ? '<div class="notice warn" style="margin-bottom:16px">This order was cancelled.</div>' : `<div class="card card-pad" style="margin-bottom:16px">${steps(flow, o.status, STATUS.order)}</div>`) +
    `<div class="split"><div class="stack"><div class="card"><div class="card-head"><h2>Line items</h2>${edit ? '<small>Lines with a SKU are picked from stock</small>' : ''}</div>${itemsHtml}</div>
      <div class="card"><div class="card-head"><h2>Pick list · ${esc(locName(o.location))}</h2></div>${table([
        { label: 'SKU', render: r => r.s ? `<a class="mono" href="#/inventory/${r.s.id}">${esc(r.s.sku)}</a>` : '—' },
        { label: 'Item', render: r => esc(r.i.desc) },
        { label: 'Qty', cls: 'num', render: r => num(r.i.qty) },
        { label: 'On hand', cls: 'num', render: r => num(r.have) },
        { label: 'Check', render: r => ['packed', 'shipped', 'delivered'].includes(o.status) ? pill('Picked', 'ok') : r.have >= r.i.qty ? pill('Available', 'ok') : pill(`Short ${r.i.qty - r.have}`, 'low') },
      ], picks, { empty: 'No SKU lines: nothing to pick from stock.' })}</div></div>
    <div class="stack"><div class="card"><div class="card-head"><h2>Details</h2></div><div class="card-body"><dl class="kv">
      <dt>Client</dt><dd><a href="#/clients/${o.clientId}">${esc(clientName(o.clientId))}</a></dd>
      <dt>Ship from</dt><dd>${esc(locName(o.location))}</dd><dt>Ship to</dt><dd>${addrLines(o.shipTo)}</dd>
      <dt>Quote</dt><dd>${o.quoteId && byId('quotes', o.quoteId) ? `<a href="#/quotes/${o.quoteId}">${esc(byId('quotes', o.quoteId).number)}</a>` : '—'}</dd>
      <dt>Created</dt><dd>${fmtDate(o.createdAt)}</dd></dl></div></div>
      <div class="card"><div class="card-head"><h2>Shipments</h2></div>${table([
        { label: 'Shipment', render: s => `<a href="#/shipments/${s.id}">${esc(s.number)}</a>` },
        { label: 'Carrier', render: s => esc(carrierName(s.carrier)) }, { label: 'Status', render: s => badge('ship', s.status) }], ships, { empty: o.status === 'packed' ? 'Packed and ready: create a shipment.' : 'No shipments yet.' })}</div></div></div>`;
}
forms['order-save'] = (d, f) => {
  const o = SV.saveOrder(d.id, { items: readItems(f), location: d.location, shipTo: readShipTo(d) });
  toast(`Order ${o.number} saved`); go(location.hash);
};
actions['order-status'] = el => {
  const st = el.dataset.status; const cur = byId('orders', el.dataset.id);
  if (st === 'cancelled' && cur && !confirm(`Cancel order ${cur.number}? You can reopen it afterwards.`)) return;
  const o = SV.setOrderStatus(el.dataset.id, st);
  toast(st === 'new' ? `Order ${o.number} reopened` : `Order ${o.number}: ${STATUS.order[st]}`); go(location.hash);
};
actions['order-pickpack'] = el => {
  const o = SV.pickPack(el.dataset.id);
  toast(`Picked and packed ${o.number}. Stock updated.`); go(location.hash);
};
function shipForm(o) {
  const carriers = enabledAdapters(db.settings, 'carrier');
  if (!carriers.length) return '<p>No carrier adapters are enabled. An Admin can enable one in Settings.</p><div class="form-actions"><button class="btn" data-action="modal-close" type="button">Close</button></div>';
  const units = pickRows(o).reduce((s, r) => s + r.i.qty, 0);
  return `<form data-form="shipment-create"><input type="hidden" name="orderId" value="${o.id}"><div class="form-grid">
    ${selectF('carrier', 'Carrier', opts(carriers.map(c => [c.id, c.name]), carriers[0].id), { attrs: 'data-change="ship-carrier"' })}
    ${selectF('service', 'Service', opts(carriers[0].services.map(s => [s, s])))}
    ${input('weight', 'Weight (lb)', { type: 'number', value: Math.max(1, Math.round(units * 1.2)), required: true, attrs: 'min="0.1" step="0.1"' })}
    ${input('pieces', 'Pieces / cartons', { type: 'number', value: Math.max(1, Math.ceil(units / 12)), required: true, attrs: 'min="1"' })}
  </div><div style="margin-top:12px"><button class="btn btn-sm" type="button" data-action="ship-rates">Get mock rates</button><div data-rates></div></div>
  <p class="muted" style="margin-top:10px;font-size:.82rem">Uses the mock carrier adapter: a test tracking number is generated, no real label is bought.</p>${submitRow('Create shipment & label')}</form>`;
}
actions['order-ship'] = el => {
  SV.assertPerm('shipments.edit', 'create shipments');
  const o = byId('orders', el.dataset.id);
  if (!o || o.status !== 'packed') return toast('This order is not packed and ready to ship.', 'err');
  modal('Create shipment', shipForm(o));
};
changes['ship-carrier'] = el => {
  const a = adapter(el.value); const sel = el.form.querySelector('[name=service]');
  sel.innerHTML = opts(a.services.map(s => [s, s])); el.form.querySelector('[data-rates]').innerHTML = '';
};
actions['ship-rates'] = async el => {
  const f = el.closest('form'); const out = f.querySelector('[data-rates]');
  const a = adapter(f.carrier.value); out.innerHTML = '<div class="result">Asking mock adapter…</div>';
  const rates = await a.getRates({ weight: f.weight.value });
  out.innerHTML = `<div class="result ok" data-rate-result>${rates.map(r => `${esc(r.service)}: <b>${money(r.amount)}</b> · ${r.days} day${r.days > 1 ? 's' : ''}`).join('<br>')}<br><small>Mock rates, not real carrier pricing.</small></div>`;
};
forms['shipment-create'] = async d => {
  const s = await SV.createShipment(d.orderId, d);
  closeModal(); toast(`Shipment ${s.number} created · tracking ${s.tracking}`); go(`#/shipments/${s.id}`);
};
actions['order-invoice'] = el => {
  const before = db.invoices.length; const inv = SV.invoiceFromOrder(el.dataset.id);
  if (db.invoices.length > before) toast(`Invoice ${inv.number} drafted`);
  go(`#/invoices/${inv.id}`);
};
export { ADAPTERS };
