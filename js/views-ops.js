import { db, byId, uid, log, save, nowIso, totals, onHand, totalOnHand, isLow, moveStock, LOCATIONS, me } from './store.js';
import { can } from './perms.js';
import { carrierName, enabledAdapters, adapter } from './adapters.js';
import * as SV from './service.js';
import { need } from './errors.js';
import { statusFilter, inStatus } from './views-sales.js';
import {
  actions, forms, hooks, esc, money, num, fmtDate, fmtDT, badge, pill, opts, statusOpts, clientOpts, locOpts, input, selectF, textareaF, submitRow,
  table, searchBox, pageHead, crumb, toast, modal, closeModal, itemsTable, totalsBlock, timeline, clientName, locName, userName,
  go, denied, notFound, today, localDT, STATUS, addrLines,
} from './ui.js';

const newest = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '');

/* ================= SHIPMENTS ================= */
export function shipmentsList(p, q) {
  const rows = db.shipments.filter(s => inStatus(s.status, q)).sort(newest);
  return pageHead('Shipments', 'Track every shipment and its event history. Create shipments from a packed order.') +
    `<div class="card"><div class="card-head"><div class="toolbar" style="margin:0">${searchBox('Search shipments or tracking')}${statusFilter('ship', q.status)}</div><small>${rows.length} shown</small></div>` +
    table([
      { label: 'Shipment', render: s => `<a href="#/shipments/${s.id}"><b>${esc(s.number)}</b></a>` },
      { label: 'Client', render: s => esc(clientName(s.clientId)) },
      { label: 'Carrier', render: s => `${esc(carrierName(s.carrier))} · ${esc(s.service)}` },
      { label: 'Tracking', render: s => `<span class="mono">${esc(s.tracking)}</span>` },
      { label: 'Destination', render: s => esc(`${s.shipTo.city}, ${s.shipTo.state}`) },
      { label: 'Status', render: s => badge('ship', s.status) },
      { label: 'Last update', render: s => fmtDT(lastEvent(s).at) },
    ], rows, { empty: 'No shipments match.' }) + '</div>';
}
export const lastEvent = s => SV.latestEvent(s) || { at: s.createdAt };
export const labelsEnabled = () => enabledAdapters(db.settings, 'label').length > 0;
export function docLinks(s, base = '#/print') {
  return `<div class="actions">${labelsEnabled() ? `<a class="btn btn-sm" href="${base}/label/${s.id}">${db.settings.adapters['label-builtin'] ? '4x6 label' : 'Label (ZPL)'}</a>` : ''}<a class="btn btn-sm" href="${base}/bol/${s.id}">Bill of lading</a>${s.pod ? `<a class="btn btn-sm" href="${base}/pod/${s.id}">Proof of delivery</a>` : ''}</div>`;
}
export function podBlock(s) {
  return s.pod ? `<dl class="kv"><dt>Signed by</dt><dd>${esc(s.pod.signer)}</dd><dt>Date</dt><dd>${fmtDate(s.pod.date)}</dd><dt>Signature</dt><dd>${s.pod.signature ? `<img class="sig-img" alt="Signature of ${esc(s.pod.signer)}" src="${s.pod.signature}">` : '<span class="muted">Not drawn (name only)</span>'}</dd></dl>` : '<p class="muted">Not captured yet.</p>';
}
export function shipmentDetail({ id }) {
  const s = byId('shipments', id); if (!s) return notFound('Shipment');
  const ed = can('shipments.edit');
  const o = byId('orders', s.orderId);
  return pageHead(`Shipment ${s.number}`, `${esc(clientName(s.clientId))} · ${badge('ship', s.status)}`, can('docs') ? docLinks(s) : '', crumb('#/shipments', 'Shipments')) +
    `<div class="split"><div class="stack">
      <div class="card"><div class="card-head"><h2>Tracking timeline</h2><span class="mono">${esc(s.tracking)}</span></div><div class="card-body">${timeline(s.events)}</div></div>
      ${ed && s.pod ? '<div class="notice" data-tracking-closed>Delivered with proof of delivery. Tracking is closed, so no new events (including exceptions) can be added.</div>' : ''}
      ${ed && !s.pod ? `<div class="card"><div class="card-head"><h2>Add tracking event</h2></div><div class="card-body"><form data-form="ship-event"><input type="hidden" name="id" value="${s.id}"><div class="form-grid">
        ${selectF('status', 'Status', statusOpts('ship', nextStatus(s.status)), { required: true })}
        ${input('at', 'Date & time', { type: 'datetime-local', value: localDT(), required: true })}
        ${input('location', 'Location', { value: s.status === 'label_created' ? locName(s.from) : `${s.shipTo.city}, ${s.shipTo.state}` })}
        ${input('note', 'Note', { attrs: 'placeholder="Optional"' })}</div><div class="form-actions"><button class="btn btn-primary" type="submit">Add event</button></div></form></div></div>` : ''}
    </div><div class="stack">
      <div class="card"><div class="card-head"><h2>Details</h2></div><div class="card-body"><dl class="kv">
        <dt>Order</dt><dd>${o ? (can('orders') ? `<a href="#/orders/${o.id}">${esc(o.number)}</a>` : esc(o.number)) : '—'}</dd>
        <dt>Carrier</dt><dd>${esc(carrierName(s.carrier))} · ${esc(s.service)}</dd>
        <dt>From</dt><dd>${esc(locName(s.from))}</dd><dt>To</dt><dd>${addrLines(s.shipTo)}</dd>
        <dt>Weight</dt><dd>${num(s.weight)} lb · ${num(s.pieces)} pc</dd><dt>Created</dt><dd>${fmtDT(s.createdAt)}</dd></dl></div></div>
      <div class="card"><div class="card-head"><h2>Proof of delivery</h2>${s.pod ? pill('Captured', 'ok') : ''}</div><div class="card-body">${s.pod || !ed ? podBlock(s) : podForm(s)}</div></div>
    </div></div>`;
}
const FLOW = ['label_created', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered'];
const nextStatus = st => FLOW[Math.min(FLOW.indexOf(st) + 1, FLOW.length - 1)] || 'in_transit';
function podForm(s) {
  return `<form data-form="pod-save"><input type="hidden" name="id" value="${s.id}"><input type="hidden" name="signature" value=""><div class="form-grid">
    ${input('signer', 'Signer name', { required: true })}${input('date', 'Delivery date', { type: 'date', value: today(), required: true })}
    <div class="field full"><span>Signature (draw with mouse or finger, optional)</span><canvas class="sig" width="600" height="150" aria-label="Signature pad"></canvas><button type="button" class="btn btn-ghost btn-sm" style="align-self:flex-start" data-action="sig-clear">Clear signature</button></div>
  </div><div class="form-actions"><button class="btn btn-primary" type="submit">Save proof of delivery</button></div></form>`;
}
function bindSig(root) {
  root.querySelectorAll('canvas.sig:not([data-bound])').forEach(cv => {
    cv.dataset.bound = '1';
    const ctx = cv.getContext('2d'); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.strokeStyle = '#0f172a';
    let drawing = false; const hidden = cv.closest('form').querySelector('[name=signature]');
    const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.addEventListener('pointerdown', e => { drawing = true; cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pt(e)); });
    cv.addEventListener('pointermove', e => { if (!drawing) return; ctx.lineTo(...pt(e)); ctx.stroke(); });
    const end = () => { if (drawing) { drawing = false; hidden.value = cv.toDataURL('image/png'); } };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  });
}
hooks.push(bindSig);
actions['sig-clear'] = el => { const f = el.closest('form'); const cv = f.querySelector('canvas.sig'); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); f.signature.value = ''; };

