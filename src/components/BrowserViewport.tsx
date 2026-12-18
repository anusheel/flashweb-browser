import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Sparkles, Zap } from 'lucide-react';
import {
  CLOUD_BASELINE_TPS,
  CLOUD_BASELINE_TTFT_MS,
  computeCloudRaceProgress,
  computeSpeedup,
  injectFlashWebBridge,
  stripFlashScheme,
} from '../lib/flashwebCore.mjs';
import type { EngineKind, PageTelemetry } from '../lib/types';

interface BrowserViewportProps {
  currentUrl: string;
  isStreaming: boolean;
  streamRawHtml: string;
  bridgedHtml: string;
  liveTokens: number;
  liveTps: number;
  liveTtftMs: number | null;
  liveEngine: EngineKind;
  finalTelemetry: PageTelemetry | null;
  streamStartedAt: number | null;
  cloudRace: boolean;
  errorMessage: string | null;
  onRetry: () => void;
}

export function BrowserViewport({
  currentUrl,
  isStreaming,
  streamRawHtml,
  bridgedHtml,
  liveTokens,
  liveTps,
  liveTtftMs,
  liveEngine,
  finalTelemetry,
  streamStartedAt,
  cloudRace,
  errorMessage,
  onRetry,
}: BrowserViewportProps) {
  const [nowMs, setNowMs] = useState(() => performance.now());

  const totalTokens = finalTelemetry?.tokens || Math.max(liveTokens, 120);
  const cloudElapsedMs = streamStartedAt ? Math.max(0, nowMs - streamStartedAt) : 0;

  const cloudProgress = useMemo(() => {
    if (!cloudRace || !streamStartedAt) return null;
    return computeCloudRaceProgress(
      cloudElapsedMs,
      totalTokens,
      CLOUD_BASELINE_TPS,
      CLOUD_BASELINE_TTFT_MS
    );
  }, [cloudRace, streamStartedAt, cloudElapsedMs, totalTokens]);

  const shouldTickClock =
    isStreaming || (cloudRace && streamStartedAt !== null && !(cloudProgress?.done ?? true));

  useEffect(() => {
    if (!shouldTickClock) return;
    const id = window.setInterval(() => {
      setNowMs(performance.now());
    }, 36);
    return () => window.clearInterval(id);
  }, [shouldTickClock]);

  const cloudVisibleSource = useMemo(() => {
    if (!cloudProgress || !streamRawHtml) return '';
    if (cloudProgress.status === 'ttft') return '';
    if (cloudProgress.done) return streamRawHtml;
    const charRatio = Math.min(1, cloudProgress.progress);
    const chars = Math.max(1, Math.floor(streamRawHtml.length * charRatio));
    return streamRawHtml.slice(0, chars);
  }, [cloudProgress, streamRawHtml]);

  const cloudBridgedHtml = useMemo(() => {
    if (!cloudRace || !cloudProgress?.done || !bridgedHtml) return '';
    return bridgedHtml || injectFlashWebBridge(streamRawHtml, currentUrl);
  }, [cloudRace, cloudProgress?.done, bridgedHtml, streamRawHtml, currentUrl]);

  if (errorMessage) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#fafafa] p-6">
        <div className="max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Zap className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-zinc-950">Stream Interrupted</h2>
          <p className="mt-1.5 text-sm text-zinc-500">{errorMessage}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 cursor-pointer"
          >
            Reload {stripFlashScheme(currentUrl)}
          </button>
        </div>
      </div>
    );
  }

  const liveDone = !isStreaming && Boolean(bridgedHtml);
  const liveElapsedSec = finalTelemetry
    ? (finalTelemetry.elapsedMs / 1000).toFixed(2)
    : streamStartedAt
      ? ((Math.max(0, nowMs - streamStartedAt)) / 1000).toFixed(2)
      : '0.00';

  const speedup =
    finalTelemetry && cloudProgress
      ? computeSpeedup(finalTelemetry.elapsedMs, cloudProgress.totalCloudMs)
      : null;

  const deltaEarlierSec =
    finalTelemetry && cloudProgress
      ? Math.max(
          0,
          (cloudProgress.done
            ? cloudProgress.totalCloudMs - finalTelemetry.elapsedMs
            : cloudElapsedMs - finalTelemetry.elapsedMs) / 1000
        ).toFixed(1)
      : null;

  const renderLivePane = (compactHeader: boolean) => (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      {compactHeader && (
        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50/90 px-3.5 py-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isStreaming ? 'bg-emerald-500 animate-pulse-dot' : 'bg-emerald-500'
              }`}
            />
            <span className="text-xs font-semibold text-zinc-900">
              Live FlashWeb Engine
            </span>
            <span className="hidden rounded bg-emerald-100/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-800 sm:inline">
              {finalTelemetry
                ? `${Math.round(finalTelemetry.tps)} tok/s · ${finalTelemetry.ttftMs ?? '--'}ms TTFT`
                : `${Math.round(liveTps)} tok/s · ${liveTtftMs ?? '--'}ms TTFT`}
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            {liveDone && finalTelemetry ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 font-semibold text-white">
                <CheckCircle2 className="h-3 w-3" />
                READY · {(finalTelemetry.elapsedMs / 1000).toFixed(2)}s
                {speedup ? ` · ${speedup}× faster!` : ''}
              </span>
            ) : (
              <span className="text-emerald-700 font-medium">
                Streaming {liveTokens} tok · {liveElapsedSec}s
              </span>
            )}
          </div>
        </div>
      )}

      <div className="relative flex-1 overflow-hidden">
        {liveDone ? (
          <>
            <iframe
              key={`${currentUrl}-${finalTelemetry?.elapsedMs ?? 0}`}
              title={`FlashWeb: ${currentUrl}`}
              sandbox="allow-scripts"
              srcDoc={bridgedHtml}
              className="h-full w-full border-0 bg-white"
            />
            {!compactHeader && finalTelemetry && (
              <div
                data-testid="flashweb-ready-pill"
                className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white/95 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-700 shadow-sm backdrop-blur-xs"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>READY</span>
                <span className="text-zinc-300">·</span>
                <span>{(finalTelemetry.elapsedMs / 1000).toFixed(2)}s</span>
                <span className="text-zinc-300">·</span>
                <span className="text-emerald-700 font-semibold">
                  {Math.round(finalTelemetry.tps)} tok/s
                </span>
                <span className="text-zinc-300">·</span>
                <span className="text-zinc-500">{finalTelemetry.engine}</span>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full w-full flex-col bg-[#0a0c10] text-zinc-200">
            <div className="flex items-center justify-between border-b border-zinc-800/90 px-4 py-2.5 font-mono text-xs">
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
                <span className="text-zinc-100">Materializing {currentUrl}</span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                <span>TTFT {liveTtftMs ? `${liveTtftMs}ms` : '...'}</span>
                <span className="text-emerald-400 font-semibold">
                  {Math.round(liveTps)} tok/s
                </span>
                <span>{liveTokens} tok</span>
                <span>{liveEngine}</span>
              </div>
            </div>
            <div className="flex-1 overflow-hidden p-4 font-mono text-[11px] leading-relaxed text-emerald-300/90">
              <pre className="h-full overflow-hidden whitespace-pre-wrap break-all">
                {streamRawHtml.slice(-2600) || 'Awaiting first token from edge stream...'}
                <span className="ml-0.5 inline-block h-3.5 w-1.5 bg-emerald-400 align-middle animate-pulse" />
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (!cloudRace) {
    return renderLivePane(false);
  }

  return (
    <div className="grid h-full w-full grid-cols-1 divide-y divide-zinc-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
      <div className="min-h-0 overflow-hidden">{renderLivePane(true)}</div>

      <div className="flex min-h-0 flex-col overflow-hidden bg-zinc-950 text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/95 px-3.5 py-2">
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-xs font-semibold text-zinc-100">
              Simulated {CLOUD_BASELINE_TPS} tok/s Cloud
            </span>
            <span className="hidden rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
              +{CLOUD_BASELINE_TTFT_MS}ms TTFT
            </span>
          </div>
          <div className="font-mono text-[11px]">
            {cloudProgress?.done ? (
              <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-zinc-300">
                Done · {(cloudProgress.totalCloudMs / 1000).toFixed(2)}s
              </span>
            ) : cloudProgress?.status === 'ttft' ? (
              <span className="text-amber-300">Waiting for TTFT...</span>
            ) : (
              <span className="text-amber-300">
                {cloudProgress?.revealedTokens ?? 0} / {totalTokens} tok ·{' '}
                {((cloudProgress?.remainingMs ?? 0) / 1000).toFixed(1)}s left
              </span>
            )}
          </div>
        </div>

        <div className="h-1 w-full bg-zinc-900">
          <div
            className="h-full bg-amber-400 transition-[width] duration-75"
            style={{ width: `${Math.round((cloudProgress?.progress ?? 0) * 100)}%` }}
          />
        </div>

        {liveDone && deltaEarlierSec && Number(deltaEarlierSec) > 0 && (
          <div className="flex items-center justify-between border-b border-amber-500/20 bg-amber-500/10 px-3.5 py-1.5 font-mono text-[11px] text-amber-200">
            <span>
              {cloudProgress?.done
                ? `FlashWeb finished ${deltaEarlierSec}s earlier (${speedup ?? 1}× faster)!`
                : `Left pane is ALREADY interactive · +${deltaEarlierSec}s and cloud is still crawling...`}
            </span>
            <span className="text-amber-400 font-semibold">
              {Math.round((cloudProgress?.progress ?? 0) * 100)}%
            </span>
          </div>
        )}

        <div className="relative flex-1 overflow-hidden">
          {cloudProgress?.done && cloudBridgedHtml ? (
            <iframe
              key={`cloud-${currentUrl}-${finalTelemetry?.elapsedMs ?? 0}`}
              title={`Cloud Baseline: ${currentUrl}`}
              sandbox="allow-scripts"
              srcDoc={cloudBridgedHtml}
              className="h-full w-full border-0 bg-white"
            />
          ) : (
            <div className="flex h-full flex-col p-4 font-mono text-[11px] leading-relaxed text-zinc-400">
              <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                <span>Exact Same HTML Token Playback @ {CLOUD_BASELINE_TPS} tok/s</span>
                <span>16.7ms / token</span>
              </div>
              <pre className="flex-1 overflow-hidden whitespace-pre-wrap break-all text-amber-200/80">
                {cloudVisibleSource.slice(-2400) ||
                  `Queued on standard cloud API (+${CLOUD_BASELINE_TTFT_MS}ms TTFT)...`}
                <span className="ml-0.5 inline-block h-3.5 w-1.5 bg-amber-400 align-middle animate-pulse" />
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
