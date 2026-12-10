const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const fail = (status, message) => Object.assign(new Error(message), { status });

const ME = { id: 'u-demo', email: 'john@acme.store', fullName: 'John Doe', role: 'OWNER', active: true };
const TEAM = [
  ME,
  { id: 'u-priya', email: 'priya@acme.store', fullName: 'Priya Sharma', role: 'AGENT', active: true },
  { id: 'u-rahul', email: 'rahul@acme.store', fullName: 'Rahul Das', role: 'AGENT', active: true },
];


/* ------------------------------------------------------------ dashboard */

export async function me() {
  await wait(200);
  return { ...ME };
}


export async function summary(days) {
  await wait(500);
  const k = days / 30;
  const total = Math.round(2847 * k * (1 - 0.04 * (k - 1)));
  const escalated = Math.round(142 * k * (1 + 0.07 * (k - 1)));
  const answered = Math.round(2620 * k * (1 - 0.04 * (k - 1)));
  const unanswered = Math.round(215 * k * (1 + 0.05 * (k - 1)));
  return {
    days,
    conversations: { total, deflected: total - escalated, escalated, deflectionRate: (total - escalated) / total },
    ai: {
      turns: answered + unanswered, answered, unanswered, quotaBlocked: 0, unavailable: 0,
      answerRate: answered / (answered + unanswered), avgLatencyMs: 28000,
    },
  };
}

export async function timeseries(days) {
  await wait(450);
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const t = days - 1 - i;
    const wave = 1 + 0.18 * Math.sin(t * 0.9) + 0.06 * Math.cos(t * 2.3);
    const growth = 0.75 + (0.5 * t) / Math.max(1, days - 1);
    const turns = Math.round(95 * wave * growth);
    const answered = Math.round(turns * (0.9 + 0.03 * Math.sin(t)));
    out.push({
      day: new Date(Date.now() - i * 86400000).toISOString().slice(0, 10),
      conversations: Math.round(turns * 0.45), answered, handedOff: turns - answered,
    });
  }
  return out;
}

const QUESTIONS = [
  ['What is the delivery time?', 'OPEN', 2],
  ['Can I cancel my order?', 'OPEN', 5],
  ['Do you offer COD?', 'OPEN', 8],
  ['How to track my order?', 'NEEDS_HUMAN', 12],
  ['Is this available in size M?', 'OPEN', 25],
];

export async function conversations() {
  await wait(400);
  return QUESTIONS.map(([, status, min], i) => ({
    id: `c${i}`, channel: 'WIDGET', status,
    handoffReason: status === 'NEEDS_HUMAN' ? 'LOW_CONFIDENCE' : null, updatedAt: ago(min),
  }));
}




export async function chat(message) {
  await wait(1100);
  const m = message.toLowerCase();
  if (m.includes('return') || m.includes('refund')) {
    return {
      conversationId: 'demo', handoff: false,
      answer: 'You can return any product within 10 days of delivery. Please check our Return Policy for more details.',
      sources: [{ filename: 'Return Policy.pdf', page: 1 }],
    };
  }
  if (m.includes('deliver') || m.includes('ship')) {
    return {
      conversationId: 'demo', handoff: false,
      answer: 'Standard delivery takes 3-5 business days. Express delivery is available in select cities.',
      sources: [{ filename: 'Shipping & Delivery.pdf', page: 2 }],
    };
  }
  return {
    conversationId: 'demo', handoff: true, sources: [],
    answer: "I'm not sure about that, so I've passed your question to our support team.",
  };
}

/* -------------------------------------------------------------- tickets */

let seq = 100;
const mk = (role, content, minAgo = 0) => ({ seq: ++seq, role, content, createdAt: ago(minAgo) });
const push = (t, role, content, minAgo = 0) => t.messages.push(mk(role, content, minAgo));
const FALLBACK = "I'm not sure about that, so I've passed your question to our support team. Someone will get back to you soon.";

