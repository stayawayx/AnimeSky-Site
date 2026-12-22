// scripts/seo/site.mjs — shared SEO primitives for the build-time
// prerenderer, the sitemap generator and the SEO verifier.
//
// Everything here is plain Node (no dependencies, no TypeScript) because it
// runs after `vite build`, when the app bundle no longer exists. The runtime
// React app keeps owning titles/canonicals after hydration via
// src/utils/seo.ts; this module is what crawlers get BEFORE hydration.

import fs from 'node:fs';
import path from 'node:path';

export const SITE = "https://www.animesky.cv";
export const BRAND = "Anime Sky";
export const SITE_HOST = "www.animesky.cv";
export const SITE_TITLE = "Anime Sky - Watch Anime Cartoons in Your Language – Hindi, Tamil & Telugu";
export const SITE_DESCRIPTION = "Watch Anime Cartoons in Your Language – Hindi, Tamil & Telugu";
export const SITE_KEYWORDS = "anime sky, animesky, animesky.cv, watch anime hindi, hindi dubbed anime, tamil dubbed anime, telugu dubbed anime, anime cartoons hindi, watch anime online free, indian anime streaming, hindi sub dub anime, doraemon, shinchan, naruto hindi, jujutsu kaisen hindi, demon slayer hindi, one piece hindi";
export const OG_IMAGE = `${SITE}/og-image.png`;
export const LOGO = `${SITE}/icons/icon-512.png`;
export const DISCORD_URL = "https://discord.animesky.cv";
export const TELEGRAM_URL = "https://telegram.animesky.cv";
export const TWITTER_URL = "https://x.animesky.cv";
export const CONTACT_EMAIL = "contact@animesky.cv";
export const DMCA_EMAIL = "dmca@animesky.cv";

export const INDEX_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const NOINDEX_ROBOTS = 'noindex, nofollow';

// Build inputs / outputs.
export const CATALOG_FILE = path.resolve('content/anime-catalog.json');
export const DIST_DIR = path.resolve('dist');

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** HTML-escape a value for text nodes and double-quoted attributes. */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Escape a string for embedding inside a JSON-LD <script> block. */
export function jsonLdSafe(value) {
  // `</script>` inside a JSON string would terminate the block. JSON's
  // \u003c escape keeps the JSON valid and the HTML parser happy.
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** Strip AniList's light HTML (mostly <br>) and collapse whitespace. */
export function stripTags(html) {
  return String(html ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Trim to a whole-word prefix (never mid-word) with an ellipsis. */
export function truncate(text, max) {
  const value = String(text ?? '').trim();
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const at = cut.lastIndexOf(' ');
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[,;:\-.]+$/, '');
}

/**
 * Canonical anime slug — MUST stay byte-identical to
 * src/hooks/useApi.ts animeSlug(), src/utils/animePaths.ts
 * canonicalAnimeSlug() and the sitemap generator.
 */
export function animeSlug(title, fallback = 'anime') {
  const raw = (title && (title.english || title.romaji)) || fallback;
  return (
    String(raw)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  );
}

export function displayTitle(item) {
  return (
    item.title?.english ||
    item.title?.romaji ||
    item.title?.native ||
    `Anime #${item.id}`
  );
}

export function infoPath(item) {
  return `/info/${item.id}/${animeSlug(item.title)}`;
}

export function watchPath(item) {
  return `/watch/${item.id}/${animeSlug(item.title)}`;
}

export function absolute(pathname) {
  if (!pathname || pathname === '/') return `${SITE}/`;
  return `${SITE}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}

/** Unix seconds → YYYY-MM-DD (UTC). */
export function isoDate(unixSeconds) {
  if (!Number.isFinite(Number(unixSeconds)) || Number(unixSeconds) <= 0) {
    return null;
  }
  return new Date(Number(unixSeconds) * 1000).toISOString().slice(0, 10);
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** YYYY-MM-DD → "Apr 7, 2013" without timezone drift. */
export function humanDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!m) return '';
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return '';
  return `${month} ${Number(m[3])}, ${m[1]}`;
}

/** YYYY-MM-DD → {year, month, day} for schema.org. */
export function isoParts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function formatLabel(format) {
  return (
    {
      TV: 'TV series',
      TV_SHORT: 'TV short',
      MOVIE: 'Movie',
      SPECIAL: 'Special',
      OVA: 'OVA',
      ONA: 'ONA',
      MUSIC: 'Music',
    }[format] ||
    (format ? String(format).toLowerCase().replace(/_/g, ' ') : 'Anime')
  );
}

export function statusLabel(status) {
  return (
    {
      FINISHED: 'Finished airing',
      RELEASING: 'Currently airing',
      NOT_YET_RELEASED: 'Upcoming',
      CANCELLED: 'Cancelled',
      HIATUS: 'On hiatus',
    }[status] || ''
  );
}

export function seasonLabel(season, year) {
  const seasons = {
    WINTER: 'Winter',
    SPRING: 'Spring',
    SUMMER: 'Summer',
    FALL: 'Fall',
  };
  const s = seasons[season];
  if (s && year) return `${s} ${year}`;
  return year ? String(year) : '';
}

// ---------------------------------------------------------------------------
// Entity graph (stable @id references reused by every page)
// Google Site Name SEO rule: single unambiguous name ("Anime Sky")
// with NO domain-style alternateName, and WebSite emitted ONLY on `/`.
// ---------------------------------------------------------------------------

export const ORGANIZATION_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE}/#organization`,
  name: BRAND,
  url: `${SITE}/`,
  logo: {
    '@type': 'ImageObject',
    url: LOGO,
    width: 512,
    height: 512,
  },
  description: SITE_DESCRIPTION,
  foundingDate: '2026',
  sameAs: [DISCORD_URL, TELEGRAM_URL, TWITTER_URL],
  contactPoint: [
    {
      '@type': 'ContactPoint',
      contactType: 'copyright',
      email: DMCA_EMAIL,
      url: `${SITE}/dmca`,
    },
    {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: CONTACT_EMAIL,
      url: `${SITE}/about`,
    },
  ],
};

export const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: BRAND,
  url: `${SITE}/`,
  description: SITE_DESCRIPTION,
  inLanguage: "en-US",
  publisher: { '@id': `${SITE}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${SITE}/search?query={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
};

export const WEBAPP_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: BRAND,
  url: `${SITE}/`,
  applicationCategory: 'EntertainmentApplication',
  operatingSystem: 'Web Browser',
  browserRequirements: 'Requires JavaScript. Requires HTML5.',
  isAccessibleForFree: true,
  description: SITE_DESCRIPTION,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
    description: 'Free to use',
  },
  provider: { '@id': `${SITE}/#organization` },
  featureList: [
    'Watch anime online free in HD',
    'Subtitles and dubbed anime support',
    'Browse by genre',
    'Airing schedule',
    'Top rated anime',
    'Most popular anime',
    'Anime movies',
    'TV series catalog',
    'MyAnimeList and AniList sync',
    'Search anime',
  ],
};

/** WebPage node for a route, wired into the Organization/WebSite graph. */
export function webPageLd({ url, name, description, type = 'WebPage', image }) {
  return {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': `${url}#webpage`,
    url,
    name,
    ...(description ? { description } : {}),
    ...(image
      ? { primaryImageOfPage: { '@type': 'ImageObject', url: image } }
      : {}),
    isPartOf: { '@id': `${SITE}/#website` },
    about: { '@id': `${SITE}/#organization` },
    inLanguage: "en-US",
  };
}

/** Home → current page breadcrumb (2 levels). */
export function breadcrumbLd(name, pathname, parent) {
  const items = [{ name: 'Home', item: `${SITE}/` }];
  if (parent) items.push({ name: parent.name, item: absolute(parent.path) });
  items.push({ name, item: absolute(pathname) });
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      item: entry.item,
    })),
  };
}

