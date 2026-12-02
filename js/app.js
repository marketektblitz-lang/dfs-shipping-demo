import { db, load, save, me, byId, totals, isLow, resetDemo, saveCount } from './store.js';
import { can, ROLES } from './perms.js';
import { actions, forms, changes, hooks, app, esc, money, money0, num, fmtDT, pill, table, pageHead, toast, modal, closeModal, feed, initials, clientName, go, recalcEditor, today, badge } from './ui.js';
import * as S from './views-sales.js';
import * as O from './views-ops.js';
import * as C from './views-crm.js';
import * as A from './views-admin.js';
import * as P from './views-portal.js';
import * as SV from './service.js';
import { UserError } from './errors.js';

load();

const ROUTES = [
  ['dashboard', dashboard, 'dash', 'Dashboard'],
  ['requests', S.requestsList, 'requests', 'Quote requests'], ['requests/:id', S.requestDetail, 'requests', 'Quote request'],
  ['quotes', S.quotesList, 'quotes', 'Quotes'], ['quotes/:id', S.quoteDetail, 'quotes', 'Quote'],
  ['orders', S.ordersList, 'orders', 'Orders'], ['orders/:id', S.orderDetail, 'orders', 'Order'],
  ['shipments', O.shipmentsList, 'shipments', 'Shipments'], ['shipments/:id', O.shipmentDetail, 'shipments', 'Shipment'],
  ['inventory', O.inventoryList, 'inventory', 'Inventory'], ['inventory/:id', O.skuDetail, 'inventory', 'SKU'],
  ['crm', C.pipeline, 'crm', 'Pipeline'], ['leads/:id', C.leadDetail, 'crm', 'Lead'],
  ['clients', C.clientsList, 'clients', 'Clients'], ['clients/:id', C.clientDetail, 'clients', 'Client'],
  ['tasks', C.tasksPage, 'tasks', 'Tasks'],
  ['invoices', A.invoicesList, 'invoices', 'Invoices'], ['invoices/:id', A.invoiceDetail, 'invoices', 'Invoice'],
  ['users', A.usersPage, 'users.manage', 'Users & roles'], ['settings', A.settingsPage, 'settings.manage', 'Settings'],
  ['print/:type/:id', (p, q) => O.printView(p, q), 'docs', 'Document'],
];
const PORTAL_ROUTES = [
  ['portal', P.portalHome, 'portal', 'Client portal'], ['portal/request', P.portalRequest, 'portal', 'Request a quote'],
  ['portal/orders/:id', P.portalOrder, 'portal', 'Order'], ['portal/shipments/:id', P.portalShipment, 'portal', 'Shipment'],
  ['portal/invoices/:id', P.portalInvoice, 'portal', 'Invoice'],
  ['portal/print/:type/:id', (p, q) => O.printView(p, q, { portal: true, user: me() }), 'portal', 'Document'],
];
function match(routes, parts) {
  for (const [pat, view, perm, title] of routes) {
    const pp = pat.split('/'); if (pp.length !== parts.length) continue;
    const params = {}; let ok = true;
    pp.forEach((seg, k) => { if (seg.startsWith(':')) params[seg.slice(1)] = decodeURIComponent(parts[k]); else if (seg !== parts[k]) ok = false; });
    if (ok) return { view, perm, title, params, pat };
  }
  return null;
}
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { parts: path.split('/').filter(Boolean), q: Object.fromEntries(new URLSearchParams(qs || '')) };
}

