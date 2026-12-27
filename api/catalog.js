import {
  buildCatalog,
  checkRateLimit,
  loadOverrides,
  saveOverrides,
  validateOverrides,
  verifyPasscode,
} from '../server/catalog-core.js';

function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 256 * 1024) throw new Error('Request body too large');
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function clientKey(req) {
  return (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim()
    || req.socket?.remoteAddress
    || 'unknown';
}

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const catalog = await buildCatalog();
      const refresh = url.searchParams.get('refresh') === '1';
      send(res, 200, catalog, {
        'Cache-Control': refresh ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=600',
      });
    } catch (err) {
      console.error('[api/catalog] GET failed:', err);
      send(res, 500, { error: 'Failed to build catalog' });
    }
    return;
  }

  if (method !== 'POST') {
    send(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, POST' });
    return;
  }

  if (!process.env.ADMIN_PASSCODE) {
    send(res, 403, { error: 'Owner admin is not configured on this deployment' });
    return;
  }

  const key = clientKey(req);
  if (!checkRateLimit(key)) {
    send(res, 429, { error: 'Too many attempts. Try again in a minute.' });
    return;
  }

  const provided = (req.headers['x-admin-passcode'] || '').toString();
  if (!verifyPasscode(provided, process.env.ADMIN_PASSCODE)) {
    send(res, 401, { error: 'Invalid passcode' });
    return;
  }

  try {
    const body = await readJson(req);
    const action = body.action || 'patch';
    const current = await loadOverrides();
    const entries = { ...(current.entries || {}) };

    if (action === 'patch') {
      const patch = validateOverrides({ entries: body.entries || {} });
      for (const [id, value] of Object.entries(patch.entries)) {
        entries[id] = { ...(entries[id] || {}), ...value };
      }
    } else if (action === 'save') {
      const next = validateOverrides({ entries: body.entries || {} });
      for (const [id, value] of Object.entries(next.entries)) entries[id] = value;
    } else if (action === 'delete') {
      const ids = Array.isArray(body.ids) ? body.ids : [];
      for (const id of ids.slice(0, 100)) {
        if (typeof id === 'string' && /^[a-zA-Z0-9._-]{1,100}$/.test(id)) delete entries[id];
      }
    } else if (action === 'verify') {
      send(res, 200, { ok: true }, { 'Cache-Control': 'no-store' });
      return;
    } else {
      send(res, 400, { error: 'Unknown action' });
      return;
    }

    await saveOverrides({ version: 1, entries });
    const catalog = await buildCatalog();
    send(res, 200, { ok: true, catalog }, { 'Cache-Control': 'no-store' });
  } catch (err) {
    console.error('[api/catalog] POST failed:', err);
    send(res, 400, { error: err?.message || 'Failed to save changes' });
  }
}
