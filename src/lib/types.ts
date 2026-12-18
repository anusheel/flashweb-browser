export type EngineKind = 'live-llm' | 'edge-fallback' | 'idle';

export interface PageTelemetry {
  ttftMs: number | null;
  elapsedMs: number;
  tokens: number;
  tps: number;
  engine: EngineKind;
}

export interface HistoryEntry {
  id: string;
  url: string;
  title: string;
  clickedLabel?: string;
  fromUrl?: string;
  rawHtml: string;
  bridgedHtml: string;
  telemetry: PageTelemetry;
  visitedAt: string;
}

export interface StreamPageOptions {
  url: string;
  clickedLabel?: string;
  fromUrl?: string;
  historyTitles?: string[];
  signal?: AbortSignal;
  onMeta?: (meta: { ttftMs: number; engine: EngineKind }) => void;
  onChunk?: (delta: string, accumulated: string, liveTokens: number, liveTps: number) => void;
  onDone?: (summary: {
    rawHtml: string;
    tokens: number;
    elapsedMs: number;
    tps: number;
    ttftMs: number;
    engine: EngineKind;
  }) => void;
}