function setDelivered(s) {
  const o = byId('orders', s.orderId);
  if (o && o.status !== 'delivered') { o.status = 'delivered'; log(`Order ${o.number} delivered`, { clientId: o.clientId, type: 'order', ref: `#/orders/${o.id}` }); }
}
forms['ship-event'] = d => {
  const t = d.at ? new Date(d.at) : new Date();
  // the form pre-fills the current minute; keep full precision so the event sorts after earlier ones
  const at = Math.abs(Date.now() - t.getTime()) < 60000 ? nowIso() : t.toISOString();
  const s = SV.addShipmentEvent(d.id, { ...d, at });
  toast(`Event added: ${STATUS.ship[d.status]}`); go(location.hash);
};
forms['pod-save'] = d => {
  const s = SV.savePod(d.id, d);
  toast(`Proof of delivery saved for ${s.number}`); go(location.hash);
};

/* ================= INVENTORY ================= */
export function inventoryList(p, q) {
  const rows = db.skus.filter(s => (!q.client || s.clientId === q.client) && (q.stock !== 'low' || isLow(s))).sort((a, b) => a.sku.localeCompare(b.sku));
  const ed = can('inventory.edit');
  return pageHead('Inventory', 'Client SKUs and on-hand stock by location.', ed ? '<button class="btn" data-action="inv-receive-open">Receive stock</button><button class="btn btn-primary" data-action="sku-new">+ New SKU</button>' : '') +
    `<div class="card"><div class="card-head"><div class="toolbar" style="margin:0">${searchBox('Search SKUs')}<select aria-label="Filter by client" data-change="filter" data-param="client"><option value="">All clients</option>${clientOpts(q.client)}</select><select aria-label="Filter by stock" data-change="filter" data-param="stock">${opts([['', 'All stock'], ['low', 'Low stock only']], q.stock)}</select></div><small>${rows.length} SKUs</small></div>` +
    table([
      { label: 'SKU', render: s => `<a class="mono" href="#/inventory/${s.id}"><b>${esc(s.sku)}</b></a>` },
      { label: 'Name', render: s => `${esc(s.name)}${s.isKit ? ' ' + pill('Kit', 'reviewing') : ''}` },
      { label: 'Client', render: s => esc(clientName(s.clientId)) },
      { label: 'Cathedral City', cls: 'num', render: s => num(onHand(s, 'cc')) },
      { label: 'Brunswick', cls: 'num', render: s => num(onHand(s, 'br')) },
      { label: 'Total', cls: 'num', render: s => `<b>${num(totalOnHand(s))}</b>` },
      { label: 'Stock', render: s => isLow(s) ? pill(`Low (≤${s.reorderPoint})`, 'low') : pill('OK', 'ok') },
    ], rows, { empty: 'No SKUs match.' }) + '</div>';
}
const skuOpts = (value, filter = () => true) => opts(db.skus.filter(filter).map(s => [s.id, `${s.sku} · ${s.name}`]), value);
function skuForm(s = {}) {
  return `<form data-form="sku-save"><input type="hidden" name="id" value="${esc(s.id || '')}"><div class="form-grid">
    ${selectF('clientId', 'Client', clientOpts(s.clientId), { required: true, cls: 'full', attrs: s.id ? 'disabled' : '' })}
    ${input('sku', 'SKU code', { value: s.sku, required: true })}${input('name', 'Name', { value: s.name, required: true })}
    ${selectF('uom', 'Unit', opts([['each', 'Each'], ['kit', 'Kit'], ['case', 'Case'], ['pallet', 'Pallet']], s.uom))}
    ${input('reorderPoint', 'Reorder point', { type: 'number', value: s.reorderPoint ?? 50, attrs: 'min="0"' })}
    <label class="check full"><input type="checkbox" name="isKit" value="1"${s.isKit ? ' checked' : ''}> This SKU is a kit assembled from other SKUs (bill of materials)</label>
  </div>${submitRow(s.id ? 'Save SKU' : 'Create SKU')}</form>`;
}
actions['sku-new'] = () => can('inventory.edit') ? modal('New SKU', skuForm()) : denied();
actions['sku-edit'] = el => can('inventory.edit') ? modal('Edit SKU', skuForm(byId('skus', el.dataset.id))) : denied();
forms['sku-save'] = d => {
  if (!can('inventory.edit')) return denied();
  let s = d.id && byId('skus', d.id);
  const clientId = s ? s.clientId : d.clientId;
  const code = d.sku.trim().toUpperCase();
  if (db.skus.some(x => x.sku === code && x.clientId === clientId && x.id !== d.id)) return toast(`SKU ${code} already exists for this client.`, 'err');
  const f = { sku: code, name: d.name.trim(), uom: d.uom, reorderPoint: +d.reorderPoint || 0, isKit: !!d.isKit };
  if (s) Object.assign(s, f);
  else { s = { id: uid('s'), clientId, ...f, onHand: { cc: 0, br: 0 }, bom: [] }; db.skus.push(s); }
  log(`SKU ${s.sku} saved`, { clientId, type: 'inventory', ref: `#/inventory/${s.id}` });
  save(); closeModal(); toast(`SKU ${s.sku} saved`); go(`#/inventory/${s.id}`);
};
function receiveForm(skuId) {
  return `<form data-form="inv-receive"><div class="form-grid">
    ${selectF('skuId', 'SKU', skuOpts(skuId), { required: true, cls: 'full' })}${selectF('location', 'Location', locOpts(skuId && byId('skus', skuId) && byId('clients', byId('skus', skuId).clientId) ? byId('clients', byId('skus', skuId).clientId).defaultLoc : 'cc'))}
    ${input('qty', 'Quantity received', { type: 'number', value: '', required: true, attrs: 'min="1"' })}${input('ref', 'Reference (PO / ASN)', { cls: 'full', attrs: 'placeholder="e.g. PO-1234"' })}
  </div>${submitRow('Receive')}</form>`;
}
actions['inv-receive-open'] = el => can('inventory.edit') ? modal('Receive stock', receiveForm(el.dataset.id)) : denied();
forms['inv-receive'] = d => {
  if (!can('inventory.edit')) return denied();
  const s = byId('skus', d.skuId); const qty = +d.qty;
  need(s, 'SKU not found.'); need(Number.isInteger(qty) && qty > 0, 'Enter a whole quantity above zero.');
  moveStock(s, d.location, qty, 'receive', d.ref.trim() || 'Receiving');
  log(`Received ${qty} × ${s.sku} at ${locName(d.location)}`, { clientId: s.clientId, type: 'inventory', ref: `#/inventory/${s.id}` });
  save(); closeModal(); toast(`Received ${qty} × ${s.sku}. On hand at ${locName(d.location)}: ${onHand(s, d.location)}`); go(`#/inventory/${s.id}`);
};
actions['inv-adjust-open'] = el => {
  if (!can('inventory.edit')) return denied();
  modal('Adjust stock', `<form data-form="inv-adjust"><input type="hidden" name="skuId" value="${el.dataset.id}"><div class="form-grid">${selectF('location', 'Location', locOpts())}
    ${input('qty', 'Change (+/−)', { type: 'number', required: true, attrs: 'step="1"', hint: 'Use a negative number to remove stock.' })}
    ${selectF('reason', 'Reason', opts([['Cycle count', 'Cycle count'], ['Damaged', 'Damaged'], ['Found', 'Found'], ['Returned to client', 'Returned to client'], ['Other', 'Other']]), { cls: 'full' })}
    ${input('note', 'Note', { cls: 'full' })}</div>${submitRow('Save adjustment')}</form>`);
};
forms['inv-adjust'] = d => {
  if (!can('inventory.edit')) return denied();
  const s = byId('skus', d.skuId); const qty = +d.qty;
  need(Number.isInteger(qty) && qty !== 0, 'Enter a whole, non-zero change.');
  if (onHand(s, d.location) + qty < 0) return toast(`Cannot go below zero (on hand ${onHand(s, d.location)}).`, 'err');
  moveStock(s, d.location, qty, 'adjust', d.reason, d.note.trim());
  log(`Adjusted ${s.sku} by ${qty > 0 ? '+' : ''}${qty} at ${locName(d.location)} (${d.reason})`, { clientId: s.clientId, type: 'inventory', ref: `#/inventory/${s.id}` });
  save(); closeModal(); toast(`Adjustment saved. On hand: ${onHand(s, d.location)}`); go(location.hash);
};
actions['inv-assemble-open'] = el => {
  if (!can('inventory.edit')) return denied();
  const s = byId('skus', el.dataset.id);
  if (!s.bom.length) return toast('Add components to the bill of materials first.', 'err');
  modal(`Assemble ${s.sku}`, `<form data-form="inv-assemble"><input type="hidden" name="skuId" value="${s.id}"><div class="form-grid">${selectF('location', 'Location', locOpts(byId('clients', s.clientId).defaultLoc))}${input('qty', 'Kits to assemble', { type: 'number', required: true, attrs: 'min="1"' })}</div>
    <p class="muted" style="margin-top:10px;font-size:.85rem">Consumes per kit: ${s.bom.map(b => `${b.qty} × ${esc((byId('skus', b.skuId) || {}).sku)}`).join(', ')}</p>${submitRow('Assemble')}</form>`);
};
forms['inv-assemble'] = d => {
  if (!can('inventory.edit')) return denied();
  const s = byId('skus', d.skuId); const qty = +d.qty;
  need(Number.isInteger(qty) && qty > 0, 'Enter a whole number of kits above zero.');
  const short = s.bom.map(b => ({ b, c: byId('skus', b.skuId) })).filter(x => !x.c || onHand(x.c, d.location) < x.b.qty * qty);
  if (short.length) return toast(`Not enough components at ${locName(d.location)}: ${short.map(x => `${x.c ? x.c.sku : '?'} (need ${x.b.qty * qty}, have ${x.c ? onHand(x.c, d.location) : 0})`).join(', ')}`, 'err');
  s.bom.forEach(b => moveStock(byId('skus', b.skuId), d.location, -b.qty * qty, 'consume', `Assemble ${s.sku}`));
  moveStock(s, d.location, qty, 'assemble', `Assembled from BOM`);
  log(`Assembled ${qty} × ${s.sku} at ${locName(d.location)}`, { clientId: s.clientId, type: 'inventory', ref: `#/inventory/${s.id}` });
  save(); closeModal(); toast(`Assembled ${qty} kits. Components deducted.`); go(location.hash);
};
forms['bom-add'] = d => {
  if (!can('inventory.edit')) return denied();
  const s = byId('skus', d.skuId); const qty = +d.qty;
  if (!d.componentId || !(Number.isInteger(qty) && qty > 0)) return toast('Pick a component and a quantity.', 'err');
  const ex = s.bom.find(b => b.skuId === d.componentId);
  if (ex) ex.qty = qty; else s.bom.push({ skuId: d.componentId, qty });
  save(); toast('Bill of materials updated'); go(location.hash);
};
actions['bom-remove'] = el => {
  if (!can('inventory.edit')) return denied();
  const s = byId('skus', el.dataset.id); s.bom = s.bom.filter(b => b.skuId !== el.dataset.comp);
  save(); toast('Component removed'); go(location.hash);
};
export function skuDetail({ id }) {
  const s = byId('skus', id); if (!s) return notFound('SKU');
  const ed = can('inventory.edit');
  const moves = db.moves.filter(m => m.skuId === s.id).slice(0, 60);
  const comps = db.skus.filter(c => c.clientId === s.clientId && c.id !== s.id && !c.isKit);
  const acts = ed ? `<button class="btn" data-action="sku-edit" data-id="${s.id}">Edit</button><button class="btn" data-action="inv-adjust-open" data-id="${s.id}">Adjust</button>${s.isKit ? `<button class="btn" data-action="inv-assemble-open" data-id="${s.id}">Assemble kits</button>` : ''}<button class="btn btn-primary" data-action="inv-receive-open" data-id="${s.id}">Receive</button>` : '';
  return pageHead(s.sku, `${esc(s.name)} · ${esc(clientName(s.clientId))}${s.isKit ? ' · ' + pill('Kit', 'reviewing') : ''}`, acts, crumb('#/inventory', 'Inventory')) +
    `<div class="grid g3" style="margin-bottom:16px">${Object.entries(LOCATIONS).map(([k, n]) => `<div class="card stat"><div class="label">${esc(n)}</div><div class="value" data-onhand="${k}">${num(onHand(s, k))}</div><div class="sub">${esc(s.uom)} on hand</div></div>`).join('')}
      <div class="card stat${isLow(s) ? ' alert' : ''}"><div class="label">Total</div><div class="value">${num(totalOnHand(s))}</div><div class="sub">Reorder point ${num(s.reorderPoint)}${isLow(s) ? ' · low stock' : ''}</div></div></div>
    <div class="split"><div class="card"><div class="card-head"><h2>Stock movements</h2></div>${table([
      { label: 'When', render: m => fmtDT(m.at) }, { label: 'Type', render: m => esc(m.type) }, { label: 'Location', render: m => esc(locName(m.location)) },
      { label: 'Qty', cls: 'num', render: m => `<b style="color:${m.qty < 0 ? 'var(--red)' : 'var(--green)'}">${m.qty > 0 ? '+' : ''}${num(m.qty)}</b>` },
      { label: 'Reference', render: m => esc([m.ref, m.note].filter(Boolean).join(' · ')) || '—' }, { label: 'By', render: m => esc(userName(m.userId)) }], moves, { empty: 'No movements yet.' })}</div>
    <div class="stack">${s.isKit ? `<div class="card"><div class="card-head"><h2>Bill of materials</h2><small>per 1 kit</small></div>${table([
      { label: 'Component', render: b => { const c = byId('skus', b.skuId); return c ? `<a class="mono" href="#/inventory/${c.id}">${esc(c.sku)}</a>` : '—'; } },
      { label: 'Qty', cls: 'num', render: b => num(b.qty) },
      ...(ed ? [{ label: '', render: b => `<button class="btn btn-ghost btn-sm" data-action="bom-remove" data-id="${s.id}" data-comp="${b.skuId}">Remove</button>` }] : [])], s.bom, { empty: 'No components yet.' })}
      ${ed && comps.length ? `<div class="card-body"><form data-form="bom-add" class="form-grid"><input type="hidden" name="skuId" value="${s.id}">${selectF('componentId', 'Component', opts(comps.map(c => [c.id, `${c.sku} · ${c.name}`])))}${input('qty', 'Qty per kit', { type: 'number', value: 1, attrs: 'min="1"' })}<div class="full"><button class="btn btn-sm" type="submit">Add / update component</button></div></form></div>` : ''}</div>` : ''}
      <div class="card"><div class="card-head"><h2>Details</h2></div><div class="card-body"><dl class="kv"><dt>Client</dt><dd>${can('clients') ? `<a href="#/clients/${s.clientId}">${esc(clientName(s.clientId))}</a>` : esc(clientName(s.clientId))}</dd><dt>Unit</dt><dd>${esc(s.uom)}</dd><dt>Reorder point</dt><dd>${num(s.reorderPoint)}</dd></dl></div></div></div></div>`;
}