/* ---------- navigation ---------- */
const ICON = {
  dashboard: 'M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z', requests: 'M4 4h16v12H5.2L4 17.2zM8 8h8M8 12h5', quotes: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6',
  orders: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', shipments: 'M1 6h13v10H1zM14 10h4l3 3v3h-7zM5.5 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17.5 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
  inventory: 'M3 3h18v6H3zM5 9v12h14V9M10 13h4', crm: 'M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v6h-4z', clients: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0',
  tasks: 'M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2h9', invoices: 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4',
  users: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8', settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  portal: 'M3 10l9-7 9 7v11H3zM9 21v-7h6v7', request: 'M12 5v14M5 12h14',
};
const icon = k => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
function navGroups() {
  const n = (route, label, perm, count) => can(perm) ? { route, label, count } : null;
  const groups = [
    ['Overview', [n('dashboard', 'Dashboard', 'dash')]],
    ['Sales', [n('requests', 'Quote requests', 'requests', db.requests.filter(r => r.status === 'new').length), n('quotes', 'Quotes', 'quotes'), n('orders', 'Orders', 'orders', db.orders.filter(o => ['new', 'picking', 'packed'].includes(o.status)).length)]],
    ['Operations', [n('shipments', 'Shipments', 'shipments', db.shipments.filter(s => s.status === 'exception').length), n('inventory', 'Inventory', 'inventory', db.skus.filter(isLow).length)]],
    ['CRM', [n('crm', 'Pipeline', 'crm'), n('clients', 'Clients', 'clients'), n('tasks', 'Tasks', 'tasks', db.tasks.filter(t => !t.done && t.due <= today()).length)]],
    ['Finance', [n('invoices', 'Invoices', 'invoices')]],
    ['Admin', [n('users', 'Users & roles', 'users.manage'), n('settings', 'Settings', 'settings.manage')]],
  ];
  return groups.map(([g, items]) => [g, items.filter(Boolean)]).filter(([, items]) => items.length);
}
function shell(content, title, active) {
  const u = me(); const portal = u.role === 'client';
  const groups = portal ? [['Portal', [{ route: 'portal', label: 'Overview', icon: 'portal' }, { route: 'portal/request', label: 'Request a quote', icon: 'request' }]]] : navGroups();
  return `<div class="shell" id="shell"><aside class="side" id="side" aria-label="Main navigation">
    <div class="brand"><div class="brand-mark">${icon('orders').replace('stroke="currentColor"', 'stroke="#fff"')}</div><div><b>DFS Ship &amp; CRM</b><small>${portal ? esc(clientName(u.clientId)) : 'Diversified Fulfillment Solutions'}</small></div></div>
    <nav class="nav">${groups.map(([g, items]) => `<div class="nav-group"><span>${g}</span>${items.map(i => `<a href="#/${i.route}" class="${active === i.route ? 'active' : ''}" data-nav="${i.route}">${icon(i.icon || i.route)}<span>${esc(i.label)}</span>${i.count ? `<span class="count">${i.count}</span>` : ''}</a>`).join('')}</div>`).join('')}</nav>
    <div class="side-foot">Demo build · fictional data stored in this browser only.</div></aside>
    <div class="scrim" data-action="nav-close"></div>
    <div class="main"><header class="top"><button class="icon-btn menu-btn" data-action="nav-toggle" aria-label="Open menu" aria-controls="side">☰</button><div class="top-title">${esc(title)}</div><span class="demo-pill">Demo data</span>
      <button class="user-chip" data-action="switch-user" data-user="${u.id}" aria-label="Switch demo user"><span class="avatar">${esc(initials(u.name))}</span><span class="u-meta"><b>${esc(u.name)}</b><small>${esc(ROLES[u.role])}</small></span></button></header>
    <main class="content" id="content">${content}</main></div></div>`;
}

