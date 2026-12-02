/**
 * Pluggable integration adapters (MOCK ONLY: nothing here calls a real API).
 *
 * To add a real integration later, implement the same shape and register it in ADAPTERS.
 *
 * CarrierAdapter {
 *   id: string, kind: 'carrier', name: string, services: string[],
 *   test(): Promise<{ ok: boolean, message: string }>
 *   getRates(shipment): Promise<Array<{ service: string, amount: number, days: number }>>
 *   createLabel(shipment): Promise<{ tracking: string, format: 'print-4x6' }>
 * }
 * LabelAdapter {
 *   id, kind: 'label', name,
 *   test(): Promise<{ ok, message }>
 *   render(shipment): Promise<{ format: string, route: string }>   // route = in-app print view
 * }
 * PaymentAdapter {
 *   id, kind: 'payment', name, methods: string[],
 *   test(): Promise<{ ok, message }>
 *   recordPayment(invoice, amount, method): Promise<{ ok: boolean, transactionId: string }>
 * }
 */

const wait = (ms = 250) => new Promise(r => setTimeout(r, ms));
const rnd = n => Array.from({ length: n }, () => '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 34)]).join('');

function mockCarrier(id, name, code, services, baseRate, perLb) {
  return {
    id, kind: 'carrier', name, services, mock: true,
    async test() { await wait(); return { ok: true, message: `${name} mock adapter responded (no real API called).` }; },
    async getRates(s) {
      await wait();
      const w = Math.max(1, +s.weight || 1);
      return services.map((svc, i) => ({ service: svc, amount: Math.round((baseRate + w * perLb) * (1 + i * 0.6) * 100) / 100, days: Math.max(1, 5 - i * 2) }));
    },
    async createLabel() { await wait(); return { tracking: `MOCK-${code}-${rnd(6)}`, format: 'print-4x6' }; },
  };
}

export const ADAPTERS = [
  mockCarrier('ups', 'UPS', 'UPS', ['Ground', '2nd Day Air', 'Next Day Air'], 9.5, 0.62),
  mockCarrier('fedex', 'FedEx', 'FDX', ['Ground', 'Express Saver', 'Priority Overnight'], 9.9, 0.6),
  mockCarrier('usps', 'USPS', 'USPS', ['Ground Advantage', 'Priority Mail', 'Priority Mail Express'], 5.4, 0.55),
  mockCarrier('ltl', 'LTL freight (generic)', 'LTL', ['LTL Standard', 'LTL Guaranteed'], 145, 0.18),
  {
    id: 'label-builtin', kind: 'label', name: 'Built-in 4x6 print label', mock: true,
    async test() { await wait(); return { ok: true, message: 'Print view available at 4x6 in. Uses your browser print dialog.' }; },
    async render(s) { await wait(50); return { format: '4x6 HTML print', route: `#/print/label/${s.id}` }; },
  },
  {
    id: 'label-zpl', kind: 'label', name: 'Thermal printer (ZPL) stub', mock: true,
    async test() { await wait(); return { ok: true, message: 'ZPL stub OK. No printer connected; real driver not implemented.' }; },
    async render(s) { await wait(50); return { format: 'ZPL (stub)', route: `#/print/label/${s.id}` }; },
    zpl(s, company, from) {
      const t = s.shipTo; const clean = v => String(v || '').replace(/[\^~]/g, ' ');
      return ['^XA', '^CF0,26', `^FO30,30^FDFROM: ${clean(company)}^FS`, `^FO30,60^FD${clean(from)}^FS`, '^CF0,34', `^FO30,130^FDSHIP TO: ${clean(t.name)}^FS`, `^FO30,170^FD${clean(t.line1)}^FS`, `^FO30,210^FD${clean(t.city)}, ${clean(t.state)} ${clean(t.zip)}^FS`,
        `^FO30,290^BCN,120,Y,N,N^FD${clean(s.tracking)}^FS`, `^FO30,460^FD${clean(s.number)} ${s.weight} LB ${s.pieces} PC  DEMO - NOT FOR SHIPPING^FS`, '^XZ'].join('\n');
    },
  },
  {
    id: 'pay-manual', kind: 'payment', name: 'Manual payments (check / ACH / wire)', methods: ['ACH', 'Check', 'Wire'], mock: true,
    async test() { await wait(); return { ok: true, message: 'Manual payment recording is ready.' }; },
    async recordPayment(inv, amount, method) { await wait(); return { ok: true, transactionId: `MANUAL-${method.toUpperCase()}-${rnd(5)}` }; },
  },
  {
    id: 'pay-card', kind: 'payment', name: 'Card processor stub', methods: ['Card'], mock: true,
    async test() { await wait(); return { ok: true, message: 'Card stub OK in sandbox mode. No real processor connected.' }; },
    async recordPayment() { await wait(); return { ok: true, transactionId: `MOCK-CARD-${rnd(8)}` }; },
  },
];

export const adapter = id => ADAPTERS.find(a => a.id === id);
export const enabledAdapters = (settings, kind) => ADAPTERS.filter(a => a.kind === kind && settings.adapters[a.id]);
export const carrierName = id => (adapter(id) ? adapter(id).name : id);
