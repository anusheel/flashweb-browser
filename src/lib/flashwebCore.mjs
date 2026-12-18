export const CLOUD_BASELINE_TPS = 60;
export const CLOUD_BASELINE_TTFT_MS = 450;
export const MAX_URL_LENGTH = 200;

export const BOOKMARK_PORTALS = [
  {
    url: 'flash://mars-stock-exchange.app',
    displayUrl: 'mars-stock-exchange.app',
    title: 'Mars Stock Exchange',
    tagline: 'Orbital He-3 futures, live orderbook & colony tickers',
    themeLabel: 'Orbital Dark',
    accent: '#10b981',
    bgPreview: '#090d16',
    dotColor: '#10b981',
  },
  {
    url: 'flash://1998-bloomberg.os',
    displayUrl: '1998-bloomberg.os',
    title: '1998 Bloomberg OS',
    tagline: 'Amber CRT equity desk, yield curves & live wire tape',
    themeLabel: 'Retro Amber',
    accent: '#f59e0b',
    bgPreview: '#0b0d10',
    dotColor: '#ffb000',
  },
  {
    url: 'flash://apollo-flight-deck.sim',
    displayUrl: 'apollo-flight-deck.sim',
    title: 'Apollo Flight Deck',
    tagline: 'Lunar descent telemetry, RCS thrusters & AGC guidance',
    themeLabel: 'Aerospace HUD',
    accent: '#34d399',
    bgPreview: '#0b1320',
    dotColor: '#34d399',
  },
  {
    url: 'flash://vc-term-sheet.game',
    displayUrl: 'vc-term-sheet.game',
    title: 'VC Term Sheet Sim',
    tagline: 'Negotiate valuation, liquidation prefs & board seats',
    themeLabel: 'Tactile Game',
    accent: '#6366f1',
    bgPreview: '#11101d',
    dotColor: '#818cf8',
  },
  {
    url: 'flash://cfo-war-room.ai',
    displayUrl: 'cfo-war-room.ai',
    title: 'CFO War Room',
    tagline: 'Interactive SaaS runway, ARR expansion & burn modeling',
    themeLabel: 'Geist Light',
    accent: '#09090b',
    bgPreview: '#ffffff',
    dotColor: '#18181b',
  },
];

