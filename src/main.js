import { fetchCatalog, getPasscode, saveOverrides, setPasscode, verifyPasscode } from './api.js';
import { createVoidScene } from './scene.js';
import { sound } from './sound.js';
import { cycleTheme, filteredApps, set, state, subscribe } from './state.js';
import { createTerminal } from './terminal.js';
import {
  hideReticle,
  initDataRain,
  printIntro,
  replayBoot,
  renderAdmin,
  renderDetail,
  renderList,
  renderStatus,
  showHoverTip,
  showReticle,
  toast,
  triggerGlitch,
  triggerLaunchFlash,
  updateTelemetry,
} from './ui.js';

const $ = (id) => document.getElementById(id);

const bootLines = [
  'VOID BIOS v1.0.4 .............................. OK',
  'MOUNTING /dev/vercel .......................... OK',
  'INITIALIZING PHOSPHOR DISPLAY ................. OK',
  'SPINNING UP WIREFRAME VOID .................... OK',
  'INDEXING DEPLOYMENT NODES ..................... OK',
];

async function boot() {
  const bootEl = $('boot');
  const bootLinesEl = $('boot-lines');
  for (const line of bootLines) {
    const div = document.createElement('div');
    div.className = 'boot-line-ok';
    div.textContent = line;
    bootLinesEl.appendChild(div);
    await new Promise((resolve) => setTimeout(resolve, 115));
  }
  setTimeout(() => bootEl.classList.add('done'), 180);
  setTimeout(() => bootEl.remove(), 800);
}

