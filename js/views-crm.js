import { db, byId, uid, log, save, nowIso, totals, me } from './store.js';
import { can } from './perms.js';
import { carrierName } from './adapters.js';
import {
  actions, forms, changes, hooks, esc, money, money0, num, fmtDate, fmtDT, badge, pill, opts, statusOpts, clientOpts, locOpts, input, selectF, textareaF, submitRow,
  table, searchBox, pageHead, crumb, toast, modal, closeModal, feed, clientName, userName, locName, go, denied, notFound, today, STATUS, addrLines, initials,
} from './ui.js';

const STAGES = Object.keys(STATUS.lead);
const staffOpts = v => opts(db.users.filter(u => u.role !== 'client' && u.active).map(u => [u.id, u.name]), v);

/* ================= PIPELINE ================= */
export function pipeline() {
  const ed = can('crm.edit');
  const open = db.leads.filter(l => !['won', 'lost'].includes(l.stage));
  return pageHead('Sales pipeline', `${open.length} open leads · ${money0(open.reduce((s, l) => s + (+l.value || 0), 0))} open value (annual estimate)`, ed ? '<button class="btn btn-primary" data-action="lead-new">+ New lead</button>' : '') +
    `<div class="board" data-board>${STAGES.map(st => { const ls = db.leads.filter(l => l.stage === st); return `<section class="col" data-stage="${st}" aria-label="${STATUS.lead[st]}">
      <div class="col-head"><span>${STATUS.lead[st]} <small class="muted">${ls.length}</small></span><small class="muted">${money0(ls.reduce((s, l) => s + (+l.value || 0), 0))}</small></div>
      ${ls.map(l => `<article class="lead-card" draggable="${ed}" data-lead="${l.id}"><a class="lc-title" href="#/leads/${l.id}">${esc(l.company)}</a><div class="lc-meta">${esc(l.contactName)} · ${money0(l.value)} · ${esc(userName(l.ownerId))}</div>
        ${ed ? `<select aria-label="Move ${esc(l.company)} to stage" data-change="lead-stage" data-id="${l.id}">${statusOpts('lead', l.stage)}</select>` : badge('lead', l.stage)}</article>`).join('') || '<div class="muted" style="font-size:.8rem;padding:4px">No leads</div>'}
    </section>`; }).join('')}</div><p class="muted" style="font-size:.8rem;margin-top:8px">${ed ? 'Move a lead with its stage menu, or drag the card to another column on desktop.' : 'Read-only for your role.'}</p>`;
}
function setStage(l, stage) {
  if (l.stage === stage) return;
  const from = l.stage; l.stage = stage; l.stageAt = nowIso();
  log(`Lead ${l.company} moved ${STATUS.lead[from]} → ${STATUS.lead[stage]}`, { clientId: l.clientId || null, leadId: l.id, type: 'lead', ref: `#/leads/${l.id}` });
  save(); toast(`${l.company} moved to ${STATUS.lead[stage]}`);
}
changes['lead-stage'] = el => { if (!can('crm.edit')) return denied(); setStage(byId('leads', el.dataset.id), el.value); go(location.hash); };
hooks.push(root => {
  const board = root.querySelector('[data-board]'); if (!board || board.dataset.bound) return; board.dataset.bound = '1';
  board.addEventListener('dragstart', e => { const c = e.target.closest('[data-lead]'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.lead); c.classList.add('dragging'); });
  board.addEventListener('dragend', e => { const c = e.target.closest('[data-lead]'); if (c) c.classList.remove('dragging'); });
  board.addEventListener('dragover', e => { const col = e.target.closest('[data-stage]'); if (col) { e.preventDefault(); board.querySelectorAll('.drop').forEach(x => x !== col && x.classList.remove('drop')); col.classList.add('drop'); } });
  board.addEventListener('drop', e => { const col = e.target.closest('[data-stage]'); if (!col) return; e.preventDefault(); const l = byId('leads', e.dataTransfer.getData('text/plain')); if (l && can('crm.edit')) { setStage(l, col.dataset.stage); go(location.hash); } });
});
function leadForm(l = {}) {
  return `<form data-form="lead-save"><input type="hidden" name="id" value="${esc(l.id || '')}"><div class="form-grid">
    ${input('company', 'Company', { value: l.company, required: true, cls: 'full' })}${input('contactName', 'Contact name', { value: l.contactName, required: true })}
    ${input('email', 'Email', { type: 'email', value: l.email })}${input('phone', 'Phone', { type: 'tel', value: l.phone })}
    ${input('value', 'Est. annual value ($)', { type: 'number', value: l.value || 0, attrs: 'min="0" step="100"' })}
    ${selectF('stage', 'Stage', statusOpts('lead', l.stage || 'new'))}${selectF('ownerId', 'Owner', staffOpts(l.ownerId || me().id))}
    ${selectF('source', 'Source', opts(['Website form', 'Referral', 'Trade show', 'Outbound', 'Other'].map(x => [x, x]), l.source))}
    ${textareaF('notes', 'Summary', { value: l.notes, cls: 'full' })}</div>${submitRow(l.id ? 'Save lead' : 'Create lead')}</form>`;
}
actions['lead-new'] = () => can('crm.edit') ? modal('New lead', leadForm()) : denied();
actions['lead-edit'] = el => can('crm.edit') ? modal('Edit lead', leadForm(byId('leads', el.dataset.id))) : denied();
forms['lead-save'] = d => {
  if (!can('crm.edit')) return denied();
  let l = d.id && byId('leads', d.id);
  const f = { company: d.company.trim(), contactName: d.contactName.trim(), email: d.email.trim(), phone: d.phone.trim(), value: +d.value || 0, ownerId: d.ownerId, source: d.source, notes: d.notes.trim() };
  if (l) { Object.assign(l, f); if (l.stage !== d.stage) setStage(l, d.stage); log(`Lead ${l.company} updated`, { leadId: l.id, clientId: l.clientId || null, type: 'lead', ref: `#/leads/${l.id}` }); }
  else { l = { id: uid('l'), ...f, stage: d.stage, createdAt: nowIso() }; db.leads.push(l); log(`Lead ${l.company} created`, { leadId: l.id, type: 'lead', ref: `#/leads/${l.id}` }); }
  save(); closeModal(); toast(`Lead ${l.company} saved`); go(`#/leads/${l.id}`);
};
export function leadDetail({ id }) {
  const l = byId('leads', id); if (!l) return notFound('Lead');
  const ed = can('crm.edit');
  const notes = db.notes.filter(n => n.leadId === l.id).sort((a, b) => b.at.localeCompare(a.at));
  const tasks = db.tasks.filter(t => t.leadId === l.id);
  const acts = ed ? `<button class="btn" data-action="lead-edit" data-id="${l.id}">Edit</button>${!l.clientId ? `<button class="btn btn-primary" data-action="lead-convert" data-id="${l.id}">Convert to client</button>` : `<a class="btn" href="#/clients/${l.clientId}">Open client</a>`}` : '';
  return pageHead(l.company, `${badge('lead', l.stage)} · ${money0(l.value)} est. annual value`, acts, crumb('#/crm', 'Pipeline')) +
    `<div class="split"><div class="stack">
      <div class="card"><div class="card-head"><h2>Stage</h2>${ed ? `<select style="width:auto" aria-label="Lead stage" data-change="lead-stage" data-id="${l.id}">${statusOpts('lead', l.stage)}</select>` : ''}</div><div class="card-body"><dl class="kv">
        <dt>Contact</dt><dd>${esc(l.contactName)}</dd><dt>Email</dt><dd>${l.email ? `<a href="mailto:${esc(l.email)}">${esc(l.email)}</a>` : '—'}</dd><dt>Phone</dt><dd>${l.phone ? `<a href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">${esc(l.phone)}</a>` : '—'}</dd>
        <dt>Source</dt><dd>${esc(l.source)}</dd><dt>Owner</dt><dd>${esc(userName(l.ownerId))}</dd><dt>Created</dt><dd>${fmtDate(l.createdAt)}</dd><dt>Summary</dt><dd>${esc(l.notes) || '—'}</dd></dl></div></div>
      ${notesCard(notes, { leadId: l.id }, ed)}</div>
    <div class="stack">${tasksCard(tasks, { leadId: l.id, clientId: l.clientId || '' }, ed)}
      <div class="card"><div class="card-head"><h2>Activity</h2></div><div class="card-body">${feed(db.activity.filter(a => a.leadId === l.id).slice(0, 20))}</div></div></div></div>`;
}
actions['lead-convert'] = el => {
  if (!can('crm.edit') || !can('clients.edit')) return denied();
  const l = byId('leads', el.dataset.id);
  if (!l) return toast('Lead not found.', 'err');
  if (l.clientId && byId('clients', l.clientId)) return toast(`${l.company} is already a client.`, 'err');
  const c = { id: uid('c'), name: l.company, industry: '', status: 'active', phone: l.phone, website: '', address: { line1: '', city: '', state: '', zip: '' }, defaultLoc: 'cc', createdAt: nowIso() };
  db.clients.push(c);
  db.contacts.push({ id: uid('p'), clientId: c.id, name: l.contactName, title: '', email: l.email, phone: l.phone, primary: true });
  l.clientId = c.id; db.notes.forEach(n => { if (n.leadId === l.id) n.clientId = c.id; });
  if (l.stage !== 'won') setStage(l, 'won');
  log(`Lead ${l.company} converted to client`, { clientId: c.id, leadId: l.id, type: 'client', ref: `#/clients/${c.id}` });
  save(); toast(`${c.name} is now a client`); go(`#/clients/${c.id}`);
};

