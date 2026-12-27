import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { get, put } from '@vercel/blob';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FALLBACK_PATH = join(ROOT, 'src', 'data', 'fallback-apps.json');
const LOCAL_OVERRIDES_PATH = join(ROOT, '.data', 'overrides.json');
const BLOB_PATHNAME = 'void-index-overrides.json';

// Hidden from the public index by default (duplicates / test deploys).
// An owner override with { "hidden": false } can re-enable any of these.
const DEFAULT_HIDDEN = new Set([
  'prepzy',
  'poke-tcg',
  'pixelizer-7jgn',
  'webuno',
  'poke-iv',
  'tutorial-hub',
]);

const PORTAL_TITLE = process.env.PORTAL_TITLE || 'VOID://INDEX';
const BLOB_ACCESS = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private';

const attempts = new Map();

function hasBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID));
}

function blobOptions() {
  const opts = { access: BLOB_ACCESS };
  if (process.env.BLOB_READ_WRITE_TOKEN) opts.token = process.env.BLOB_READ_WRITE_TOKEN;
  return opts;
}

export async function loadOverrides() {
  try {
    let raw;
    if (hasBlob()) {
      const result = await get(BLOB_PATHNAME, { ...blobOptions(), useCache: false });
      if (result && result.statusCode === 200) {
        raw = await new Response(result.stream).text();
      }
    } else {
      raw = await readFile(LOCAL_OVERRIDES_PATH, 'utf8');
    }
    if (!raw) return { version: 1, entries: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.entries !== 'object' || parsed.entries === null) {
      return { version: 1, entries: {} };
    }
    return { version: 1, entries: parsed.entries };
  } catch (err) {
    if (err?.code === 'ENOENT') return { version: 1, entries: {} };
    console.error('[catalog] failed to load overrides:', err?.message || err);
    return { version: 1, entries: {} };
  }
}

export async function saveOverrides(data) {
  const clean = validateOverrides(data);
  const json = JSON.stringify(clean, null, 2);
  if (hasBlob()) {
    await put(BLOB_PATHNAME, json, { ...blobOptions(), allowOverwrite: true, contentType: 'application/json' });
  } else {
    await mkdir(dirname(LOCAL_OVERRIDES_PATH), { recursive: true });
    await writeFile(LOCAL_OVERRIDES_PATH, json, 'utf8');
  }
  return clean;
}

function cleanText(value, max = 240) {
  if (typeof value !== 'string') return undefined;
  return value.trim().slice(0, max);
}

function cleanHttpsUrl(value) {
  const text = cleanText(value, 600);
  if (!text) return undefined;
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    if (parsed.protocol === 'http:' && parsed.hostname !== 'localhost') return undefined;
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return undefined;
  }
}

export function validateOverrides(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Overrides must be a JSON object');
  }
  const rawEntries = input.entries;
  if (!rawEntries || typeof rawEntries !== 'object' || Array.isArray(rawEntries)) {
    throw new Error('Overrides must contain an "entries" object');
  }
  const keys = Object.keys(rawEntries);
  if (keys.length > 500) throw new Error('Too many entries (max 500)');

  const entries = {};
  for (const key of keys) {
    if (!/^[a-zA-Z0-9._-]{1,100}$/.test(key)) continue;
    const item = rawEntries[key];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const clean = {};

    const name = cleanText(item.name, 80);
    if (name) clean.name = name;
    const description = cleanText(item.description, 400);
    if (description !== undefined) clean.description = description;
    const url = cleanHttpsUrl(item.url);
    if (url) clean.url = url;
    const accent = cleanText(item.accent, 7);
    if (accent && /^#[0-9a-fA-F]{6}$/.test(accent)) clean.accent = accent;
    if (Array.isArray(item.tags)) {
      clean.tags = [...new Set(item.tags
        .filter((t) => typeof t === 'string')
        .map((t) => t.trim().toLowerCase().slice(0, 24))
        .filter(Boolean))].slice(0, 8);
    }
    if (typeof item.hidden === 'boolean') clean.hidden = item.hidden;
    if (typeof item.featured === 'boolean') clean.featured = item.featured;
    if (typeof item.manual === 'boolean') clean.manual = item.manual;
    if (Number.isFinite(item.order)) clean.order = Math.max(-999, Math.min(999, Math.round(item.order)));
    if (typeof item.category === 'string') clean.category = cleanText(item.category, 32);

    if (Object.keys(clean).length > 0) entries[key] = clean;
  }
  return { version: 1, entries };
}

