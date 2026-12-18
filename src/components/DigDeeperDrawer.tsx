import { useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  GitBranch,
  Play,
  Terminal,
} from 'lucide-react';
import {
  CLOUD_BASELINE_TPS,
  CLOUD_BASELINE_TTFT_MS,
  computeCloudRaceProgress,
  stripFlashScheme,
} from '../lib/flashwebCore.mjs';
import { uiSdk, type UISDKInvocationLog } from '../lib/ui-sdk';
import type { HistoryEntry } from '../lib/types';

type DrawerTab = 'crawl' | 'telemetry' | 'source' | 'uisdk';

interface DigDeeperDrawerProps {
  history: HistoryEntry[];
  currentIndex: number;
  currentEntry: HistoryEntry | null;
  onJumpToHistory: (index: number) => void;
  onDownloadHtml: () => void;
}

export function DigDeeperDrawer({
  history,
  currentIndex,
  currentEntry,
  onJumpToHistory,
  onDownloadHtml,
}: DigDeeperDrawerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('crawl');
  const [copied, setCopied] = useState(false);
  const [sdkVersion, setSdkVersion] = useState(0);

  useEffect(() => {
    return uiSdk.subscribe(() => setSdkVersion((v) => v + 1));
  }, []);

  const tools = uiSdk.listTools();
  const logs: UISDKInvocationLog[] = uiSdk.getLogs();
  const nativeModelContext = uiSdk.isNativeModelContextAvailable();
  void sdkVersion;

  const avgTps =
    history.length > 0
      ? Math.round(history.reduce((sum, item) => sum + item.telemetry.tps, 0) / history.length)
      : 0;
  const avgTtft =
    history.length > 0
      ? Math.round(
          history.reduce((sum, item) => sum + (item.telemetry.ttftMs ?? 0), 0) / history.length
        )
      : 0;
  const totalSavedSec = history
    .reduce((sum, item) => {
      const cloud = computeCloudRaceProgress(
        999_999,
        item.telemetry.tokens,
        CLOUD_BASELINE_TPS,
        CLOUD_BASELINE_TTFT_MS
      );
      return sum + Math.max(0, (cloud.totalCloudMs - item.telemetry.elapsedMs) / 1000);
    }, 0)
    .toFixed(1);

  const handleCopySource = async () => {
    if (!currentEntry?.rawHtml) return;
    try {
      await navigator.clipboard.writeText(currentEntry.rawHtml);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard denial
    }
  };

  return (
    <footer className="border-t border-zinc-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-2 text-left text-xs text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-950 cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <span className="font-medium text-zinc-700">
            Dig deeper: Crawl History Graph, Speed Telemetry, View Source &amp; @uisdk
          </span>
          {history.length > 0 && (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
              {history.length} {history.length === 1 ? 'page' : 'pages'} · avg {avgTps} tok/s
            </span>
          )}
        </div>
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
        )}
      </button>

      {open && (
        <div className="border-t border-zinc-200 bg-[#fafafa] px-4 py-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'crawl', label: 'Crawl Graph', icon: GitBranch },
                  { id: 'telemetry', label: 'Speed Telemetry', icon: Activity },
                  { id: 'source', label: 'View Source', icon: Code2 },
                  { id: 'uisdk', label: '@uisdk Inspector', icon: Terminal },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    tab === id
                      ? 'bg-zinc-950 text-white'
                      : 'border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {currentEntry && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySource}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-zinc-400 cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  <span>{copied ? 'Copied' : 'Copy HTML'}</span>
                </button>
                <button
                  type="button"
                  onClick={onDownloadHtml}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-xs font-medium text-white hover:bg-zinc-800 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  <span>Download .html</span>
                </button>
              </div>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-3">
            {tab === 'crawl' && (
              <div>
                {history.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No pages generated yet. Open any portal or type a made-up URL above to start
                    your crawl graph.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {history.map((entry, idx) => {
                      const active = idx === currentIndex;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => onJumpToHistory(idx)}
                          className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-emerald-300 bg-emerald-50/70 text-zinc-950'
                              : 'border-zinc-200/80 bg-zinc-50/50 text-zinc-700 hover:border-zinc-300'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="font-mono text-[10px] text-zinc-400">#{idx + 1}</span>
                            <span className="truncate font-mono font-medium text-zinc-900">
                              {stripFlashScheme(entry.url)}
                            </span>
                            {entry.clickedLabel && (
                              <span className="truncate rounded bg-zinc-200/70 px-1.5 py-0.5 text-[10px] text-zinc-700">
                                via &ldquo;{entry.clickedLabel}&rdquo;
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 font-mono text-[11px] text-zinc-500">
                            <span>{entry.telemetry.ttftMs ?? '--'}ms TTFT</span>
                            <span className="font-semibold text-emerald-700">
                              {Math.round(entry.telemetry.tps)} tok/s
                            </span>
                            <span>{entry.telemetry.tokens} tok</span>
                            <span>{(entry.telemetry.elapsedMs / 1000).toFixed(2)}s</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'telemetry' && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <div className="text-[11px] text-zinc-500">Pages Synthesized</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-zinc-950">
                    {history.length}
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <div className="text-[11px] text-zinc-500">Avg Throughput</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-emerald-700">
                    {avgTps} tok/s
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <div className="text-[11px] text-zinc-500">Avg TTFT</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-zinc-950">
                    {avgTtft} ms
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <div className="text-[11px] text-zinc-500">Saved vs 60 tok/s Cloud</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-emerald-700">
                    {totalSavedSec}s
                  </div>
                </div>
              </div>
            )}

            {tab === 'source' && (
              <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-zinc-700">
                {currentEntry?.rawHtml ||
                  '<!-- Open any FlashWeb URL to inspect its live synthesized HTML source -->'}
              </pre>
            )}

            {tab === 'uisdk' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-zinc-900">
                      @uisdk (`navigator.modelContext`)
                    </span>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
                      {nativeModelContext ? 'Native Bridge Active' : 'window.__UI_SDK__ Ready'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {tools.length} tools registered
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {tools.map((tool) => (
                    <div
                      key={tool.name}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-mono text-xs font-semibold text-zinc-900">
                          {tool.name}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500">{tool.description}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (tool.name === 'navigate_flash_url') {
                            void uiSdk.invokeTool(tool.name, {
                              url: 'mars-stock-exchange.app',
                            });
                          } else {
                            void uiSdk.invokeTool(tool.name, {});
                          }
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-zinc-400 cursor-pointer"
                      >
                        <Play className="h-3 w-3" />
                        Run
                      </button>
                    </div>
                  ))}
                </div>

                {logs.length > 0 && (
                  <div className="border-t border-zinc-100 pt-2">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Recent Invocations
                    </div>
                    <div className="space-y-1 font-mono text-[11px]">
                      {logs.slice(0, 5).map((log) => (
                        <div key={log.id} className="flex items-center justify-between text-zinc-600">
                          <span>
                            <strong className="text-zinc-900">{log.toolName}</strong> —{' '}
                            {log.summary}
                          </span>
                          <span className="text-zinc-400">{log.timestamp}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}
