import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

function loadLocalEnv() {
  for (const file of ['.env.local', '.env']) {
    let raw;
    try {
      raw = readFileSync(new URL(file, import.meta.url), 'utf8');
    } catch {
      continue;
    }
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq < 1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}

loadLocalEnv();

export default defineConfig({
  plugins: [
    {
      name: 'void-index-dev-api',
      async configureServer(server) {
        const { default: catalogHandler } = await import('./api/catalog.js');
        server.middlewares.use('/api/catalog', (req, res) => {
          catalogHandler(req, res);
        });
      },
    },
  ],
  server: {
    host: '0.0.0.0',
  },
  build: {
    target: 'es2022',
  },
});
