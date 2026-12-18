# FlashWeb — The Zero-Latency Infinite Browser

**A browser for websites that don't exist yet.**

Type any made-up `flash://` URL — or click any link inside a generated page — and FlashWeb streams a complete, interactive HTML+CSS+JS web application into existence in **~1.1–1.4 seconds** over Edge Server-Sent Events (`430–460+ tok/s`, `~90 ms` TTFT on high-speed OpenAI-compatible inference).

## Highlights

- **Infinite Click-Through Web (`FLASHWEB_NAV` Bridge):** Every generated page ships with 4–6 real `<a href="/...">` sub-page links. Clicking any link inside the sandboxed `<iframe sandbox="allow-scripts">` resolves relative and cross-domain `flash://` paths and streams the next page seamlessly while maintaining Back/Forward history.
- **Split-Screen Speed Race (`vs. 60 tok/s Cloud`):** Toggle side-by-side playback at any time to compare live high-speed streaming against a simulated `60 tok/s` (`+450 ms` TTFT) baseline playing back the exact same HTML tokens in real time.
- **5 Instant Made-Up Portals:**
  - `flash://mars-stock-exchange.app` — Orbital commodities orderbook & He-3 futures
  - `flash://1998-bloomberg.os` — Retro amber CRT terminal & equity wire tape
  - `flash://apollo-flight-deck.sim` — Lunar descent telemetry & RCS thruster deck
  - `flash://vc-term-sheet.game` — Interactive Sand Hill Road founder negotiation simulator
  - `flash://cfo-war-room.ai` — Live SaaS runway, ARR & burn scenario deck
- **Self-Contained Vercel Edge API (`api/browse.ts`):** Zero relative imports, optional assistant prefill for sub-100ms TTFT, strict same-origin enforcement on Vercel, per-IP sliding-window rate limiting (`30 req / 60s`), and rich deterministic HTML fallbacks when no LLM endpoint is configured.
- **`@uisdk` (`navigator.modelContext`) Ready:** Exposes `navigate_flash_url`, `toggle_cloud_race`, `go_back_history`, and `export_current_page_html` via `navigator.modelContext` and `window.__UI_SDK__`.

## Quick Start

```bash
npm install
npm run dev
```

Without environment variables configured, `/api/browse` streams deterministic interactive HTML fallbacks so you can test the full infinite-link browser locally in seconds.

### Connecting a High-Speed OpenAI-Compatible Endpoint

Copy `.env.example` to `.env.local` (or set Production env vars in Vercel):

```bash
LLM_BASE_URL=https://api.example.com/v1
LLM_MODEL=your-fast-model-id
LLM_API_KEY=your-api-key
LLM_JSON_PREFILL=1
```

## Verification

```bash
npm run typecheck
npm run build
npm test
```

## License

MIT — see [LICENSE](./LICENSE).
