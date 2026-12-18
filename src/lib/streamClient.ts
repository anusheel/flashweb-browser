import type { EngineKind, StreamPageOptions } from './types';

export async function streamFlashPage(options: StreamPageOptions): Promise<{
  rawHtml: string;
  tokens: number;
  elapsedMs: number;
  tps: number;
  ttftMs: number;
  engine: EngineKind;
}> {
  const startedAt = performance.now();

  const res = await fetch('/api/browse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: options.url,
      clickedLabel: options.clickedLabel || undefined,
      fromUrl: options.fromUrl || undefined,
      historyTitles: options.historyTitles || undefined,
    }),
    signal: options.signal,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: string };
      if (errJson.error) message = errJson.error;
    } catch {
      // Ignore parse error
    }
    throw new Error(message);
  }

  if (!res.body) {
    throw new Error('Missing SSE response stream.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let engine: EngineKind = 'live-llm';
  let ttftMs = 0;
  let finalTokens = 0;
  let finalElapsedMs = 0;
  let finalTps = 0;
  let sawDone = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIndex = buffer.indexOf('\n');
    while (newlineIndex !== -1) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      newlineIndex = buffer.indexOf('\n');

      if (!line.startsWith('data:')) continue;
      const dataStr = line.slice(5).trim();
      if (!dataStr) continue;

      try {
        const event = JSON.parse(dataStr) as {
          type?: string;
          ttftMs?: number;
          engine?: EngineKind;
          delta?: string;
          tokens?: number;
          elapsedMs?: number;
          tps?: number;
        };

        if (event.type === 'meta') {
          ttftMs =
            typeof event.ttftMs === 'number'
              ? Math.max(1, Math.round(event.ttftMs))
              : Math.max(1, Math.round(performance.now() - startedAt));
          engine = event.engine === 'edge-fallback' ? 'edge-fallback' : 'live-llm';
          options.onMeta?.({ ttftMs, engine });
        } else if (event.type === 'chunk' && typeof event.delta === 'string') {
          accumulated += event.delta;
          const elapsed = Math.max(1, performance.now() - startedAt);
          const estTokens = Math.max(1, Math.round(accumulated.length / 3.8));
          const liveTps = Number(((estTokens / elapsed) * 1000).toFixed(1));
          options.onChunk?.(event.delta, accumulated, estTokens, liveTps);
        } else if (event.type === 'done') {
          sawDone = true;
          engine = event.engine === 'edge-fallback' ? 'edge-fallback' : engine;
          finalElapsedMs =
            typeof event.elapsedMs === 'number'
              ? Math.max(1, Math.round(event.elapsedMs))
              : Math.max(1, Math.round(performance.now() - startedAt));
          finalTokens =
            typeof event.tokens === 'number' && event.tokens > 0
              ? Math.round(event.tokens)
              : Math.max(1, Math.round(accumulated.length / 3.8));
          finalTps =
            typeof event.tps === 'number' && event.tps > 0
              ? Number(event.tps.toFixed(1))
              : Number(((finalTokens / finalElapsedMs) * 1000).toFixed(1));
        }
      } catch {
        // Ignore malformed SSE line
      }
    }
  }

  if (!sawDone) {
    finalElapsedMs = Math.max(1, Math.round(performance.now() - startedAt));
    finalTokens = Math.max(1, Math.round(accumulated.length / 3.8));
    finalTps = Number(((finalTokens / finalElapsedMs) * 1000).toFixed(1));
  }
  if (!ttftMs) {
    ttftMs = Math.min(finalElapsedMs, 95);
  }

  const summary = {
    rawHtml: accumulated,
    tokens: finalTokens,
    elapsedMs: finalElapsedMs,
    tps: finalTps,
    ttftMs,
    engine,
  };
  options.onDone?.(summary);
  return summary;
}
