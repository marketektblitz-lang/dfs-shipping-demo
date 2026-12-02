import { db, byId, uid, log, save, nowIso, totals, me, exportData, validateImport, replaceDb, resetDemo } from './store.js';
import { can, ROLES, ROLE_INFO } from './perms.js';
import { ADAPTERS, adapter, enabledAdapters } from './adapters.js';
import { RATE_CARD } from './seed.js';
import * as SV from './service.js';
import {
  actions, forms, changes, esc, money, num, fmtDate, fmtDT, badge, pill, opts, statusOpts, clientOpts, input, selectF, submitRow,
  table, searchBox, pageHead, crumb, toast, modal, closeModal, itemsEditor, readItems, itemsTable, totalsBlock, clientName, go, denied, notFound, today, STATUS, initials,
} from './ui.js';

/* ================= INVOICES ================= */
export function invoicesList(p, q) {
  const rows = db.invoices.filter(i => !q.status || i.status === q.status).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const outstanding = db.invoices.filter(i => i.status === 'sent').reduce((s, i) => s + totals(i.items, i.taxRate).total, 0);
  const overdue = db.invoices.filter(i => i.status === 'sent' && i.due < today()).length;
  return pageHead('Invoices', `${money(outstanding)} outstanding${overdue ? ` · ${overdue} overdue` : ''}. Create invoices from an order.`) +
    `<div class="card"><div class="card-head"><div class="toolbar" style="margin:0">${searchBox('Search invoices')}<select aria-label="Filter by status" data-change="filter" data-param="status"><option value="">All statuses</option>${statusOpts('invoice', q.status)}</select></div><small>${rows.length} shown</small></div>${table([
      { label: 'Invoice', render: i => `<a href="#/invoices/${i.id}"><b>${esc(i.number)}</b></a>` },
      { label: 'Client', render: i => esc(clientName(i.clientId)) },
      { label: 'Order', render: i => byId('orders', i.orderId) ? (can('orders') ? `<a href="#/orders/${i.orderId}">${esc(byId('orders', i.orderId).number)}</a>` : esc(byId('orders', i.orderId).number)) : '—' },
      { label: 'Status', render: i => badge('invoice', i.status) + (i.status === 'sent' && i.due < today() ? ' ' + pill('Overdue', 'overdue') : '') },
      { label: 'Due', render: i => fmtDate(i.due) },
      { label: 'Total', cls: 'num', render: i => money(totals(i.items, i.taxRate).total) }], rows, { empty: 'No invoices match.' })}</div>`;
}
export function invoiceDetail({ id }) {
  const inv = byId('invoices', id); if (!inv) return notFound('Invoice');
  const ed = can('invoices.edit');
  const draft = ed && inv.status === 'draft';
  const o = byId('orders', inv.orderId);
  const acts = [
    ed && inv.status === 'draft' ? `<button class="btn" data-action="invoice-status" data-id="${inv.id}" data-status="sent">Mark sent</button>` : '',
    ed && inv.status === 'sent' ? `<button class="btn btn-primary" data-action="invoice-pay-open" data-id="${inv.id}">Record payment</button>` : '',
    ed && (inv.status === 'draft' || inv.status === 'sent') ? `<button class="btn btn-danger" data-action="invoice-status" data-id="${inv.id}" data-status="void">Void</button>` : '',
    `<a class="btn" href="#/print/invoice/${inv.id}">Print / PDF</a>`].join('');
  const body = draft
    ? `<div class="card-body"><form data-form="invoice-save"><input type="hidden" name="id" value="${inv.id}">${itemsEditor(inv.items.length ? inv.items : [{ desc: '', qty: 1, unitPrice: 0 }], { withSku: false, taxRate: inv.taxRate })}
      <div class="form-grid" style="margin-top:14px">${input('taxRate', 'Tax rate %', { type: 'number', value: inv.taxRate, attrs: 'min="0" step="0.01"' })}<span></span>${input('issued', 'Issue date', { type: 'date', value: inv.issued, required: true })}${input('due', 'Due date', { type: 'date', value: inv.due, required: true })}</div>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Save invoice</button></div></form></div>`
    : `${itemsTable(inv.items, { sku: false })}<div class="card-body">${totalsBlock(inv.items, inv.taxRate)}</div>`;
  return pageHead(`Invoice ${inv.number}`, `${esc(clientName(inv.clientId))} · ${badge('invoice', inv.status)}`, acts, crumb('#/invoices', 'Invoices')) +
    `<div class="split"><div class="card"><div class="card-head"><h2>Line items</h2></div>${body}</div>
    <div class="card"><div class="card-head"><h2>Summary</h2></div><div class="card-body"><dl class="kv">
      <dt>Client</dt><dd>${can('clients') ? `<a href="#/clients/${inv.clientId}">${esc(clientName(inv.clientId))}</a>` : esc(clientName(inv.clientId))}</dd>
      <dt>Order</dt><dd>${o ? (can('orders') ? `<a href="#/orders/${o.id}">${esc(o.number)}</a>` : esc(o.number)) : '—'}</dd>
      <dt>Total</dt><dd><b>${money(totals(inv.items, inv.taxRate).total)}</b></dd><dt>Issued</dt><dd>${fmtDate(inv.issued)}</dd><dt>Due</dt><dd>${fmtDate(inv.due)}</dd>
      <dt>Sent</dt><dd>${fmtDT(inv.sentAt)}</dd><dt>Paid</dt><dd>${inv.paidAt ? `${fmtDT(inv.paidAt)} · ${esc(inv.payment.method)}<br><span class="mono">${esc(inv.payment.ref)}</span>` : '—'}</dd></dl>
      ${inv.status === 'sent' ? '<p class="muted" style="font-size:.8rem;margin-top:12px">“Mark sent” records the status only. This demo does not send email.</p>' : ''}</div></div></div>`;
}
forms['invoice-save'] = (d, f) => {
  const inv = SV.saveInvoice(d.id, { ...d, items: readItems(f) });
  toast(`Invoice ${inv.number} saved: ${money(totals(inv.items, inv.taxRate).total)}`); go(location.hash);
};
actions['invoice-status'] = el => {
  const st = el.dataset.status; const cur = byId('invoices', el.dataset.id);
  if (st === 'void' && cur && !confirm(`Void invoice ${cur.number}?`)) return;
  const inv = SV.setInvoiceStatus(el.dataset.id, st);
  toast(`Invoice ${inv.number}: ${STATUS.invoice[st]}`); go(location.hash);
};
actions['invoice-pay-open'] = el => {
  SV.assertPerm('invoices.edit', 'record payments');
  const inv = byId('invoices', el.dataset.id);
  if (!inv || inv.status !== 'sent') return toast('Only sent, unpaid invoices can take a payment.', 'err');
  const pays = enabledAdapters(db.settings, 'payment');
  if (!pays.length) return toast('No payment adapter is enabled. An Admin can enable one in Settings.', 'err');
  const methods = pays.flatMap(a => a.methods.map(m => [`${a.id}|${m}`, `${m} (${a.name})`]));
  modal(`Record payment · ${inv.number}`, `<form data-form="invoice-pay"><input type="hidden" name="id" value="${inv.id}"><div class="form-grid">
    ${selectF('method', 'Method', opts(methods), { cls: 'full' })}${input('amount', 'Amount', { value: money(totals(inv.items, inv.taxRate).total), attrs: 'readonly' })}${input('date', 'Payment date', { type: 'date', value: today(), required: true })}</div>
    <p class="muted" style="font-size:.82rem;margin-top:10px">Recorded through the selected mock payment adapter. No money moves.</p>${submitRow('Record payment')}</form>`);
};
forms['invoice-pay'] = async d => {
  const [adapterId, method] = String(d.method || '').split('|');
  const { r } = await SV.recordPayment(d.id, { adapterId, method, date: d.date });
  closeModal(); toast(`Payment recorded · ${r.transactionId}`); go(location.hash);
};