/* ---------- login / switch user ---------- */
function userPicker(current) {
  const order = ['admin', 'manager', 'warehouse', 'sales', 'client'];
  return order.map(r => { const us = db.users.filter(u => u.role === r && u.active); return us.length ? `<h3 style="margin:14px 0 8px">${esc(ROLES[r])}</h3><div class="grid g2">${us.map(u => `<button class="user-pick" data-action="login" data-id="${u.id}"${u.id === current ? ' aria-current="true"' : ''}><span class="avatar">${esc(initials(u.name))}</span><span class="u-meta"><b>${esc(u.name)}${u.id === current ? ' (current)' : ''}</b><small>${u.role === 'client' ? esc(clientName(u.clientId)) : esc(u.email)}</small></span><span class="role">${esc(ROLES[u.role])}</span></button>`).join('')}</div>` : ''; }).join('');
}
function loginView() {
  return `<div class="login"><div class="login-box"><div class="login-brand"><div class="brand-mark">${icon('orders').replace('stroke="currentColor"', 'stroke="#fff"')}</div><div><h1>DFS Ship &amp; CRM</h1><div class="muted">Shipping, fulfillment and CRM for Diversified Fulfillment Solutions</div></div></div>
    <div class="card card-pad"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h2>Demo sign-in: choose a user</h2><span class="demo-pill">Demo data</span></div>
    <p class="muted" style="margin-top:6px">No passwords in this demo. Each user has a role that limits what they can see and do. Client users only see the client portal for their own company.</p>
    ${userPicker()}<div style="margin-top:18px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><small class="muted">All companies and people are fictional. Data stays in this browser.</small><button class="btn btn-sm" data-action="demo-reset">Reset demo data</button></div></div></div></div>`;
}
actions.login = el => {
  const u = byId('users', el.dataset.id); if (!u || !u.active) return toast('That user is inactive.', 'err');
  db.session = { userId: u.id }; save(); closeModal(); toast(`Signed in as ${u.name} (${ROLES[u.role]})`);
  go(u.role === 'client' ? '#/portal' : '#/dashboard');
};
actions['switch-user'] = () => modal('Switch demo user', `${userPicker(me().id)}<div class="form-actions"><button class="btn" data-action="logout">Sign out</button></div>`, { wide: true });
actions.logout = () => { db.session = null; save(); closeModal(); toast('Signed out'); go('#/'); };
actions['nav-toggle'] = () => document.getElementById('shell').classList.toggle('nav-open');
actions['nav-close'] = () => document.getElementById('shell').classList.remove('nav-open');

