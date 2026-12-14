import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBusiness } from './config.js';
import { createAssistant } from './assistant.js';
import { createStore } from './store.js';
import { sendText, whatsappReady } from './whatsapp.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const business = loadBusiness();
const orders = createStore(join(root, 'data', 'orders.jsonl'));
const escalations = createStore(join(root, 'data', 'needs-human.jsonl'));
const assistant = createAssistant(business, {
  onOrder: (order) => orders.addOrder(order),
  onEscalate: (item) => escalations.add(item)
});

const sessions = new Map();
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };

function session(id) {
  if (!sessions.has(id)) sessions.set(id, { stage: 'idle', draft: {} });
  return sessions.get(id);
}

function send(response, status, body, type = 'application/json') {
  response.writeHead(status, { 'Content-Type': type });
  response.end(typeof body === 'string' ? body : JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  try {
    await route(request, response);
  } catch (error) {
    console.error(error);
    if (!response.headersSent) send(response, 500, { error: 'server error' });
  }
});

async function route(request, response) {
  const url = new URL(request.url, 'http://localhost');

  if (request.method === 'GET' && url.pathname === '/') {
    return send(response, 200, readFileSync(join(root, 'public', 'index.html'), 'utf8'), TYPES['.html']);
  }

  if (request.method === 'GET' && url.pathname.startsWith('/public/')) {
    const file = join(root, url.pathname);
    try {
      const type = TYPES[extname(file)] ?? 'application/octet-stream';
      return send(response, 200, readFileSync(file, 'utf8'), type);
    } catch {
      return send(response, 404, { error: 'not found' });
    }
  }

  if (request.method === 'GET' && url.pathname === '/webhook') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    if (mode === 'subscribe' && token === (process.env.WHATSAPP_VERIFY_TOKEN ?? 'change-me')) {
      return send(response, 200, url.searchParams.get('hub.challenge') ?? '', 'text/plain');
    }
    return send(response, 403, { error: 'verification failed' });
  }

  if (request.method === 'POST' && url.pathname === '/webhook') {
    const body = await readJson(request);
    const message = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (message?.type === 'text') {
      const from = message.from;
      const result = assistant(session(from), message.text.body);
      for (const line of result.messages) {
        await sendText(from, line);
      }
    }
    return send(response, 200, { received: true });
  }

  if (request.method === 'POST' && url.pathname === '/api/chat') {
    const body = await readJson(request);
    const result = assistant(session(body.sessionId ?? 'demo'), body.text ?? '');
    return send(response, 200, result);
  }

  if (request.method === 'GET' && url.pathname === '/api/orders') {
    return send(response, 200, { orders: orders.list() });
  }

  return send(response, 404, { error: 'not found' });
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

const port = Number(process.env.PORT ?? 3000);
server.listen(port, () => {
  console.log(`Shop assistant running on http://localhost:${port}`);
  console.log(whatsappReady() ? 'WhatsApp sending: on' : 'WhatsApp sending: off (demo mode only)');
});