export function stripFlashScheme(url) {
  return String(url || '').replace(/^flash:\/\//i, '');
}

export function normalizeFlashUrl(raw) {
  const trimmed = String(raw || '').trim().slice(0, MAX_URL_LENGTH);
  if (!trimmed) return '';

  let cleaned = trimmed
    .replace(/^(?:flash|https?):\/\//i, '')
    .replace(/^\/+/, '')
    .trim();

  if (!cleaned) return '';

  const slashIdx = cleaned.search(/[/?#]/);
  let hostPart = slashIdx === -1 ? cleaned : cleaned.slice(0, slashIdx);
  let restPart = slashIdx === -1 ? '' : cleaned.slice(slashIdx);

  if (/\s/.test(hostPart)) {
    const slug = hostPart
      .toLowerCase()
      .replace(/[^a-z0-9.\s-]+/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
    hostPart = slug || 'portal';
  } else {
    hostPart = hostPart.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^-+|-+$/g, '');
  }

  if (!hostPart) hostPart = 'portal';
  if (!hostPart.includes('.') && hostPart !== 'localhost') {
    hostPart = `${hostPart}.app`;
  }

  if (restPart) {
    restPart = restPart.replace(/#.*$/, '');
    if (restPart === '/') {
      restPart = '';
    } else if (restPart.length > 1 && restPart.endsWith('/')) {
      restPart = restPart.replace(/\/+$/, '');
    }
  }

  return `flash://${hostPart}${restPart}`.slice(0, MAX_URL_LENGTH);
}

export function parseFlashUrl(url) {
  const normalized = normalizeFlashUrl(url) || 'flash://portal.app';
  const withoutScheme = normalized.slice('flash://'.length);
  const slashIdx = withoutScheme.indexOf('/');
  const queryIdx = withoutScheme.indexOf('?');

  let splitIdx = -1;
  if (slashIdx !== -1 && queryIdx !== -1) splitIdx = Math.min(slashIdx, queryIdx);
  else if (slashIdx !== -1) splitIdx = slashIdx;
  else if (queryIdx !== -1) splitIdx = queryIdx;

  const host = splitIdx === -1 ? withoutScheme : withoutScheme.slice(0, splitIdx);
  const pathAndQuery = splitIdx === -1 ? '/' : withoutScheme.slice(splitIdx);
  const qIdx = pathAndQuery.indexOf('?');
  const pathname = qIdx === -1 ? pathAndQuery || '/' : pathAndQuery.slice(0, qIdx) || '/';
  const search = qIdx === -1 ? '' : pathAndQuery.slice(qIdx);

  return { normalized, host, pathname, search };
}

export function resolveFlashLink(href, currentUrl) {
  const raw = String(href || '').trim();
  if (!raw) return null;
  if (
    raw.startsWith('#') ||
    /^(?:javascript|mailto|tel|data|blob):/i.test(raw)
  ) {
    return null;
  }

  if (/^flash:\/\//i.test(raw)) {
    return normalizeFlashUrl(raw);
  }

  if (/^https?:\/\//i.test(raw)) {
    return normalizeFlashUrl(raw);
  }

  const parsed = parseFlashUrl(currentUrl);
  const baseHref = `https://${parsed.host}${parsed.pathname.startsWith('/') ? parsed.pathname : `/${parsed.pathname}`}`;

  try {
    const resolved = new URL(raw, baseHref);
    const cleanPath =
      resolved.pathname === '/' ? '' : resolved.pathname.replace(/\/+$/, '');
    const search = resolved.search || '';
    return `flash://${resolved.hostname.toLowerCase()}${cleanPath}${search}`.slice(
      0,
      MAX_URL_LENGTH
    );
  } catch {
    const fallbackPath = raw.startsWith('/') ? raw : `/${raw}`;
    return normalizeFlashUrl(`${parsed.host}${fallbackPath}`);
  }
}

export function extractPageTitle(html, fallbackUrl) {
  const src = String(html || '');
  const titleMatch = src.match(/<title[^>]*>([^<]{1,90})<\/title>/i);
  if (titleMatch && titleMatch[1].trim()) {
    return titleMatch[1].trim();
  }
  const h1Match = src.match(/<h1[^>]*>([\s\S]{1,90}?)<\/h1>/i);
  if (h1Match) {
    const plain = h1Match[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (plain) return plain;
  }
  return stripFlashScheme(normalizeFlashUrl(fallbackUrl)) || 'FlashWeb Page';
}

export function stripMarkdownFences(raw) {
  let out = String(raw || '').trim();
  out = out.replace(/^```(?:html|htm|xml)?\s*\n?/i, '');
  out = out.replace(/\n?```\s*$/i, '');
  return out.trim();
}

export function stripExternalResources(html) {
  let out = String(html || '');
  out = out.replace(
    /<script\b[^>]*\bsrc\s*=\s*(?:["'](?:https?:)?\/\/[^"']*["']|(?:https?:)?\/\/[^\s>]+)[^>]*>[\s\S]*?<\/script>/gi,
    ''
  );
  out = out.replace(
    /<script\b[^>]*\bsrc\s*=\s*(?:["'](?:https?:)?\/\/[^"']*["']|(?:https?:)?\/\/[^\s>]+)[^>]*\/?>/gi,
    ''
  );
  out = out.replace(
    /<link\b[^>]*\bhref\s*=\s*(?:["'](?:https?:)?\/\/[^"']*["']|(?:https?:)?\/\/[^\s>]+)[^>]*\/?>/gi,
    ''
  );
  out = out.replace(
    /<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*\/?>/gi,
    ''
  );
  return out;
}

function repairUnclosedTags(html) {
  let out = String(html || '');

  const openStyles = (out.match(/<style\b[^>]*>/gi) || []).length;
  const closeStyles = (out.match(/<\/style>/gi) || []).length;
  if (openStyles > closeStyles) {
    out += '</style>'.repeat(openStyles - closeStyles);
  }

  const openScripts = (out.match(/<script\b[^>]*>/gi) || []).length;
  const closeScripts = (out.match(/<\/script>/gi) || []).length;
  if (openScripts > closeScripts) {
    out += '</script>'.repeat(openScripts - closeScripts);
  }

  if (!/<html\b/i.test(out)) {
    out = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"></head><body>${out}</body></html>`;
  } else {
    if (!/<body\b/i.test(out)) {
      if (/<\/head>/i.test(out)) {
        out = out.replace(/<\/head>/i, '</head><body>');
      } else if (/<\/style>/i.test(out)) {
        out = out.replace(/<\/style>/i, '</style></head><body>');
      } else {
        out = out.replace(/<html\b[^>]*>/i, (m) => `${m}<head><meta charset="utf-8"></head><body>`);
      }
    }
    if (!/<\/body>/i.test(out)) {
      if (/<\/html>/i.test(out)) {
        out = out.replace(/<\/html>/i, '</body></html>');
      } else {
        out += '</body></html>';
      }
    } else if (!/<\/html>/i.test(out)) {
      out += '</html>';
    }
  }

  return out;
}

function buildBridgeSnippet(currentUrl) {
  const safeCurrentUrl = JSON.stringify(normalizeFlashUrl(currentUrl) || 'flash://portal.app');
  const styleBlock = `<style data-flashweb-style>a[href],[data-flash-nav]{cursor:pointer;transition:box-shadow 140ms ease,filter 140ms ease,transform 120ms ease}a[href]:hover,[data-flash-nav]:hover{filter:brightness(1.08);box-shadow:0 0 0 2px rgba(16,185,129,0.28)}</style>`;
  const scriptBlock = `<script data-flashweb-bridge>(function(){var CUR=${safeCurrentUrl};function norm(r){r=String(r||'').trim().slice(0,200);if(!r)return '';r=r.replace(/^(?:flash|https?):\\/\\//i,'').replace(/^\\/+/, '');var i=r.search(/[/?#]/);var h=(i<0?r:r.slice(0,i)).toLowerCase();var p=(i<0?'':r.slice(i)).replace(/#.*$/,'');if(p==='/')p='';else if(p.length>1)p=p.replace(/\\/+$/,'');if(!h)h='portal.app';else if(h.indexOf('.')<0&&h!=='localhost')h+='.app';return 'flash://'+h+p;}function resolveHref(href){href=String(href||'').trim();if(!href||href[0]==='#'||/^(?:javascript|mailto|tel|data|blob):/i.test(href))return null;if(/^(?:flash|https?):\\/\\//i.test(href))return norm(href);var bare=CUR.replace(/^flash:\\/\\//i,'');var si=bare.indexOf('/');var host=si<0?bare:bare.slice(0,si);var path=si<0?'/':bare.slice(si);try{var u=new URL(href,'https://'+host+(path[0]==='/'?path:'/'+path));var cp=u.pathname==='/'?'':u.pathname.replace(/\\/+$/,'');return ('flash://'+u.hostname.toLowerCase()+cp+(u.search||'')).slice(0,200);}catch(_e){return norm(host+(href[0]==='/'?href:'/'+href));}}document.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;var el=t.closest('a[href],[data-flash-nav]');if(!el)return;var href=el.getAttribute('data-flash-nav')||el.getAttribute('href')||'';var nextUrl=resolveHref(href);if(!nextUrl)return;e.preventDefault();e.stopPropagation();var label=(el.textContent||'').replace(/\\s+/g,' ').trim().slice(0,80)||href;try{window.parent.postMessage({type:'FLASHWEB_NAV',url:nextUrl,label:label,fromUrl:CUR},'*');}catch(_e){}},true);})();</script>`;
  return `${styleBlock}${scriptBlock}`;
}

export function injectFlashWebBridge(rawHtml, currentUrl) {
  let html = stripMarkdownFences(rawHtml);
  html = stripExternalResources(html);
  html = repairUnclosedTags(html);

  const snippet = buildBridgeSnippet(currentUrl);
  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${snippet}</body>`);
  } else {
    html += snippet;
  }
  return html;
}

export function computeCloudRaceProgress(
  elapsedMs,
  totalTokens,
  cloudTps = CLOUD_BASELINE_TPS,
  cloudTtftMs = CLOUD_BASELINE_TTFT_MS
) {
  const safeTokens = Math.max(1, Math.round(Number(totalTokens) || 1));
  const safeTps = Math.max(1, Number(cloudTps) || CLOUD_BASELINE_TPS);
  const safeTtft = Math.max(0, Number(cloudTtftMs) || 0);
  const safeElapsed = Math.max(0, Number(elapsedMs) || 0);
  const genDurationMs = (safeTokens / safeTps) * 1000;
  const totalCloudMs = Math.round(safeTtft + genDurationMs);

  if (safeElapsed < safeTtft) {
    return {
      status: 'ttft',
      revealedTokens: 0,
      progress: 0,
      done: false,
      totalCloudMs,
      remainingMs: Math.max(0, Math.round(totalCloudMs - safeElapsed)),
    };
  }

  const genElapsed = safeElapsed - safeTtft;
  const revealedTokens = Math.min(safeTokens, Math.floor((genElapsed / 1000) * safeTps));
  const done = revealedTokens >= safeTokens;
  const progress = done ? 1 : Math.min(0.999, revealedTokens / safeTokens);

  return {
    status: done ? 'done' : 'streaming',
    revealedTokens,
    progress,
    done,
    totalCloudMs,
    remainingMs: done ? 0 : Math.max(0, Math.round(totalCloudMs - safeElapsed)),
  };
}

export function computeSpeedup(liveElapsedMs, cloudTotalMs) {
  const live = Math.max(1, Number(liveElapsedMs) || 1);
  const cloud = Math.max(live, Number(cloudTotalMs) || live);
  return Number((cloud / live).toFixed(1));
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildFallbackPage(rawUrl, clickedLabel = '', fromUrl = '') {
  const url = normalizeFlashUrl(rawUrl) || 'flash://mars-stock-exchange.app';
  const { host, pathname } = parseFlashUrl(url);
  const lower = `${host}${pathname}`.toLowerCase();
  const safeHost = escapeHtml(host);
  const safePath = escapeHtml(pathname === '/' ? '/index' : pathname);
  const safeLabel = escapeHtml(clickedLabel);
  const crumb = fromUrl
    ? `<div class="crumb">Navigated from <a href="${escapeHtml(fromUrl)}">${escapeHtml(stripFlashScheme(fromUrl))}</a>${safeLabel ? ` &rarr; <strong>${safeLabel}</strong>` : ''}</div>`
    : '';

  if (/mars|stock|exchange|dex|he3|orbital/.test(lower)) {
    const ticker = pathname.split('/').filter(Boolean).pop()?.toUpperCase() || 'HE3-PERP';
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${safeHost} · ${escapeHtml(ticker)}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#080c14;color:#e2e8f0;font-family:ui-sans-serif,system-ui,sans-serif;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;border-bottom:1px solid #1e293b;background:#0c1220}
nav{display:flex;gap:10px;flex-wrap:wrap}nav a{color:#94a3b8;text-decoration:none;font-size:12px;padding:5px 10px;border-radius:6px;border:1px solid #1e293b;background:#111827}
nav a:hover{color:#10b981;border-color:#10b981}.crumb{padding:8px 20px;font-size:12px;color:#94a3b8;background:#0a0f1c;border-bottom:1px solid #1e293b}.crumb a{color:#34d399;text-decoration:none}
main{flex:1;display:grid;grid-template-columns:1.35fr 1fr;gap:16px;padding:20px;max-width:1100px;width:100%;margin:0 auto}
.card{background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:16px}.mono{font-family:ui-monospace,Menlo,monospace;font-variant-numeric:tabular-nums}
.price{font-size:32px;font-weight:700;color:#10b981}.row{display:flex;justify-content:space-between;padding:5px 8px;border-radius:5px;font-size:13px}
.btns{display:flex;gap:10px;margin-top:14px}button{flex:1;padding:10px;border-radius:8px;border:none;font-weight:700;cursor:pointer}
.buy{background:#10b981;color:#052e16}.sell{background:#ef4444;color:#fff}.links{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:16px}
.links a{display:block;padding:10px 12px;background:#111c33;border:1px solid #1e3a5f;border-radius:8px;color:#cbd5e1;text-decoration:none;font-size:12px}
</style></head><body>
<header><div><strong style="color:#10b981">MARS STOCK EXCHANGE</strong> <span class="mono" style="font-size:12px;color:#64748b">${safePath}</span></div>
<nav><a href="/order/HE3-PERP">HE3-PERP</a><a href="/order/O2-FUT">O2-FUT</a><a href="/colonies/olympus">Olympus Mons</a><a href="/yield/orbital-bonds">Orbital Bonds</a><a href="/telemetry/cargo-ships">Cargo Fleet</a></nav></header>
${crumb}
<main>
<section class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><div><div style="font-size:12px;color:#94a3b8">ACTIVE CONTRACT</div><h1 style="margin:4px 0 0;font-size:22px">${escapeHtml(ticker)} / USDC-M</h1></div><div class="price mono" id="px">$412.80</div></div>
<svg id="ch" viewBox="0 0 420 140" width="100%" height="150" style="margin-top:14px;background:#080c14;border-radius:8px;border:1px solid #1e293b"></svg>
<div class="btns"><button class="buy" id="b">BUY +25 LOTS</button><button class="sell" id="s">SELL -25 LOTS</button></div>
<div class="mono" style="margin-top:10px;font-size:12px;color:#94a3b8" id="pos">Position: 0 lots · Margin: 14.2%</div>
<div class="links"><a href="/order/WATER-ICE">Water Ice Spot &rarr;</a><a href="/order/PHOBOS-FUEL">Phobos Fuel Swap &rarr;</a><a href="/markets/clearinghouse">Clearinghouse Audit &rarr;</a></div></section>
<aside class="card"><div style="font-size:12px;color:#94a3b8;margin-bottom:8px">LIVE ORDERBOOK (LIGHT-DELAY COMPENSATED)</div><div id="bk" class="mono"></div></aside>
</main>
<script>
let mid=412.8,pos=0,pts=[409,410.4,411.1,410.8,412.1,412.8];
function render(){document.getElementById('px').textContent='$'+mid.toFixed(2);
let h='';for(let i=4;i>=1;i--)h+='<div class="row" style="color:#f87171;background:rgba(239,68,68,0.08)"><span>ASK '+(mid+i*0.35).toFixed(2)+'</span><span>'+(40+i*19)+'</span></div>';
for(let i=1;i<=4;i++)h+='<div class="row" style="color:#34d399;background:rgba(16,185,129,0.08)"><span>BID '+(mid-i*0.35).toFixed(2)+'</span><span>'+(52+i*23)+'</span></div>';
document.getElementById('bk').innerHTML=h;
const lo=Math.min(...pts)-1,hi=Math.max(...pts)+1;
const d=pts.map((v,i)=>(i?'L':'M')+(i/(pts.length-1)*400+10).toFixed(1)+','+(125-((v-lo)/(hi-lo))*110).toFixed(1)).join(' ');
document.getElementById('ch').innerHTML='<path d="'+d+'" fill="none" stroke="#10b981" stroke-width="2.5"/>';}
function step(bias){mid=Math.max(50,mid+(Math.random()-0.48+bias)*1.2);pts.push(mid);if(pts.length>22)pts.shift();render();}
document.getElementById('b').onclick=()=>{pos+=25;document.getElementById('pos').textContent='Position: '+pos+' lots · Filled @ $'+mid.toFixed(2);step(0.6);};
document.getElementById('s').onclick=()=>{pos-=25;document.getElementById('pos').textContent='Position: '+pos+' lots · Filled @ $'+mid.toFixed(2);step(-0.6);};
render();setInterval(()=>step(0),900);
</script></body></html>`;
  }

  if (/bloomberg|1998|terminal|bond|wall/.test(lower)) {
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
<div class="keys"><a href="/equity/SUNW">F1 SUNW US</a><a href="/equity/YHOO">F2 YHOO US</a><a href="/bonds/us10y">F3 US10Y YIELD</a><a href="/fx/usd-jpy">F4 FX DESK</a><a href="/wire/fed-minutes">F5 FED WIRE</a></div>
${crumb}
<main>
<section class="pane"><h1 style="margin:0 0 10px;font-size:15px">EQUITY MONITOR — DOT-COM TAPE</h1><div id="tape"></div><button id="pulse">RUN TICK BURST &lt;GO&gt;</button></section>
<aside class="pane"><h2 style="margin:0 0 10px;font-size:14px">DESK SHORTCUTS &amp; NEWS WIRE</h2>
<div class="row"><a href="/equity/CSCO" style="color:#ffb000">CSCO ROUTER BACKLOG +42%</a><span class="g">LIVE</span></div>
<div class="row"><a href="/bonds/treasury-auction" style="color:#ffb000">30Y TREASURY BID/COVER 2.48</a><span>09:28</span></div>
<div class="row"><a href="/macro/asian-contagion" style="color:#ffb000">JPY VOLATILITY ALERT</a><span class="r">HIGH</span></div>
<div style="margin-top:12px;color:#a17d2c" id="status">READY FOR COMMAND INPUT...</div></aside>
</main>
<script>
const syms=[['SUNW',54.25],['YHOO',118.5],['DELL',63.75],['CSCO',92.12],['AMZN',86.4]];
function draw(){let h='';for(const s of syms){const d=(Math.random()-0.47)*1.4;s[1]=Math.max(5,s[1]+d);
h+='<div class="row"><strong>'+s[0]+' US EQUITY</strong><span>'+s[1].toFixed(2)+'</span><span class="'+(d>=0?'g':'r')+'">'+(d>=0?'+':'')+d.toFixed(2)+'</span></div>';}
document.getElementById('tape').innerHTML=h;document.getElementById('clk').textContent='NYC '+new Date().toTimeString().slice(0,8);}
document.getElementById('pulse').onclick=()=>{draw();document.getElementById('status').textContent='TAPE REFRESHED AT '+new Date().toTimeString().slice(0,8);};
draw();setInterval(draw,1100);
</script></body></html>`;
  }

  if (/apollo|flight|lunar|nasa|sim/.test(lower)) {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>APOLLO FLIGHT DECK · ${safePath}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#070f1c;color:#d1fae5;font-family:ui-monospace,Menlo,monospace;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;align-items:center;padding:12px 18px;border-bottom:1px solid #1e3a5f;background:#0c172a}
nav{display:flex;gap:8px;flex-wrap:wrap}nav a{color:#34d399;text-decoration:none;border:1px solid #1e3a5f;padding:4px 9px;font-size:11px;border-radius:4px}
main{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:18px;max-width:1040px;width:100%;margin:0 auto}
.panel{background:#0d1a2e;border:1px solid #1e3a5f;border-radius:8px;padding:14px}.big{font-size:28px;font-weight:700;color:#34d399}
input[type=range]{width:100%;accent-color:#34d399}button{background:#34d399;color:#052e16;border:none;padding:8px 14px;border-radius:5px;font:inherit;font-weight:700;cursor:pointer}
</style></head><body>
<header><strong>LM-5 EAGLE // GUIDANCE COMPUTER</strong><nav><a href="/dsky/verb-16">DSKY VERB 16</a><a href="/rcs/thrusters">RCS JETS</a><a href="/radar/landing">LANDING RADAR</a><a href="/eva/tranquility">EVA CHECKLIST</a><a href="/comms/houston">HOUSTON LOOP</a></nav></header>
${crumb}
<main>
<section class="panel"><div style="font-size:11px;color:#94a3b8">DESCENT ALTITUDE</div><div class="big" id="alt">1,420 FT</div>
<div style="margin:10px 0;font-size:12px" id="vel">VERT VEL: -18.4 FT/S · FUEL: 41.2%</div>
<label style="font-size:12px">DESCENT ENGINE THROTTLE <input id="th" type="range" min="10" max="100" value="44"></label>
<div style="margin-top:12px;display:flex;gap:8px"><button id="burn">FIRE RCS PULSE</button><a href="/abort/stage" style="padding:8px 12px;border:1px solid #f59e0b;color:#f59e0b;text-decoration:none;border-radius:5px;font-size:12px">STAGE ABORT &rarr;</a></div></section>
<aside class="panel"><div style="font-size:11px;color:#94a3b8;margin-bottom:8px">HORIZON &amp; TRAJECTORY</div><canvas id="cv" width="400" height="170" style="width:100%;background:#060c17;border:1px solid #1e3a5f;border-radius:6px"></canvas></aside>
</main>
<script>
let alt=1420,vel=-18.4,fuel=41.2;const th=document.getElementById('th'),cv=document.getElementById('cv'),ctx=cv.getContext('2d');
document.getElementById('burn').onclick=()=>{vel+=4.5;fuel=Math.max(0,fuel-1.1);};
function tick(){const thrust=+th.value*0.09;vel=Math.max(-45,Math.min(18,vel-0.38+thrust*0.1));alt=Math.max(0,alt+vel*0.2);fuel=Math.max(0,fuel-thrust*0.015);
document.getElementById('alt').textContent=Math.round(alt)+' FT';document.getElementById('vel').textContent='VERT VEL: '+vel.toFixed(1)+' FT/S · FUEL: '+fuel.toFixed(1)+'%';
ctx.fillStyle='#060c17';ctx.fillRect(0,0,400,170);ctx.strokeStyle='#1e3a5f';ctx.beginPath();ctx.moveTo(0,130);ctx.lineTo(400,130);ctx.stroke();
const y=120-(alt/1500)*100;ctx.fillStyle='#34d399';ctx.fillRect(192,y,16,12);ctx.fillStyle='#f59e0b';ctx.fillRect(197,y+12,6,+th.value*0.2);}
setInterval(tick,160);tick();
</script></body></html>`;
  }

  if (/vc|term-sheet|game|founder|seed|series/.test(lower)) {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>VC TERM SHEET SIM · ${safePath}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#0f101a;color:#eef2ff;font-family:ui-sans-serif,system-ui,sans-serif;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;border-bottom:1px solid #272945;background:#151728}
nav{display:flex;gap:8px;flex-wrap:wrap}nav a{color:#c7d2fe;text-decoration:none;font-size:12px;padding:5px 10px;border-radius:999px;border:1px solid #31345c;background:#1b1e36}
main{flex:1;max-width:920px;width:100%;margin:0 auto;padding:22px;display:grid;grid-template-columns:1.2fr 1fr;gap:16px}
.card{background:#17192c;border:1px solid #2d3054;border-radius:14px;padding:18px}.stat{font-size:26px;font-weight:700;color:#818cf8}
.choice{display:block;width:100%;text-align:left;margin-top:10px;padding:11px 13px;border-radius:10px;border:1px solid #373a66;background:#20233d;color:#eef2ff;cursor:pointer;font-weight:600}
.choice:hover{border-color:#818cf8}
</style></head><body>
<header><strong>SAND HILL TERM SHEET SIMULATOR</strong><nav><a href="/round/seed">Seed Round</a><a href="/round/series-a">Series A</a><a href="/cap-table/waterfall">Cap Table</a><a href="/partners/benchmark">Partner Pitch</a><a href="/exit/ipo-s1">IPO S-1</a></nav></header>
${crumb}
<main>
<section class="card"><div style="font-size:12px;color:#a5b4fc">OFFER ON THE TABLE · ${safePath}</div><h1 style="margin:6px 0 8px;font-size:22px">$18M Series A @ $90M Post</h1>
<p style="font-size:13px;color:#cbd5e1;line-height:1.5">Lead partner wants 1x participating preferred and a 20% refreshed option pool pre-money. Counter cleanly to protect founder ownership.</p>
<button class="choice" id="c1">Counter: Clean 1x Non-Participating (+4% Founder Equity)</button>
<button class="choice" id="c2">Push Valuation to $110M Post (-12% Deal Odds)</button>
<button class="choice" id="c3">Accept Fast &amp; Close in 48 Hours (+18% Momentum)</button>
<div style="margin-top:14px;font-size:13px;color:#34d399" id="log">Negotiation Round 1 — Your move, Founder.</div></section>
<aside class="card"><div style="font-size:12px;color:#a5b4fc">FOUNDER OWNERSHIP</div><div class="stat" id="own">68.5%</div>
<div style="margin-top:14px;font-size:12px;color:#a5b4fc">DEAL CLOSE PROBABILITY</div><div class="stat" id="prob">76%</div>
<div style="margin-top:18px;display:flex;flex-direction:column;gap:8px"><a href="/clauses/liquidation-pref" style="color:#a5b4fc;text-decoration:none;font-size:13px">Inspect Liquidation Preference &rarr;</a><a href="/board/voting-rights" style="color:#a5b4fc;text-decoration:none;font-size:13px">Simulate Board Control &rarr;</a></div></aside>
</main>
<script>
let own=68.5,prob=76;
function upd(msg){document.getElementById('own').textContent=own.toFixed(1)+'%';document.getElementById('prob').textContent=prob+'%';document.getElementById('log').textContent=msg;}
document.getElementById('c1').onclick=()=>{own=Math.min(82,own+3.2);prob=Math.max(30,prob-6);upd('Partner nodded: non-participating accepted.');};
document.getElementById('c2').onclick=()=>{own=Math.min(84,own+4.5);prob=Math.max(20,prob-12);upd('Lead asked for 24h IC review on $110M cap.');};
document.getElementById('c3').onclick=()=>{prob=Math.min(99,prob+15);upd('Term sheet signed! Wire hits Friday.');};
</script></body></html>`;
  }

  if (/cfo|war-room|saas|runway|finance|arr/.test(lower)) {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>CFO War Room · ${safePath}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#fafafa;color:#09090b;font-family:ui-sans-serif,system-ui,sans-serif;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;align-items:center;padding:14px 22px;background:#fff;border-bottom:1px solid #e4e4e7}
nav{display:flex;gap:8px;flex-wrap:wrap}nav a{color:#52525b;text-decoration:none;font-size:12px;padding:5px 10px;border-radius:6px;border:1px solid #e4e4e7;background:#fafafa}
nav a:hover{color:#09090b;border-color:#09090b}main{flex:1;max-width:980px;width:100%;margin:0 auto;padding:22px;display:grid;grid-template-columns:1.4fr 1fr;gap:16px}
.card{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:18px}.kpi{font-size:28px;font-weight:700;font-variant-numeric:tabular-nums}
input[type=range]{width:100%;accent-color:#10b981}
</style></head><body>
<header><strong>CFO WAR ROOM</strong><nav><a href="/scenarios/base-case">Base Case</a><a href="/scenarios/hypergrowth">Hypergrowth</a><a href="/hiring/headcount-plan">Headcount Plan</a><a href="/board/q4-deck">Q4 Board Deck</a><a href="/treasury/cash-sweep">Cash Sweep</a></nav></header>
${crumb}
<main>
<section class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><div><div style="font-size:12px;color:#71717a">PROJECTED RUNWAY</div><div class="kpi" id="rw" style="color:#059669">22 months</div></div><div style="text-align:right"><div style="font-size:12px;color:#71717a">ENDING ARR (M24)</div><div class="kpi" id="arr">$9.4M</div></div></div>
<svg id="sv" viewBox="0 0 420 150" width="100%" height="160" style="margin-top:14px;background:#fafafa;border-radius:8px;border:1px solid #e4e4e7"></svg></section>
<aside class="card"><div style="font-size:12px;color:#71717a;margin-bottom:12px">LIVE MODEL DRIVERS</div>
<label style="display:block;font-size:13px;margin-bottom:12px">Monthly Net Burn: <strong id="bv">$220k</strong><input id="bn" type="range" min="90" max="420" value="220"></label>
<label style="display:block;font-size:13px;margin-bottom:16px">MoM ARR Growth: <strong id="gv">8%</strong><input id="gr" type="range" min="2" max="18" value="8"></label>
<div style="display:flex;flex-direction:column;gap:8px;border-top:1px solid #e4e4e7;padding-top:12px"><a href="/cohorts/net-dollar-retention" style="color:#09090b;font-size:13px;text-decoration:none">Inspect Net Dollar Retention &rarr;</a><a href="/pricing/enterprise-tier" style="color:#09090b;font-size:13px;text-decoration:none">Simulate Enterprise Pricing &rarr;</a></div></aside>
</main>
<script>
const bn=document.getElementById('bn'),gr=document.getElementById('gr');
function draw(){let cash=4800,mrr=180,b=+bn.value,g=+gr.value/100,pts=[],rw=24;
for(let i=0;i<=24;i++){pts.push(cash);if(cash<=0&&rw===24)rw=i;cash=cash+mrr-b;mrr*=(1+g);}
document.getElementById('bv').textContent='$'+b+'k';document.getElementById('gv').textContent=gr.value+'%';
document.getElementById('rw').textContent=rw>=24?'24+ months':rw+' months';document.getElementById('arr').textContent='$'+((mrr*12)/1000).toFixed(1)+'M';
const hi=Math.max(5400,...pts),lo=Math.min(0,...pts);
const d=pts.map((v,i)=>(i?'L':'M')+(i/24*396+12).toFixed(1)+','+(136-((v-lo)/(hi-lo+1))*120).toFixed(1)).join(' ');
document.getElementById('sv').innerHTML='<path d="'+d+'" fill="none" stroke="#10b981" stroke-width="2.5"/>';}
bn.oninput=draw;gr.oninput=draw;draw();
</script></body></html>`;
  }

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${safeHost} · ${safePath}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#fafafa;color:#09090b;font-family:ui-sans-serif,system-ui,sans-serif;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;align-items:center;padding:14px 22px;background:#fff;border-bottom:1px solid #e4e4e7}
nav{display:flex;gap:8px;flex-wrap:wrap}nav a{color:#52525b;text-decoration:none;font-size:12px;padding:5px 10px;border-radius:6px;border:1px solid #e4e4e7;background:#fafafa}
main{flex:1;max-width:920px;width:100%;margin:0 auto;padding:24px}.card{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:20px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-top:16px}
.grid a{display:block;padding:12px;border-radius:8px;border:1px solid #e4e4e7;background:#fafafa;color:#09090b;text-decoration:none;font-size:13px;font-weight:500}
button{background:#09090b;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-weight:600;cursor:pointer}
</style></head><body>
<header><strong>${safeHost}</strong><nav><a href="/overview">Overview</a><a href="/live-feed">Live Feed</a><a href="/directory">Directory</a><a href="/analytics">Analytics</a><a href="/settings">Settings</a></nav></header>
${crumb}
<main><div class="card"><div style="font-size:12px;color:#71717a;font-family:ui-monospace,monospace">${escapeHtml(url)}</div>
<h1 style="margin:6px 0 8px;font-size:24px">${safeLabel || safeHost}</h1>
<p style="font-size:14px;color:#52525b;margin:0 0 14px">Synthesized live inside FlashWeb. Interact with the state controls below or follow any portal link to generate the next page.</p>
<div style="display:flex;align-items:center;gap:12px"><button id="inc">Trigger Live Action</button><span id="ct" style="font-family:ui-monospace,monospace;font-size:13px">Events: 0</span></div>
<div class="grid"><a href="/explore/featured">Explore Featured &rarr;</a><a href="/explore/top-charts">Top Charts &rarr;</a><a href="/workspace/new">Open Workspace &rarr;</a><a href="/archive/2026">2026 Archive &rarr;</a></div></div></main>
<script>let n=0;document.getElementById('inc').onclick=()=>{n++;document.getElementById('ct').textContent='Events: '+n;};</script></body></html>`;
}
