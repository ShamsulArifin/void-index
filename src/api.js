const PASSCODE_KEY = 'void-index.passcode';

export function getPasscode() {
  try { return sessionStorage.getItem(PASSCODE_KEY) || ''; } catch { return ''; }
}

export function setPasscode(value) {
  try {
    if (value) sessionStorage.setItem(PASSCODE_KEY, value);
    else sessionStorage.removeItem(PASSCODE_KEY);
  } catch { /* storage unavailable */ }
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const passcode = getPasscode();
  if (passcode) headers['x-admin-passcode'] = passcode;

  const response = await fetch(path, {
    ...options,
    headers,
    cache: options.cache || 'no-store',
  });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) {
    const err = new Error(data.error || `HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return data;
}

export function fetchCatalog({ refresh = false } = {}) {
  return request(`/api/catalog${refresh ? '?refresh=1' : ''}`);
}

export function verifyPasscode(passcode) {
  return request('/api/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-passcode': passcode },
    body: JSON.stringify({ action: 'verify' }),
  });
}

export function saveOverrides({ action = 'patch', entries, ids }) {
  return request('/api/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, entries, ids }),
  });
}
