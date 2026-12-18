import { useState, type FormEvent } from 'react';
import { ArrowRight, Columns2, Globe, Sparkles, Zap } from 'lucide-react';
import { BOOKMARK_PORTALS, type BookmarkPortal } from '../lib/flashwebCore.mjs';

interface NewTabPortalProps {
  onNavigate: (url: string, options?: { startRace?: boolean }) => void;
  cloudRace: boolean;
  onToggleCloudRace: () => void;
}

export function NewTabPortal({
  onNavigate,
  cloudRace,
  onToggleCloudRace,
}: NewTabPortalProps) {
  const [draftUrl, setDraftUrl] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const target = draftUrl.trim() || 'mars-stock-exchange.app';
    onNavigate(target);
  };

  const handleLaunchRace = () => {
    const target = draftUrl.trim() || 'mars-stock-exchange.app';
    onNavigate(target, { startRace: true });
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto bg-[#fafafa] px-5 py-10">
      <div className="w-full max-w-4xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-medium tracking-wide text-zinc-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>ZERO PRE-EXISTING PAGES · REAL-TIME WEB SYNTHESIS</span>
          </div>

          <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
            A browser for websites that don&apos;t exist yet.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-500 sm:text-[15px]">
            Type any made-up URL or click a portal below. Every page and every link you click
            streams live into existence in ~1.2 seconds at 450+ tok/s.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-7 flex w-full max-w-2xl flex-col gap-2.5 sm:flex-row"
          >
            <div className="flex flex-1 items-center overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs transition-all focus-within:border-zinc-900 focus-within:ring-2 focus-within:ring-zinc-900/5">
              <span className="select-none border-r border-zinc-100 bg-zinc-50 px-3 py-3 font-mono text-xs font-medium text-zinc-500">
                flash://
              </span>
              <input
                type="text"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="mars-stock-exchange.app  or invent any URL..."
                aria-label="Invent a FlashWeb URL"
                className="w-full bg-transparent px-3 py-3 font-mono text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-zinc-800 cursor-pointer"
            >
              <span>Open</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleLaunchRace}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 px-4 py-1.5 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100 cursor-pointer"
            >
              <Columns2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Race vs. 60 tok/s Cloud &rarr;</span>
            </button>
            <button
              type="button"
              onClick={onToggleCloudRace}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-900 cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 text-zinc-500" />
              <span>Split-screen race: {cloudRace ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        <div className="mt-9">
          <div className="mb-3 flex items-center justify-between px-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Instant Portals · Click Any Made-Up URL
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
              <Sparkles className="h-3 w-3" />
              Every link inside every page works
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {BOOKMARK_PORTALS.map((portal: BookmarkPortal) => (
              <button
                key={portal.url}
                type="button"
                onClick={() => onNavigate(portal.url)}
                className="group flex flex-col justify-between rounded-xl border border-zinc-200/90 bg-white p-3.5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-sm cursor-pointer"
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-black/5"
                      style={{ backgroundColor: portal.bgPreview }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: portal.dotColor }}
                      />
                    </span>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                      {portal.themeLabel}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-zinc-900 group-hover:text-emerald-700 transition-colors">
                    {portal.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500">{portal.tagline}</p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2.5 font-mono text-[11px] text-zinc-500">
                  <span className="truncate flex items-center gap-1">
                    <Globe className="h-3 w-3 shrink-0 text-zinc-400" />
                    <span className="truncate">{portal.displayUrl}</span>
                  </span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-900" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