/* ---------- dashboard ---------- */
function dashboard() {
  const u = me();
  const stat = (perm, href, label, value, sub, alert) => can(perm) ? `<a class="card stat${alert && value ? ' alert' : ''}" href="${href}"><div class="label">${esc(label)}</div><div class="value">${value}</div><div class="sub">${esc(sub)}</div></a>` : '';
  const moving = db.shipments.filter(s => ['picked_up', 'in_transit', 'out_for_delivery'].includes(s.status)).length;
  const sent = db.invoices.filter(i => i.status === 'sent');
  const openLeads = db.leads.filter(l => !['won', 'lost'].includes(l.stage));
  const overdue = db.tasks.filter(t => !t.done && t.due < today()).length;
  const dueToday = db.tasks.filter(t => !t.done && t.due === today()).length;
  const exceptions = db.shipments.filter(s => s.status === 'exception');
  const low = db.skus.filter(isLow);
  const myTasks = db.tasks.filter(t => !t.done && t.assigneeId === u.id).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6);
  const attention = [
    ...(can('shipments') ? exceptions.map(s => ({ href: `#/shipments/${s.id}`, text: `${s.number} exception · ${clientName(s.clientId)}`, b: badge('ship', 'exception') })) : []),
    ...(can('requests') ? db.requests.filter(r => r.status === 'new').map(r => ({ href: `#/requests/${r.id}`, text: `${r.number} new request · ${clientName(r.clientId)}`, b: badge('request', 'new') })) : []),
    ...(can('orders') ? db.orders.filter(o => o.status === 'packed').map(o => ({ href: `#/orders/${o.id}`, text: `${o.number} packed, ready to ship`, b: badge('order', 'packed') })) : []),
    ...(can('inventory') ? low.map(s => ({ href: `#/inventory/${s.id}`, text: `${s.sku} low stock (${s.onHand.cc + s.onHand.br} left)`, b: pill('Low', 'low') })) : []),
  ];
  return pageHead(`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${u.name.split(' ')[0]}`, `Signed in as ${esc(ROLES[u.role])}. Counts are live from the demo records.`) +
    `<div class="grid g4" style="margin-bottom:16px">
      ${stat('requests', '#/requests?status=new', 'New quote requests', db.requests.filter(r => r.status === 'new').length, `${db.quotes.filter(q => q.status === 'sent').length} sent quote(s) awaiting client`)}
      ${stat('orders', '#/orders?status=new,picking', 'Orders awaiting pick', db.orders.filter(o => o.status === 'new' || o.status === 'picking').length, `${db.orders.filter(o => o.status === 'packed').length} packed, ready to ship`)}
      ${stat('shipments', '#/shipments?status=picked_up,in_transit,out_for_delivery', 'Shipments moving', moving, `${db.shipments.filter(s => s.status === 'delivered').length} delivered all-time`)}
      ${stat('shipments', '#/shipments?status=exception', 'Shipment exceptions', exceptions.length, 'Need follow-up', true)}
      ${stat('inventory', '#/inventory?stock=low', 'Low-stock SKUs', low.length, `${db.skus.length} SKUs tracked`, true)}
      ${stat('tasks', '#/tasks?view=overdue', 'Overdue follow-ups', overdue, `${dueToday} due today`, true)}
      ${stat('invoices', '#/invoices?status=sent', 'Unpaid invoices', money(sent.reduce((s, i) => s + totals(i.items, i.taxRate).total, 0)), `${sent.length} sent, awaiting payment`)}
      ${stat('crm', '#/crm', 'Open pipeline', money0(openLeads.reduce((s, l) => s + (+l.value || 0), 0)), `${openLeads.length} open leads`)}
    </div>
    <div class="split"><div class="stack"><div class="card"><div class="card-head"><h2>Needs attention</h2><small>${attention.length} items</small></div><div class="card-body"><ul class="feed">${attention.map(a => `<li style="display:flex;justify-content:space-between;gap:10px;align-items:center"><a href="${a.href}">${esc(a.text)}</a>${a.b}</li>`).join('') || '<li class="muted">All clear.</li>'}</ul></div></div>
      <div class="card"><div class="card-head"><h2>Recent activity</h2></div><div class="card-body">${feed(db.activity.filter(a => !a.ref || routeAllowed(a.ref)).slice(0, 10))}</div></div></div>
      <div class="stack"><div class="card"><div class="card-head"><h2>My follow-ups</h2><a class="btn btn-sm" href="#/tasks?mine=1">All my tasks</a></div><div class="card-body"><ul class="feed">${myTasks.map(t => `<li>${esc(t.title)}<div class="t-meta">${t.due < today() ? pill('Overdue', 'overdue') : t.due === today() ? pill('Due today', 'today') : esc(t.due)}</div></li>`).join('') || '<li class="muted">Nothing open for you.</li>'}</ul></div></div>
      ${can('inventory') ? `<div class="card"><div class="card-head"><h2>Stock by location</h2></div>${table([{ label: 'Location', render: r => esc(r[0]) }, { label: 'Units on hand', cls: 'num', render: r => num(r[1]) }, { label: 'SKUs stocked', cls: 'num', render: r => num(r[2]) }],
        [['Cathedral City, CA', db.skus.reduce((s, k) => s + k.onHand.cc, 0), db.skus.filter(k => k.onHand.cc > 0).length], ['Brunswick, OH', db.skus.reduce((s, k) => s + k.onHand.br, 0), db.skus.filter(k => k.onHand.br > 0).length]])}</div>` : ''}</div></div>`;
}
function routeAllowed(href) {
  const parts = href.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  if (!parts.length) return true;
  const m = match(me() && me().role === 'client' ? PORTAL_ROUTES : ROUTES, parts); return !!m && can(m.perm);
}
// Links to pages the current role cannot open are shown as plain text, never as dead links.
function unlinkForbidden(root) {
  root.querySelectorAll('#content a[href^="#/"]').forEach(a => {
    if (routeAllowed(a.getAttribute('href'))) return;
    const span = document.createElement('span'); span.className = a.classList.contains('btn') ? 'hidden' : a.className; span.innerHTML = a.innerHTML; a.replaceWith(span);
  });
}