const DB = [
  {
    id: 't1', conversationId: 'c1', status: 'OPEN', reason: 'LOW_CONFIDENCE', contact: null,
    assignedAgentId: null, createdAt: ago(6), updatedAt: ago(2), resolvedAt: null,
    summary: 'AI summary: The customer says order #4821 has not arrived and wants to know where it is. The assistant found no tracking information in the documents.\n\nCustomer asked: "Where is my order #4821? It was supposed to arrive yesterday."\nHandoff reason: no relevant information found in the knowledge base',
    messages: [
      mk('CUSTOMER', 'Where is my order #4821? It was supposed to arrive yesterday.', 6),
      mk('ASSISTANT', FALLBACK, 6),
      mk('CUSTOMER', 'Hello? Is anyone there?', 2),
    ],
  },
  {
    id: 't2', conversationId: 'c2', status: 'OPEN', reason: 'CUSTOMER_REQUESTED', contact: 'priya.k@example.com',
    assignedAgentId: null, createdAt: ago(18), updatedAt: ago(15), resolvedAt: null,
    summary: 'Customer asked: "Do you offer bulk discounts for 50+ units?"\nHandoff reason: the customer asked for a human',
    messages: [
      mk('CUSTOMER', 'Do you offer bulk discounts for 50+ units?', 20),
      mk('ASSISTANT', "I couldn't find information about bulk pricing in our documents.", 19),
      mk('ASSISTANT', "I've passed your conversation to our support team. Someone will reply here soon.", 15),
    ],
  },
  {
    id: 't3', conversationId: 'c3', status: 'PENDING', reason: 'MODEL_NOT_SURE', contact: null,
    assignedAgentId: 'u-demo', createdAt: ago(70), updatedAt: ago(40), resolvedAt: null,
    summary: 'Customer asked: "Can I change the delivery address after placing the order?"\nHandoff reason: the assistant was not sure of the answer',
    messages: [
      mk('CUSTOMER', 'Can I change the delivery address after placing the order?', 70),
      mk('ASSISTANT', FALLBACK, 70),
      mk('AGENT', 'Hi! Yes, we can change it until the order ships. What is the new address?', 40),
    ],
  },
  {
    id: 't4', conversationId: 'c4', status: 'OPEN', reason: 'SERVICE_UNAVAILABLE', contact: null,
    assignedAgentId: null, createdAt: ago(34), updatedAt: ago(34), resolvedAt: null,
    summary: 'Customer asked: "refund kab milega?"\nHandoff reason: the AI service was unavailable',
    messages: [mk('CUSTOMER', 'refund kab milega?', 34), mk('ASSISTANT', FALLBACK, 34)],
  },
  {
    id: 't5', conversationId: 'c5', status: 'RESOLVED', reason: 'LOW_CONFIDENCE', contact: null,
    assignedAgentId: 'u-priya', createdAt: ago(180), updatedAt: ago(130), resolvedAt: ago(130),
    summary: 'Customer asked: "Is the blue jacket available in size XL?"\nHandoff reason: no relevant information found in the knowledge base',
    messages: [
      mk('CUSTOMER', 'Is the blue jacket available in size XL?', 180),
      mk('ASSISTANT', FALLBACK, 180),
      mk('AGENT', 'Yes, XL is back in stock. I have reserved one for you.', 140),
      mk('CUSTOMER', 'Great, thank you!', 135),
    ],
  },
];

const find = (id) => {
  const t = DB.find((x) => x.id === id);
  if (!t) throw fail(404, 'Ticket not found');
  return t;
};
const view = (t) => {
  const { messages: _unused, ...rest } = t;
  return { ...rest };
};
const touch = (t) => { t.updatedAt = new Date().toISOString(); };

export async function openTickets() {
  await wait(300);
  return DB.filter((t) => t.status === 'OPEN').map(view);
}

export async function tickets(status, mine) {
  await wait(300);
  return DB
    .filter((t) => (!status || t.status === status) && (!mine || t.assignedAgentId === ME.id))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .map(view);
}

export async function ticket(id) {
  await wait(250);
  const t = find(id);
  return { ticket: view(t), messages: t.messages.map((m) => ({ ...m })) };
}

export async function assignTicket(id, agentId) {
  await wait(250);
  const t = find(id);
  if (t.status === 'RESOLVED') throw fail(409, 'This ticket is already resolved');
  t.assignedAgentId = agentId || ME.id;
  touch(t);
  return view(t);
}

export async function replyTicket(id, message) {
  await wait(350);
  const t = find(id);
  if (t.status === 'RESOLVED') throw fail(409, 'This ticket is already resolved');
  push(t, 'AGENT', message);
  t.status = 'PENDING';
  t.assignedAgentId = t.assignedAgentId || ME.id;
  touch(t);
  // the demo customer answers a few seconds later, so you can see the ticket flip back to "Needs reply"
  setTimeout(() => {
    if (t.status === 'PENDING') {
      push(t, 'CUSTOMER', 'Thank you, that helps!');
      t.status = 'OPEN';
      touch(t);
    }
  }, 7000);
  return view(t);
}