function findApp(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return null;
  return state.apps.find((a) => a.id.toLowerCase() === q)
    || state.apps.find((a) => a.name.toLowerCase() === q)
    || state.apps.find((a) => a.id.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
    || null;
}

function launch(id) {
  const app = findApp(id);
  if (!app) {
    terminal.printLines([{ text: `ERR: node '${id}' not found`, type: 'err' }]);
    return;
  }
  window.open(app.url, '_blank', 'noopener,noreferrer');
  triggerLaunchFlash();
  sound.launch();
  terminal.printLines([{ text: `LAUNCH ↗ ${app.name} :: ${app.url}`, type: 'ok' }]);
}

function focusNode(id, switchToGrid = true) {
  const app = findApp(id);
  if (!app) {
    terminal.printLines([{ text: `ERR: node '${id}' not found`, type: 'err' }]);
    return;
  }
  set({ selectedId: app.id, adminMode: 'view', ...(switchToGrid && state.webgl ? { view: 'grid' } : {}) });
  if (location.hash !== `#app=${app.id}`) history.replaceState(null, '', `#app=${app.id}`);
  terminal.printLines([
    { text: `> FOCUS [${app.id}] :: ${app.name}`, type: 'ok' },
    { text: `  URL: ${app.url}`, type: 'dim' },
  ]);
}

function toggleTag(tag) {
  const next = state.tags.includes(tag)
    ? state.tags.filter((t) => t !== tag)
    : [...state.tags, tag];
  set({ tags: next });
  terminal.printLines([{ text: next.length ? `FILTER ACTIVE: ${next.map((t) => `#${t}`).join(' ')}` : 'FILTER CLEARED', type: 'dim' }]);
}

async function applyCatalog(catalog) {
  set({
    apps: catalog.apps || [],
    catalogMeta: catalog,
    selectedId: state.selectedId && (catalog.apps || []).some((a) => a.id === state.selectedId)
      ? state.selectedId
      : null,
  });
}

async function syncCatalog({ refresh = false, quiet = false } = {}) {
  try {
    const catalog = await fetchCatalog({ refresh });
    await applyCatalog(catalog);
    if (!quiet) {
      terminal.printLines([
        { text: `[OK] SYNC COMPLETE :: ${catalog.apps.length} PUBLIC NODES`, type: 'ok' },
        { text: catalog.vercelConnected
          ? '     SOURCE: LIVE VERCEL PROJECTS + OVERRIDES'
          : '     SOURCE: LOCAL FALLBACK CATALOG (SET VERCEL_TOKEN TO ENABLE LIVE SYNC)',
        type: 'dim' },
      ]);
      toast(`Synced ${catalog.apps.length} nodes`);
    }
  } catch (err) {
    terminal.printLines([{ text: `ERR: SYNC FAILED — ${err.message}`, type: 'err' }]);
    if (!quiet) toast('Sync failed');
    if (state.apps.length === 0) {
      const { default: fallback } = await import('./data/fallback-apps.json');
      set({
        apps: fallback.map((app) => ({ ...app, source: 'fallback', hidden: false, manual: false })),
        catalogMeta: { vercelConnected: false, persistence: 'local', syncError: err.message, apps: fallback },
      });
    }
  }
}

async function patchEntry(id, patch, message) {
  if (!state.admin) {
    terminal.printLines([{ text: 'ERR: OWNER AUTH REQUIRED (`auth <passcode>`)', type: 'err' }]);
    return;
  }
  try {
    const result = await saveOverrides({ action: 'patch', entries: { [id]: patch } });
    await applyCatalog(result.catalog);
    terminal.printLines([{ text: `[OK] ${message}`, type: 'ok' }]);
    toast(message);
  } catch (err) {
    terminal.printLines([{ text: `ERR: ${err.message}`, type: 'err' }]);
    toast(err.message);
  }
}

function lockAdmin() {
  setPasscode('');
  set({ admin: false, adminMode: 'view' });
  terminal.printLines([{ text: '[OK] OWNER SESSION LOCKED', type: 'dim' }]);
  toast('Owner session locked');
}

// Scene
const scene = createVoidScene($('void-canvas'), {
  onSelect: (id) => {
    const app = state.apps.find((a) => a.id === id);
    if (app) {
      set({ selectedId: id, adminMode: 'view' });
      if (location.hash !== `#app=${id}`) history.replaceState(null, '', `#app=${id}`);
      terminal.printLines([{ text: `> SELECT [${id}] :: ${app.name}  (double-click to launch)`, type: 'dim' }]);
    }
  },
  onLaunch: (id) => launch(id),
  onHover: (id, x, y, screenPos) => {
    const app = id ? state.apps.find((a) => a.id === id) : null;
    if (id) sound.hover();
    showHoverTip(app, x, y, screenPos);
    showReticle(id, screenPos, app);
  },
  onReticleMove: (id, screenPos) => {
    showReticle(id, screenPos, state.apps.find((a) => a.id === id));
  },
  onBackgroundClick: () => {
    hideReticle();
    if (state.adminMode === 'view') set({ selectedId: null });
  },
  onUnavailable: () => {
    set({ webgl: false, view: 'list' });
    $('footer-left').textContent = 'SYS.OK // TEXT MODE // WEBGL UNAVAILABLE';
  },
});

// Terminal
const terminal = createTerminal({
  form: $('prompt-form'),
  input: $('cmd'),
  logEl: $('log'),
  suggestionsEl: $('suggestions'),
  prefixEl: $('prompt-prefix'),
  getApps: () => state.apps,
  runCommand: (raw) => executeCommand(raw),
});

function executeCommand(raw) {
  const [verbRaw, ...rest] = raw.split(/\s+/);
  const verb = verbRaw.toLowerCase();
  const arg = rest.join(' ').trim();

  switch (verb) {
    case 'help':
      terminal.printLines([
        { text: 'AVAILABLE COMMANDS', type: 'ok' },
        { text: '  help                   show this list' },
        { text: '  ls [tag]               list nodes (optionally by tag)' },
        { text: '  search <text>          filter nodes by name / tag / description' },
        { text: '  filter <tag|clear>     toggle tag filter' },
        { text: '  open <name|id>         launch an app in a new tab' },
        { text: '  focus <name|id>        focus the camera on a node' },
        { text: '  view grid|list         switch display mode' },
        { text: '  panels [left|right|hide|show]  collapse / expand side panels' },
        { text: '  theme green|amber|cyan|light|dark  switch display theme' },
        { text: '  reset                  clear filters and reset camera' },
        { text: '  sync                   re-fetch Vercel deployments' },
        { text: '  sound on|off           toggle CRT ambience & UI audio' },
        { text: '  glitch | pulse | reboot  trigger visual effects' },
        { text: '  whoami                 show connection and permission status' },
        { text: '  auth <passcode>        unlock owner controls' },
        { text: '  add <name> <url>       [owner] create a manual node' },
        { text: '  edit <id>              [owner] open metadata editor' },
        { text: '  hide|show <id>         [owner] toggle visibility' },
        { text: '  feature|unfeature <id> [owner] toggle featured status' },
        { text: '  clear                  clear terminal output' },
      ]);
      return;

    case 'ls': {
      const list = arg
        ? state.apps.filter((a) => (a.tags || []).includes(arg.toLowerCase()) || a.name.toLowerCase().includes(arg.toLowerCase()))
        : state.apps;
      terminal.printLines([{ text: `INDEX // ${list.length} NODES`, type: 'ok' }]);
      for (const app of list) {
        terminal.printLines([{ text: `  ${app.id.padEnd(24)} ${app.name.padEnd(26)} ${app.url}`, type: 'out' }]);
      }
      return;
    }

    case 'search':
      set({ query: arg });
      terminal.printLines([{ text: arg ? `SEARCH "${arg}" :: ${filteredApps().length} MATCHES` : 'SEARCH CLEARED', type: 'ok' }]);
      return;

    case 'filter':
      if (!arg || arg.toLowerCase() === 'clear') {
        set({ tags: [], query: '' });
        terminal.printLines([{ text: 'FILTERS CLEARED', type: 'dim' }]);
      } else toggleTag(arg.toLowerCase());
      return;

    case 'open':
      if (!arg) terminal.printLines([{ text: 'USAGE: open <name|id>', type: 'warn' }]);
      else launch(arg);
      return;

    case 'focus':
      if (!arg) terminal.printLines([{ text: 'USAGE: focus <name|id>', type: 'warn' }]);
      else focusNode(arg);
      return;

    case 'view':
      if (arg === 'grid' || arg === 'list') {
        set({ view: arg });
        terminal.printLines([{ text: `VIEW: ${arg.toUpperCase()}`, type: 'dim' }]);
      } else terminal.printLines([{ text: 'USAGE: view grid|list', type: 'warn' }]);
      return;

    case 'panels':
      if (arg === 'left') set({ leftCollapsed: !state.leftCollapsed });
      else if (arg === 'right') set({ rightCollapsed: !state.rightCollapsed });
      else if (['show', 'all', 'expand'].includes(arg)) set({ leftCollapsed: false, rightCollapsed: false });
      else if (['hide', 'both', 'collapse'].includes(arg)) set({ leftCollapsed: true, rightCollapsed: true });
      else {
        const collapse = !state.leftCollapsed || !state.rightCollapsed;
        set({ leftCollapsed: collapse, rightCollapsed: collapse });
      }
      terminal.printLines([{
        text: `PANELS: LEFT=${state.leftCollapsed ? 'COLLAPSED' : 'OPEN'} · RIGHT=${state.rightCollapsed ? 'COLLAPSED' : 'OPEN'}`,
        type: 'dim',
      }]);
      return;

    case 'theme':
      if (['green', 'amber', 'cyan', 'light', 'dark'].includes(arg)) {
        set({ theme: arg });
        localStorage.setItem('void-index.theme', arg);
        terminal.printLines([{ text: `DISPLAY: ${arg.toUpperCase()}`, type: 'dim' }]);
      } else terminal.printLines([{ text: 'USAGE: theme green|amber|cyan|light|dark', type: 'warn' }]);
      return;

    case 'reset':
      set({ query: '', tags: [], selectedId: null, adminMode: 'view' });
      scene?.resetCamera();
      terminal.printLines([{ text: 'FILTERS CLEARED · CAMERA RESET', type: 'dim' }]);
      return;

    case 'sync':
      syncCatalog({ refresh: true });
      return;

    case 'sound':
      sound.setEnabled(arg === 'on' ? true : arg === 'off' ? false : !sound.isEnabled());
      terminal.printLines([{ text: `AUDIO: ${sound.isEnabled() ? 'ON' : 'OFF'}`, type: 'dim' }]);
      toast(`Audio ${sound.isEnabled() ? 'on' : 'off'}`);
      return;

    case 'glitch':
      triggerGlitch();
      sound.hover();
      return;

    case 'pulse':
      scene?.triggerPulse();
      sound.hover();
      return;

    case 'reboot':
      replayBoot();
      return;

    case 'whoami':
      terminal.printLines([
        { text: `MODE: ${state.admin ? 'OWNER' : 'PUBLIC'} // VERCEL: ${state.catalogMeta.vercelConnected ? 'CONNECTED' : 'NOT CONNECTED'}`, type: 'ok' },
        { text: `NODES: ${state.apps.length} // STORAGE: ${state.catalogMeta.persistence || 'local'}`, type: 'dim' },
      ]);
      return;

    case 'auth': {
      if (arg === 'logout' || arg === 'off') {
        lockAdmin();
        return;
      }
      if (!arg) {
        terminal.printLines([{ text: 'USAGE: auth <passcode>  (or click [ AUTH ])', type: 'warn' }]);
        return;
      }
      verifyPasscode(arg)
        .then(() => {
          setPasscode(arg);
          set({ admin: true, adminMode: 'view' });
          terminal.printLines([{ text: '[OK] OWNER ACCESS GRANTED', type: 'ok' }]);
          toast('Owner mode unlocked');
        })
        .catch((err) => {
          terminal.printLines([{ text: `AUTH FAILED: ${err.message}`, type: 'err' }]);
        });
      return;
    }

    case 'add': {
      if (!state.admin) {
        terminal.printLines([{ text: 'ERR: OWNER AUTH REQUIRED', type: 'err' }]);
        return;
      }
      const match = arg.match(/^(.+?)\s+(https?:\/\/\S+)$/);
      if (!match) {
        set({ adminMode: 'new' });
        terminal.printLines([{ text: 'USAGE: add <name> <https://url>  — or fill the owner form', type: 'warn' }]);
        return;
      }
      const id = `link-${match[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'node'}`;
      patchEntry(id, {
        name: match[1].trim(),
        url: match[2].trim(),
        manual: true,
        description: '',
        tags: ['link'],
        featured: false,
        hidden: false,
        order: 100,
      }, `CREATED NODE [${id}]`);
      return;
    }

    case 'edit': {
      if (!state.admin) {
        terminal.printLines([{ text: 'ERR: OWNER AUTH REQUIRED', type: 'err' }]);
        return;
      }
      const app = findApp(arg);
      if (!app) {
        terminal.printLines([{ text: `ERR: node '${arg}' not found`, type: 'err' }]);
        return;
      }
      set({ selectedId: app.id, adminMode: 'edit' });
      return;
    }

    case 'hide':
    case 'show': {
      if (!state.admin) {
        terminal.printLines([{ text: 'ERR: OWNER AUTH REQUIRED', type: 'err' }]);
        return;
      }
      const app = findApp(arg);
      if (!app) {
        terminal.printLines([{ text: `ERR: node '${arg}' not found`, type: 'err' }]);
        return;
      }
      patchEntry(app.id, { hidden: verb === 'hide' }, `${verb.toUpperCase()} [${app.id}]`);
      return;
    }

    case 'feature':
    case 'unfeature': {
      if (!state.admin) {
        terminal.printLines([{ text: 'ERR: OWNER AUTH REQUIRED', type: 'err' }]);
        return;
      }
      const app = findApp(arg);
      if (!app) {
        terminal.printLines([{ text: `ERR: node '${arg}' not found`, type: 'err' }]);
        return;
      }
      patchEntry(app.id, { featured: verb === 'feature' }, `${verb.toUpperCase()} [${app.id}]`);
      return;
    }

    case 'clear':
      terminal.clear();
      return;

    default:
      terminal.printLines([{ text: `CMD NOT FOUND: ${verb} — type 'help'`, type: 'err' }]);
  }
}

// Render on state changes
const selectedApp = () => state.apps.find((a) => a.id === state.selectedId) || null;

function updateSceneWidth(stateNow) {
  const expanded = !stateNow.leftCollapsed || !stateNow.rightCollapsed;
  scene?.setAvailableWidth(expanded ? 0.2 : 1.0);
}

function renderAll(stateNow, changed) {
  if (changed.includes('theme')) {
    document.body.dataset.theme = stateNow.theme;
    scene?.setTheme(stateNow.theme);
  }
  if (changed.includes('apps')) {
    scene?.setApps(stateNow.apps);
    scene?.setSelected(stateNow.selectedId);
  }
  if (changed.includes('selectedId')) scene?.setSelected(stateNow.selectedId);
  if (changed.includes('apps') || changed.includes('query') || changed.includes('tags')) {
    scene?.setFilter(filteredApps().map((a) => a.id));
  }

  $('terminal-panel').classList.toggle('collapsed', stateNow.leftCollapsed);
  $('readout-panel').classList.toggle('collapsed', stateNow.rightCollapsed);
  $('collapse-left').innerHTML = stateNow.leftCollapsed ? '[ <span class="blink-glyph">▲</span> ]' : '[ ▼ ]';
  $('collapse-right').innerHTML = stateNow.rightCollapsed ? '[ <span class="blink-glyph">▲</span> ]' : '[ ▼ ]';
  $('collapse-left').title = stateNow.leftCollapsed ? 'Expand terminal (Ctrl+1)' : 'Collapse terminal (Ctrl+1)';
  $('collapse-right').title = stateNow.rightCollapsed ? 'Expand readout (Ctrl+2)' : 'Collapse readout (Ctrl+2)';
  $('btn-panels').classList.toggle('active', stateNow.leftCollapsed && stateNow.rightCollapsed);
  updateSceneWidth(stateNow);

  renderStatus(stateNow.catalogMeta || {}, stateNow);
  const listVisible = stateNow.view === 'list';
  $('list-view').classList.toggle('hidden', !listVisible);
  $('workspace').classList.toggle('hidden', listVisible);
  if (listVisible) {
    hideReticle();
    renderList(filteredApps(), stateNow, listHandlers);
  }
  if (stateNow.admin && stateNow.adminMode !== 'view') {
    renderAdmin(selectedApp(), stateNow, adminHandlers);
  } else {
    renderAdmin(null, stateNow, adminHandlers);
    renderDetail(selectedApp(), stateNow, detailHandlers);
  }
}

const detailHandlers = {
  onLaunch: launch,
  onFocus: (id) => focusNode(id, false),
  onEdit: (id) => set({ selectedId: id, adminMode: 'edit' }),
  onTag: toggleTag,
};

const listHandlers = {
  onLaunch: launch,
  onFocus: (id) => focusNode(id, false),
  onTag: toggleTag,
};

const adminHandlers = {
  onCancel: () => set({ adminMode: 'view' }),
  onLock: lockAdmin,
  onSync: () => syncCatalog({ refresh: true }),
  onEdit: (id) => set({ selectedId: id, adminMode: 'edit' }),
  onDelete: async (id) => {
    try {
      const result = await saveOverrides({ action: 'delete', ids: [id] });
      await applyCatalog(result.catalog);
      set({ adminMode: 'view', selectedId: null });
      terminal.printLines([{ text: `[OK] OVERRIDES RESET FOR [${id}]`, type: 'ok' }]);
      toast(`Reset overrides for ${id}`);
    } catch (err) {
      terminal.printLines([{ text: `ERR: ${err.message}`, type: 'err' }]);
    }
  },
  onSave: async (entry, isNew) => {
    let id = state.selectedId;
    if (isNew) {
      id = `link-${entry.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'node'}`;
    }
    if (!id) return;
    try {
      const result = await saveOverrides({ action: 'patch', entries: { [id]: entry } });
      await applyCatalog(result.catalog);
      set({ selectedId: id, adminMode: 'view' });
      terminal.printLines([{ text: `[OK] SAVED NODE [${id}]`, type: 'ok' }]);
      toast(`Saved ${entry.name}`);
    } catch (err) {
      terminal.printLines([{ text: `ERR: ${err.message}`, type: 'err' }]);
      toast(err.message);
    }
  },
};

// Top bar & global keys
$('collapse-left').addEventListener('click', (event) => {
  event.stopPropagation();
  set({ leftCollapsed: !state.leftCollapsed });
});
$('collapse-right').addEventListener('click', (event) => {
  event.stopPropagation();
  set({ rightCollapsed: !state.rightCollapsed });
});
$('terminal-panel').querySelector('.panel-head').addEventListener('click', () => {
  if (state.leftCollapsed) set({ leftCollapsed: false });
});
$('readout-panel').querySelector('.panel-head').addEventListener('click', () => {
  if (state.rightCollapsed) set({ rightCollapsed: false });
});
$('btn-panels').addEventListener('click', () => {
  const collapse = !state.leftCollapsed || !state.rightCollapsed;
  set({ leftCollapsed: collapse, rightCollapsed: collapse });
});
window.addEventListener('resize', () => updateSceneWidth(state));
$('btn-view').addEventListener('click', () => set({ view: state.view === 'grid' ? 'list' : 'grid' }));
$('btn-theme').addEventListener('click', () => {
  const theme = cycleTheme();
  toast(`Phosphor: ${theme.toUpperCase()}`);
});
$('btn-admin').addEventListener('click', () => {
  if (state.admin) lockAdmin();
  else {
    terminal.focus();
    terminal.printLines([{ text: 'AUTHENTICATION REQUIRED — type `auth <passcode>` then Enter', type: 'warn' }]);
    terminal.printLines([{ text: 'SET ADMIN_PASSCODE IN VERCEL ENV VARS (OR .env.local FOR DEV)', type: 'dim' }]);
  }
});

$('cmd').addEventListener('keydown', () => sound.key());

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.key === '1') {
    event.preventDefault();
    set({ leftCollapsed: !state.leftCollapsed });
  } else if (event.ctrlKey && event.key === '2') {
    event.preventDefault();
    set({ rightCollapsed: !state.rightCollapsed });
  } else if (event.ctrlKey && event.key === '0') {
    event.preventDefault();
    const collapse = !state.leftCollapsed || !state.rightCollapsed;
    set({ leftCollapsed: collapse, rightCollapsed: collapse });
  } else if (event.key === 'Escape') {
    set({ selectedId: null, adminMode: 'view', query: '', tags: [] });
    scene?.resetCamera();
    showHoverTip(null);
    hideReticle();
    if (location.hash) history.replaceState(null, '', location.pathname);
  } else if (!event.ctrlKey && !event.altKey && !event.metaKey
    && /^[1-9]$/.test(event.key)
    && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
    const app = state.apps[Number(event.key) - 1];
    if (app) focusNode(app.id);
  }
});

window.addEventListener('hashchange', () => {
  const match = location.hash.match(/^#app=(.+)$/);
  if (match && state.apps.some((a) => a.id === match[1])) focusNode(match[1]);
});

const cursor = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  cursor.x = event.clientX;
  cursor.y = event.clientY;
});

