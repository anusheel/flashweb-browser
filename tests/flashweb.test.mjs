import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BOOKMARK_PORTALS,
  CLOUD_BASELINE_TPS,
  CLOUD_BASELINE_TTFT_MS,
  computeCloudRaceProgress,
  computeSpeedup,
  extractPageTitle,
  injectFlashWebBridge,
  normalizeFlashUrl,
  resolveFlashLink,
} from '../src/lib/flashwebCore.mjs';
import browseHandler, { isAllowedOrigin, resetRateLimiterForTests } from '../api/browse.ts';

test('normalizeFlashUrl normalizes hosts, paths, spaces, schemes, and length cap', () => {
  assert.equal(normalizeFlashUrl('mars-dex.app'), 'flash://mars-dex.app');
  assert.equal(normalizeFlashUrl('flash://mars-dex.app/'), 'flash://mars-dex.app');
  assert.equal(
    normalizeFlashUrl('https://Mars-DEX.app/order/HE3/'),
    'flash://mars-dex.app/order/HE3'
  );
  assert.equal(
    normalizeFlashUrl('quantum coffee shop'),
    'flash://quantum-coffee-shop.app'
  );
  assert.equal(normalizeFlashUrl('   '), '');
  const huge = `mars-dex.app/${'a'.repeat(300)}`;
  assert.ok(normalizeFlashUrl(huge).length <= 200);
});

test('resolveFlashLink resolves root-relative, relative, and cross-host links while ignoring anchors', () => {
  const base = 'flash://mars-dex.app/markets/spot';
  assert.equal(resolveFlashLink('/order/HE3', base), 'flash://mars-dex.app/order/HE3');
  assert.equal(resolveFlashLink('depth', base), 'flash://mars-dex.app/markets/depth');
  assert.equal(resolveFlashLink('../yield/bonds', base), 'flash://mars-dex.app/yield/bonds');
  assert.equal(
    resolveFlashLink('flash://1998-bloomberg.os/equity/SUNW', base),
    'flash://1998-bloomberg.os/equity/SUNW'
  );
  assert.equal(
    resolveFlashLink('https://apollo-flight-deck.sim/rcs', base),
    'flash://apollo-flight-deck.sim/rcs'
  );
  assert.equal(resolveFlashLink('#section-1', base), null);
  assert.equal(resolveFlashLink('javascript:void(0)', base), null);
  assert.equal(resolveFlashLink('mailto:ops@mars.app', base), null);
});

test('injectFlashWebBridge strips fences & external CDNs, repairs unclosed tags, and injects FLASHWEB_NAV bridge', () => {
  const broken = [
    '```html',
    '<!DOCTYPE html><html><head>',
    '<script src="https://cdn.example.com/lib.js"></script>',
    '<link rel="stylesheet" href="https://fonts.example.com/inter.css">',
    '<style>body{background:#09090b;color:#fff}',
    '</head><body><main><h1>Mars Exchange</h1><a href="/order/HE3">Trade HE3</a><script>const x=1;',
    '```',
  ].join('\n');

  const bridged = injectFlashWebBridge(broken, 'flash://mars-dex.app');
  assert.ok(!bridged.includes('```'));
  assert.ok(!bridged.includes('cdn.example.com'));
  assert.ok(!bridged.includes('fonts.example.com'));
  assert.ok(bridged.includes('</style>'));
  assert.ok(bridged.includes('</script>'));
  assert.ok(bridged.includes('data-flashweb-bridge'));
  assert.ok(bridged.includes('FLASHWEB_NAV'));
  assert.ok(bridged.endsWith('</body></html>'));
  assert.equal(extractPageTitle(bridged, 'flash://mars-dex.app'), 'Mars Exchange');
  assert.equal(BOOKMARK_PORTALS.length, 5);
});

test('computeCloudRaceProgress and computeSpeedup accurately pace 60 tok/s cloud baseline', () => {
  const totalTokens = 540;
  const duringTtft = computeCloudRaceProgress(200, totalTokens, CLOUD_BASELINE_TPS, CLOUD_BASELINE_TTFT_MS);
  assert.equal(duringTtft.status, 'ttft');
  assert.equal(duringTtft.revealedTokens, 0);
  assert.equal(duringTtft.done, false);
  assert.equal(duringTtft.totalCloudMs, 9450);

  const midStream = computeCloudRaceProgress(4450, totalTokens, CLOUD_BASELINE_TPS, CLOUD_BASELINE_TTFT_MS);
  assert.equal(midStream.status, 'streaming');
  assert.equal(midStream.revealedTokens, 240);
  assert.equal(midStream.done, false);

  const finished = computeCloudRaceProgress(10000, totalTokens, CLOUD_BASELINE_TPS, CLOUD_BASELINE_TTFT_MS);
  assert.equal(finished.status, 'done');
  assert.equal(finished.revealedTokens, 540);
  assert.equal(finished.progress, 1);
  assert.equal(finished.remainingMs, 0);

  assert.equal(computeSpeedup(1200, finished.totalCloudMs), 7.9);
});

