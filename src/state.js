import { getPasscode } from './api.js';

const THEMES = ['green', 'amber', 'cyan', 'light', 'dark'];

export const state = {
  apps: [],
  allApps: [],
  query: '',
  tags: [],
  view: window.innerWidth < 760 ? 'list' : 'grid',
  theme: localStorage.getItem('void-index.theme') || 'green',
  selectedId: null,
  admin: Boolean(getPasscode()),
  adminMode: 'view',
  webgl: true,
  leftCollapsed: true,
  rightCollapsed: true,
  catalogMeta: {},
  history: [],
};

if (!THEMES.includes(state.theme)) state.theme = 'green';

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit(changed = []) {
  for (const fn of listeners) fn(state, changed);
}

export function set(patch) {
  const changed = [];
  for (const [key, value] of Object.entries(patch)) {
    if (state[key] !== value) {
      state[key] = value;
      changed.push(key);
    }
  }
  if (changed.length) emit(changed);
  return changed.length > 0;
}

export function cycleTheme() {
  const next = THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length];
  set({ theme: next });
  localStorage.setItem('void-index.theme', next);
  return next;
}

export function filteredApps() {
  const q = state.query.trim().toLowerCase();
  return state.apps.filter((app) => {
    if (state.tags.length && !state.tags.every((t) => app.tags.includes(t))) return false;
    if (!q) return true;
    return [app.name, app.id, app.description, app.url, ...(app.tags || [])]
      .some((field) => String(field || '').toLowerCase().includes(q));
  });
}
