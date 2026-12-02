import { me } from './store.js';

export const ROLES = { admin: 'Admin', manager: 'Manager', warehouse: 'Warehouse', sales: 'Sales', client: 'Client portal' };
export const ROLE_INFO = {
  admin: 'Everything, including users, roles and settings.',
  manager: 'All operations, sales, CRM and invoicing. No users or settings.',
  warehouse: 'Orders (pick/pack), shipments, inventory and documents.',
  sales: 'Quote requests, quotes, orders, CRM and clients. Read-only shipments, inventory and invoices.',
  client: 'Client portal: own orders, shipments, documents and invoices only.',
};
const ALL_INTERNAL = ['dash', 'tasks', 'docs'];
const P = {
  manager: [...ALL_INTERNAL, 'requests', 'requests.edit', 'quotes', 'quotes.edit', 'orders', 'orders.edit', 'orders.fulfill', 'shipments', 'shipments.edit',
    'crm', 'crm.edit', 'clients', 'clients.edit', 'inventory', 'inventory.edit', 'invoices', 'invoices.edit'],
  warehouse: [...ALL_INTERNAL, 'orders', 'orders.fulfill', 'shipments', 'shipments.edit', 'inventory', 'inventory.edit'],
  sales: [...ALL_INTERNAL, 'requests', 'requests.edit', 'quotes', 'quotes.edit', 'orders', 'orders.edit', 'shipments', 'crm', 'crm.edit', 'clients', 'clients.edit', 'inventory', 'invoices'],
  client: ['portal'],
};
export function can(perm, user = me()) {
  if (!user || !user.active) return false;
  if (user.role === 'admin') return perm !== 'portal';
  return (P[user.role] || []).includes(perm);
}
