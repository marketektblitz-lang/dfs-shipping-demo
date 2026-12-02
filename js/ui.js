import { db, byId, totals, LOCATIONS } from './store.js';

export const actions = {}; // data-action="name" click handlers: fn(el, event)
export const forms = {};   // form[data-form="name"] submit handlers: fn(data, form)
export const changes = {}; // [data-change="name"] change handlers: fn(el)
export const hooks = [];   // run after each render (e.g. signature pad)

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = v => usd.format(+v || 0);
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const money0 = v => usd0.format(+v || 0);
export const num = v => new Intl.NumberFormat('en-US').format(+v || 0);
export const fmtDate = iso => { if (!iso) return '—'; const dt = iso.length === 10 ? new Date(iso + 'T12:00:00') : new Date(iso); return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
export const fmtDT = iso => iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
export const today = () => { const t = new Date(); return new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const localDT = (dt = new Date()) => new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
export const initials = name => String(name || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
export const clientName = id => (byId('clients', id) || {}).name || '—';
export const userName = id => (byId('users', id) || {}).name || '—';
export const locName = k => LOCATIONS[k] || k;

export const STATUS = {
  request: { new: 'New', reviewing: 'Reviewing', quoted: 'Quoted', declined: 'Declined' },
  quote: { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', declined: 'Declined', ordered: 'Converted to order' },
  order: { new: 'New', picking: 'Picking', packed: 'Packed', shipping: 'Creating shipment…', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' },
  ship: { label_created: 'Label created', picked_up: 'Picked up', in_transit: 'In transit', out_for_delivery: 'Out for delivery', delivered: 'Delivered', exception: 'Exception' },
  invoice: { draft: 'Draft', sent: 'Sent', paid: 'Paid', void: 'Void' },
  lead: { new: 'New', contacted: 'Contacted', qualified: 'Qualified', proposal: 'Proposal', won: 'Won', lost: 'Lost' },
  client: { active: 'Active', prospect: 'Prospect', inactive: 'Inactive' },
};
export const badge = (group, st) => `<span class="badge st-${esc(st)}">${esc((STATUS[group] || {})[st] || st)}</span>`;
export const pill = (text, cls) => `<span class="badge st-${cls}">${esc(text)}</span>`;
export const opts = (pairs, value) => pairs.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');
export const statusOpts = (group, value) => opts(Object.entries(STATUS[group]), value);
export const clientOpts = (value, { blank } = {}) => (blank ? `<option value="">${esc(blank)}</option>` : '') + opts(db.clients.map(c => [c.id, c.name]), value);
export const locOpts = value => opts(Object.entries(LOCATIONS), value);

export function input(name, label, { type = 'text', value = '', required = false, attrs = '', hint = '', cls = '' } = {}) {
  return `<label class="field ${cls}"><span>${esc(label)}${required ? ' *' : ''}</span><input name="${name}" type="${type}" value="${esc(value)}"${required ? ' required' : ''} ${attrs}>${hint ? `<small>${esc(hint)}</small>` : ''}</label>`;
}
export function selectF(name, label, optionsHtml, { required = false, attrs = '', cls = '' } = {}) {
  return `<label class="field ${cls}"><span>${esc(label)}${required ? ' *' : ''}</span><select name="${name}"${required ? ' required' : ''} ${attrs}>${optionsHtml}</select></label>`;
}
export function textareaF(name, label, { value = '', required = false, cls = '', attrs = '' } = {}) {
  return `<label class="field ${cls}"><span>${esc(label)}${required ? ' *' : ''}</span><textarea name="${name}"${required ? ' required' : ''} ${attrs}>${esc(value)}</textarea></label>`;
}
export const submitRow = (label, { cancel = true } = {}) => `<div class="form-actions">${cancel ? '<button type="button" class="btn" data-action="modal-close">Cancel</button>' : ''}<button type="submit" class="btn btn-primary">${esc(label)}</button></div>`;

export function table(cols, rows, { empty = 'Nothing here yet.', id = '' } = {}) {
  if (!rows.length) return `<div class="empty">${esc(empty)}</div>`;
  return `<div class="tbl-wrap"><table class="tbl"${id ? ` id="${id}"` : ''}><thead><tr>${cols.map(c => `<th class="${c.cls || ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td data-label="${esc(c.label)}" class="${c.cls || ''}">${c.render(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export const searchBox = (placeholder = 'Search…') => `<input type="search" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" data-search>`;

export function pageHead(title, sub = '', actionsHtml = '', crumb = '') {
  return `<div class="page-head"><div>${crumb}<h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actionsHtml ? `<div class="actions">${actionsHtml}</div>` : ''}</div>`;
}
export const crumb = (href, label) => `<a class="crumb" href="${href}">← ${esc(label)}</a>`;

/* ---------- toast + modal ---------- */
export function toast(msg, type = 'ok') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${type}`; el.textContent = msg; el.dataset.toast = type;
  root.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}
export function modal(title, body, { wide = false } = {}) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-backdrop"><div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-action="modal-close" aria-label="Close">×</button></div><div class="modal-body">${body}</div></div></div>`;
  const f = root.querySelector('.modal-body input:not([type=hidden]),.modal-body select,.modal-body textarea');
  if (f) f.focus();
  hooks.forEach(h => h(root));
}
export function closeModal() { document.getElementById('modal-root').innerHTML = ''; }
actions['modal-close'] = () => closeModal();

/* ---------- line items editor ---------- */
function liRow(i, skuOptions, withSku) {
  return `<div class="li-row">
    <input class="li-desc" aria-label="Description" placeholder="Description" value="${esc(i.desc || '')}">
    ${withSku ? `<select class="li-sku" aria-label="SKU"><option value="">No SKU (service)</option>${skuOptions.replace(`value="${i.skuId}"`, `value="${i.skuId}" selected`)}</select>` : '<span class="li-sku muted">—</span>'}
    <label class="li-f"><small class="li-lbl">Qty</small><input class="li-qty" aria-label="Quantity" type="number" min="0" step="any" value="${esc(i.qty ?? 1)}"></label>
    <label class="li-f"><small class="li-lbl">Unit price</small><input class="li-price" aria-label="Unit price" type="number" min="0" step="0.01" value="${esc(i.unitPrice ?? 0)}"></label>
    <span class="li-amt">${money((+i.qty || 0) * (+i.unitPrice || 0))}</span>
    <button type="button" class="icon-btn" data-action="li-remove" aria-label="Remove line">×</button>
  </div>`;
}
export function itemsEditor(items, { clientId = null, withSku = true, taxRate = null } = {}) {
  const skus = db.skus.filter(s => !clientId || s.clientId === clientId);
  const skuOptions = skus.map(s => `<option value="${s.id}">${esc(s.sku)} · ${esc(s.name)}</option>`).join('');
  const t = totals(items, taxRate || 0);
  return `<div class="li-editor" data-li data-with-sku="${withSku ? 1 : 0}">
    <div class="li-head"><span>Description</span><span>${withSku ? 'SKU' : ''}</span><span>Qty</span><span>Unit price</span><span style="text-align:right">Amount</span><span></span></div>
    <div class="li-rows">${items.map(i => liRow(i, skuOptions, withSku)).join('')}</div>
    <template>${liRow({ qty: 1, unitPrice: 0 }, skuOptions, withSku)}</template>
    <div class="li-foot"><button type="button" class="btn btn-ghost btn-sm" data-action="li-add">+ Add line</button>
    <div class="totals"><div><span>Subtotal</span><strong data-li-sub>${money(t.sub)}</strong></div>${taxRate !== null ? `<div><span>Tax</span><span data-li-tax>${money(t.tax)}</span></div><div class="grand"><span>Total</span><span data-li-total>${money(t.total)}</span></div>` : ''}</div></div>
  </div>`;
}
export function readItems(form) {
  return [...form.querySelectorAll('.li-rows .li-row')].map(r => {
    const skuSel = r.querySelector('select.li-sku');
    const skuId = skuSel && skuSel.value ? skuSel.value : null;
    let desc = r.querySelector('.li-desc').value.trim();
    if (!desc && skuId) desc = (byId('skus', skuId) || {}).name || '';
    const qtyRaw = r.querySelector('.li-qty').value.trim(), priceRaw = r.querySelector('.li-price').value.trim();
    return { desc, skuId, qty: qtyRaw === '' ? 0 : +qtyRaw, unitPrice: priceRaw === '' ? 0 : +priceRaw, blank: !desc && !skuId };
  }).filter(i => !i.blank).map(({ blank, ...i }) => i); // fully blank rows are ignored; everything else is validated by the service layer
}
export function recalcEditor(ed) {
  const form = ed.closest('form');
  const rows = [...ed.querySelectorAll('.li-rows .li-row')];
  const items = rows.map(r => ({ qty: +r.querySelector('.li-qty').value || 0, unitPrice: +r.querySelector('.li-price').value || 0 }));
  rows.forEach((r, k) => { r.querySelector('.li-amt').textContent = money(items[k].qty * items[k].unitPrice); });
  const taxEl = form && form.querySelector('[name=taxRate]');
  const t = totals(items, taxEl ? taxEl.value : 0);
  const set = (sel, v) => { const e = ed.querySelector(sel); if (e) e.textContent = money(v); };
  set('[data-li-sub]', t.sub); set('[data-li-tax]', t.tax); set('[data-li-total]', t.total);
}
actions['li-add'] = el => {
  const ed = el.closest('[data-li]');
  ed.querySelector('.li-rows').appendChild(ed.querySelector('template').content.cloneNode(true));
  const rows = ed.querySelectorAll('.li-rows .li-row');
  rows[rows.length - 1].querySelector('.li-desc').focus();
  recalcEditor(ed);
};
actions['li-remove'] = el => { const ed = el.closest('[data-li]'); el.closest('.li-row').remove(); recalcEditor(ed); };

export function totalsBlock(items, taxRate) {
  const t = totals(items, taxRate);
  return `<div class="totals"><div><span>Subtotal</span><span>${money(t.sub)}</span></div><div><span>Tax (${+taxRate || 0}%)</span><span>${money(t.tax)}</span></div><div class="grand"><span>Total</span><span>${money(t.total)}</span></div></div>`;
}
export function itemsTable(items, { sku = true } = {}) {
  return table([
    { label: 'Description', render: i => esc(i.desc) },
    ...(sku ? [{ label: 'SKU', render: i => i.skuId && byId('skus', i.skuId) ? `<span class="mono">${esc(byId('skus', i.skuId).sku)}</span>` : '<span class="muted">Service</span>' }] : []),
    { label: 'Qty', cls: 'num', render: i => num(i.qty) },
    { label: 'Unit price', cls: 'num', render: i => money(i.unitPrice) },
    { label: 'Amount', cls: 'num', render: i => money(i.qty * i.unitPrice) },
  ], items, { empty: 'No line items yet.' });
}

export function timeline(events) {
  if (!events.length) return '<div class="empty">No events yet.</div>';
  const sorted = events.map((e, k) => [e, k]).sort((a, b) => b[0].at.localeCompare(a[0].at) || b[1] - a[1]).map(x => x[0]);
  return `<ol class="timeline">${sorted.map(e => `<li class="ev-${esc(e.status)}"><div class="t-head">${badge('ship', e.status)}<span class="t-meta">${fmtDT(e.at)}${e.location ? ' · ' + esc(e.location) : ''}</span></div>${e.note ? `<div class="t-note">${esc(e.note)}</div>` : ''}</li>`).join('')}</ol>`;
}
export function steps(list, current, labels) {
  const idx = list.indexOf(current);
  return `<div class="steps" aria-label="Progress">${list.map((s, k) => `<div class="step${k <= idx ? ' done' : ''}${k === idx ? ' current' : ''}">${esc(labels[s])}</div>`).join('')}</div>`;
}
export function feed(items) {
  if (!items.length) return '<div class="empty">No activity yet.</div>';
  return `<ul class="feed">${items.map(a => `<li>${a.ref ? `<a href="${esc(a.ref)}">${esc(a.text)}</a>` : esc(a.text)}<div class="t-meta">${fmtDT(a.at)}${a.userId ? ' · ' + esc(userName(a.userId)) : ''}</div></li>`).join('')}</ul>`;
}
export const addrLines = a => a ? `${esc(a.name ? a.name : '')}${a.name ? '<br>' : ''}${esc(a.line1)}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.zip)}` : '—';

export const app = { render: () => {} };
export function go(hash) { if (location.hash === hash) app.render(); else location.hash = hash; }
export function denied(msg = 'Your role does not allow this action.') { toast(msg, 'err'); }
export { UserError, need, fail } from './errors.js';
export function notFound(what = 'Record') {
  return `<div class="card card-pad" data-not-found><h1>${esc(what)} not found</h1><p class="muted">It may have been removed, or your role cannot see it.</p><a class="btn" href="#/">Go to start</a></div>`;
}