export async function resolveTicket(id) {
  await wait(300);
  const t = find(id);
  if (t.status === 'RESOLVED') throw fail(409, 'This ticket is already resolved');
  t.status = 'RESOLVED';
  t.resolvedAt = new Date().toISOString();
  touch(t);
  return view(t);
}

/* ----------------------------------------------------- team and widget keys */

export async function users() {
  await wait(250);
  return TEAM.map((u) => ({ ...u }));
}

export async function createUser(body) {
  await wait(500);
  const email = String(body.email).trim().toLowerCase();
  if (TEAM.some((u) => u.email === email)) throw fail(409, 'Email is already registered');
  const u = { id: `u-${Date.now()}`, email, fullName: body.fullName, role: body.role, active: true };
  TEAM.push(u);
  return { ...u };
}

const KEYS = [{
  id: 'k1', name: 'Main website', publicKey: 'sp_pub_DEMO8x2Qm4Zr7LdWvN3yTc9H',
  allowedOrigins: ['https://acme.store', 'https://www.acme.store'], active: true, createdAt: ago(60 * 24 * 9),
}];

export async function siteKeys() {
  await wait(300);
  return KEYS.map((k) => ({ ...k, allowedOrigins: [...k.allowedOrigins] }));
}

export async function createSiteKey(body) {
  await wait(500);
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(18)), (n) => 'abcdefghijkmnpqrstuvwxyz23456789'[n % 32]).join('');
  const k = {
    id: `k${Date.now()}`, name: body.name, publicKey: `sp_pub_${rnd}`,
    allowedOrigins: [...body.allowedOrigins], active: true, createdAt: new Date().toISOString(),
  };
  KEYS.unshift(k);
  return { ...k };
}

export async function updateSiteKey(id, body) {
  await wait(250);
  const k = KEYS.find((x) => x.id === id);
  if (!k) throw fail(404, 'Site key not found');
  if (body.name != null) k.name = body.name;
  if (body.allowedOrigins != null) k.allowedOrigins = [...body.allowedOrigins];
  if (body.active != null) k.active = body.active;
  return { ...k };
}

export async function deleteSiteKey(id) {
  await wait(300);
  const i = KEYS.findIndex((x) => x.id === id);
  if (i === -1) throw fail(404, 'Site key not found');
  KEYS.splice(i, 1);
  return null;
}

/* ======================================================== knowledge base (demo) */

let docSeq = 0;
const mkDoc = (filename, sizeBytes, status, chunkCount, minAgo, errorMessage = null) => ({
  id: `d${++docSeq}`, filename, sizeBytes, status, chunkCount, errorMessage,
  createdAt: ago(minAgo), updatedAt: ago(minAgo),
});

const DOC_LIMIT = 8;
const SCAN_ERROR = 'No readable text found. Scanned PDFs need OCR, which is not supported yet.';

const docs = [
  mkDoc('Return Policy.pdf', 184320, 'READY', 14, 60 * 24 * 6),
  mkDoc('Shipping & Delivery.pdf', 256000, 'READY', 18, 60 * 24 * 6),
  mkDoc('FAQ.pdf', 421888, 'READY', 31, 60 * 24 * 4),
  mkDoc('Product Catalog.pdf', 2411724, 'READY', 96, 60 * 24 * 2),
  mkDoc('Old brochure (scan).pdf', 3145728, 'FAILED', 0, 90, SCAN_ERROR),
];

const TEXTS = {
  'Return Policy.pdf': [
    'Return policy. You can return any product within 10 days of delivery. The item must be unused, in its original packaging and with all tags attached.',
    'Refunds. Once we receive the returned item, the refund is issued to your original payment method within 5 to 7 business days. Cash on delivery orders are refunded by bank transfer.',
    'Exchanges. You can exchange an item for a different size or colour once per order. Exchanges are free if the item is defective or the wrong product was delivered.',
    'Non-returnable items. Innerwear, personalised products and items marked final sale cannot be returned.',
  ],
  'Shipping & Delivery.pdf': [
    'Delivery time. Standard delivery takes 3 to 5 business days. Express delivery takes 1 to 2 business days and is available in select cities.',
    'Shipping charges. Delivery is free on orders above Rs 999. A flat charge of Rs 60 applies to smaller orders.',
    'Order tracking. You receive a tracking link by SMS and email as soon as your order is shipped. You can also track it from the My Orders page.',
    'Delivery attempts. Our courier partner makes up to 3 delivery attempts before the order is returned to us.',
  ],
  'FAQ.pdf': [
    'Cash on delivery. Yes, we offer cash on delivery for orders up to Rs 5,000. A small handling fee may apply.',
    'Contact support. You can reach our support team on WhatsApp or email between 9 AM and 9 PM, every day of the week.',
    'क्या मैं कैश ऑन डिलीवरी से भुगतान कर सकता हूँ? हाँ, ₹5,000 तक के ऑर्डर पर कैश ऑन डिलीवरी उपलब्ध है।',
    'Order cancellation. You can cancel an order before it is shipped from the My Orders page. Prepaid orders are refunded in 3 to 5 business days.',
  ],
  'Product Catalog.pdf': [
    'Cotton T-shirt. Available in sizes S, M, L and XL, in black, white and navy. 100 percent cotton, machine washable.',
    'Denim jacket. Available in sizes M, L and XL. Regular fit with two chest pockets and an adjustable waist.',
    'Running shoes. Available in sizes 6 to 11 in blue and grey. Lightweight mesh upper with a cushioned sole.',
    'Care instructions. Wash dark colours separately in cold water and do not tumble dry.',
  ],
};