/* ================= USERS ================= */
const activeAdmins = () => db.users.filter(u => u.role === 'admin' && u.active);
export function usersPage() {
  return pageHead('Users & roles', 'Staff roles control navigation and actions. Client portal users only see their own company.', '<button class="btn btn-primary" data-action="user-new">+ New user</button>') +
    `<div class="card" style="margin-bottom:16px">${table([
      { label: 'User', render: u => `<div style="display:flex;gap:10px;align-items:center"><span class="avatar">${esc(initials(u.name))}</span><div><b>${esc(u.name)}</b>${u.id === me().id ? ' ' + pill('You', 'reviewing') : ''}<div class="muted" style="font-size:.8rem">${esc(u.email)}</div></div></div>` },
      { label: 'Role', render: u => `<select aria-label="Role for ${esc(u.name)}" data-change="user-role" data-id="${u.id}" style="width:auto">${opts(Object.entries(ROLES), u.role)}</select>` },
      { label: 'Client', render: u => u.role === 'client' ? `<select aria-label="Client for ${esc(u.name)}" data-change="user-client" data-id="${u.id}" style="width:auto;max-width:220px">${clientOpts(u.clientId)}</select>` : '<span class="muted">Staff</span>' },
      { label: 'Status', render: u => u.active ? pill('Active', 'active') : pill('Inactive', 'inactive') },
      { label: 'Actions', render: u => `<span class="actions"><button class="btn btn-ghost btn-sm" data-action="user-edit" data-id="${u.id}">Edit</button><button class="btn btn-ghost btn-sm" data-action="user-active" data-id="${u.id}">${u.active ? 'Deactivate' : 'Activate'}</button></span>` },
    ], db.users)}</div>
    <div class="card"><div class="card-head"><h2>What each role can do</h2></div><div class="card-body"><dl class="kv">${Object.entries(ROLES).map(([k, v]) => `<dt><span class="role">${esc(v)}</span></dt><dd>${esc(ROLE_INFO[k])}</dd>`).join('')}</dl></div></div>`;
}
function userForm(u = {}) {
  return `<form data-form="user-save"><input type="hidden" name="id" value="${esc(u.id || '')}"><div class="form-grid">
    ${input('name', 'Full name', { value: u.name, required: true })}${input('email', 'Email', { type: 'email', value: u.email, required: true })}
    ${selectF('role', 'Role', opts(Object.entries(ROLES), u.role || 'warehouse'))}${selectF('clientId', 'Client (portal users only)', clientOpts(u.clientId, { blank: '—' }))}</div>${submitRow(u.id ? 'Save user' : 'Create user')}</form>`;
}
actions['user-new'] = () => can('users.manage') ? modal('New user', userForm()) : denied();
actions['user-edit'] = el => can('users.manage') ? modal('Edit user', userForm(byId('users', el.dataset.id))) : denied();
function roleGuard(u, role, active) {
  if (u.role === 'admin' && u.active && (role !== 'admin' || !active) && activeAdmins().length <= 1) { toast('Keep at least one active Admin.', 'err'); return false; }
  return true;
}
forms['user-save'] = d => {
  if (!can('users.manage')) return denied();
  if (d.role === 'client' && !d.clientId) return toast('Pick the client this portal user belongs to.', 'err');
  const email = d.email.trim().toLowerCase();
  if (db.users.some(x => x.email.toLowerCase() === email && x.id !== d.id)) return toast('Another user already has that email.', 'err');
  let u = d.id && byId('users', d.id);
  if (u && !roleGuard(u, d.role, u.active)) return;
  const f = { name: d.name.trim(), email, role: d.role, clientId: d.role === 'client' ? d.clientId : undefined };
  if (u) Object.assign(u, f); else { u = { id: uid('u'), ...f, active: true }; db.users.push(u); }
  log(`User ${u.name} saved as ${ROLES[u.role]}`, { type: 'user' });
  save(); closeModal(); toast(`User ${u.name} saved (${ROLES[u.role]})`); go(location.hash);
};
changes['user-role'] = el => {
  if (!can('users.manage')) return denied();
  const u = byId('users', el.dataset.id);
  if (!roleGuard(u, el.value, u.active)) return go(location.hash);
  u.role = el.value;
  if (u.role === 'client' && !u.clientId) { u.clientId = db.clients[0].id; toast(`${u.name} linked to ${db.clients[0].name}. Change the client if needed.`); }
  if (u.role !== 'client') delete u.clientId;
  log(`${u.name} role changed to ${ROLES[u.role]}`, { type: 'user' });
  save(); toast(`${u.name} is now ${ROLES[u.role]}`); go(location.hash);
};
changes['user-client'] = el => {
  if (!can('users.manage')) return denied();
  const u = byId('users', el.dataset.id); u.clientId = el.value; save(); toast(`${u.name} now sees ${clientName(u.clientId)} only`); go(location.hash);
};
actions['user-active'] = el => {
  if (!can('users.manage')) return denied();
  const u = byId('users', el.dataset.id);
  if (u.id === me().id && u.active) return toast('You cannot deactivate yourself.', 'err');
  if (!roleGuard(u, u.role, !u.active)) return;
  u.active = !u.active; log(`User ${u.name} ${u.active ? 'activated' : 'deactivated'}`, { type: 'user' });
  save(); toast(`${u.name} ${u.active ? 'activated' : 'deactivated'}`); go(location.hash);
};