test('/api/browse rejects non-POST methods with HTTP 405', async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = '0';
  try {
    const res = await browseHandler(new Request('http://localhost/api/browse', { method: 'GET' }));
    assert.equal(res.status, 405);
    const data = await res.json();
    assert.match(data.error, /Method not allowed/i);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

test('/api/browse enforces strict HTTP 403 Forbidden Origin under VERCEL=1', async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = '1';
  try {
    const noOriginReq = new Request('https://flashweb-browser.vercel.app/api/browse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'mars-stock-exchange.app' }),
    });
    assert.equal(isAllowedOrigin(noOriginReq), false);
    const noOriginRes = await browseHandler(noOriginReq);
    assert.equal(noOriginRes.status, 403);
    const body = await noOriginRes.json();
    assert.equal(body.error, 'Forbidden origin.');

    const evilOriginReq = new Request('https://flashweb-browser.vercel.app/api/browse', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ url: 'mars-stock-exchange.app' }),
    });
    assert.equal(isAllowedOrigin(evilOriginReq), false);
    const evilRes = await browseHandler(evilOriginReq);
    assert.equal(evilRes.status, 403);

    const validOriginReq = new Request('https://flashweb-browser.vercel.app/api/browse', {
      method: 'POST',
      headers: { Origin: 'https://flashweb-browser.vercel.app' },
    });
    assert.equal(isAllowedOrigin(validOriginReq), true);

    const previewOriginReq = new Request('https://flashweb-browser.vercel.app/api/browse', {
      method: 'POST',
      headers: { Origin: 'https://flashweb-browser-git-main.vercel.app' },
    });
    assert.equal(isAllowedOrigin(previewOriginReq), true);

    const sameOriginReq = new Request('https://flashweb-browser.vercel.app/api/browse', {
      method: 'POST',
      headers: { 'sec-fetch-site': 'same-origin' },
    });
    assert.equal(isAllowedOrigin(sameOriginReq), true);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

test('/api/browse validates empty URL and malformed JSON with HTTP 400', async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = '0';
  try {
    const emptyRes = await browseHandler(
      new Request('http://localhost/api/browse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: '   ' }),
      })
    );
    assert.equal(emptyRes.status, 400);

    const badJsonRes = await browseHandler(
      new Request('http://localhost/api/browse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      })
    );
    assert.equal(badJsonRes.status, 400);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

test('/api/browse streams HTTP 200 text/event-stream fallback HTML with clickable links when LLM env is unset', async () => {
  const prevVercel = process.env.VERCEL;
  const prevBase = process.env.LLM_BASE_URL;
  const prevGpuBase = process.env.GPU_LLM_BASE_URL;
  process.env.VERCEL = '0';
  delete process.env.LLM_BASE_URL;
  delete process.env.GPU_LLM_BASE_URL;
  resetRateLimiterForTests();

  try {
    const res = await browseHandler(
      new Request('http://localhost/api/browse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: 'flash://mars-stock-exchange.app/order/HE3',
          clickedLabel: 'HE3-PERP',
          fromUrl: 'flash://mars-stock-exchange.app',
          historyTitles: ['Mars Stock Exchange'],
        }),
      })
    );

    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/event-stream/i);

    const text = await res.text();
    const events = text
      .split('\n\n')
      .map((block) => block.trim())
      .filter((block) => block.startsWith('data:'))
      .map((block) => JSON.parse(block.slice(5).trim()));

    assert.ok(events.length >= 3);
    assert.equal(events[0].type, 'meta');
    assert.equal(events[0].engine, 'edge-fallback');

    const html = events
      .filter((e) => e.type === 'chunk')
      .map((e) => e.delta)
      .join('');
    assert.ok(html.includes('<!DOCTYPE html>'));
    assert.ok(html.includes('<a href='));
    assert.ok(html.includes('HE3'));

    const last = events[events.length - 1];
    assert.equal(last.type, 'done');
    assert.ok(last.tokens > 50);
    assert.ok(last.tps > 0);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    if (prevBase !== undefined) process.env.LLM_BASE_URL = prevBase;
    if (prevGpuBase !== undefined) process.env.GPU_LLM_BASE_URL = prevGpuBase;
  }
});