const textsFor = (name) => TEXTS[name] ?? TEXTS['FAQ.pdf'];
const chunkText = (name, i) => {
  const t = textsFor(name);
  return i < t.length ? t[i] : `${t[i % t.length]} ${t[(i + 1) % t.length]}`;
};
const tokens = (s) => String(s).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length >= 3);

const findDoc = (id) => {
  const d = docs.find((x) => x.id === id);
  if (!d) throw fail(404, 'Document not found');
  return d;
};

function runProcessing(doc, delay) {
  setTimeout(() => { doc.status = 'PROCESSING'; doc.updatedAt = new Date().toISOString(); }, delay);
  setTimeout(() => {
    doc.updatedAt = new Date().toISOString();
    if (/scan/i.test(doc.filename)) {
      doc.status = 'FAILED';
      doc.errorMessage = SCAN_ERROR;
      doc.chunkCount = 0;
    } else {
      doc.status = 'READY';
      doc.errorMessage = null;
      doc.chunkCount = Math.max(3, Math.round(doc.sizeBytes / 12000));
    }
  }, delay + 3300);
}

export async function usage() {
  await wait(250);
  return {
    plan: 'FREE', conversationsUsed: 38, conversationsLimit: 50, aiRepliesUsed: 310, aiRepliesLimit: 500,
    documentsUsed: docs.length, documentsLimit: DOC_LIMIT,
  };
}

export async function documents() {
  await wait(350);
  return docs.map((d) => ({ ...d }));
}

export async function upload(file) {
  await wait(800);
  if (docs.length >= DOC_LIMIT) {
    throw fail(402, `Your plan allows up to ${DOC_LIMIT} documents. Delete one or upgrade your plan.`);
  }
  const doc = mkDoc(file.name, file.size, 'UPLOADED', 0, 0);
  docs.unshift(doc);
  runProcessing(doc, 1000);
  return { ...doc };
}

export async function documentChunks(id, limit, offset) {
  await wait(300);
  const d = findDoc(id);
  const out = [];
  for (let i = offset; i < Math.min(offset + limit, d.chunkCount); i++) {
    out.push({ id: `${id}-c${i}`, chunkIndex: i, pageNumber: Math.floor(i / 4) + 1, content: chunkText(d.filename, i) });
  }
  return out;
}

export async function reprocessDocument(id) {
  await wait(300);
  const d = findDoc(id);
  if (d.status !== 'FAILED') throw fail(409, 'Only failed documents can be reprocessed');
  d.status = 'UPLOADED';
  d.errorMessage = null;
  runProcessing(d, 700);
  return { ...d };
}

export async function deleteDocument(id) {
  await wait(350);
  const i = docs.findIndex((x) => x.id === id);
  if (i === -1) throw fail(404, 'Document not found');
  docs.splice(i, 1);
  return null;
}

export async function knowledgeConfig() {
  await wait(150);
  return { minScore: 0.45 };
}

export async function searchKnowledge(q, limit = 5) {
  await wait(650);
  const words = [...new Set(tokens(q))];
  const hits = [];
  for (const d of docs.filter((x) => x.status === 'READY')) {
    for (let i = 0; i < Math.min(d.chunkCount, 12); i++) {
      const text = chunkText(d.filename, i);
      const low = text.toLowerCase();
      const overlap = words.filter((w) => low.includes(w)).length;
      const score = Math.min(0.93, 0.16 + 0.72 * (overlap / Math.max(1, words.length)) + ((i * 7) % 5) / 100);
      hits.push({
        chunkId: `${d.id}-c${i}`, documentId: d.id, filename: d.filename,
        page: Math.floor(i / 4) + 1, content: text, score,
      });
    }
  }
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}