/* ---------- render ---------- */
function render() {
  const root = document.getElementById('app');
  const u = me();
  if (!u || !u.active) { if (u && !u.active) { db.session = null; save(); } root.innerHTML = loginView(); document.title = 'Sign in · DFS Ship & CRM (demo)'; return; }
  const { parts, q } = parseHash();
  const portal = u.role === 'client';
  if (!parts.length) return go(portal ? '#/portal' : '#/dashboard');
  let m = match(portal ? PORTAL_ROUTES : ROUTES, parts);
  let html, title;
  if (!m) {
    const other = match(portal ? ROUTES : PORTAL_ROUTES, parts);
    html = other ? `<div class="card card-pad" data-no-access><h1>Not available for your role</h1><p class="muted">Signed in as ${esc(ROLES[u.role])}. Switch user to see this page.</p><a class="btn" href="#/">Go to start</a></div>`
      : `<div class="card card-pad" data-not-found><h1>Page not found</h1><a class="btn" href="#/">Go to start</a></div>`;
    title = other ? 'No access' : 'Not found';
  } else if (!can(m.perm)) {
    html = `<div class="card card-pad" data-no-access><h1>Not available for your role</h1><p class="muted">${esc(ROLES[u.role])} users cannot open ${esc(m.title)}. Switch user to see this page.</p><a class="btn" href="#/">Go to start</a></div>`; title = 'No access';
  } else {
    try { html = m.view(m.params, q); } catch (e) { console.error(e); html = `<div class="card card-pad"><h1>Something went wrong</h1><p class="muted">${esc(e.message)}</p></div>`; }
    title = m.title;
  }
  const active = parts[0] === 'leads' ? 'crm' : parts[0] === 'portal' ? (parts[1] === 'request' ? 'portal/request' : 'portal') : parts[0];
  root.innerHTML = shell(html, title, active);
  document.title = `${title} · DFS Ship & CRM (demo)`;
  unlinkForbidden(root);
  hooks.forEach(h => h(root));
  if (!render.keepScroll) window.scrollTo(0, 0);
}
app.render = render;
let lastPath = '';
window.addEventListener('hashchange', () => {
  const path = location.hash.split('?')[0];
  render.keepScroll = path === lastPath; lastPath = path;
  closeModal(); render(); render.keepScroll = false;
});