async function loadFallbackApps() {
  try {
    const raw = await readFile(FALLBACK_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function fetchVercelProjects() {
  const token = process.env.VERCEL_TOKEN;
  if (!token) return null;
  const projects = [];
  let next = null;
  const teamQuery = process.env.VERCEL_TEAM_ID ? `&teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : '';

  for (let page = 0; page < 10; page += 1) {
    const cursor = next ? `&until=${encodeURIComponent(next)}` : '';
    const url = `https://api.vercel.com/v9/projects?limit=100${teamQuery}${cursor}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Vercel API ${response.status}: ${detail.slice(0, 200)}`);
    }
    const data = await response.json();
    projects.push(...(data.projects || []));
    next = data.pagination?.next;
    if (!next) break;
  }
  return projects;
}

function publicVercelUrl(project) {
  const aliases = Array.isArray(project.targets?.production?.alias)
    ? project.targets.production.alias
    : [];
  // Hashed deployment URLs (targets.production.url), -git-* branch aliases and
  // *-projects.vercel.app team aliases are gated behind Vercel Authentication.
  // Assigned public aliases (custom domains or standalone .vercel.app aliases) are not.
  const alias = aliases.find((name) =>
    typeof name === 'string'
    && !name.includes('-git-')
    && !name.endsWith('-projects.vercel.app')
  );
  return alias ? `https://${alias}` : '';
}

function derivedTags(project, fallback) {
  if (fallback?.tags?.length) return fallback.tags;
  const tags = [];
  const framework = (project?.framework || '').toLowerCase();
  if (framework === 'nextjs') tags.push('nextjs');
  else if (framework === 'vite') tags.push('vite');
  else if (framework) tags.push(framework);
  tags.push('web');
  return tags;
}

function slugify(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

export async function buildCatalog() {
  const [overrides, fallbackApps, vercelProjects] = await Promise.all([
    loadOverrides(),
    loadFallbackApps(),
    fetchVercelProjects().catch((err) => {
      console.error('[catalog] Vercel sync failed:', err?.message || err);
      return null;
    }),
  ]);

  const fallbackById = new Map(fallbackApps.map((app) => [app.id, app]));
  const entries = overrides.entries || {};
  const apps = new Map();

  if (vercelProjects && vercelProjects.length > 0) {
    for (const project of vercelProjects) {
      const id = project.name;
      const fallback = fallbackById.get(id) || {};
      const publicUrl = publicVercelUrl(project);
      const override = entries[id] || {};
      const app = {
        id,
        name: override.name || fallback.name || prettify(id),
        description: override.description !== undefined ? override.description : (fallback.description || ''),
        url: override.url || publicUrl,
        tags: override.tags || derivedTags(project, fallback),
        accent: override.accent || fallback.accent || null,
        category: override.category || fallback.category || 'web',
        featured: Boolean(override.featured ?? fallback.featured),
        hidden: override.hidden ?? DEFAULT_HIDDEN.has(id),
        order: override.order ?? fallback.order ?? 100,
        framework: project.framework || '',
        updatedAt: project.updatedAt || null,
        createdAt: project.createdAt || null,
        source: 'vercel',
        manual: false,
      };
      if (app.url) apps.set(id, app);
    }
  } else {
    for (const fallback of fallbackApps) {
      const override = entries[fallback.id] || {};
      apps.set(fallback.id, {
        id: fallback.id,
        name: override.name || fallback.name,
        description: override.description !== undefined ? override.description : fallback.description,
        url: override.url || fallback.url || '',
        tags: override.tags || fallback.tags || [],
        accent: override.accent || fallback.accent || null,
        category: override.category || fallback.category || 'web',
        featured: Boolean(override.featured ?? fallback.featured),
        hidden: override.hidden ?? DEFAULT_HIDDEN.has(fallback.id),
        order: override.order ?? fallback.order ?? 100,
        framework: fallback.framework || '',
        updatedAt: null,
        createdAt: null,
        source: 'fallback',
        manual: false,
      });
    }
  }

  // Manual entries from overrides (apps that are not Vercel projects)
  for (const [key, override] of Object.entries(entries)) {
    if (apps.has(key)) continue;
    if (!override.manual || !override.url) continue;
    apps.set(key, {
      id: key,
      name: override.name || prettify(key),
      description: override.description || '',
      url: override.url,
      tags: override.tags || ['link'],
      accent: override.accent || null,
      category: override.category || 'link',
      featured: Boolean(override.featured),
      hidden: Boolean(override.hidden),
      order: override.order ?? 100,
      framework: '',
      updatedAt: null,
      createdAt: null,
      source: 'manual',
      manual: true,
    });
  }

  const visible = [...apps.values()]
    .filter((app) => !app.hidden && app.url)
    .sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  return {
    title: PORTAL_TITLE,
    apps: visible,
    total: apps.size,
    syncedAt: new Date().toISOString(),
    vercelConnected: Boolean(vercelProjects),
    syncError: vercelProjects === null && process.env.VERCEL_TOKEN ? 'Vercel sync unavailable' : null,
    persistence: hasBlob() ? 'blob' : 'local',
    adminAvailable: Boolean(process.env.ADMIN_PASSCODE),
  };
}

function prettify(slug) {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .slice(0, 80);
}

export function verifyPasscode(provided, expected) {
  if (!expected || typeof provided !== 'string' || !provided) return false;
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

export function checkRateLimit(key) {
  const now = Date.now();
  const record = attempts.get(key);
  if (!record || now > record.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  record.count += 1;
  return record.count <= 12;
}

export function slugifyId(value) {
  return slugify(value);
}