// ---------------------------------------------------------------------------
// Catalog loader
// ---------------------------------------------------------------------------

/**
 * Read the committed AniList snapshot used for prerendering + sitemaps.
 * Entries are validated once, so a broken catalog fails the build loudly
 * instead of emitting duplicate or dead URLs.
 */
export function loadCatalog(file = CATALOG_FILE) {
  if (!fs.existsSync(file)) {
    throw new Error(
      `Missing ${path.relative(process.cwd(), file)}. Run \`npm run catalog\` first.`,
    );
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('Anime catalog is empty — refusing to prerender.');
  }

  const seen = new Set();
  const items = [];
  for (const entry of raw) {
    const id = Number(entry?.id);
    if (!Number.isInteger(id) || id <= 0) continue;
    if (seen.has(id)) continue;
    const title = displayTitle(entry);
    if (!title) continue;
    seen.add(id);
    items.push({
      ...entry,
      id,
      title: entry.title || {},
      slug: animeSlug(entry.title),
      infoPath: infoPath({ ...entry, id }),
      watchPath: watchPath({ ...entry, id }),
    });
  }

  if (items.length === 0) {
    throw new Error(
      'Anime catalog has no usable rows — refusing to prerender.',
    );
  }

  // Deterministic order: popularity desc, then id asc. Shard 1 then holds
  // the titles with the most search demand.
  items.sort(
    (a, b) =>
      (Number(b.popularity) || 0) - (Number(a.popularity) || 0) || a.id - b.id,
  );
  return items;
}

/** Catalog slice that is actually prerendered and listed in the sitemap. */
export function prerenderItems(
  catalog,
  limit = Number(process.env.SEO_PRERENDER_LIMIT || 2000),
) {
  const cap = Number.isFinite(limit) && limit > 0 ? limit : 2000;
  return catalog.slice(0, cap);
}

/** Latest real `updatedAt` in the catalog, for sitemap freshness checks. */
export function catalogLastmod(items) {
  let latest = 0;
  for (const item of items) {
    const t = Number(item.updated) || 0;
    if (t > latest) latest = t;
  }
  return isoDate(latest);
}