const startedAt = Date.now();
let frames = 0;
let fps = 0;
let lastFpsAt = performance.now();
function countFrames(now) {
  frames += 1;
  if (now - lastFpsAt >= 1000) {
    fps = Math.round((frames * 1000) / (now - lastFpsAt));
    frames = 0;
    lastFpsAt = now;
  }
  requestAnimationFrame(countFrames);
}
requestAnimationFrame(countFrames);

setInterval(() => {
  const secs = Math.floor((Date.now() - startedAt) / 1000);
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const filter = state.query || (state.tags.length ? state.tags.map((t) => `#${t}`).join(',') : 'ALL');
  updateTelemetry(`UPTIME ${hh}:${mm}:${ss} // ${fps} FPS // FILTER: ${filter.toUpperCase()} // CUR ${cursor.x},${cursor.y}`);
}, 1000);

subscribe(renderAll);

// Initialize
document.body.dataset.theme = state.theme;
scene?.setTheme(state.theme);
renderAll(state, ['theme', 'apps', 'query', 'tags', 'selectedId']);
initDataRain();
$('shell').classList.add('power-on');
await boot();
setTimeout(() => $('shell').classList.remove('power-on'), 600);
await syncCatalog({ quiet: true });
printIntro(terminal, state.catalogMeta);
const deepLink = location.hash.match(/^#app=(.+)$/);
if (deepLink && state.apps.some((a) => a.id === deepLink[1])) focusNode(deepLink[1]);
terminal.focus();

// Silent background refresh every 5 minutes to pick up new Vercel deployments
setInterval(() => {
  if (!state.admin || state.adminMode === 'view') syncCatalog({ quiet: true });
}, 5 * 60 * 1000);
