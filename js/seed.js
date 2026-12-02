// Fictional demo data. No real people, clients or numbers.
export function seed() {
  const now = Date.now();
  const d = (days, hours = 0) => new Date(now + days * 864e5 + hours * 36e5).toISOString();
  const day = days => d(days).slice(0, 10);

  const users = [
    { id: 'u1', name: 'Avery Collins', email: 'avery.admin@dfs-demo.test', role: 'admin', active: true },
    { id: 'u2', name: 'Morgan Reyes', email: 'morgan.manager@dfs-demo.test', role: 'manager', active: true },
    { id: 'u3', name: 'Jordan Ellis', email: 'jordan.warehouse@dfs-demo.test', role: 'warehouse', active: true },
    { id: 'u4', name: 'Casey Navarro', email: 'casey.sales@dfs-demo.test', role: 'sales', active: true },
    { id: 'u5', name: 'Riley Shaw', email: 'riley.warehouse@dfs-demo.test', role: 'warehouse', active: true },
    { id: 'u6', name: 'Lena Ortiz', email: 'lena@juniperandvale.test', role: 'client', clientId: 'c1', active: true },
    { id: 'u7', name: 'Theo Marsh', email: 'theo@northbound.test', role: 'client', clientId: 'c2', active: true },
  ];
  const addr = (line1, city, state, zip) => ({ line1, city, state, zip });
  const clients = [
    { id: 'c1', name: 'Juniper & Vale Candle Co.', industry: 'Home fragrance', status: 'active', phone: '(555) 010-2041', website: 'juniperandvale.test', address: addr('410 Ember Row', 'Palm Springs', 'CA', '92262'), defaultLoc: 'cc', createdAt: d(-210) },
    { id: 'c2', name: 'Northbound Outfitters', industry: 'Outdoor apparel', status: 'active', phone: '(555) 010-3388', website: 'northbound.test', address: addr('88 Ridgeback Ave', 'Akron', 'OH', '44308'), defaultLoc: 'br', createdAt: d(-160) },
    { id: 'c3', name: 'Saltgrass Skincare', industry: 'Beauty', status: 'active', phone: '(555) 010-7720', website: 'saltgrass.test', address: addr('19 Tidewater Ln', 'San Diego', 'CA', '92101'), defaultLoc: 'cc', createdAt: d(-120) },
    { id: 'c4', name: 'Copperleaf Promotions', industry: 'Promotional products', status: 'active', phone: '(555) 010-5512', website: 'copperleaf.test', address: addr('2200 Foundry St', 'Cleveland', 'OH', '44113'), defaultLoc: 'br', createdAt: d(-95) },
    { id: 'c5', name: 'Mesa Bloom Tea Co.', industry: 'Food & beverage', status: 'prospect', phone: '(555) 010-9034', website: 'mesabloom.test', address: addr('7 Saguaro Ct', 'Tucson', 'AZ', '85701'), defaultLoc: 'cc', createdAt: d(-12) },
  ];
  const contacts = [
    { id: 'p1', clientId: 'c1', name: 'Lena Ortiz', title: 'Operations Lead', email: 'lena@juniperandvale.test', phone: '(555) 010-2042', primary: true },
    { id: 'p2', clientId: 'c1', name: 'Marcus Hale', title: 'Founder', email: 'marcus@juniperandvale.test', phone: '(555) 010-2043', primary: false },
    { id: 'p3', clientId: 'c2', name: 'Theo Marsh', title: 'Supply Chain Manager', email: 'theo@northbound.test', phone: '(555) 010-3389', primary: true },
    { id: 'p4', clientId: 'c3', name: 'Priya Banerjee', title: 'Head of E-commerce', email: 'priya@saltgrass.test', phone: '(555) 010-7721', primary: true },
    { id: 'p5', clientId: 'c4', name: 'Dana Whitfield', title: 'Program Director', email: 'dana@copperleaf.test', phone: '(555) 010-5513', primary: true },
    { id: 'p6', clientId: 'c4', name: 'Sam Okafor', title: 'Account Coordinator', email: 'sam@copperleaf.test', phone: '(555) 010-5514', primary: false },
    { id: 'p7', clientId: 'c5', name: 'Imogen Price', title: 'Co-founder', email: 'imogen@mesabloom.test', phone: '(555) 010-9035', primary: true },
  ];
  const leads = [
    { id: 'l1', company: 'Hollow Pine Coffee', contactName: 'Eli Brandt', email: 'eli@hollowpine.test', phone: '(555) 010-4410', source: 'Website form', stage: 'new', value: 18000, ownerId: 'u4', notes: 'Subscription boxes, ~1,200/mo.', createdAt: d(-2) },
    { id: 'l2', company: 'Ardent Athletics', contactName: 'Nia Carver', email: 'nia@ardent.test', phone: '(555) 010-4471', source: 'Referral', stage: 'contacted', value: 42000, ownerId: 'u4', notes: 'Wants Brunswick for East Coast DTC.', createdAt: d(-9) },
    { id: 'l3', company: 'Little Lantern Books', contactName: 'Oscar Lind', email: 'oscar@littlelantern.test', phone: '(555) 010-4502', source: 'Trade show', stage: 'qualified', value: 26000, ownerId: 'u2', notes: 'Holiday kitting, gift wrap.', createdAt: d(-15) },
    { id: 'l4', company: 'Mesa Bloom Tea Co.', contactName: 'Imogen Price', email: 'imogen@mesabloom.test', phone: '(555) 010-9035', source: 'Website form', stage: 'proposal', value: 31000, ownerId: 'u4', notes: 'Vacuum-sealed tea samplers.', createdAt: d(-12), clientId: 'c5' },
    { id: 'l5', company: 'Brightwake Audio', contactName: 'Kai Mendez', email: 'kai@brightwake.test', phone: '(555) 010-4590', source: 'Outbound', stage: 'contacted', value: 15000, ownerId: 'u2', notes: '', createdAt: d(-6) },
    { id: 'l6', company: 'Fable & Fern Florals', contactName: 'June Ashby', email: 'june@fablefern.test', phone: '(555) 010-4611', source: 'Referral', stage: 'lost', value: 9000, ownerId: 'u4', notes: 'Chose in-house fulfillment.', createdAt: d(-40) },
    { id: 'l7', company: 'Saltgrass Skincare', contactName: 'Priya Banerjee', email: 'priya@saltgrass.test', phone: '(555) 010-7721', source: 'Website form', stage: 'won', value: 54000, ownerId: 'u4', notes: 'Converted.', createdAt: d(-130), clientId: 'c3' },
  ];
  const tasks = [
    { id: 't1', title: 'Send revised kitting quote to Mesa Bloom', due: day(-1), clientId: 'c5', leadId: 'l4', assigneeId: 'u4', done: false, createdAt: d(-4) },
    { id: 't2', title: 'Discovery call with Ardent Athletics', due: day(0), clientId: null, leadId: 'l2', assigneeId: 'u4', done: false, createdAt: d(-3) },
    { id: 't3', title: 'Cycle count candle SKUs (Cathedral City)', due: day(2), clientId: 'c1', leadId: null, assigneeId: 'u3', done: false, createdAt: d(-1) },
    { id: 't4', title: 'Quarterly review with Copperleaf', due: day(6), clientId: 'c4', leadId: null, assigneeId: 'u2', done: false, createdAt: d(-5) },
    { id: 't5', title: 'Confirm holiday cut-off dates with Northbound', due: day(-3), clientId: 'c2', leadId: null, assigneeId: 'u2', done: true, createdAt: d(-8) },
  ];
  const notes = [
    { id: 'n1', clientId: 'c1', leadId: null, body: 'Prefers glass jars double-boxed. Fragile stickers on every carton.', authorId: 'u2', at: d(-30) },
    { id: 'n2', clientId: 'c4', leadId: null, body: 'Event kits ship to venues; always call ahead for dock hours.', authorId: 'u4', at: d(-10) },
    { id: 'n3', clientId: null, leadId: 'l4', body: 'Asked for sampler pricing at 500 and 1,000 units.', authorId: 'u4', at: d(-5) },
  ];
  const skus = [
    { id: 's1', clientId: 'c1', sku: 'JV-CDL-8OZ-CED', name: 'Cedar & Smoke Candle 8oz', uom: 'each', onHand: { cc: 412, br: 0 }, reorderPoint: 120, isKit: false, bom: [] },
    { id: 's2', clientId: 'c1', sku: 'JV-CDL-8OZ-FIG', name: 'Fig Leaf Candle 8oz', uom: 'each', onHand: { cc: 96, br: 0 }, reorderPoint: 120, isKit: false, bom: [] },
    { id: 's3', clientId: 'c1', sku: 'JV-GIFTBOX', name: 'Two-candle gift box (empty)', uom: 'each', onHand: { cc: 300, br: 0 }, reorderPoint: 80, isKit: false, bom: [] },
    { id: 's4', clientId: 'c1', sku: 'JV-KIT-DUO', name: 'Duo Gift Set (kit)', uom: 'kit', onHand: { cc: 24, br: 0 }, reorderPoint: 20, isKit: true, bom: [{ skuId: 's1', qty: 1 }, { skuId: 's2', qty: 1 }, { skuId: 's3', qty: 1 }] },
    { id: 's5', clientId: 'c2', sku: 'NB-FLC-M-NVY', name: 'Trail Fleece, M, Navy', uom: 'each', onHand: { cc: 0, br: 230 }, reorderPoint: 60, isKit: false, bom: [] },
    { id: 's6', clientId: 'c2', sku: 'NB-FLC-L-NVY', name: 'Trail Fleece, L, Navy', uom: 'each', onHand: { cc: 0, br: 180 }, reorderPoint: 60, isKit: false, bom: [] },
    { id: 's7', clientId: 'c2', sku: 'NB-BEANIE-RUST', name: 'Ridge Beanie, Rust', uom: 'each', onHand: { cc: 40, br: 35 }, reorderPoint: 100, isKit: false, bom: [] },
    { id: 's8', clientId: 'c3', sku: 'SG-SERUM-30', name: 'Sea Mineral Serum 30ml', uom: 'each', onHand: { cc: 520, br: 0 }, reorderPoint: 150, isKit: false, bom: [] },
    { id: 's9', clientId: 'c3', sku: 'SG-MASK-SACHET', name: 'Clay Mask Sachet (vacuum sealed)', uom: 'each', onHand: { cc: 1400, br: 0 }, reorderPoint: 400, isKit: false, bom: [] },
    { id: 's10', clientId: 'c4', sku: 'CL-TOTE-NAT', name: 'Canvas Tote, Natural', uom: 'each', onHand: { cc: 0, br: 900 }, reorderPoint: 200, isKit: false, bom: [] },
    { id: 's11', clientId: 'c4', sku: 'CL-BOTTLE-SLT', name: 'Insulated Bottle, Slate', uom: 'each', onHand: { cc: 0, br: 340 }, reorderPoint: 150, isKit: false, bom: [] },
    { id: 's12', clientId: 'c4', sku: 'CL-KIT-ONBOARD', name: 'Employee Onboarding Kit', uom: 'kit', onHand: { cc: 0, br: 60 }, reorderPoint: 40, isKit: true, bom: [{ skuId: 's10', qty: 1 }, { skuId: 's11', qty: 1 }] },
  ];
  const moves = [
    { id: 'm1', skuId: 's1', location: 'cc', qty: 500, type: 'receive', ref: 'PO-JV-118', note: '', at: d(-20), userId: 'u3' },
    { id: 'm2', skuId: 's1', location: 'cc', qty: -88, type: 'pick', ref: 'SO-1003', note: '', at: d(-6), userId: 'u3' },
    { id: 'm3', skuId: 's10', location: 'br', qty: 1000, type: 'receive', ref: 'PO-CL-77', note: '', at: d(-25), userId: 'u5' },
    { id: 'm4', skuId: 's10', location: 'br', qty: -100, type: 'consume', ref: 'Assemble CL-KIT-ONBOARD', note: '', at: d(-14), userId: 'u5' },
    { id: 'm5', skuId: 's7', location: 'br', qty: -3, type: 'adjust', ref: 'Cycle count', note: 'Damaged in receiving', at: d(-4), userId: 'u5' },
  ];
  const requests = [
    { id: 'r1', number: 'QR-1001', clientId: 'c5', contactName: 'Imogen Price', email: 'imogen@mesabloom.test', service: 'Vacuum sealing', location: 'cc', volume: 1000, details: 'Loose-leaf tea samplers, 4 sachets per pack, vacuum sealed and boxed.', status: 'quoted', source: 'internal', createdAt: d(-11) },
    { id: 'r2', number: 'QR-1002', clientId: 'c2', contactName: 'Theo Marsh', email: 'theo@northbound.test', service: 'E-commerce fulfillment', location: 'br', volume: 2500, details: 'Holiday peak DTC orders, Nov–Dec.', status: 'new', source: 'portal', createdAt: d(-1, -3) },
    { id: 'r3', number: 'QR-1003', clientId: 'c4', contactName: 'Dana Whitfield', email: 'dana@copperleaf.test', service: 'Kitting', location: 'br', volume: 300, details: 'Conference welcome kits: tote, bottle, notebook, printed card.', status: 'reviewing', source: 'internal', createdAt: d(-3) },
    { id: 'r4', number: 'QR-1004', clientId: 'c1', contactName: 'Lena Ortiz', email: 'lena@juniperandvale.test', service: 'Printing', location: 'cc', volume: 2000, details: 'Branded thank-you insert cards for every order.', status: 'new', source: 'portal', createdAt: d(0, -5) },
  ];
  const quotes = [
    { id: 'q1', number: 'Q-1001', requestId: 'r1', clientId: 'c5', status: 'sent', taxRate: 0, validUntil: day(14), notes: 'Pricing valid for 30 days.', items: [{ desc: 'Vacuum sealing (per unit)', skuId: null, qty: 1000, unitPrice: 0.85 }, { desc: 'Kitting (per kit)', skuId: null, qty: 250, unitPrice: 2.75 }], createdAt: d(-9) },
    { id: 'q2', number: 'Q-1002', requestId: null, clientId: 'c1', status: 'ordered', taxRate: 7.75, validUntil: day(10), notes: '', items: [{ desc: 'Duo Gift Set (kit)', skuId: 's4', qty: 12, unitPrice: 3.25 }, { desc: 'Pick & pack (per order)', skuId: null, qty: 12, unitPrice: 3.25 }], createdAt: d(-8), orderId: 'o2' },
    { id: 'q3', number: 'Q-1003', requestId: null, clientId: 'c4', status: 'draft', taxRate: 8, validUntil: day(21), notes: '', items: [{ desc: 'Kitting (per kit)', skuId: null, qty: 300, unitPrice: 2.75 }], createdAt: d(-1) },
  ];
  const shipTo = (name, line1, city, state, zip) => ({ name, line1, city, state, zip });
  const orders = [
    { id: 'o1', number: 'SO-1001', quoteId: null, clientId: 'c2', location: 'br', status: 'new', shipTo: shipTo('A. Fairbanks', '14 Larch St', 'Columbus', 'OH', '43215'), items: [{ desc: 'Trail Fleece, M, Navy', skuId: 's5', qty: 2, unitPrice: 3.25 }, { desc: 'Ridge Beanie, Rust', skuId: 's7', qty: 1, unitPrice: 3.25 }], createdAt: d(0, -2) },
    { id: 'o2', number: 'SO-1002', quoteId: 'q2', clientId: 'c1', location: 'cc', status: 'shipped', shipTo: shipTo('Harbor Gift Shop', '301 Pier Way', 'Monterey', 'CA', '93940'), items: [{ desc: 'Duo Gift Set (kit)', skuId: 's4', qty: 12, unitPrice: 3.25 }, { desc: 'Pick & pack (per order)', skuId: null, qty: 12, unitPrice: 3.25 }], createdAt: d(-7) },
    { id: 'o3', number: 'SO-1003', quoteId: null, clientId: 'c1', location: 'cc', status: 'delivered', shipTo: shipTo('Juniper & Vale Pop-up', '55 Market Sq', 'Los Angeles', 'CA', '90012'), items: [{ desc: 'Cedar & Smoke Candle 8oz', skuId: 's1', qty: 88, unitPrice: 0.95 }], createdAt: d(-8) },
    { id: 'o4', number: 'SO-1004', quoteId: null, clientId: 'c4', location: 'br', status: 'shipped', shipTo: shipTo('Lakeside Convention Center', '1 Harbor Blvd', 'Chicago', 'IL', '60601'), items: [{ desc: 'Employee Onboarding Kit', skuId: 's12', qty: 40, unitPrice: 2.75 }, { desc: 'LTL freight coordination', skuId: null, qty: 1, unitPrice: 85 }], createdAt: d(-5) },
    { id: 'o5', number: 'SO-1005', quoteId: null, clientId: 'c3', location: 'cc', status: 'picking', shipTo: shipTo('M. Delgado', '920 Coral Ave', 'Phoenix', 'AZ', '85004'), items: [{ desc: 'Sea Mineral Serum 30ml', skuId: 's8', qty: 3, unitPrice: 1.1 }, { desc: 'Clay Mask Sachet (vacuum sealed)', skuId: 's9', qty: 6, unitPrice: 0.4 }], createdAt: d(-1) },
  ];
  const ev = (at, status, location, note) => ({ id: 'e' + Math.random().toString(36).slice(2, 8), at, status, location, note });
  const shipments = [
    { id: 'h1', number: 'SH-1001', orderId: 'o3', clientId: 'c1', carrier: 'ups', service: 'Ground', tracking: 'MOCK-UPS-7Q41X2', weight: 64, pieces: 4, from: 'cc', shipTo: orders[2].shipTo, status: 'delivered',
      events: [ev(d(-7), 'label_created', 'Cathedral City, CA', 'Label created'), ev(d(-7, 5), 'picked_up', 'Cathedral City, CA', 'Picked up by carrier'), ev(d(-6), 'in_transit', 'Ontario, CA', 'Departed facility'), ev(d(-5, 2), 'out_for_delivery', 'Los Angeles, CA', ''), ev(d(-5, 6), 'delivered', 'Los Angeles, CA', 'Left at front desk')],
      pod: { signer: 'R. Kim', date: day(-5), signature: null, capturedAt: d(-5, 7) }, createdAt: d(-7) },
    { id: 'h2', number: 'SH-1002', orderId: 'o2', clientId: 'c1', carrier: 'fedex', service: 'Express Saver', tracking: 'MOCK-FDX-55K08M', weight: 22, pieces: 2, from: 'cc', shipTo: orders[1].shipTo, status: 'in_transit',
      events: [ev(d(-2), 'label_created', 'Cathedral City, CA', 'Label created'), ev(d(-2, 4), 'picked_up', 'Cathedral City, CA', ''), ev(d(-1), 'in_transit', 'Fresno, CA', 'Arrived at hub')], pod: null, createdAt: d(-2) },
    { id: 'h3', number: 'SH-1003', orderId: 'o4', clientId: 'c4', carrier: 'ltl', service: 'LTL Standard', tracking: 'MOCK-LTL-PRO3320', weight: 610, pieces: 2, from: 'br', shipTo: orders[3].shipTo, status: 'exception',
      events: [ev(d(-4), 'label_created', 'Brunswick, OH', 'BOL issued, 2 pallets'), ev(d(-3), 'picked_up', 'Brunswick, OH', ''), ev(d(-2), 'in_transit', 'Toledo, OH', ''), ev(d(-1, 3), 'exception', 'Gary, IN', 'Delivery appointment required; venue dock closed')], pod: null, createdAt: d(-4) },
  ];
  const invoices = [
    { id: 'i1', number: 'INV-1001', orderId: 'o3', clientId: 'c1', status: 'paid', taxRate: 7.75, items: [{ desc: 'Cedar & Smoke Candle 8oz', qty: 88, unitPrice: 0.95 }], issued: day(-5), due: day(25), sentAt: d(-5), paidAt: d(-2), payment: { method: 'ACH', ref: 'Manual entry' }, createdAt: d(-5) },
    { id: 'i2', number: 'INV-1002', orderId: 'o4', clientId: 'c4', status: 'sent', taxRate: 8, items: [{ desc: 'Employee Onboarding Kit', qty: 40, unitPrice: 2.75 }, { desc: 'LTL freight coordination', qty: 1, unitPrice: 85 }], issued: day(-3), due: day(27), sentAt: d(-3), paidAt: null, payment: null, createdAt: d(-3) },
  ];
  const activity = [
    { id: 'a1', at: d(0, -5), text: 'Quote request QR-1004 submitted from the client portal', clientId: 'c1', type: 'request', ref: '#/requests/r4', userId: 'u6' },
    { id: 'a2', at: d(-1, 3), text: 'Shipment SH-1003 exception: delivery appointment required', clientId: 'c4', type: 'shipment', ref: '#/shipments/h3', userId: 'u5' },
    { id: 'a3', at: d(-1, -3), text: 'Quote request QR-1002 submitted from the client portal', clientId: 'c2', type: 'request', ref: '#/requests/r2', userId: 'u7' },
    { id: 'a4', at: d(-2), text: 'Invoice INV-1001 marked paid', clientId: 'c1', type: 'invoice', ref: '#/invoices/i1', userId: 'u2' },
    { id: 'a5', at: d(-5, 6), text: 'Shipment SH-1001 delivered, POD signed by R. Kim', clientId: 'c1', type: 'shipment', ref: '#/shipments/h1', userId: 'u3' },
    { id: 'a6', at: d(-12), text: 'Lead Mesa Bloom Tea Co. created', clientId: 'c5', leadId: 'l4', type: 'lead', ref: '#/leads/l4', userId: 'u4' },
  ];
  return {
    app: 'dfs-ship-crm', version: 1, seededAt: new Date(now).toISOString(), session: null,
    counters: { qr: 1004, q: 1003, so: 1005, sh: 1003, inv: 1002 },
    users, clients, contacts, leads, tasks, notes, activity, requests, quotes, orders, shipments, skus, moves, invoices,
    settings: {
      company: 'Diversified Fulfillment Solutions (DFS)',
      defaultTaxRate: 0,
      adapters: { ups: true, fedex: true, usps: true, ltl: true, 'label-builtin': true, 'label-zpl': false, 'pay-manual': true, 'pay-card': false },
      backup: { destinations: [{ id: 'bd1', type: 'gdrive', target: 'DFS Backups/Ship-CRM', enabled: true }], schedule: 'daily', time: '02:00', history: [] },
    },
  };
}

export const RATE_CARD = [
  { service: 'Kitting', desc: 'Kitting (per kit)', unitPrice: 2.75 },
  { service: 'E-commerce fulfillment', desc: 'Pick & pack (per order)', unitPrice: 3.25 },
  { service: 'Warehousing', desc: 'Storage (per pallet / month)', unitPrice: 28 },
  { service: 'Printing', desc: 'Printing (per piece)', unitPrice: 0.4 },
  { service: 'Vacuum sealing', desc: 'Vacuum sealing (per unit)', unitPrice: 0.85 },
  { service: 'Receiving', desc: 'Receiving (per carton)', unitPrice: 4.5 },
];
export const SERVICES = ['Kitting', 'E-commerce fulfillment', 'Warehousing', 'Printing', 'Vacuum sealing'];