/* ================= PRINTABLE DOCUMENTS ================= */
const company = () => db.settings.company;
export function printView({ type, id }, q, { portal = false, user = null } = {}) {
  const base = portal ? '#/portal' : '#';
  const own = rec => !portal || (rec && user && rec.clientId === user.clientId);
  if (type === 'invoice') {
    if (!portal && !can('invoices')) return `<div class="card card-pad" data-no-access><h1>Not available for your role</h1><p class="muted">Invoices are limited to roles with invoice access.</p><a class="btn" href="#/">Go to start</a></div>`;
    const inv = byId('invoices', id);
    if (!inv || !own(inv) || (portal && inv.status === 'draft')) return notFound('Invoice');
    return docBar(`${base}/invoices/${inv.id}`, `Invoice ${inv.number}`) + invoiceDoc(inv);
  }
  const s = byId('shipments', id);
  if (!s || !own(s)) return notFound('Shipment');
  const back = `${base}/shipments/${s.id}`;
  if (type === 'label') {
    if (!labelsEnabled()) return docBar(back, `Label ${s.number}`) + '<div class="card card-pad" data-labels-off><h2>No label adapter is enabled</h2><p class="muted">An Admin can enable the built-in 4x6 label or the ZPL stub in Settings › Integrations.</p></div>';
    return docBar(back, `Label ${s.number}`) + (db.settings.adapters['label-builtin'] ? labelDoc(s) : '') + (db.settings.adapters['label-zpl'] ? zplDoc(s) : '');
  }
  if (type === 'bol') return docBar(back, `Bill of lading ${s.number}`) + bolDoc(s);
  if (type === 'pod') return s.pod ? docBar(back, `POD ${s.number}`) + podDoc(s) : notFound('Proof of delivery');
  return notFound('Document');
}
const docBar = (back, title) => `<div class="doc-bar"><a class="btn" href="${back}">← Back</a><b>${esc(title)}</b><button class="btn btn-primary" data-action="print">Print / save as PDF</button></div>`;
actions.print = () => window.print();
const shipper = s => `<b>${esc(company())}</b><br>${esc(locName(s.from))}`;
function labelDoc(s) {
  return `<div class="label4x6" data-doc="label"><div class="lb"><div style="display:flex;justify-content:space-between"><span>FROM</span><span class="wm">DEMO · NOT FOR SHIPPING</span></div>${shipper(s)}</div>
    <div class="lb lb-to"><div style="font-size:11px">SHIP TO</div>${addrLines(s.shipTo)}</div>
    <div class="lb lb-svc"><span>${esc(carrierName(s.carrier).split(' ')[0].toUpperCase())}</span><span style="font-size:15px">${esc(s.service)}</span></div>
    <div class="lb"><div class="bars" aria-hidden="true"></div><div class="trk">${esc(s.tracking)}</div></div>
    <div class="lb" style="border:0;display:flex;justify-content:space-between"><span>${esc(s.number)} · ${num(s.weight)} LB · ${num(s.pieces)} PC</span><span>${fmtDate(s.createdAt)}</span></div></div>
    <p class="muted no-print" style="text-align:center;margin-top:10px;font-size:.82rem">The bars are decorative. Mock tracking numbers are not scannable.</p>`;
}
function zplDoc(s) {
  return `<div class="doc" data-doc="zpl" style="margin-top:16px;max-width:520px"><h3>ZPL output (thermal printer stub)</h3><p class="muted" style="font-size:.82rem">Generated by the ZPL adapter stub. No printer is connected.</p><pre class="mono" style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f8fafc;border:1px solid #e2e8f0;padding:10px;border-radius:6px">${esc(adapter('label-zpl').zpl(s, company(), locName(s.from)))}</pre></div>`;
}
function bolDoc(s) {
  const o = byId('orders', s.orderId);
  const lines = o ? o.items : [];
  return `<div class="doc" data-doc="bol"><div class="doc-head"><div><h1>Bill of Lading</h1><div class="muted">Straight bill of lading, not negotiable</div></div><div style="text-align:right"><b>${esc(s.number)}</b><br>Date ${fmtDate(s.createdAt)}<br>PRO / tracking <span class="mono">${esc(s.tracking)}</span><br><span class="wm">DEMO DATA</span></div></div>
    <div class="boxes"><div class="box"><h4>Shipper</h4>${shipper(s)}</div><div class="box"><h4>Consignee</h4>${addrLines(s.shipTo)}</div>
      <div class="box"><h4>Carrier</h4>${esc(carrierName(s.carrier))}<br>Service: ${esc(s.service)}</div><div class="box"><h4>Reference</h4>Order ${esc(o ? o.number : '—')}<br>Client: ${esc(clientName(s.clientId))}</div></div>
    <table><thead><tr><th>Handling units</th><th>Description</th><th>Qty</th><th>Weight (lb)</th></tr></thead><tbody>
      ${lines.filter(i => i.skuId).map((i, k) => `<tr><td>${k === 0 ? num(s.pieces) + ' pc' : ''}</td><td>${esc(i.desc)}</td><td>${num(i.qty)}</td><td>${k === 0 ? num(s.weight) : ''}</td></tr>`).join('') || `<tr><td>${num(s.pieces)} pc</td><td>General merchandise</td><td>—</td><td>${num(s.weight)}</td></tr>`}
      <tr><th colspan="3" style="text-align:right">Total weight</th><th>${num(s.weight)}</th></tr></tbody></table>
    <div class="boxes" style="margin-top:20px"><div><div class="sigline">Shipper signature / date</div></div><div><div class="sigline">Carrier signature / pickup date</div></div></div></div>`;
}
function podDoc(s) {
  return `<div class="doc" data-doc="pod"><div class="doc-head"><div><h1>Proof of Delivery</h1><div class="muted">${esc(company())}</div></div><div style="text-align:right"><b>${esc(s.number)}</b><br>Tracking <span class="mono">${esc(s.tracking)}</span><br><span class="wm">DEMO DATA</span></div></div>
    <div class="boxes"><div class="box"><h4>Delivered to</h4>${addrLines(s.shipTo)}</div><div class="box"><h4>Shipment</h4>${esc(carrierName(s.carrier))} · ${esc(s.service)}<br>${num(s.pieces)} pc · ${num(s.weight)} lb<br>From ${esc(locName(s.from))}</div></div>
    <div class="box" style="margin-bottom:12px"><h4>Received by</h4><div style="font-size:1.05rem"><b>${esc(s.pod.signer)}</b> on ${fmtDate(s.pod.date)}</div>${s.pod.signature ? `<img class="sig-img" style="margin-top:8px" alt="Signature" src="${s.pod.signature}">` : '<div class="muted">No drawn signature on file.</div>'}</div>
    <h3 style="margin:14px 0 6px">Tracking history</h3><table><thead><tr><th>Date</th><th>Status</th><th>Location</th><th>Note</th></tr></thead><tbody>${[...s.events].sort((a, b) => a.at.localeCompare(b.at)).map(e => `<tr><td>${fmtDT(e.at)}</td><td>${esc(STATUS.ship[e.status])}</td><td>${esc(e.location)}</td><td>${esc(e.note)}</td></tr>`).join('')}</tbody></table></div>`;
}
export function invoiceDoc(inv) {
  const c = byId('clients', inv.clientId); const o = byId('orders', inv.orderId);
  return `<div class="doc" data-doc="invoice"><div class="doc-head"><div><h1>Invoice</h1><div>${esc(company())}</div><div class="muted">Cathedral City, CA · Brunswick, OH</div></div><div style="text-align:right"><b>${esc(inv.number)}</b><br>Issued ${fmtDate(inv.issued)}<br>Due ${fmtDate(inv.due)}<br>${badge('invoice', inv.status)} <span class="wm">DEMO</span></div></div>
    <div class="boxes"><div class="box"><h4>Bill to</h4><b>${esc(c ? c.name : '')}</b><br>${c ? addrLines(c.address) : ''}</div><div class="box"><h4>Reference</h4>Order ${esc(o ? o.number : '—')}${inv.payment ? `<br>Paid ${fmtDate(inv.paidAt)} · ${esc(inv.payment.method)}<br><span class="mono">${esc(inv.payment.ref)}</span>` : ''}</div></div>
    <table><thead><tr><th>Description</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit price</th><th style="text-align:right">Amount</th></tr></thead><tbody>${inv.items.map(i => `<tr><td>${esc(i.desc)}</td><td style="text-align:right">${num(i.qty)}</td><td style="text-align:right">${money(i.unitPrice)}</td><td style="text-align:right">${money(i.qty * i.unitPrice)}</td></tr>`).join('')}</tbody></table>
    <div style="display:flex">${totalsBlock(inv.items, inv.taxRate)}</div></div>`;
}