/* ---------- global event delegation ---------- */
// Every mutating action and form goes through run(): one operation per record at a time (in-flight lock),
// a short per-record cooldown so a double-tap cannot land on the next button that appears, and
// rule violations (UserError) shown as a clear message instead of a crash.
const UI_ONLY = new Set(['login', 'modal-close', 'nav-toggle', 'nav-close', 'li-add', 'li-remove', 'sig-clear', 'print', 'switch-user', 'ship-rates', 'adapter-test', 'data-export', 'logout']);
const busy = new Set();
const COOLDOWN_MS = 400, SAME_SPOT_PX = 24;
let lastTap = null; // where and when the last mutating action finished
const formKey = f => { const e = f.elements; return (e.id && e.id.value) || (e.orderId && e.orderId.value) || (e.skuId && e.skuId.value) || ''; };
function report(err) {
  if (err instanceof UserError) toast(err.message, 'err');
  else { console.error(err); toast(`Something went wrong: ${err && err.message ? err.message : err}`, 'err'); }
}
// A follow-up tap at the same spot right after an action finished is the tail of a double-tap:
// the page has re-rendered and a different button may now sit under the finger.
const isTapEcho = e => !!(e && lastTap && e.detail > 0 && Date.now() - lastTap.t < COOLDOWN_MS && Math.abs(e.clientX - lastTap.x) < SAME_SPOT_PX && Math.abs(e.clientY - lastTap.y) < SAME_SPOT_PX);
// Any deliberate input between taps (typing, choosing an option) means the next tap is intentional, not an echo.
['input', 'keydown', 'change', 'submit'].forEach(t => document.addEventListener(t, () => { lastTap = null; }, true));
// Navigating somewhere else (not the action's own redirect, which fires right away) also ends the echo window.
window.addEventListener('hashchange', () => { if (lastTap && Date.now() - lastTap.t > 60) lastTap = null; });
function run(key, fn, args, controls = [], ev = null) {
  key = key || 'global';
  if (busy.has('*') || busy.has(key)) return false;
  if (isTapEcho(ev)) return false;
  busy.add(key); controls.forEach(c => { c.disabled = true; c.setAttribute('aria-busy', 'true'); });
  const saves = saveCount;
  const done = async () => { busy.delete(key); busy.delete('*'); if (ev && ev.detail > 0 && saveCount !== saves) lastTap = { x: ev.clientX, y: ev.clientY, t: Date.now() }; controls.forEach(c => { if (c.isConnected) { c.disabled = false; c.removeAttribute('aria-busy'); } }); };
  let res;
  try { res = fn(...args); } catch (err) { done(); report(err); return true; }
  if (res && typeof res.then === 'function') { busy.add('*'); res.then(done, err => { done(); report(err); }); }
  else done();
  return true;
}
document.addEventListener('click', e => {
  // the second click of a double-click / double-tap never reaches a submit button
  const sb = e.target.closest('button[type=submit], input[type=submit]');
  if (sb && e.detail > 1) { e.preventDefault(); e.stopPropagation(); return; }
}, true);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) { if (e.target.closest('.nav a')) actions['nav-close'](); return; }
  const name = el.dataset.action; const fn = actions[name];
  if (!fn) return;
  if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
  if (UI_ONLY.has(name)) { try { const r = fn(el, e); if (r && r.catch) r.catch(report); } catch (err) { report(err); } return; }
  if (e.detail > 1) return; // second tap of a double-tap: ignore
  run(el.dataset.id || name, fn, [el, e], el.tagName === 'BUTTON' ? [el] : [], e);
});
function blankRequired(f) {
  for (const el of f.querySelectorAll('input[required], textarea[required]')) {
    if (['file', 'checkbox', 'radio', 'hidden'].includes(el.type)) continue;
    if (el.value.trim() === '') {
      const lbl = el.closest('label') && el.closest('label').querySelector('span');
      return { el, label: lbl ? lbl.textContent.replace(/\s*\*\s*$/, '').trim() : el.name };
    }
  }
  return null;
}
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const fn = forms[f.dataset.form]; if (!fn) return;
  const blank = blankRequired(f);
  if (blank) { toast(`${blank.label} is required (spaces only do not count).`, 'err'); blank.el.focus(); return; }
  const data = {}; new FormData(f).forEach((v, k) => { data[k] = v; });
  f.querySelectorAll('input[type=checkbox]').forEach(cb => { if (!cb.checked) delete data[cb.name]; });
  run(formKey(f) || f.dataset.form, fn, [data, f], [...f.querySelectorAll('button[type=submit]')]);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]'); if (el && changes[el.dataset.change]) { try { changes[el.dataset.change](el, e); } catch (err) { report(err); } }
});
document.addEventListener('input', e => {
  if (e.target.matches('[data-search]')) {
    const qv = e.target.value.trim().toLowerCase();
    const card = e.target.closest('.card') || document;
    card.querySelectorAll('.tbl tbody tr').forEach(tr => { tr.hidden = qv && !tr.textContent.toLowerCase().includes(qv); });
  }
  const ed = e.target.closest('[data-li]') || (e.target.name === 'taxRate' && e.target.form && e.target.form.querySelector('[data-li]'));
  if (ed) recalcEditor(ed);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); actions['nav-close'] && document.getElementById('shell') && actions['nav-close'](); } });
changes.filter = el => {
  const [path, qs] = location.hash.split('?'); const sp = new URLSearchParams(qs || '');
  if (el.value) sp.set(el.dataset.param, el.value); else sp.delete(el.dataset.param);
  go(path + (sp.toString() ? '?' + sp : ''));
};
window.addEventListener('storage', e => { if (e.key && e.key.startsWith('dfsShipDemo')) { load(); render(); } });

// expose handler names for automated checks
window.__dfs = {
  actions: () => Object.keys(actions), forms: () => Object.keys(forms), changes: () => Object.keys(changes),
  // test hooks: call a form handler or the service layer directly, as a crafted request would
  call: (name, data) => run(`call:${name}`, forms[name], [data, document.createElement('form')]),
  service: SV,
};
lastPath = location.hash.split('?')[0];
render();
