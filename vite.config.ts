import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildFallbackPage, normalizeFlashUrl } from './src/lib/flashwebCore.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function localBrowseApiPlugin(): Plugin {
  return {
    name: 'local-browse-api',
    configureServer(server) {
      server.middlewares.use('/api/browse', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', async () => {
          const startedAt = Date.now();
          try {
            const parsed = JSON.parse(body || '{}') as Record<string, unknown>;
            const rawUrl = typeof parsed.url === 'string' ? parsed.url.trim() : '';
            const normalized = normalizeFlashUrl(rawUrl);
            if (!normalized) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'A non-empty URL is required.' }));
              return;
            }
            const clickedLabel =
              typeof parsed.clickedLabel === 'string' ? parsed.clickedLabel.trim() : '';
            const fromUrl = typeof parsed.fromUrl === 'string' ? parsed.fromUrl.trim() : '';
            const html = buildFallbackPage(normalized, clickedLabel, fromUrl);

            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-transform');
            res.setHeader('Connection', 'keep-alive');

            const ttftMs = Math.max(14, Date.now() - startedAt);
            res.write(
              `data: ${JSON.stringify({ type: 'meta', ttftMs, engine: 'edge-fallback' })}\n\n`
            );

            const chunkSize = 180;
            for (let i = 0; i < html.length; i += chunkSize) {
              const delta = html.slice(i, i + chunkSize);
              res.write(`data: ${JSON.stringify({ type: 'chunk', delta })}\n\n`);
              await new Promise((r) => setTimeout(r, 12));
            }
            const tokens = Math.max(96, Math.round(html.length / 3.8));
            const elapsedMs = Math.max(50, Date.now() - startedAt);
            const tps = Number(((tokens / elapsedMs) * 1000).toFixed(1));
            res.write(
              `data: ${JSON.stringify({
                type: 'done',
                tokens,
                elapsedMs,
                tps,
                engine: 'edge-fallback',
              })}\n\n`
            );
            res.end();
          } catch {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localBrowseApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
