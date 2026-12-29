const COMMANDS = [
  'help', 'ls', 'search', 'filter', 'open', 'focus', 'view', 'theme',
  'reset', 'sync', 'auth', 'add', 'edit', 'hide', 'show', 'feature',
  'unfeature', 'whoami', 'clear',
];

export function createTerminal({ form, input, logEl, suggestionsEl, prefixEl, runCommand, getApps }) {
  const history = [];
  let historyIndex = -1;

  function print(text, type = 'out') {
    const line = document.createElement('div');
    line.className = `log-line log-${type}`;
    line.textContent = text;
    logEl.appendChild(line);
    while (logEl.children.length > 160) logEl.removeChild(logEl.firstChild);
    logEl.scrollTop = logEl.scrollHeight;
    return line;
  }

  function printCommand(command) {
    const line = document.createElement('div');
    line.className = 'log-line log-cmd';
    const prefix = document.createElement('span');
    prefix.className = 'prompt-prefix';
    prefix.textContent = prefixEl.textContent;
    line.appendChild(prefix);
    line.appendChild(document.createTextNode(command));
    logEl.appendChild(line);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function printLines(lines) {
    for (const entry of lines) {
      if (typeof entry === 'string') print(entry, 'out');
      else print(entry.text, entry.type || 'out');
    }
  }

  function clear() {
    logEl.innerHTML = '';
  }

  function focus() {
    input.focus();
  }

  function currentSuggestions(value) {
    const parts = value.trim().split(/\s+/);
    if (parts.length <= 1) {
      const q = (parts[0] || '').toLowerCase();
      return COMMANDS.filter((c) => c.startsWith(q)).map((c) => ({ text: c, insert: `${c} `, submit: false }));
    }
    const verb = parts[0].toLowerCase();
    if (['open', 'focus', 'edit', 'hide', 'show', 'feature', 'unfeature'].includes(verb)) {
      const q = parts.slice(1).join(' ').toLowerCase();
      return getApps()
        .filter((app) => `${app.id} ${app.name}`.toLowerCase().includes(q))
        .slice(0, 7)
        .map((app) => ({ text: app.id, insert: `${verb} ${app.id}`, submit: verb === 'open' || verb === 'focus' }));
    }
    if (verb === 'theme') {
      return ['green', 'amber', 'cyan', 'light', 'dark'].map((t) => ({ text: t, insert: `theme ${t}`, submit: true }));
    }
    if (verb === 'view') {
      return ['grid', 'list'].map((t) => ({ text: t, insert: `view ${t}`, submit: true }));
    }
    if (verb === 'filter') {
      const tags = [...new Set(getApps().flatMap((a) => a.tags || []))].sort();
      const q = parts.slice(1).join(' ').toLowerCase();
      return tags.filter((t) => t.includes(q)).slice(0, 8)
        .map((t) => ({ text: t, insert: `filter ${t}`, submit: true }));
    }
    return [];
  }

  function renderSuggestions() {
    const value = input.value;
    suggestionsEl.innerHTML = '';
    if (!value.trim()) return;
    for (const item of currentSuggestions(value).slice(0, 8)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'suggestion';
      btn.textContent = item.text;
      btn.addEventListener('click', () => {
        input.value = item.insert;
        focus();
        if (item.submit) form.requestSubmit();
        else renderSuggestions();
      });
      suggestionsEl.appendChild(btn);
    }
  }

  input.addEventListener('input', renderSuggestions);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (historyIndex < history.length - 1) {
        historyIndex += 1;
        input.value = history[history.length - 1 - historyIndex];
        renderSuggestions();
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (historyIndex > 0) {
        historyIndex -= 1;
        input.value = history[history.length - 1 - historyIndex];
      } else {
        historyIndex = -1;
        input.value = '';
      }
      renderSuggestions();
    } else if (event.key === 'Tab') {
      const first = currentSuggestions(input.value)[0];
      if (first) {
        event.preventDefault();
        input.value = first.insert;
        renderSuggestions();
      }
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = input.value.trim();
    input.value = '';
    renderSuggestions();
    if (!raw) return;
    history.push(raw);
    historyIndex = -1;
    printCommand(raw);
    runCommand(raw);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement !== input && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      event.preventDefault();
      focus();
    }
  });

  return { print, printLines, clear, focus };
}
