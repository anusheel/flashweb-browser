export const config = {
  runtime: 'edge',
};

interface ThemeSpec {
  name: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  border: string;
  btnText: string;
  font: string;
  cue: string;
}

const MAX_URL_LENGTH = 200;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const rateBuckets = new Map<string, number[]>();

export function resetRateLimiterForTests(): void {
  rateBuckets.clear();
}

function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'anonymous';
}

function isRateLimited(ip: string, now = Date.now()): boolean {
  const cutoff = now - RATE_WINDOW_MS;
  const existing = (rateBuckets.get(ip) || []).filter((ts) => ts > cutoff);
  if (existing.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, existing);
    return true;
  }
  existing.push(now);
  rateBuckets.set(ip, existing);
  if (rateBuckets.size > 2000) {
    for (const [key, list] of rateBuckets.entries()) {
      const kept = list.filter((ts) => ts > cutoff);
      if (kept.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, kept);
    }
  }
  return false;
}

export function isAllowedOrigin(req: Request): boolean {
  if (process.env.VERCEL !== '1') {
    return true;
  }
  const secFetchSite = (req.headers.get('sec-fetch-site') || '').toLowerCase();
  if (secFetchSite === 'same-origin') {
    return true;
  }
  const candidate = req.headers.get('origin') || req.headers.get('referer') || '';
  if (!candidate) {
    return false;
  }
  try {
    const host = new URL(candidate).hostname.toLowerCase();
    return (
      host === 'flashweb-browser.vercel.app' ||
      /^flashweb-browser-[a-z0-9-]+\.vercel\.app$/.test(host) ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, MAX_URL_LENGTH);
  if (!trimmed) return '';
  const cleaned = trimmed
    .replace(/^(?:flash|https?):\/\//i, '')
    .replace(/^\/+/, '')
    .trim();
  if (!cleaned) return '';

  const slashIdx = cleaned.search(/[/?#]/);
  let hostPart = slashIdx === -1 ? cleaned : cleaned.slice(0, slashIdx);
  let restPart = slashIdx === -1 ? '' : cleaned.slice(slashIdx);

  if (/\s/.test(hostPart)) {
    hostPart =
      hostPart
        .toLowerCase()
        .replace(/[^a-z0-9.\s-]+/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-') || 'portal';
  } else {
    hostPart = hostPart.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^-+|-+$/g, '');
  }

  if (!hostPart) hostPart = 'portal';
  if (!hostPart.includes('.') && hostPart !== 'localhost') {
    hostPart = `${hostPart}.app`;
  }

  if (restPart) {
    restPart = restPart.replace(/#.*$/, '');
    if (restPart === '/') restPart = '';
    else if (restPart.length > 1) restPart = restPart.replace(/\/+$/, '');
  }

  return `flash://${hostPart}${restPart}`.slice(0, MAX_URL_LENGTH);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveTheme(url: string): ThemeSpec {
  const lower = url.toLowerCase();
  if (/1998|bloomberg|terminal|retro|dos|crt/.test(lower)) {
    return {
      name: '1998 Bloomberg CRT',
      bg: '#0a0b0d',
      surface: '#11141a',
      text: '#ffb000',
      muted: '#a17d2c',
      accent: '#ffb000',
      accent2: '#22c55e',
      border: '#3f300d',
      btnText: '#0a0b0d',
      font: 'ui-monospace,Menlo,monospace',
      cue: 'Retro 1998 Bloomberg amber CRT terminal with function-key links, tabular quotes, and live wire tape.',
    };
  }
  if (/apollo|flight|lunar|nasa|orbit|cockpit|rocket/.test(lower)) {
    return {
      name: 'Apollo Flight Deck',
      bg: '#070f1c',
      surface: '#0d1a2e',
      text: '#d1fae5',
      muted: '#7dd3fc',
      accent: '#34d399',
      accent2: '#f59e0b',
      border: '#1e3a5f',
      btnText: '#052e16',
      font: 'ui-monospace,Menlo,monospace',
      cue: 'Aerospace lunar descent cockpit HUD with telemetry gauges, throttle sliders, and flight guidance links.',
    };
  }
  if (/cfo|war-room|saas|finance|notion|linear|stripe/.test(lower)) {
    return {
      name: 'Geist Light',
      bg: '#fafafa',
      surface: '#ffffff',
      text: '#09090b',
      muted: '#71717a',
      accent: '#10b981',
      accent2: '#09090b',
      border: '#e4e4e7',
      btnText: '#ffffff',
      font: 'ui-sans-serif,system-ui,-apple-system,sans-serif',
      cue: 'Crisp Geist light executive dashboard with hairline borders, tabular KPIs, interactive range sliders, and live SVG charts.',
    };
  }
  if (/vc|term-sheet|game|arcade|quest|rpg|poker/.test(lower)) {
    return {
      name: 'Tactile Game UI',
      bg: '#0f101a',
      surface: '#17192c',
      text: '#eef2ff',
      muted: '#a5b4fc',
      accent: '#818cf8',
      accent2: '#34d399',
      border: '#2e3156',
      btnText: '#0f101a',
      font: 'ui-sans-serif,system-ui,-apple-system,sans-serif',
      cue: 'Tactile modern interactive game UI with punchy decision buttons, live meters, and branching scenario links.',
    };
  }
  if (/mars|stock|exchange|dex|crypto|market|trade/.test(lower)) {
    return {
      name: 'Orbital Exchange',
      bg: '#080c14',
      surface: '#0f172a',
      text: '#e2e8f0',
      muted: '#94a3b8',
      accent: '#10b981',
      accent2: '#38bdf8',
      border: '#1e293b',
      btnText: '#052e16',
      font: 'ui-sans-serif,system-ui,-apple-system,sans-serif',
      cue: 'Orbital dark financial exchange with live orderbook, SVG sparkline, buy/sell buttons, and market links.',
    };
  }
  return {
    name: 'Modern Flagship',
    bg: '#fafafa',
    surface: '#ffffff',
    text: '#09090b',
    muted: '#71717a',
    accent: '#10b981',
    accent2: '#2563eb',
    border: '#e4e4e7',
    btnText: '#ffffff',
    font: 'ui-sans-serif,system-ui,-apple-system,sans-serif',
    cue: 'Crisp flagship modern web app tailored authentically to the requested domain with clean cards, controls, and sub-page links.',
  };
}

function buildHtmlPrefill(theme: ThemeSpec): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;background:${theme.bg};color:${theme.text};font-family:${theme.font};padding:18px;line-height:1.45}header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding-bottom:12px;margin-bottom:16px;border-bottom:1px solid ${theme.border}}h1{margin:0;font-size:20px;letter-spacing:-0.02em}h2{margin:0 0 8px;font-size:14px;color:${theme.muted};text-transform:uppercase;letter-spacing:0.04em}nav,.links{display:flex;gap:8px;flex-wrap:wrap}a{color:${theme.accent};text-decoration:none;border:1px solid ${theme.border};background:${theme.surface};padding:5px 10px;border-radius:7px;font-size:12px;font-weight:600;display:inline-block}button{background:${theme.accent};color:${theme.btnText};border:none;padding:8px 13px;border-radius:7px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}.sell,.danger{background:#ef4444;color:#fff}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px;max-width:1080px;margin:0 auto}.card{background:${theme.surface};border:1px solid ${theme.border};border-radius:11px;padding:14px}.row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0}.mono{font-family:ui-monospace,Menlo,monospace;font-variant-numeric:tabular-nums}.muted{color:${theme.muted};font-size:12px}.up{color:#10b981}.down{color:#ef4444}input[type=range]{width:100%;accent-color:${theme.accent}}svg,canvas{width:100%;display:block;border-radius:8px;background:${theme.bg};border:1px solid ${theme.border}}</style></head><body>`;
}

function buildSystemPrompt(theme: ThemeSpec, usePrefill: boolean): string {
  return [
    'You are FlashWeb, a real-time web synthesizer that generates complete, interactive HTML+JS web apps for invented URLs.',
    `Visual Theme (${theme.name}): ${theme.cue}`,
    'Pre-styled classes available (avoid redundant inline styles): header, nav, .links, .grid, .card, .row, .mono, .muted, .up, .down, button, .sell.',
    'Hard Rules:',
    usePrefill
      ? '1. `<head>` and `<style>` are ALREADY closed and `<body>` is ALREADY open. Start immediately with `<header>` or `<main>` HTML, then a compact `<script>`, and ALWAYS finish with `</script></body></html>`. No markdown fences, no commentary.'
      : '1. Output ONLY raw HTML starting with `<!DOCTYPE html>` and ending with `</script></body></html>`. No markdown fences, no commentary.',
    '2. ZERO external CDN scripts, stylesheets, fonts, or images. Pure inline HTML + SVG/Canvas + vanilla JS.',
    '3. Include 4 to 6 real clickable `<a href="/...">` navigation links (sub-pages, detail views, tickers, game choices, next steps) inside `<nav>` and cards.',
    '4. Include REAL working inline vanilla JS interactivity (sliders, buy/sell or game buttons, dynamic SVG/Canvas, live counters) in <= 14 compact lines of JS.',
    '5. Keep total output tight (~380–540 tokens) so `</script></body></html>` ALWAYS closes cleanly in ~1.1 seconds.',
  ].join('\n');
}

function buildUserPrompt(
  url: string,
  clickedLabel: string,
  fromUrl: string,
  historyTitles: string[]
): string {
  const parts = [`Synthesize the live interactive web page at URL: ${url}`];
  if (fromUrl) {
    parts.push(
      `User just clicked the link "${clickedLabel || url}" from ${fromUrl}. Seamlessly continue that app's domain, state, and visual style into this sub-page.`
    );
  }
  if (historyTitles.length > 0) {
    parts.push(`Recent session trail: ${historyTitles.slice(-4).join(' -> ')}`);
  }
  parts.push(
    'Deliver an immediately interactive page with 4-6 clickable `<a href="/...">` sub-page links and working inline JS. Finish cleanly with `</script></body></html>`.'
  );
  return parts.join('\n');
}

function buildEdgeFallbackHtml(url: string, clickedLabel: string, fromUrl: string): string {
  const bare = url.replace(/^flash:\/\//i, '');
  const slashIdx = bare.indexOf('/');
  const host = slashIdx === -1 ? bare : bare.slice(0, slashIdx);
  const pathname = slashIdx === -1 ? '/' : bare.slice(slashIdx);
  const lower = `${host}${pathname}`.toLowerCase();
  const safeHost = escapeHtml(host);
  const safePath = escapeHtml(pathname === '/' ? '/index' : pathname);
  const safeLabel = escapeHtml(clickedLabel);
  const crumb = fromUrl
    ? `<div class="crumb">From <a href="${escapeHtml(fromUrl)}">${escapeHtml(fromUrl.replace(/^flash:\/\//i, ''))}</a>${safeLabel ? ` &rarr; <strong>${safeLabel}</strong>` : ''}</div>`
    : '';

  if (/mars|stock|exchange|dex|he3|orbital/.test(lower)) {
    const ticker = pathname.split('/').filter(Boolean).pop()?.toUpperCase() || 'HE3-PERP';
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${safeHost} · ${escapeHtml(ticker)}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#080c14;color:#e2e8f0;font-family:ui-sans-serif,system-ui,sans-serif;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;border-bottom:1px solid #1e293b;background:#0c1220}
nav{display:flex;gap:8px;flex-wrap:wrap}nav a{color:#94a3b8;text-decoration:none;font-size:12px;padding:5px 10px;border-radius:6px;border:1px solid #1e293b;background:#111827}
.crumb{padding:8px 20px;font-size:12px;color:#94a3b8;background:#0a0f1c;border-bottom:1px solid #1e293b}.crumb a{color:#34d399;text-decoration:none}
main{flex:1;display:grid;grid-template-columns:1.35fr 1fr;gap:16px;padding:20px;max-width:1080px;width:100%;margin:0 auto}
.card{background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:16px}.mono{font-family:ui-monospace,Menlo,monospace;font-variant-numeric:tabular-nums}
.price{font-size:30px;font-weight:700;color:#10b981}.row{display:flex;justify-content:space-between;padding:5px 8px;border-radius:5px;font-size:13px}
.btns{display:flex;gap:10px;margin-top:14px}button{flex:1;padding:10px;border-radius:8px;border:none;font-weight:700;cursor:pointer}
.buy{background:#10b981;color:#052e16}.sell{background:#ef4444;color:#fff}
.links{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:16px}
.links a{display:block;padding:10px 12px;background:#111c33;border:1px solid #1e3a5f;border-radius:8px;color:#cbd5e1;text-decoration:none;font-size:12px}
</style></head><body>
<header><div><strong style="color:#10b981">MARS STOCK EXCHANGE</strong> <span class="mono" style="font-size:12px;color:#64748b">${safePath}</span></div>
<nav><a href="/order/HE3-PERP">HE3-PERP</a><a href="/order/O2-FUT">O2-FUT</a><a href="/colonies/olympus">Olympus Mons</a><a href="/yield/orbital-bonds">Orbital Bonds</a><a href="/telemetry/cargo-ships">Cargo Fleet</a></nav></header>
${crumb}
<main><section class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><div><div style="font-size:12px;color:#94a3b8">ACTIVE CONTRACT</div><h1 style="margin:4px 0 0;font-size:22px">${escapeHtml(ticker)} / USDC-M</h1></div><div class="price mono" id="px">$412.80</div></div>
<svg id="ch" viewBox="0 0 420 140" width="100%" height="150" style="margin-top:14px;background:#080c14;border-radius:8px;border:1px solid #1e293b"></svg>
<div class="btns"><button class="buy" id="b">BUY +25 LOTS</button><button class="sell" id="s">SELL -25 LOTS</button></div>
<div class="mono" style="margin-top:10px;font-size:12px;color:#94a3b8" id="pos">Position: 0 lots · Margin: 14.2%</div>
<div class="links"><a href="/order/WATER-ICE">Water Ice Spot &rarr;</a><a href="/order/PHOBOS-FUEL">Phobos Fuel Swap &rarr;</a><a href="/markets/clearinghouse">Clearinghouse &rarr;</a></div></section>
<aside class="card"><div style="font-size:12px;color:#94a3b8;margin-bottom:8px">LIVE ORDERBOOK</div><div id="bk" class="mono"></div></aside></main>
<script>
let mid=412.8,pos=0,pts=[409,410.4,411.1,410.8,412.1,412.8];
function render(){document.getElementById('px').textContent='$'+mid.toFixed(2);
let h='';for(let i=4;i>=1;i--)h+='<div class="row" style="color:#f87171;background:rgba(239,68,68,0.08)"><span>ASK '+(mid+i*0.35).toFixed(2)+'</span><span>'+(40+i*19)+'</span></div>';
for(let i=1;i<=4;i++)h+='<div class="row" style="color:#34d399;background:rgba(16,185,129,0.08)"><span>BID '+(mid-i*0.35).toFixed(2)+'</span><span>'+(52+i*23)+'</span></div>';
document.getElementById('bk').innerHTML=h;const lo=Math.min(...pts)-1,hi=Math.max(...pts)+1;
const d=pts.map((v,i)=>(i?'L':'M')+(i/(pts.length-1)*400+10).toFixed(1)+','+(125-((v-lo)/(hi-lo))*110).toFixed(1)).join(' ');
document.getElementById('ch').innerHTML='<path d="'+d+'" fill="none" stroke="#10b981" stroke-width="2.5"/>';}
function step(bias){mid=Math.max(50,mid+(Math.random()-0.48+bias)*1.2);pts.push(mid);if(pts.length>22)pts.shift();render();}
document.getElementById('b').onclick=()=>{pos+=25;document.getElementById('pos').textContent='Position: '+pos+' lots @ $'+mid.toFixed(2);step(0.6);};
document.getElementById('s').onclick=()=>{pos-=25;document.getElementById('pos').textContent='Position: '+pos+' lots @ $'+mid.toFixed(2);step(-0.6);};
render();setInterval(()=>step(0),900);
</script></body></html>`;
  }

  if (/bloomberg|1998|terminal|bond/.test(lower)) {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>1998 BLOOMBERG OS · ${safePath}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#0a0b0d;color:#ffb000;font-family:ui-monospace,Menlo,monospace;font-size:13px;display:flex;flex-direction:column}
.top{background:#181308;border-bottom:2px solid #ffb000;padding:10px 16px;display:flex;justify-content:space-between;align-items:center}
.keys{display:flex;gap:8px;flex-wrap:wrap;padding:8px 16px;background:#111318;border-bottom:1px solid #3d2e0c}
.keys a{background:#ffb000;color:#0a0b0d;text-decoration:none;padding:4px 9px;font-weight:700;font-size:11px;border-radius:2px}
main{flex:1;display:grid;grid-template-columns:1.2fr 1fr;gap:14px;padding:16px}.pane{border:1px solid #4a370e;background:#0f1116;padding:12px}
.row{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dotted #2a210c}.g{color:#22c55e}.r{color:#ef4444}
button{background:#1f2937;color:#ffb000;border:1px solid #ffb000;padding:6px 12px;font:inherit;cursor:pointer;margin-top:10px}
</style></head><body>
<div class="top"><strong>BLOOMBERG TERMINAL // REV 1998.4</strong><span>${safeHost}${safePath}</span><span class="g" id="clk">NYC 09:30:00</span></div>
<div class="keys"><a href="/equity/SUNW">F1 SUNW US</a><a href="/equity/YHOO">F2 YHOO US</a><a href="/bonds/us10y">F3 US10Y</a><a href="/fx/usd-jpy">F4 FX DESK</a><a href="/wire/fed-minutes">F5 FED WIRE</a></div>
${crumb}
<main><section class="pane"><h1 style="margin:0 0 10px;font-size:15px">EQUITY MONITOR — DOT-COM TAPE</h1><div id="tape"></div><button id="pulse">RUN TICK BURST &lt;GO&gt;</button></section>
<aside class="pane"><h2 style="margin:0 0 10px;font-size:14px">DESK SHORTCUTS &amp; NEWS WIRE</h2>
<div class="row"><a href="/equity/CSCO" style="color:#ffb000">CSCO ROUTER BACKLOG +42%</a><span class="g">LIVE</span></div>
<div class="row"><a href="/bonds/treasury-auction" style="color:#ffb000">30Y TREASURY BID/COVER 2.48</a><span>09:28</span></div>
<div class="row"><a href="/macro/fx-vol" style="color:#ffb000">JPY VOLATILITY ALERT</a><span class="r">HIGH</span></div></aside></main>
<script>
const syms=[['SUNW',54.25],['YHOO',118.5],['DELL',63.75],['CSCO',92.12],['AMZN',86.4]];
function draw(){let h='';for(const s of syms){const d=(Math.random()-0.47)*1.4;s[1]=Math.max(5,s[1]+d);
h+='<div class="row"><strong>'+s[0]+' US</strong><span>'+s[1].toFixed(2)+'</span><span class="'+(d>=0?'g':'r')+'">'+(d>=0?'+':'')+d.toFixed(2)+'</span></div>';}
document.getElementById('tape').innerHTML=h;document.getElementById('clk').textContent='NYC '+new Date().toTimeString().slice(0,8);}
document.getElementById('pulse').onclick=draw;draw();setInterval(draw,1100);
</script></body></html>`;
  }

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${safeHost} · ${safePath}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#fafafa;color:#09090b;font-family:ui-sans-serif,system-ui,sans-serif;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;align-items:center;padding:14px 22px;background:#fff;border-bottom:1px solid #e4e4e7}
nav{display:flex;gap:8px;flex-wrap:wrap}nav a{color:#52525b;text-decoration:none;font-size:12px;padding:5px 10px;border-radius:6px;border:1px solid #e4e4e7;background:#fafafa}
.crumb{padding:8px 22px;font-size:12px;color:#52525b;background:#f4f4f5;border-bottom:1px solid #e4e4e7}.crumb a{color:#059669;text-decoration:none}
main{flex:1;max-width:920px;width:100%;margin:0 auto;padding:24px}.card{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:20px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-top:16px}
.grid a{display:block;padding:12px;border-radius:8px;border:1px solid #e4e4e7;background:#fafafa;color:#09090b;text-decoration:none;font-size:13px;font-weight:500}
button{background:#09090b;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-weight:600;cursor:pointer}
</style></head><body>
<header><strong>${safeHost}</strong><nav><a href="/overview">Overview</a><a href="/live-feed">Live Feed</a><a href="/directory">Directory</a><a href="/analytics">Analytics</a><a href="/settings">Settings</a></nav></header>
${crumb}
<main><div class="card"><div style="font-size:12px;color:#71717a;font-family:ui-monospace,monospace">${escapeHtml(url)}</div>
<h1 style="margin:6px 0 8px;font-size:24px">${safeLabel || safeHost}</h1>
<p style="font-size:14px;color:#52525b;margin:0 0 14px">Synthesized live inside FlashWeb. Click any interactive control or follow a portal link below to materialize the next sub-page.</p>
<div style="display:flex;align-items:center;gap:12px"><button id="inc">Trigger Live Action</button><span id="ct" style="font-family:ui-monospace,monospace;font-size:13px">Events: 0</span></div>
<div class="grid"><a href="/explore/featured">Explore Featured &rarr;</a><a href="/explore/top-charts">Top Charts &rarr;</a><a href="/workspace/new">Open Workspace &rarr;</a><a href="/archive/2026">2026 Archive &rarr;</a></div></div></main>
<script>let n=0;document.getElementById('inc').onclick=()=>{n++;document.getElementById('ct').textContent='Events: '+n;};</script></body></html>`;
}

function sseLine(payload: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`);
}

function streamFallbackSse(
  url: string,
  clickedLabel: string,
  fromUrl: string,
  startedAt: number
): Response {
  const html = buildEdgeFallbackHtml(url, clickedLabel, fromUrl);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const ttftMs = Math.max(8, Date.now() - startedAt);
      controller.enqueue(sseLine({ type: 'meta', ttftMs, engine: 'edge-fallback' }));
      const chunkSize = 190;
      for (let i = 0; i < html.length; i += chunkSize) {
        const delta = html.slice(i, i + chunkSize);
        controller.enqueue(sseLine({ type: 'chunk', delta }));
        await new Promise((resolve) => setTimeout(resolve, 12));
      }
      const tokens = Math.max(96, Math.round(html.length / 3.8));
      const elapsedMs = Math.max(45, Date.now() - startedAt);
      const tps = Number(((tokens / elapsedMs) * 1000).toFixed(1));
      controller.enqueue(
        sseLine({ type: 'done', tokens, elapsedMs, tps, engine: 'edge-fallback' })
      );
      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  const startedAt = Date.now();

  if (req.method === 'OPTIONS') {
    if (!isAllowedOrigin(req)) {
      return new Response(JSON.stringify({ error: 'Forbidden origin.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(null, { status: 204 });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed. Use POST.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!isAllowedOrigin(req)) {
    return new Response(JSON.stringify({ error: 'Forbidden origin.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const rawUrl = typeof body.url === 'string' ? body.url.trim().slice(0, MAX_URL_LENGTH) : '';
  const normalizedUrl = normalizeUrl(rawUrl);
  if (!normalizedUrl) {
    return new Response(JSON.stringify({ error: 'A non-empty URL is required.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const clickedLabel =
    typeof body.clickedLabel === 'string' ? body.clickedLabel.trim().slice(0, 90) : '';
  const fromUrl =
    typeof body.fromUrl === 'string' ? normalizeUrl(body.fromUrl.slice(0, MAX_URL_LENGTH)) : '';
  const historyTitles = Array.isArray(body.historyTitles)
    ? body.historyTitles
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 60))
        .slice(-6)
    : [];

  const ip = getClientIp(req);
  const baseUrl = (process.env.LLM_BASE_URL || process.env.GPU_LLM_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const model = (process.env.LLM_MODEL || process.env.GPU_LLM_MODEL || '').trim();
  const apiKey = (process.env.LLM_API_KEY || process.env.GPU_LLM_API_KEY || '').trim();
  const usePrefill = (process.env.LLM_JSON_PREFILL || '').trim() === '1';

  if (!baseUrl || !model || isRateLimited(ip, startedAt)) {
    return streamFallbackSse(normalizedUrl, clickedLabel, fromUrl, startedAt);
  }

  const theme = resolveTheme(normalizedUrl);
  const htmlPrefill = buildHtmlPrefill(theme);

  const messages: Array<{ role: string; content: string }> = [
    { role: 'system', content: buildSystemPrompt(theme, usePrefill) },
    {
      role: 'user',
      content: buildUserPrompt(normalizedUrl, clickedLabel, fromUrl, historyTitles),
    },
  ];

  const payload: Record<string, unknown> = {
    model,
    messages,
    stream: true,
    stream_options: { include_usage: true },
    max_tokens: 720,
    temperature: 0.45,
  };

  if (usePrefill) {
    messages.push({ role: 'assistant', content: htmlPrefill });
    payload.continue_final_message = true;
    payload.add_generation_prompt = false;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), 16_000);

  let upstream: Response;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: abortController.signal,
    });
  } catch {
    clearTimeout(timeoutId);
    return streamFallbackSse(normalizedUrl, clickedLabel, fromUrl, startedAt);
  }

  if (!upstream.ok || !upstream.body) {
    clearTimeout(timeoutId);
    return streamFallbackSse(normalizedUrl, clickedLabel, fromUrl, startedAt);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = '';
      let sentMeta = false;
      let firstTokenAt = 0;
      let totalChars = 0;
      let usageCompletionTokens: number | null = null;

      try {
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
            if (!dataStr || dataStr === '[DONE]') continue;

            try {
              const parsed = JSON.parse(dataStr) as {
                choices?: Array<{ delta?: { content?: string } }>;
                usage?: { completion_tokens?: number };
              };

              if (typeof parsed.usage?.completion_tokens === 'number') {
                usageCompletionTokens = parsed.usage.completion_tokens;
              }

              const delta = parsed.choices?.[0]?.delta?.content;
              if (typeof delta === 'string' && delta.length > 0) {
                if (!sentMeta) {
                  sentMeta = true;
                  firstTokenAt = Date.now();
                  const ttftMs = Math.max(1, firstTokenAt - startedAt);
                  controller.enqueue(sseLine({ type: 'meta', ttftMs, engine: 'live-llm' }));
                  if (usePrefill) {
                    totalChars += htmlPrefill.length;
                    controller.enqueue(sseLine({ type: 'chunk', delta: htmlPrefill }));
                  }
                }
                totalChars += delta.length;
                controller.enqueue(sseLine({ type: 'chunk', delta }));
              }
            } catch {
              // Ignore partial or keep-alive SSE fragments
            }
          }
        }

        if (!sentMeta) {
          const fallbackHtml = buildEdgeFallbackHtml(normalizedUrl, clickedLabel, fromUrl);
          controller.enqueue(
            sseLine({
              type: 'meta',
              ttftMs: Math.max(1, Date.now() - startedAt),
              engine: 'edge-fallback',
            })
          );
          controller.enqueue(sseLine({ type: 'chunk', delta: fallbackHtml }));
          const fbTokens = Math.max(96, Math.round(fallbackHtml.length / 3.8));
          const elapsedMs = Math.max(1, Date.now() - startedAt);
          controller.enqueue(
            sseLine({
              type: 'done',
              tokens: fbTokens,
              elapsedMs,
              tps: Number(((fbTokens / elapsedMs) * 1000).toFixed(1)),
              engine: 'edge-fallback',
            })
          );
        } else {
          const finalTokens =
            usageCompletionTokens && usageCompletionTokens > 0
              ? usageCompletionTokens
              : Math.max(1, Math.round(totalChars / 3.8));
          const now = Date.now();
          const elapsedMs = Math.max(1, now - startedAt);
          const decodeMs = Math.max(1, firstTokenAt > 0 ? now - firstTokenAt : elapsedMs);
          const tps = Number(((finalTokens / decodeMs) * 1000).toFixed(1));
          controller.enqueue(
            sseLine({
              type: 'done',
              tokens: finalTokens,
              elapsedMs,
              tps,
              engine: 'live-llm',
            })
          );
        }
      } catch {
        if (!sentMeta) {
          const fallbackHtml = buildEdgeFallbackHtml(normalizedUrl, clickedLabel, fromUrl);
          controller.enqueue(
            sseLine({
              type: 'meta',
              ttftMs: Math.max(1, Date.now() - startedAt),
              engine: 'edge-fallback',
            })
          );
          controller.enqueue(sseLine({ type: 'chunk', delta: fallbackHtml }));
          const fbTokens = Math.max(96, Math.round(fallbackHtml.length / 3.8));
          const elapsedMs = Math.max(1, Date.now() - startedAt);
          controller.enqueue(
            sseLine({
              type: 'done',
              tokens: fbTokens,
              elapsedMs,
              tps: Number(((fbTokens / elapsedMs) * 1000).toFixed(1)),
              engine: 'edge-fallback',
            })
          );
        } else {
          const finalTokens = Math.max(1, Math.round(totalChars / 3.8));
          const elapsedMs = Math.max(1, Date.now() - startedAt);
          controller.enqueue(
            sseLine({
              type: 'done',
              tokens: finalTokens,
              elapsedMs,
              tps: Number(((finalTokens / elapsedMs) * 1000).toFixed(1)),
              engine: 'live-llm',
            })
          );
        }
      } finally {
        clearTimeout(timeoutId);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