/* ================= NOTES + TASKS (shared) ================= */
function notesCard(notes, link, ed) {
  return `<div class="card"><div class="card-head"><h2>Notes</h2></div><div class="card-body">${ed ? `<form data-form="note-add"><input type="hidden" name="clientId" value="${esc(link.clientId || '')}"><input type="hidden" name="leadId" value="${esc(link.leadId || '')}">${textareaF('body', 'Add a note', { required: true, attrs: 'rows="2"' })}<div class="form-actions" style="margin-top:8px"><button class="btn btn-sm btn-primary" type="submit">Add note</button></div></form>` : ''}
    <ul class="feed">${notes.map(n => `<li>${esc(n.body)}<div class="t-meta">${esc(userName(n.authorId))} · ${fmtDT(n.at)}</div></li>`).join('') || '<li class="muted">No notes yet.</li>'}</ul></div></div>`;
}
forms['note-add'] = d => {
  if (!can('crm.edit') && !can('clients.edit')) return denied();
  db.notes.push({ id: uid('n'), clientId: d.clientId || null, leadId: d.leadId || null, body: d.body.trim(), authorId: me().id, at: nowIso() });
  log(`Note added${d.clientId ? ' for ' + clientName(d.clientId) : ''}`, { clientId: d.clientId || null, leadId: d.leadId || null, type: 'note', ref: d.clientId ? `#/clients/${d.clientId}` : `#/leads/${d.leadId}` });
  save(); toast('Note added'); go(location.hash);
};
const dueState = t => t.done ? 'done' : t.due < today() ? 'overdue' : t.due === today() ? 'today' : 'upcoming';
const dueBadge = t => ({ done: pill('Done', 'ok'), overdue: pill('Overdue', 'overdue'), today: pill('Due today', 'today'), upcoming: pill(fmtDate(t.due), 'new') }[dueState(t)]);
function taskRow(t) {
  return `<li style="display:flex;gap:10px;align-items:flex-start"><button class="btn btn-sm${t.done ? '' : ' btn-primary'}" data-action="task-toggle" data-id="${t.id}" aria-label="${t.done ? 'Reopen' : 'Complete'} task">${t.done ? 'Reopen' : 'Done'}</button><div style="flex:1;min-width:0"><span style="${t.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(t.title)}</span><div class="t-meta">${dueBadge(t)} · ${esc(userName(t.assigneeId))}</div></div></li>`;
}
function tasksCard(tasks, link, ed) {
  return `<div class="card"><div class="card-head"><h2>Follow-ups</h2>${ed ? `<button class="btn btn-sm" data-action="task-new" data-client="${esc(link.clientId || '')}" data-lead="${esc(link.leadId || '')}">+ Follow-up</button>` : ''}</div><div class="card-body"><ul class="feed">${tasks.sort((a, b) => a.due.localeCompare(b.due)).map(taskRow).join('') || '<li class="muted">No follow-ups.</li>'}</ul></div></div>`;
}
function taskForm(t = {}) {
  return `<form data-form="task-save"><input type="hidden" name="id" value="${esc(t.id || '')}"><input type="hidden" name="leadId" value="${esc(t.leadId || '')}"><div class="form-grid">
    ${input('title', 'Task', { value: t.title, required: true, cls: 'full' })}${input('due', 'Due date', { type: 'date', value: t.due || today(), required: true })}
    ${selectF('assigneeId', 'Assignee', staffOpts(t.assigneeId || me().id))}${selectF('clientId', 'Client', clientOpts(t.clientId, { blank: 'None' }), { cls: 'full' })}</div>${submitRow(t.id ? 'Save task' : 'Add task')}</form>`;
}
actions['task-new'] = el => modal('New follow-up', taskForm({ clientId: el.dataset.client, leadId: el.dataset.lead }));
actions['task-edit'] = el => modal('Edit follow-up', taskForm(byId('tasks', el.dataset.id)));
forms['task-save'] = d => {
  if (!can('tasks')) return denied();
  let t = d.id && byId('tasks', d.id);
  const f = { title: d.title.trim(), due: d.due, assigneeId: d.assigneeId, clientId: d.clientId || null, leadId: d.leadId || null };
  if (t) Object.assign(t, f); else { t = { id: uid('t'), ...f, done: false, createdAt: nowIso() }; db.tasks.push(t); }
  log(`Follow-up "${t.title}" ${d.id ? 'updated' : 'added'} (due ${fmtDate(t.due)})`, { clientId: t.clientId, leadId: t.leadId, type: 'task', ref: '#/tasks' });
  save(); closeModal(); toast('Follow-up saved'); go(location.hash);
};
actions['task-toggle'] = el => {
  if (!can('tasks')) return denied();
  const t = byId('tasks', el.dataset.id); t.done = !t.done; t.doneAt = t.done ? nowIso() : null;
  if (t.done) log(`Follow-up done: ${t.title}`, { clientId: t.clientId, leadId: t.leadId, type: 'task', ref: '#/tasks' });
  save(); toast(t.done ? 'Follow-up completed' : 'Follow-up reopened'); go(location.hash);
};
export function tasksPage(p, q) {
  const view = q.view || 'open';
  const mine = q.mine === '1';
  const rows = db.tasks.filter(t => (view === 'all' || (view === 'done' ? t.done : !t.done && (view === 'open' || dueState(t) === view))) && (!mine || t.assigneeId === me().id)).sort((a, b) => a.due.localeCompare(b.due));
  const tab = (v, l) => `<a href="#/tasks?view=${v}${mine ? '&mine=1' : ''}" class="${view === v ? 'active' : ''}">${l} <small data-count="${v}">${db.tasks.filter(t => (!mine || t.assigneeId === me().id) && (v === 'all' || (v === 'done' ? t.done : !t.done && (v === 'open' || dueState(t) === v)))).length}</small></a>`;
  return pageHead('Follow-ups & tasks', 'Due dates across clients and leads.', '<button class="btn btn-primary" data-action="task-new" data-client="" data-lead="">+ New task</button>') +
    `<div class="tabs">${tab('open', 'Open')}${tab('overdue', 'Overdue')}${tab('today', 'Due today')}${tab('done', 'Done')}${tab('all', 'All')}<a href="#/tasks?view=${view}${mine ? '' : '&mine=1'}" style="margin-left:auto" class="${mine ? 'active' : ''}">${mine ? '✓ ' : ''}Only mine</a></div>
    <div class="card">${table([
      { label: '', render: t => `<button class="btn btn-sm${t.done ? '' : ' btn-primary'}" data-action="task-toggle" data-id="${t.id}">${t.done ? 'Reopen' : 'Done'}</button>` },
      { label: 'Task', render: t => `<span style="${t.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(t.title)}</span>` },
      { label: 'Related', render: t => t.clientId && byId('clients', t.clientId) ? `<a href="#/clients/${t.clientId}">${esc(clientName(t.clientId))}</a>` : t.leadId && byId('leads', t.leadId) ? `<a href="#/leads/${t.leadId}">${esc(byId('leads', t.leadId).company)}</a>` : '—' },
      { label: 'Assignee', render: t => esc(userName(t.assigneeId)) },
      { label: 'Due', render: dueBadge },
      { label: 'Edit', render: t => `<button class="btn btn-ghost btn-sm" data-action="task-edit" data-id="${t.id}">Edit</button>` },
    ], rows, { empty: 'No tasks in this view.' })}</div>`;
}

/* ================= CLIENTS ================= */
export function clientsList(p, q) {
  const rows = db.clients.filter(c => !q.status || c.status === q.status).sort((a, b) => a.name.localeCompare(b.name));
  return pageHead('Clients', 'Accounts, contacts and their history.', can('clients.edit') ? '<button class="btn btn-primary" data-action="client-new">+ New client</button>' : '') +
    `<div class="card"><div class="card-head"><div class="toolbar" style="margin:0">${searchBox('Search clients')}<select aria-label="Filter by status" data-change="filter" data-param="status"><option value="">All statuses</option>${statusOpts('client', q.status)}</select></div><small>${rows.length} clients</small></div>${table([
      { label: 'Client', render: c => `<a href="#/clients/${c.id}"><b>${esc(c.name)}</b></a>` },
      { label: 'Industry', render: c => esc(c.industry) || '—' },
      { label: 'Primary contact', render: c => { const p = db.contacts.find(x => x.clientId === c.id && x.primary) || db.contacts.find(x => x.clientId === c.id); return p ? esc(p.name) : '—'; } },
      { label: 'Open orders', cls: 'num', render: c => num(db.orders.filter(o => o.clientId === c.id && !['delivered', 'cancelled'].includes(o.status)).length) },
      { label: 'Home warehouse', render: c => esc(locName(c.defaultLoc)) },
      { label: 'Status', render: c => badge('client', c.status) }], rows, { empty: 'No clients.' })}</div>`;
}
function clientForm(c = { address: {} }) {
  return `<form data-form="client-save"><input type="hidden" name="id" value="${esc(c.id || '')}"><div class="form-grid">
    ${input('name', 'Company name', { value: c.name, required: true, cls: 'full' })}${input('industry', 'Industry', { value: c.industry })}${selectF('status', 'Status', statusOpts('client', c.status || 'active'))}
    ${input('phone', 'Phone', { type: 'tel', value: c.phone })}${input('website', 'Website', { value: c.website })}
    ${input('line1', 'Street address', { value: c.address.line1, cls: 'full' })}${input('city', 'City', { value: c.address.city })}
    <div class="form-grid" style="gap:12px">${input('state', 'State', { value: c.address.state, attrs: 'maxlength="2"' })}${input('zip', 'ZIP', { value: c.address.zip })}</div>
    ${selectF('defaultLoc', 'Home warehouse', locOpts(c.defaultLoc))}</div>${submitRow(c.id ? 'Save client' : 'Create client')}</form>`;
}
actions['client-new'] = () => can('clients.edit') ? modal('New client', clientForm()) : denied();
actions['client-edit'] = el => can('clients.edit') ? modal('Edit client', clientForm(byId('clients', el.dataset.id))) : denied();
forms['client-save'] = d => {
  if (!can('clients.edit')) return denied();
  let c = d.id && byId('clients', d.id);
  const f = { name: d.name.trim(), industry: d.industry.trim(), status: d.status, phone: d.phone.trim(), website: d.website.trim(), defaultLoc: d.defaultLoc, address: { line1: d.line1.trim(), city: d.city.trim(), state: d.state.trim().toUpperCase(), zip: d.zip.trim() } };
  if (c) Object.assign(c, f); else { c = { id: uid('c'), ...f, createdAt: nowIso() }; db.clients.push(c); }
  log(`Client ${c.name} ${d.id ? 'updated' : 'created'}`, { clientId: c.id, type: 'client', ref: `#/clients/${c.id}` });
  save(); closeModal(); toast(`Client ${c.name} saved`); go(`#/clients/${c.id}`);
};
function contactForm(p) {
  return `<form data-form="contact-save"><input type="hidden" name="id" value="${esc(p.id || '')}"><input type="hidden" name="clientId" value="${esc(p.clientId)}"><div class="form-grid">
    ${input('name', 'Name', { value: p.name, required: true })}${input('title', 'Title', { value: p.title })}${input('email', 'Email', { type: 'email', value: p.email })}${input('phone', 'Phone', { type: 'tel', value: p.phone })}
    <label class="check full"><input type="checkbox" name="primary" value="1"${p.primary ? ' checked' : ''}> Primary contact</label></div>${submitRow(p.id ? 'Save contact' : 'Add contact')}</form>`;
}
actions['contact-new'] = el => can('clients.edit') ? modal('New contact', contactForm({ clientId: el.dataset.client })) : denied();
actions['contact-edit'] = el => can('clients.edit') ? modal('Edit contact', contactForm(byId('contacts', el.dataset.id))) : denied();
actions['contact-delete'] = el => {
  if (!can('clients.edit')) return denied();
  const p = byId('contacts', el.dataset.id);
  if (!confirm(`Remove contact ${p.name}?`)) return;
  db.contacts = db.contacts.filter(x => x.id !== p.id);
  log(`Contact ${p.name} removed`, { clientId: p.clientId, type: 'client', ref: `#/clients/${p.clientId}` });
  save(); toast(`Contact ${p.name} removed`); go(location.hash);
};
forms['contact-save'] = d => {
  if (!can('clients.edit')) return denied();
  let p = d.id && byId('contacts', d.id);
  const f = { name: d.name.trim(), title: d.title.trim(), email: d.email.trim(), phone: d.phone.trim(), primary: !!d.primary };
  if (f.primary) db.contacts.forEach(x => { if (x.clientId === d.clientId) x.primary = false; });
  if (p) Object.assign(p, f); else { p = { id: uid('p'), clientId: d.clientId, ...f }; db.contacts.push(p); }
  log(`Contact ${p.name} ${d.id ? 'updated' : 'added'}`, { clientId: d.clientId, type: 'client', ref: `#/clients/${d.clientId}` });
  save(); closeModal(); toast(`Contact ${p.name} saved`); go(location.hash);
};
export function clientDetail({ id }, q) {
  const c = byId('clients', id); if (!c) return notFound('Client');
  const ed = can('clients.edit');
  const tab = q.tab || 'overview';
  const contacts = db.contacts.filter(p => p.clientId === c.id);
  const orders = db.orders.filter(o => o.clientId === c.id);
  const ships = db.shipments.filter(s => s.clientId === c.id);
  const invs = db.invoices.filter(i => i.clientId === c.id);
  const skus = db.skus.filter(s => s.clientId === c.id);
  const portalUsers = db.users.filter(u => u.role === 'client' && u.clientId === c.id);
  const t = (k, l, n) => `<a href="#/clients/${c.id}?tab=${k}" class="${tab === k ? 'active' : ''}">${l}${n !== undefined ? ` <small>${n}</small>` : ''}</a>`;
  let body = '';
  if (tab === 'overview') body = `<div class="split"><div class="stack">
      <div class="card"><div class="card-head"><h2>Contacts</h2>${ed ? `<button class="btn btn-sm" data-action="contact-new" data-client="${c.id}">+ Contact</button>` : ''}</div>${table([
        { label: 'Name', render: p => `<b>${esc(p.name)}</b>${p.primary ? ' ' + pill('Primary', 'reviewing') : ''}<div class="muted" style="font-size:.8rem">${esc(p.title)}</div>` },
        { label: 'Email', render: p => p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : '—' },
        { label: 'Phone', render: p => p.phone ? `<a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">${esc(p.phone)}</a>` : '—' },
        ...(ed ? [{ label: '', render: p => `<span class="actions"><button class="btn btn-ghost btn-sm" data-action="contact-edit" data-id="${p.id}">Edit</button><button class="btn btn-ghost btn-sm" data-action="contact-delete" data-id="${p.id}">Remove</button></span>` }] : [])], contacts, { empty: 'No contacts yet.' })}</div>
      ${notesCard(db.notes.filter(n => n.clientId === c.id).sort((a, b) => b.at.localeCompare(a.at)), { clientId: c.id }, ed)}</div>
    <div class="stack"><div class="card"><div class="card-head"><h2>Account</h2></div><div class="card-body"><dl class="kv">
        <dt>Status</dt><dd>${badge('client', c.status)}</dd><dt>Industry</dt><dd>${esc(c.industry) || '—'}</dd><dt>Phone</dt><dd>${esc(c.phone) || '—'}</dd><dt>Website</dt><dd>${esc(c.website) || '—'}</dd>
        <dt>Address</dt><dd>${c.address.line1 ? addrLines(c.address) : '—'}</dd><dt>Home warehouse</dt><dd>${esc(locName(c.defaultLoc))}</dd>
        <dt>Portal users</dt><dd>${portalUsers.map(u => esc(u.name)).join(', ') || 'None'}</dd><dt>Billed (paid)</dt><dd>${money(invs.filter(i => i.status === 'paid').reduce((s, i) => s + totals(i.items, i.taxRate).total, 0))}</dd></dl></div></div>
      ${tasksCard(db.tasks.filter(x => x.clientId === c.id), { clientId: c.id }, can('tasks'))}</div></div>`;
  if (tab === 'activity') body = `<div class="card"><div class="card-body">${feed(db.activity.filter(a => a.clientId === c.id).slice(0, 80))}</div></div>`;
  if (tab === 'orders') body = `<div class="card">${table([{ label: 'Order', render: o => `<a href="#/orders/${o.id}">${esc(o.number)}</a>` }, { label: 'Status', render: o => badge('order', o.status) }, { label: 'Ship to', render: o => esc(`${o.shipTo.city}, ${o.shipTo.state}`) }, { label: 'Total', cls: 'num', render: o => money(totals(o.items, o.taxRate || 0).total) }, { label: 'Created', render: o => fmtDate(o.createdAt) }], orders, { empty: 'No orders yet.' })}</div>
    <div class="card" style="margin-top:16px"><div class="card-head"><h2>Shipments</h2></div>${table([{ label: 'Shipment', render: s => `<a href="#/shipments/${s.id}">${esc(s.number)}</a>` }, { label: 'Carrier', render: s => esc(carrierName(s.carrier)) }, { label: 'Status', render: s => badge('ship', s.status) }], ships, { empty: 'No shipments yet.' })}</div>`;
  if (tab === 'invoices') body = `<div class="card">${table([{ label: 'Invoice', render: i => can('invoices') ? `<a href="#/invoices/${i.id}">${esc(i.number)}</a>` : esc(i.number) }, { label: 'Status', render: i => badge('invoice', i.status) }, { label: 'Due', render: i => fmtDate(i.due) }, { label: 'Total', cls: 'num', render: i => money(totals(i.items, i.taxRate).total) }], invs, { empty: 'No invoices yet.' })}</div>`;
  if (tab === 'inventory') body = `<div class="card">${table([{ label: 'SKU', render: s => `<a class="mono" href="#/inventory/${s.id}">${esc(s.sku)}</a>` }, { label: 'Name', render: s => esc(s.name) }, { label: 'CC', cls: 'num', render: s => num(s.onHand.cc) }, { label: 'BR', cls: 'num', render: s => num(s.onHand.br) }], skus, { empty: 'No SKUs yet.' })}</div>`;
  return pageHead(c.name, `${esc(c.industry || 'Client')} · ${badge('client', c.status)}`, ed ? `<button class="btn" data-action="client-edit" data-id="${c.id}">Edit client</button>` : '', crumb('#/clients', 'Clients')) +
    `<div class="tabs">${t('overview', 'Overview')}${t('activity', 'Activity')}${t('orders', 'Orders & shipments', orders.length)}${can('invoices') ? t('invoices', 'Invoices', invs.length) : ''}${can('inventory') ? t('inventory', 'SKUs', skus.length) : ''}</div>${body}`;
}
export { dueState };
