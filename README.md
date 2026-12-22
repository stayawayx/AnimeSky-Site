# Anime Sky

Watch anime online free at **[www.animesky.cv](https://www.animesky.cv)**. Stream subbed and dubbed anime instantly in HD with AniList catalog metadata, multi-server PlayAPI streaming, optional Supabase accounts, and MyAnimeList / AniList library sync.

## Stack

- **Frontend:** React 19, TypeScript, Vite 8, styled-components, PWA (`vite-plugin-pwa`)
- **Edge API:** Cloudflare Pages Functions (`functions/api/v1/*`) — episode metadata (AniZip + AniList + TMDB), transparent title logos, track counts, ratings, notifications, and MAL / AniList OAuth sync
- **Video Playback:** Multi-server HD embed integration (`anime.playapi.cyou`) with bidirectional audio & server switching and watch-progress tracking
- **Accounts & Sync:** Optional Supabase Auth + database for cross-device bookmarks, history, ratings, and MAL / AniList sync
- **SEO & Prerendering:** Static build-time HTML prerendering (`scripts/prerender.mjs`), sharded sitemaps (`scripts/generate-sitemap.mjs`), CSP hash sync (`scripts/sync-csp.mjs`), and automated SEO verification (`scripts/verify-seo.mjs`)

## Development

```bash
npm ci
npm run dev
```

`npm run dev` runs Vite on `http://localhost:3000` with the in-process Cloudflare Pages Functions dev middleware serving `/api/v1/*`. Copy `.env.example` to `.env` and `.dev.vars.example` to `.dev.vars` to configure Supabase, TMDB, MAL, and AniList keys.

## Production Build (Cloudflare Pages)

```bash
npm run build:pages
```

Builds the Vite bundle, generates sitemaps and `llms-full.txt`, prerenders static and catalog HTML routes into `dist/`, syncs CSP script hashes, runs the secret scan, and validates SEO invariants.

## Contact & Community

- **Website:** [https://www.animesky.cv](https://www.animesky.cv)
- **General Contact:** contact@animesky.cv
- **Copyright / DMCA:** dmca@animesky.cv
- **Discord:** [https://discord.animesky.cv](https://discord.animesky.cv)
- **Telegram:** [https://telegram.animesky.cv](https://telegram.animesky.cv)
- **X (Twitter):** [https://x.animesky.cv](https://x.animesky.cv)
