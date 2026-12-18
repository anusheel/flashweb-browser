import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Columns2,
  Home,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import {
  BOOKMARK_PORTALS,
  extractPageTitle,
  injectFlashWebBridge,
  normalizeFlashUrl,
  stripFlashScheme,
} from './lib/flashwebCore.mjs';
import { streamFlashPage } from './lib/streamClient';
import { uiSdk } from './lib/ui-sdk';
import type { EngineKind, HistoryEntry, PageTelemetry } from './lib/types';
import { NewTabPortal } from './components/NewTabPortal';
import { BrowserViewport } from './components/BrowserViewport';
import { DigDeeperDrawer } from './components/DigDeeperDrawer';

export default function App() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [addressInput, setAddressInput] = useState<string>('');
  const [activeUrl, setActiveUrl] = useState<string>('');
  const [cloudRace, setCloudRace] = useState<boolean>(false);

  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [streamRawHtml, setStreamRawHtml] = useState<string>('');
  const [bridgedHtml, setBridgedHtml] = useState<string>('');
  const [liveTokens, setLiveTokens] = useState<number>(0);
  const [liveTps, setLiveTps] = useState<number>(0);
  const [liveTtftMs, setLiveTtftMs] = useState<number | null>(null);
  const [liveEngine, setLiveEngine] = useState<EngineKind>('idle');
  const [finalTelemetry, setFinalTelemetry] = useState<PageTelemetry | null>(null);
  const [streamStartedAt, setStreamStartedAt] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<HistoryEntry[]>([]);
  const currentIndexRef = useRef<number>(-1);
  const activeUrlRef = useRef<string>('');
  const lastChunkPaintRef = useRef<number>(0);

  historyRef.current = history;
  currentIndexRef.current = currentIndex;
  activeUrlRef.current = activeUrl;

  const currentEntry =
    currentIndex >= 0 && currentIndex < history.length ? history[currentIndex] : null;

  const cancelInFlight = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const navigateTo = useCallback(
    async (
      rawInput: string,
      opts?: {
        clickedLabel?: string;
        fromUrl?: string;
        replaceCurrent?: boolean;
        startRace?: boolean;
      }
    ) => {
      const normalized = normalizeFlashUrl(rawInput);
      if (!normalized) return;

      cancelInFlight();
      const controller = new AbortController();
      abortRef.current = controller;

      if (opts?.startRace) {
        setCloudRace(true);
      }

      setActiveUrl(normalized);
      setAddressInput(stripFlashScheme(normalized));
      setIsStreaming(true);
      setErrorMessage(null);
      setStreamRawHtml('');
      setBridgedHtml('');
      setLiveTokens(0);
      setLiveTps(0);
      setLiveTtftMs(null);
      setLiveEngine('live-llm');
      setFinalTelemetry(null);
      const startedNow = performance.now();
      setStreamStartedAt(startedNow);
      lastChunkPaintRef.current = 0;

      const historyTitles = historyRef.current
        .slice(0, Math.max(0, currentIndexRef.current + 1))
        .map((item) => item.title)
        .slice(-5);

      try {
        const result = await streamFlashPage({
          url: normalized,
          clickedLabel: opts?.clickedLabel,
          fromUrl: opts?.fromUrl,
          historyTitles,
          signal: controller.signal,
          onMeta: ({ ttftMs, engine }) => {
            setLiveTtftMs(ttftMs);
            setLiveEngine(engine);
          },
          onChunk: (_delta, accumulated, tokens, tps) => {
            const now = performance.now();
            if (now - lastChunkPaintRef.current >= 36) {
              lastChunkPaintRef.current = now;
              setStreamRawHtml(accumulated);
              setLiveTokens(tokens);
              setLiveTps(tps);
            }
          },
        });

        if (controller.signal.aborted) return;

        const bridged = injectFlashWebBridge(result.rawHtml, normalized);
        const title = extractPageTitle(result.rawHtml, normalized);
        const telemetry: PageTelemetry = {
          ttftMs: result.ttftMs,
          elapsedMs: result.elapsedMs,
          tokens: result.tokens,
          tps: result.tps,
          engine: result.engine,
        };

        const entry: HistoryEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: normalized,
          title,
          clickedLabel: opts?.clickedLabel,
          fromUrl: opts?.fromUrl,
          rawHtml: result.rawHtml,
          bridgedHtml: bridged,
          telemetry,
          visitedAt: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        };

        setStreamRawHtml(result.rawHtml);
        setBridgedHtml(bridged);
        setLiveTokens(result.tokens);
        setLiveTps(result.tps);
        setLiveTtftMs(result.ttftMs);
        setLiveEngine(result.engine);
        setFinalTelemetry(telemetry);
        setIsStreaming(false);

        setHistory((prev) => {
          const idx = currentIndexRef.current;
          if (opts?.replaceCurrent && idx >= 0 && idx < prev.length) {
            const next = [...prev];
            next[idx] = entry;
            return next;
          }
          const truncated = idx >= 0 ? prev.slice(0, idx + 1) : [];
          const next = [...truncated, entry].slice(-30);
          setCurrentIndex(next.length - 1);
          return next;
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        setIsStreaming(false);
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to stream FlashWeb page.'
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [cancelInFlight]
  );

  const loadHistoryEntry = useCallback(
    (index: number) => {
      const target = historyRef.current[index];
      if (!target) return;
      cancelInFlight();
      setCurrentIndex(index);
      setActiveUrl(target.url);
      setAddressInput(stripFlashScheme(target.url));
      setIsStreaming(false);
      setErrorMessage(null);
      setStreamRawHtml(target.rawHtml);
      setBridgedHtml(target.bridgedHtml);
      setLiveTokens(target.telemetry.tokens);
      setLiveTps(target.telemetry.tps);
      setLiveTtftMs(target.telemetry.ttftMs);
      setLiveEngine(target.telemetry.engine);
      setFinalTelemetry(target.telemetry);
      setStreamStartedAt(performance.now());
    },
    [cancelInFlight]
  );

  const handleGoHome = useCallback(() => {
    cancelInFlight();
    setActiveUrl('');
    setAddressInput('');
    setIsStreaming(false);
    setErrorMessage(null);
    setStreamRawHtml('');
    setBridgedHtml('');
    setFinalTelemetry(null);
    setStreamStartedAt(null);
  }, [cancelInFlight]);

  const handleBack = useCallback(() => {
    if (currentIndexRef.current > 0) {
      loadHistoryEntry(currentIndexRef.current - 1);
      return true;
    }
    if (activeUrlRef.current) {
      handleGoHome();
      return true;
    }
    return false;
  }, [handleGoHome, loadHistoryEntry]);

  const handleForward = useCallback(() => {
    if (currentIndexRef.current < historyRef.current.length - 1) {
      loadHistoryEntry(currentIndexRef.current + 1);
    }
  }, [loadHistoryEntry]);

  const handleReload = useCallback(() => {
    if (!activeUrlRef.current) return;
    void navigateTo(activeUrlRef.current, { replaceCurrent: true });
  }, [navigateTo]);

  const handleToggleCloudRace = useCallback(() => {
    setCloudRace((prev) => {
      const next = !prev;
      if (next && activeUrlRef.current && !isStreaming) {
        setStreamStartedAt(performance.now());
      }
      return next;
    });
  }, [isStreaming]);

  const handleDownloadHtml = useCallback(() => {
    const entry =
      currentIndexRef.current >= 0 ? historyRef.current[currentIndexRef.current] : null;
    if (!entry?.rawHtml) return false;
    const slug =
      stripFlashScheme(entry.url)
        .replace(/[^a-z0-9-]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'flashweb-page';
    const blob = new Blob([entry.rawHtml], { type: 'text/html;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = `${slug}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
    return true;
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; url?: string; label?: string; fromUrl?: string }
        | null;
      if (!data || data.type !== 'FLASHWEB_NAV' || typeof data.url !== 'string') return;
      void navigateTo(data.url, {
        clickedLabel: typeof data.label === 'string' ? data.label : undefined,
        fromUrl: typeof data.fromUrl === 'string' ? data.fromUrl : activeUrlRef.current,
      });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [navigateTo]);

  useEffect(() => {
    const cleanups = [
      uiSdk.registerTool({
        name: 'navigate_flash_url',
        description: 'Generate and open any made-up flash:// URL inside FlashWeb.',
        inputSchema: {
          type: 'object',
          properties: {
            url: {
              type: 'string',
              description: 'The made-up URL to synthesize, e.g. mars-stock-exchange.app',
            },
          },
          required: ['url'],
        },
        execute: async (args) => {
          const target = typeof args.url === 'string' ? args.url : 'mars-stock-exchange.app';
          await navigateTo(target);
          return { ok: true, url: normalizeFlashUrl(target) };
        },
      }),
      uiSdk.registerTool({
        name: 'toggle_cloud_race',
        description: 'Toggle split-screen comparison against simulated 60 tok/s cloud latency.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => {
          handleToggleCloudRace();
          return { ok: true, toggled: true };
        },
      }),
      uiSdk.registerTool({
        name: 'go_back_history',
        description: 'Navigate back one step in FlashWeb crawl history.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => {
          const moved = handleBack();
          return { ok: moved, currentUrl: activeUrlRef.current || 'flash://new-tab' };
        },
      }),
      uiSdk.registerTool({
        name: 'export_current_page_html',
        description: 'Download the currently synthesized page as a standalone .html file.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => {
          const exported = handleDownloadHtml();
          return { ok: exported, url: activeUrlRef.current || null };
        },
      }),
    ];
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [handleBack, handleDownloadHtml, handleToggleCloudRace, navigateTo]);

  useEffect(() => {
    return () => cancelInFlight();
  }, [cancelInFlight]);

  const handleAddressSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = addressInput.trim();
    if (!value) {
      handleGoHome();
      return;
    }
    void navigateTo(value);
  };

  const canGoBack = currentIndex > 0 || Boolean(activeUrl);
  const canGoForward = currentIndex >= 0 && currentIndex < history.length - 1;
  const displayTps = finalTelemetry ? Math.round(finalTelemetry.tps) : Math.round(liveTps);
  const displayTtft = finalTelemetry?.ttftMs ?? liveTtftMs;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#fafafa] text-[#09090b]">
      {/* Top Browser Chrome */}
      <header className="shrink-0 border-b border-zinc-200/90 bg-[#fafafa]">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 sm:flex-nowrap sm:gap-3 sm:px-4">
          {/* Brand + Nav Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleGoHome}
              title="FlashWeb Home"
              className="mr-1.5 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold tracking-tight text-zinc-950 hover:bg-zinc-200/60 transition-colors cursor-pointer"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-zinc-950 text-white">
                <Sparkles className="h-3 w-3 text-emerald-400" />
              </span>
              <span className="hidden md:inline">FlashWeb</span>
            </button>

            <button
              type="button"
              onClick={handleBack}
              disabled={!canGoBack}
              aria-label="Back"
              title="Back"
              className="rounded-lg p-1.5 text-zinc-600 transition-colors hover:bg-zinc-200/60 hover:text-zinc-950 disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleForward}
              disabled={!canGoForward}
              aria-label="Forward"
              title="Forward"
              className="rounded-lg p-1.5 text-zinc-600 transition-colors hover:bg-zinc-200/60 hover:text-zinc-950 disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleReload}
              disabled={!activeUrl}
              aria-label="Reload"
              title="Re-synthesize current URL"
              className="rounded-lg p-1.5 text-zinc-600 transition-colors hover:bg-zinc-200/60 hover:text-zinc-950 disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default"
            >
              <RotateCw className={`h-3.5 w-3.5 ${isStreaming ? 'animate-spin text-emerald-600' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleGoHome}
              aria-label="Home"
              title="New Tab Portal"
              className="rounded-lg p-1.5 text-zinc-600 transition-colors hover:bg-zinc-200/60 hover:text-zinc-950 cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Omni-URL Address Bar */}
          <form
            onSubmit={handleAddressSubmit}
            className="relative flex min-w-0 flex-1 items-center overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xs transition-all focus-within:border-zinc-900 focus-within:ring-2 focus-within:ring-zinc-900/5"
          >
            <span className="flex select-none items-center gap-1.5 border-r border-zinc-100 bg-zinc-50/90 px-2.5 py-2 font-mono text-[11px] font-medium text-zinc-500">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isStreaming
                    ? 'bg-emerald-500 animate-pulse-dot'
                    : activeUrl
                      ? 'bg-emerald-500'
                      : 'bg-zinc-300'
                }`}
              />
              <span>flash://</span>
            </span>
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Type any made-up URL (e.g. mars-stock-exchange.app)"
              aria-label="FlashWeb URL Address Bar"
              data-testid="omni-url-input"
              className="min-w-0 flex-1 bg-transparent px-3 py-1.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none sm:text-[13px]"
            />
            <button
              type="submit"
              className="mr-1 inline-flex shrink-0 items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-zinc-800 cursor-pointer"
            >
              <span>Go</span>
              <ArrowRight className="h-3 w-3" />
            </button>

            {isStreaming && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-emerald-100">
                <div className="h-full w-1/3 bg-emerald-500 animate-flash-progress" />
              </div>
            )}
          </form>

          {/* Live Speedometer + Cloud Race Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            <div
              data-testid="speedometer-pill"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                isStreaming
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : displayTps > 0
                    ? 'border-zinc-200 bg-white text-zinc-700'
                    : 'border-zinc-200/80 bg-zinc-100/70 text-zinc-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isStreaming
                    ? 'bg-emerald-500 animate-pulse-dot'
                    : displayTps > 0
                      ? 'bg-emerald-500'
                      : 'bg-zinc-400'
                }`}
              />
              {displayTps > 0 ? (
                <span>
                  {displayTps} tok/s · {displayTtft ?? '--'} ms TTFT
                </span>
              ) : (
                <span>Idle · Ready</span>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleCloudRace}
              data-testid="cloud-race-toggle"
              aria-pressed={cloudRace}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                cloudRace
                  ? 'border-zinc-950 bg-zinc-950 text-white shadow-2xs'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 hover:text-zinc-950'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">vs. 60 tok/s Cloud</span>
              <span className="sm:hidden">Race</span>
            </button>
          </div>
        </div>

        {/* Slim Bookmarks Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-zinc-200/70 bg-white/75 px-3 py-1.5 sm:px-4">
          <span className="mr-1 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Portals
          </span>
          {BOOKMARK_PORTALS.map((portal) => {
            const isCurrent =
              activeUrl === portal.url ||
              activeUrl.startsWith(`${portal.url}/`);
            return (
              <button
                key={portal.url}
                type="button"
                onClick={() => void navigateTo(portal.url)}
                data-testid={`bookmark-${portal.displayUrl}`}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-zinc-950 font-medium text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: portal.dotColor }}
                />
                <span>{portal.displayUrl}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Browser Viewport */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {!activeUrl ? (
          <NewTabPortal
            onNavigate={(url, options) => void navigateTo(url, options)}
            cloudRace={cloudRace}
            onToggleCloudRace={handleToggleCloudRace}
          />
        ) : (
          <BrowserViewport
            currentUrl={activeUrl}
            isStreaming={isStreaming}
            streamRawHtml={streamRawHtml}
            bridgedHtml={bridgedHtml}
            liveTokens={liveTokens}
            liveTps={liveTps}
            liveTtftMs={liveTtftMs}
            liveEngine={liveEngine}
            finalTelemetry={finalTelemetry}
            streamStartedAt={streamStartedAt}
            cloudRace={cloudRace}
            errorMessage={errorMessage}
            onRetry={handleReload}
          />
        )}
      </main>

      {/* Layer 2 Collapsed Footer Drawer */}
      <DigDeeperDrawer
        history={history}
        currentIndex={currentIndex}
        currentEntry={currentEntry}
        onJumpToHistory={loadHistoryEntry}
        onDownloadHtml={handleDownloadHtml}
      />
    </div>
  );
}
