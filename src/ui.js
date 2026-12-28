const $ = (id) => document.getElementById(id);

let toastTimer = null;
let idleTimer = null;

function buildRadarFrames() {
  const W = 27;
  const H = 11;
  const cx = 13;
  const cy = 5;
  const blips = [[0.7, 3.4], [2.6, 4.2], [4.7, 2.6]];
  const wave = '~·-^~·-^~·-^~·-^~·-^~·-^';
  const frames = [];
  for (let step = 0; step < 16; step += 1) {
    const angle = (step / 16) * Math.PI * 2;
    const grid = Array.from({ length: H }, () => Array(W).fill(' '));
    for (let a = 0; a < 72; a += 1) {
      const t = (a / 72) * Math.PI * 2;
      grid[Math.round(cy + Math.sin(t) * 5)][Math.round(cx + Math.cos(t) * 11)] = '·';
    }
    for (let r = 1; r <= 5; r += 1) {
      const x = Math.round(cx + Math.cos(angle) * r * 2.2);
      const y = Math.round(cy + Math.sin(angle) * r);
      grid[y][x] = r === 5 ? '*' : (r % 2 ? ':' : '·');
    }
    for (const [ba, dist] of blips) {
      const bx = Math.round(cx + Math.cos(ba) * dist * 2.2);
      const by = Math.round(cy + Math.sin(ba) * dist);
      const diff = Math.abs(((angle - ba + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      grid[by][bx] = diff < 0.42 ? '@' : 'o';
    }
    grid[cy][cx] = '◈';
    const shifted = wave.slice(step % wave.length) + wave.slice(0, step % wave.length);
    frames.push(`${grid.map((row) => row.join('')).join('\n')}\n   ${shifted.slice(0, 23)}`);
  }
  return frames;
}

const RADAR_FRAMES = buildRadarFrames();

function stopIdleAnimation() {
  if (idleTimer) clearInterval(idleTimer);
  idleTimer = null;
}

function startIdleAnimation(target) {
  stopIdleAnimation();
  let frame = 0;
  target.textContent = RADAR_FRAMES[0];
  idleTimer = setInterval(() => {
    frame = (frame + 1) % RADAR_FRAMES.length;
    target.textContent = RADAR_FRAMES[frame];
  }, 110);
}

export function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

export function showHoverTip(app, x, y, screenPos) {
  const el = $('hover-tip');
  if (!app) {
    el.classList.add('hidden');
    return;
  }
  el.innerHTML = '';
  const name = document.createElement('strong');
  name.textContent = `> ${app.name}`;
  const meta = document.createElement('small');
  meta.textContent = app.url.replace(/^https?:\/\//, '');
  el.append(name, meta);
  const leftEdge = $('terminal-panel').classList.contains('collapsed')
    ? 52 : $('terminal-panel').getBoundingClientRect().right + 10;
  const rightEdge = $('readout-panel').classList.contains('collapsed')
    ? window.innerWidth - 52 : $('readout-panel').getBoundingClientRect().left - 10;
  const tipWidth = 290;
  let px = screenPos ? screenPos.x + 62 : x;
  if (screenPos && px + tipWidth > rightEdge) px = screenPos.x - 62 - tipWidth;
  px = Math.max(leftEdge, Math.min(px, Math.max(leftEdge, rightEdge - tipWidth)));
  const py = screenPos ? screenPos.y - 62 : y;
  el.style.left = `${px}px`;
  el.style.top = `${Math.max(24, Math.min(py, window.innerHeight - 24))}px`;
  el.classList.remove('hidden');
}

export function showReticle(id, screenPos, app) {
  const el = $('reticle');
  if (!id || !screenPos || !app) {
    el.classList.add('hidden');
    return;
  }
  el.style.left = `${screenPos.x}px`;
  el.style.top = `${screenPos.y}px`;
  const rightEdge = $('readout-panel').classList.contains('collapsed')
    ? window.innerWidth - 20 : $('readout-panel').getBoundingClientRect().left - 10;
  el.classList.toggle('flip', screenPos.x + 118 + 200 > rightEdge);
  const telemetry = $('reticle-telemetry');
  telemetry.innerHTML = '';
  const line1 = document.createElement('div');
  const b = document.createElement('b');
  b.textContent = id.toUpperCase();
  line1.append(document.createTextNode('NODE '), b, document.createTextNode(' // LIVE'));
  const line2 = document.createElement('div');
  line2.textContent = `X:${Math.round(screenPos.x)} Y:${Math.round(screenPos.y)} // ${(app.tags || []).slice(0, 2).join('.').toUpperCase() || 'WEB'}`;
  telemetry.append(line1, line2);
  el.classList.remove('hidden');
}

export function hideReticle() {
  $('reticle').classList.add('hidden');
}

export function triggerLaunchFlash() {
  const el = $('launch-flash');
  el.classList.remove('active');
  void el.offsetWidth;
  el.classList.add('active');
}

const RAIN_GLYPHS = '01ABCDEF<>[]{}#$%&*+-/:;~';
export function initDataRain() {
  const container = $('data-rain');
  if (!container || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const columns = [];
  const count = 14;
  for (let i = 0; i < count; i += 1) {
    const span = document.createElement('span');
    const lines = Array.from({ length: 14 }, () =>
      Array.from({ length: 3 }, () => RAIN_GLYPHS[Math.floor(Math.random() * RAIN_GLYPHS.length)]).join(''));
    span.textContent = lines.join('\n');
    container.appendChild(span);
    columns.push({ span, lines });
  }
  setInterval(() => {
    for (const col of columns) {
      col.lines.pop();
      const next = Array.from({ length: 3 }, () =>
        RAIN_GLYPHS[Math.floor(Math.random() * RAIN_GLYPHS.length)]).join('');
      col.lines.unshift(next);
      col.span.textContent = col.lines.join('\n');
    }
  }, 240);
}

export function triggerGlitch() {
  document.body.classList.add('glitch-active');
  setTimeout(() => document.body.classList.remove('glitch-active'), 350);
}

export function replayBoot() {
  let overlay = $('boot');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'boot';
    overlay.id = 'boot';
    overlay.setAttribute('role', 'status');
    overlay.innerHTML = '<div class="boot-inner"><pre class="boot-logo"></pre><div class="boot-lines"></div></div>';
    document.body.appendChild(overlay);
  }
  overlay.classList.remove('done');
  const logo = overlay.querySelector('.boot-logo');
  if (!logo.textContent) {
    logo.textContent = [
      '  __     ___   ___  __  __  ___  ___     ___  ___ ',
      '  \\ \\   / / \\ |_ _| \\ \\/ / |_ _|/ _ \\   |_ _|/ _ \\',
      '   \\ \\ / / _ \\ | |   \\  /   | | | | | |   | | | | | |',
      '    \\ V / ___ \\| |   /  \\   | | | |_| |   | | | |_| |',
      '     \\_/_/   \\_\\___/_/\\_\\ |___|\\___/   |___|\\___/',
    ].join('\n');
  }
  const lines = overlay.querySelector('.boot-lines');
  lines.innerHTML = '';
  const entries = [
    'VOID BIOS v1.0.4 .............................. OK',
    'MOUNTING /dev/vercel .......................... OK',
    'INITIALIZING PHOSPHOR DISPLAY ................. OK',
    'SPINNING UP WIREFRAME VOID .................... OK',
    'INDEXING DEPLOYMENT NODES ..................... OK',
  ];
  let i = 0;
  const step = () => {
    if (i >= entries.length) {
      setTimeout(() => overlay.classList.add('done'), 220);
      return;
    }
    const div = document.createElement('div');
    div.className = 'boot-line-ok';
    div.textContent = entries[i];
    lines.appendChild(div);
    i += 1;
    setTimeout(step, 110);
  };
  step();
}

export function updateTelemetry(text) {
  const el = $('footer-telemetry');
  if (el) el.textContent = text;
}

export function renderStatus(catalog, state) {
  const count = state.apps.length;
  $('status-count').textContent = `${String(count).padStart(2, '0')} NODES`;
  const dot = $('status-dot');
  const text = $('status-text');
  if (catalog.syncError) {
    dot.classList.add('warn');
    text.textContent = 'VERCEL SYNC DEGRADED // LOCAL CATALOG';
  } else if (catalog.vercelConnected) {
    dot.classList.remove('warn');
    text.textContent = 'VERCEL LINK ONLINE';
  } else {
    dot.classList.add('warn');
    text.textContent = 'LOCAL PREVIEW // NO VERCEL TOKEN';
  }
  $('mode-badge').textContent = state.admin ? 'OWNER' : 'PUBLIC';
  $('mode-badge').classList.toggle('admin', state.admin);
  $('btn-admin').textContent = state.admin ? '[ LOGOUT ]' : '[ AUTH ]';
  $('btn-view').textContent = state.view === 'grid' ? '[ GRID ]' : '[ LIST ]';
  $('btn-view').classList.toggle('active', state.view === 'list');
  $('btn-theme').textContent = `[ ${state.theme.toUpperCase()} ]`;
  $('prompt-prefix').textContent = state.admin ? 'root@void:~#' : 'void:~$';
  $('footer-left').textContent = state.webgl
    ? `SYS.OK // WEBGL ONLINE // ${catalog.persistence === 'blob' ? 'BLOB SYNC' : 'LOCAL STORE'}`
    : 'SYS.OK // TEXT MODE // WEBGL UNAVAILABLE';
}

export function renderDetail(app, state, handlers) {
  const el = $('detail');
  el.innerHTML = '';
  stopIdleAnimation();
  $('right-title').textContent = app ? '┌─ NODE READOUT' : '┌─ SYSTEM // SCANNING';
  $('right-meta').textContent = app ? app.source.toUpperCase() : 'LIVE';

  if (!app) {
    const empty = document.createElement('div');
    empty.className = 'detail-empty';
    const pre = document.createElement('pre');
    pre.className = 'ascii-frame ascii-live';
    empty.appendChild(pre);
    const p = document.createElement('div');
    p.textContent = '> SCANNING VOID ... SELECT A NODE OR TYPE `ls`';
    const p2 = document.createElement('div');
    p2.textContent = 'DRAG: ORBIT · SCROLL: ZOOM · CLICK: FOCUS · `help`: COMMANDS';
    empty.append(p, p2);
    el.appendChild(empty);
    startIdleAnimation(pre);
    return;
  }

  const title = document.createElement('h2');
  title.className = 'detail-name';
  title.textContent = app.name;
  el.appendChild(title);

  const id = document.createElement('div');
  id.className = 'detail-id';
  id.textContent = `ID: ${app.id}${app.featured ? '  ★ FEATURED' : ''}`;
  el.appendChild(id);

  if (app.description) {
    const desc = document.createElement('p');
    desc.className = 'detail-desc';
    desc.textContent = app.description;
    el.appendChild(desc);
  }

  const url = document.createElement('a');
  url.className = 'detail-url';
  url.href = app.url;
  url.target = '_blank';
  url.rel = 'noopener noreferrer';
  url.textContent = `↗ ${app.url.replace(/^https?:\/\//, '')}`;
  el.appendChild(url);

  const tags = document.createElement('div');
  tags.className = 'tag-row';
  for (const tag of app.tags || []) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'tag';
    chip.textContent = `#${tag}`;
    chip.addEventListener('click', () => handlers.onTag(tag));
    tags.appendChild(chip);
  }
  el.appendChild(tags);

  const actions = document.createElement('div');
  actions.className = 'detail-actions';
  const launch = document.createElement('button');
  launch.type = 'button';
  launch.className = 'btn primary';
  launch.textContent = 'LAUNCH ↗';
  launch.addEventListener('click', () => handlers.onLaunch(app.id));
  actions.appendChild(launch);

  const focus = document.createElement('button');
  focus.type = 'button';
  focus.className = 'btn';
  focus.textContent = 'FOCUS';
  focus.addEventListener('click', () => handlers.onFocus(app.id));
  actions.appendChild(focus);

  if (state.admin) {
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'btn';
    edit.textContent = 'EDIT';
    edit.addEventListener('click', () => handlers.onEdit(app.id));
    actions.appendChild(edit);
  }
  el.appendChild(actions);

  const meta = document.createElement('div');
  meta.className = 'detail-meta';
  const rows = [
    ['FRAMEWORK', app.framework || '—'],
    ['SOURCE', app.source.toUpperCase()],
    ['UPDATED', app.updatedAt ? new Date(app.updatedAt).toISOString().slice(0, 10) : '—'],
    ['VISIBILITY', app.hidden ? 'HIDDEN' : 'PUBLIC'],
  ];
  for (const [label, value] of rows) {
    const row = document.createElement('div');
    const a = document.createElement('span');
    a.textContent = label;
    const b = document.createElement('span');
    b.textContent = value;
    row.append(a, b);
    meta.appendChild(row);
  }
  el.appendChild(meta);
}

function field(label, name, value, type = 'text') {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const lbl = document.createElement('label');
  lbl.textContent = label;
  lbl.htmlFor = `admin-${name}`;
  const input = document.createElement('input');
  input.id = `admin-${name}`;
  input.name = name;
  input.type = type;
  input.value = value ?? '';
  wrap.append(lbl, input);
  return { wrap, input };
}

export function renderAdmin(app, state, handlers) {
  const el = $('admin-body');
  el.innerHTML = '';
  if (!state.admin) {
    el.classList.add('hidden');
    $('detail').classList.remove('hidden');
    return;
  }
  $('detail').classList.add('hidden');
  el.classList.remove('hidden');

  const isNew = state.adminMode === 'new';
  const head = document.createElement('div');
  head.className = 'admin-head';
  const label = document.createElement('span');
  label.textContent = isNew ? '┌─ OWNER // NEW NODE' : `┌─ OWNER // EDIT ${app ? app.id.toUpperCase() : 'NODE'}`;
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn';
  cancel.textContent = 'CLOSE';
  cancel.addEventListener('click', () => handlers.onCancel());
  head.append(label, cancel);
  el.appendChild(head);

  const form = document.createElement('form');
  form.id = 'admin-form';

  const name = field('Display name', 'name', app?.name || '');
  form.appendChild(name.wrap);

  const url = field('Target URL (https)', 'url', app?.url || '', 'url');
  form.appendChild(url.wrap);

  const descWrap = document.createElement('div');
  descWrap.className = 'field';
  const descLabel = document.createElement('label');
  descLabel.htmlFor = 'admin-description';
  descLabel.textContent = 'Description';
  const desc = document.createElement('textarea');
  desc.id = 'admin-description';
  desc.name = 'description';
  desc.value = app?.description || '';
  descWrap.append(descLabel, desc);
  form.appendChild(descWrap);

  const tags = field('Tags (comma separated)', 'tags', (app?.tags || []).join(', '));
  form.appendChild(tags.wrap);

  const row = document.createElement('div');
  row.className = 'field-row';
  const accent = field('Accent hex', 'accent', app?.accent || '#33ff88');
  accent.input.type = 'color';
  const order = field('Order', 'order', String(app?.order ?? 100), 'number');
  row.append(accent.wrap, order.wrap);
  form.appendChild(row);

  const checks = document.createElement('div');
  checks.className = 'check-row';
  const checkDefs = [
    ['featured', 'Featured', Boolean(app?.featured)],
    ['hidden', 'Hidden', Boolean(app?.hidden)],
    ['manual', 'Manual link', isNew || Boolean(app?.manual)],
  ];
  const checkInputs = {};
  for (const [key, text, value] of checkDefs) {
    const lbl = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = key;
    input.checked = value;
    checkInputs[key] = input;
    lbl.append(input, document.createTextNode(text));
    checks.appendChild(lbl);
  }
  form.appendChild(checks);

  const actions = document.createElement('div');
  actions.className = 'admin-actions';
  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'btn primary';
  save.textContent = isNew ? 'CREATE NODE' : 'SAVE CHANGES';
  actions.appendChild(save);

  if (!isNew && app) {
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'btn danger';
    reset.textContent = 'RESET OVERRIDES';
    reset.addEventListener('click', () => handlers.onDelete(app.id));
    actions.appendChild(reset);
  }
  const sync = document.createElement('button');
  sync.type = 'button';
  sync.className = 'btn';
  sync.textContent = 'SYNC VERCEL';
  sync.addEventListener('click', () => handlers.onSync());
  actions.appendChild(sync);

  const lock = document.createElement('button');
  lock.type = 'button';
  lock.className = 'btn';
  lock.textContent = 'LOCK';
  lock.addEventListener('click', () => handlers.onLock());
  actions.appendChild(lock);
  form.appendChild(actions);

  const note = document.createElement('div');
  note.className = 'admin-note';
  note.textContent = isNew
    ? 'Manual nodes persist in Vercel Blob and appear alongside auto-synced Vercel projects.'
    : 'Overrides are merged on top of live Vercel deployments. Hidden nodes are removed from the public index.';
  form.appendChild(note);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const entry = {
      name: name.input.value.trim() || app?.name || 'Untitled',
      url: url.input.value.trim(),
      description: desc.value.trim(),
      tags: tags.input.value.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
      accent: accent.input.value,
      order: Number(order.input.value) || 100,
      featured: checkInputs.featured.checked,
      hidden: checkInputs.hidden.checked,
      manual: checkInputs.manual.checked,
    };
    handlers.onSave(entry, isNew);
  });

  el.appendChild(form);
}

export function renderList(apps, state, handlers) {
  $('list-count').textContent = String(apps.length).padStart(2, '0');
  const filters = $('list-filters');
  filters.innerHTML = '';
  const allTags = [...new Set(state.apps.flatMap((a) => a.tags || []))].sort().slice(0, 14);
  for (const tag of allTags) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `suggestion${state.tags.includes(tag) ? ' active' : ''}`;
    btn.textContent = `#${tag}`;
    if (state.tags.includes(tag)) btn.style.color = 'var(--phosphor-bright)';
    btn.addEventListener('click', () => handlers.onTag(tag));
    filters.appendChild(btn);
  }

  const body = $('list-body');
  body.innerHTML = '';
  if (!apps.length) {
    const empty = document.createElement('div');
    empty.className = 'panel-head';
    empty.textContent = 'NO NODES MATCH CURRENT FILTER';
    body.appendChild(empty);
    return;
  }

  apps.forEach((app, index) => {
    const row = document.createElement('div');
    row.className = `list-row${app.id === state.selectedId ? ' selected' : ''}`;
    row.tabIndex = 0;

    const idx = document.createElement('span');
    idx.className = 'idx';
    idx.textContent = String(index + 1).padStart(2, '0');

    const name = document.createElement('span');
    name.className = 'name';
    const mark = document.createElement('span');
    mark.className = 'node-mark';
    mark.style.background = app.accent || 'var(--phosphor)';
    mark.style.boxShadow = `0 0 7px ${app.accent || 'var(--phosphor)'}`;
    name.append(mark, document.createTextNode(app.name));

    const desc = document.createElement('span');
    desc.className = 'desc';
    desc.textContent = app.description || '—';

    const tags = document.createElement('span');
    tags.className = 'tags';
    tags.textContent = (app.tags || []).map((t) => `#${t}`).join(' ');

    const launch = document.createElement('button');
    launch.type = 'button';
    launch.className = 'launch btn';
    launch.textContent = 'LAUNCH ↗';
    launch.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onLaunch(app.id);
    });

    row.append(idx, name, desc, tags, launch);
    row.addEventListener('click', () => handlers.onFocus(app.id));
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') handlers.onLaunch(app.id);
    });
    body.appendChild(row);
  });
}

export function printIntro(terminal, catalog) {
  terminal.printLines([
    { text: `VOID://INDEX  v1.0  //  ${catalog.apps.length} DEPLOYED NODES ONLINE`, type: 'ok' },
    { text: catalog.vercelConnected ? '[OK] VERCEL API LINK ESTABLISHED' : '[!] VERCEL TOKEN NOT SET — SHOWING LOCAL PREVIEW CATALOG', type: catalog.vercelConnected ? 'dim' : 'warn' },
    { text: 'TYPE `help` FOR COMMANDS · CLICK A WIREFRAME NODE TO FOCUS · DOUBLE-CLICK TO LAUNCH', type: 'dim' },
  ]);
}
