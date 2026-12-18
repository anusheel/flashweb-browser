export interface BookmarkPortal {
  url: string;
  displayUrl: string;
  title: string;
  tagline: string;
  themeLabel: string;
  accent: string;
  bgPreview: string;
  dotColor: string;
}

export interface ParsedFlashUrl {
  normalized: string;
  host: string;
  pathname: string;
  search: string;
}

export interface CloudRaceProgress {
  status: 'ttft' | 'streaming' | 'done';
  revealedTokens: number;
  progress: number;
  done: boolean;
  totalCloudMs: number;
  remainingMs: number;
}

export const CLOUD_BASELINE_TPS: number;
export const CLOUD_BASELINE_TTFT_MS: number;
export const MAX_URL_LENGTH: number;
export const BOOKMARK_PORTALS: BookmarkPortal[];

export function stripFlashScheme(url: string): string;
export function normalizeFlashUrl(raw: string): string;
export function parseFlashUrl(url: string): ParsedFlashUrl;
export function resolveFlashLink(href: string, currentUrl: string): string | null;
export function extractPageTitle(html: string, fallbackUrl: string): string;
export function stripMarkdownFences(raw: string): string;
export function stripExternalResources(html: string): string;
export function injectFlashWebBridge(rawHtml: string, currentUrl: string): string;
export function computeCloudRaceProgress(
  elapsedMs: number,
  totalTokens: number,
  cloudTps?: number,
  cloudTtftMs?: number
): CloudRaceProgress;
export function computeSpeedup(liveElapsedMs: number, cloudTotalMs: number): number;
export function buildFallbackPage(rawUrl: string, clickedLabel?: string, fromUrl?: string): string;