/* ================= SETTINGS ================= */
const DEST = { gdrive: 'Google Drive', dropbox: 'Dropbox', server: 'Own server' };
function nextRun(b) {
  if (b.schedule === 'off' || !b.destinations.some(x => x.enabled)) return null;
  const [h, m] = (b.time || '02:00').split(':').map(Number);
  const n = new Date(); const t = new Date(n); t.setHours(h, m, 0, 0);
  if (t <= n) t.setDate(t.getDate() + 1);
  if (b.schedule === 'weekly') while (t.getDay() !== 0) t.setDate(t.getDate() + 1);
  return t.toISOString();
}
export function settingsPage() {
  const b = db.settings.backup; const s = db.settings;
  const nr = nextRun(b);
  const group = kind => ADAPTERS.filter(a => a.kind === kind).map(a => `<div class="adapter" data-adapter="${a.id}"><div class="a-meta"><b>${esc(a.name)}</b> ${s.adapters[a.id] ? pill('Enabled', 'active') : pill('Disabled', 'inactive')} ${pill('Mock', 'today')}<div class="muted" style="font-size:.8rem">${a.services ? 'Services: ' + esc(a.services.join(', ')) : a.methods ? 'Methods: ' + esc(a.methods.join(', ')) : 'Print output'}</div><div data-test-result></div></div>
      <div class="actions"><button class="btn btn-sm" data-action="adapter-test" data-id="${a.id}">Test</button><button class="btn btn-sm${s.adapters[a.id] ? '' : ' btn-primary'}" data-action="adapter-toggle" data-id="${a.id}">${s.adapters[a.id] ? 'Disable' : 'Enable'}</button></div></div>`).join('');
  return pageHead('Settings', 'Backups, integrations and demo data.') +
    `<div class="stack">
    <div class="card" id="backups"><div class="card-head"><h2>Double backup</h2><span class="muted" style="font-size:.82rem">Up to 2 destinations · ${b.destinations.length}/2 used</span></div><div class="card-body">
      <div class="notice" style="margin-bottom:14px">Demo mode: “Back up now” and scheduled runs are simulated, and no data leaves this browser. Use <b>Export JSON</b> below for a real backup file.</div>
      <div class="grid g2" style="margin-bottom:14px">${b.destinations.map((x, k) => `<div class="card card-pad" data-dest="${x.id}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Destination ${k + 1}: ${esc(DEST[x.type])}</b>${x.enabled ? pill('On', 'active') : pill('Paused', 'inactive')}</div><div class="mono" style="margin:6px 0 10px;overflow-wrap:anywhere">${esc(x.target)}</div>
        <div class="actions"><button class="btn btn-sm" data-action="backup-dest-toggle" data-id="${x.id}">${x.enabled ? 'Pause' : 'Resume'}</button><button class="btn btn-sm btn-danger" data-action="backup-dest-remove" data-id="${x.id}">Remove</button></div></div>`).join('') || '<div class="muted">No destinations yet.</div>'}</div>
      ${b.destinations.length < 2 ? `<form data-form="backup-dest-add" class="form-grid" style="margin-bottom:16px"><div class="full"><h3>Add destination</h3></div>${selectF('type', 'Destination type', opts(Object.entries(DEST)), { attrs: 'data-change="dest-type"' })}${input('target', 'Folder path', { required: true, attrs: 'placeholder="e.g. DFS Backups/Ship-CRM"' })}<div class="full"><button class="btn" type="submit">Add destination</button></div></form>` : '<p class="muted" style="font-size:.85rem">Both destination slots are used. Remove one to add another.</p>'}
      <form data-form="backup-schedule" class="form-grid"><div class="full"><h3>Schedule</h3></div>${selectF('schedule', 'Frequency', opts([['off', 'Off'], ['daily', 'Daily'], ['weekly', 'Weekly (Sunday)']], b.schedule))}${input('time', 'Time', { type: 'time', value: b.time || '02:00' })}<div class="full actions"><button class="btn" type="submit">Save schedule</button><span class="muted" style="font-size:.85rem" data-next-run>${nr ? 'Next simulated run: ' + fmtDT(nr) : 'No run scheduled'}</span></div></form>
      <div class="actions" style="margin:18px 0 10px"><button class="btn btn-primary" data-action="backup-now">Back up now</button></div>
      ${table([{ label: 'When', render: h => fmtDT(h.at) }, { label: 'Destination', render: h => `${esc(DEST[h.type])} · <span class="mono">${esc(h.target)}</span>` }, { label: 'Size', cls: 'num', render: h => `${num(Math.round(h.bytes / 1024))} KB` }, { label: 'Result', render: h => pill(h.result, 'ok') }], b.history.slice(0, 10), { empty: 'No backups run yet.' })}
    </div></div>
    <div class="card"><div class="card-head"><h2>Demo data</h2></div><div class="card-body">
      <p class="muted">All records are fictional demo data stored in this browser (localStorage).</p>
      <div class="actions" style="margin-bottom:14px"><button class="btn" data-action="data-export">Export JSON</button><button class="btn btn-danger" data-action="demo-reset">Reset demo data</button></div>
      <form data-form="data-import" class="actions"><label class="field" style="flex:1;min-width:220px"><span>Import / restore from a JSON export</span><input type="file" name="file" accept="application/json,.json" required></label><button class="btn" type="submit" style="align-self:flex-end">Import & restore</button></form>
    </div></div>
    <div class="card" id="integrations"><div class="card-head"><h2>Integrations (adapter stubs)</h2><span class="muted" style="font-size:.82rem">Mock implementations only; no real APIs are called</span></div><div class="card-body">
      <h3>Carriers</h3>${group('carrier')}<h3 style="margin-top:14px">Labels</h3>${group('label')}<h3 style="margin-top:14px">Payments</h3>${group('payment')}</div></div>
    <div class="grid g2"><div class="card"><div class="card-head"><h2>Defaults</h2></div><div class="card-body"><form data-form="settings-general" class="form-grid">${input('company', 'Company name on documents', { value: s.company, required: true, cls: 'full' })}${input('defaultTaxRate', 'Default tax rate % for new quotes/orders', { type: 'number', value: s.defaultTaxRate || 0, attrs: 'min="0" step="0.01"', cls: 'full' })}<div class="full"><button class="btn" type="submit">Save defaults</button></div></form></div></div>
    <div class="card"><div class="card-head"><h2>Demo rate card</h2><small>Used to pre-fill quotes</small></div>${table([{ label: 'Service', render: r => esc(r.service) }, { label: 'Line', render: r => esc(r.desc) }, { label: 'Rate', cls: 'num', render: r => money(r.unitPrice) }], RATE_CARD)}</div></div>
    </div>`;
}
changes['dest-type'] = el => {
  const t = el.form.target; const server = el.value === 'server';
  t.type = server ? 'url' : 'text'; t.placeholder = server ? 'https://backup.example.com/dfs' : 'e.g. DFS Backups/Ship-CRM';
  t.closest('label').querySelector('span').textContent = server ? 'Server URL *' : 'Folder path *';
};
forms['backup-dest-add'] = d => {
  if (!can('settings.manage')) return denied();
  const b = db.settings.backup;
  if (b.destinations.length >= 2) return toast('You can have at most 2 backup destinations.', 'err');
  const target = d.target.trim();
  if (d.type === 'server' && !/^https:\/\/[^\s/]+\.[^\s]+/.test(target)) return toast('Enter a full https:// URL for your server.', 'err');
  if (b.destinations.some(x => x.type === d.type && x.target === target)) return toast('That destination is already added.', 'err');
  b.destinations.push({ id: uid('bd'), type: d.type, target, enabled: true });
  save(); toast(`${DEST[d.type]} destination added`); go(location.hash);
};
actions['backup-dest-toggle'] = el => {
  if (!can('settings.manage')) return denied();
  const x = db.settings.backup.destinations.find(z => z.id === el.dataset.id); x.enabled = !x.enabled;
  save(); toast(`${DEST[x.type]} ${x.enabled ? 'resumed' : 'paused'}`); go(location.hash);
};
actions['backup-dest-remove'] = el => {
  if (!can('settings.manage')) return denied();
  const b = db.settings.backup; const x = b.destinations.find(z => z.id === el.dataset.id);
  if (!confirm(`Remove the ${DEST[x.type]} destination?`)) return;
  b.destinations = b.destinations.filter(z => z.id !== x.id); save(); toast(`${DEST[x.type]} destination removed`); go(location.hash);
};
forms['backup-schedule'] = d => {
  if (!can('settings.manage')) return denied();
  Object.assign(db.settings.backup, { schedule: d.schedule, time: d.time || '02:00' }); save();
  const nr = nextRun(db.settings.backup);
  toast(nr ? `Schedule saved. Next simulated run ${fmtDT(nr)}` : 'Schedule saved (off)'); go(location.hash);
};
actions['backup-now'] = () => {
  if (!can('settings.manage')) return denied();
  const b = db.settings.backup; const on = b.destinations.filter(x => x.enabled);
  if (!on.length) return toast('Add or resume a backup destination first.', 'err');
  const bytes = new Blob([JSON.stringify(exportData())]).size; const at = nowIso();
  on.forEach(x => b.history.unshift({ id: uid('bh'), at, type: x.type, target: x.target, bytes, result: 'Simulated success' }));
  b.history = b.history.slice(0, 50); b.lastRun = at;
  log(`Backup run to ${on.map(x => DEST[x.type]).join(' + ')} (simulated)`, { type: 'backup' });
  save(); toast(`Backup simulated to ${on.length} destination${on.length > 1 ? 's' : ''} at ${fmtDT(at)}`); go(location.hash);
};
actions['adapter-toggle'] = el => {
  if (!can('settings.manage')) return denied();
  const a = adapter(el.dataset.id); db.settings.adapters[a.id] = !db.settings.adapters[a.id];
  save(); toast(`${a.name} ${db.settings.adapters[a.id] ? 'enabled' : 'disabled'}`); go(location.hash);
};
actions['adapter-test'] = async el => {
  const a = adapter(el.dataset.id); const out = el.closest('.adapter').querySelector('[data-test-result]');
  el.disabled = true; out.innerHTML = '<div class="result">Testing…</div>';
  const r = await a.test(); el.disabled = false;
  out.innerHTML = `<div class="result ${r.ok ? 'ok' : ''}">${esc(r.message)} <small>(${fmtDT(nowIso())})</small></div>`;
};
forms['settings-general'] = d => {
  if (!can('settings.manage')) return denied();
  db.settings.company = d.company.trim(); db.settings.defaultTaxRate = +d.defaultTaxRate || 0;
  save(); toast('Defaults saved'); go(location.hash);
};
actions['data-export'] = () => {
  const data = exportData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dfs-ship-crm-export-${today()}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast(`Export downloaded (${num(Math.round(blob.size / 1024))} KB)`);
};
forms['data-import'] = async (d, f) => {
  if (!can('settings.manage')) return denied();
  const file = f.file.files[0]; if (!file) return toast('Choose a JSON file first.', 'err');
  if (file.size > 20 * 1024 * 1024) return toast('That file is too large to be a DFS export (over 20 MB).', 'err');
  let obj; try { obj = JSON.parse(await file.text()); } catch { return toast('That file is not valid JSON.', 'err'); }
  const err = validateImport(obj); if (err) return toast(`Import rejected: ${err}`, 'err');
  if (!confirm(`Replace all current data with "${file.name}"? This cannot be undone.`)) return;
  replaceDb(obj); toast(`Restored ${obj.orders.length} orders, ${obj.clients.length} clients from ${file.name}`); go('#/settings');
};
actions['demo-reset'] = () => {
  if (!confirm('Reset all demo data to the original sample set?')) return;
  resetDemo(); toast('Demo data reset'); go('#/');
};
