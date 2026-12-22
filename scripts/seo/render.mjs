// scripts/seo/render.mjs — HTML builders for the build-time prerenderer.
//
// Output shape: the real dist/index.html (so scripts/CSS/PWA boot exactly as
// in the SPA) with two regions swapped:
//   <!--seo:start--> … <!--seo:end-->   → this route's head
//   <div id="root"></div>              → this route's crawler-readable body
//
// React clears #root on boot, so the body is a graceful pre-hydration
// document (and a readable fallback if JS never loads), not a second app.

import {
  BRAND,
  SITE,
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_TITLE,
  esc,
  jsonLdSafe,
  truncate,
  absolute,
  humanDate,
  formatLabel,
  statusLabel,
  seasonLabel,
  ORGANIZATION_LD,
  WEBSITE_LD,
  WEBAPP_LD,
  webPageLd,
  breadcrumbLd,
} from './site.mjs';

export const SEO_START = '<!--seo:start-->';
export const SEO_END = '<!--seo:end-->';
export const ROOT_EMPTY = '<div id="root"></div>';

/**
 * Canonical resolver for documents served at a path they were not
 * prerendered for — fallback shells on hosts that rewrite unknown paths.
 * Byte-identical on every page so scripts/sync-csp.mjs hashes it once.
 * On prerendered pages it is a no-op (the canonical already matches).
 */
export const CANONICAL_RESOLVER = `<script>(function(){try{var p=location.pathname.replace(/\\/+$/,"")||"/";var u="${SITE}"+(p==="/"?"/":p);var h=document.head;var c=document.getElementById("canonical-link");if(!c){c=document.createElement("link");c.id="canonical-link";c.rel="canonical";h.appendChild(c);}if(c.getAttribute("href")!==u)c.setAttribute("href",u);var o=document.querySelector('meta[property="og:url"]');if(!o){o=document.createElement("meta");o.setAttribute("property","og:url");h.appendChild(o);}o.setAttribute("content",u);}catch(e){}})();</script>`;

const INDEX_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const NOINDEX_ROBOTS = 'noindex, nofollow';

const OG_IMAGE = `${SITE}/og-image.png`;

function jsonLdBlock(nodes) {
  // Site-wide nodes (Organization / WebSite / WebApplication) survive client
  // navigation; page-level nodes are tagged `data-seo="server"` so the
  // runtime useSeo() hook can replace them on route change instead of
  // stacking the previous page's schema on top of the new page.
  const persistent = (node) =>
    node?.['@id'] === `${SITE}/#organization` ||
    node?.['@id'] === `${SITE}/#website` ||
    node?.['@type'] === 'WebApplication';

  return nodes
    .filter(Boolean)
    .map(
      (node) =>
        `    <script type="application/ld+json"${
          persistent(node) ? '' : ' data-seo="server"'
        }>\n${jsonLdSafe(node)}\n    </script>`,
    )
    .join('\n');
}

/**
 * The whole SEO head region. `page`:
 *   { title, description, path, robots?, ogType?, image?, imageAlt?,
 *     keywords?, jsonLd?, noindex? }
 */
export function renderHead(page) {
  const canonical = absolute(page.path);
  const indexable = page.noindex !== true;
  const robots = indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS;
  const image = page.image || OG_IMAGE;
  const imageType = page.imageType || 'image/png';
  const imageAlt =
    page.imageAlt ||
    (page.title.includes(BRAND) ? page.title : `${page.title} | ${BRAND}`);
  const ogType = page.ogType || 'website';
  const omitCanonical = page.omitCanonical === true;
  const omitResolver = page.omitResolver === true;
  const canonicalTags = omitCanonical
    ? ''
    : `    <link rel="canonical" href="${esc(canonical)}" id="canonical-link" />\n${
        indexable
          ? `    <link rel="alternate" hreflang="en" href="${esc(canonical)}" />\n    <link rel="alternate" hreflang="x-default" href="${esc(canonical)}" />\n`
          : ''
      }`;

  return `${SEO_START}
    <title>${esc(page.title)}</title>
    <meta name="title" content="${esc(page.title)}" />
    <meta name="description" content="${esc(page.description)}" />
    <meta name="robots" content="${robots}" />
    <meta name="googlebot" content="${robots}" />
    <meta name="author" content="${esc(BRAND)}" />
    <meta name="application-name" content="${esc(BRAND)}" />
    <meta name="generator" content="Vite + React" />
    <meta name="referrer" content="origin-when-cross-origin" />
    <meta name="format-detection" content="telephone=no, email=no, address=no" />
    <meta name="theme-color" content="#070b14" />
${page.keywords ? `    <meta name="keywords" content="${esc(page.keywords)}" />\n` : ''}${canonicalTags}
    <meta property="og:type" content="${esc(ogType)}" />
    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.ogDescription || page.description)}" />
    <meta property="og:image" content="${esc(image)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:type" content="${esc(imageType)}" />
    <meta property="og:image:alt" content="${esc(imageAlt)}" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:site_name" content="${esc(BRAND)}" />
${omitCanonical ? '' : `    <meta property="og:url" content="${esc(canonical)}" />\n`}

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(page.title)}" />
    <meta name="twitter:description" content="${esc(page.ogDescription || page.description)}" />
    <meta name="twitter:image" content="${esc(image)}" />
    <meta name="twitter:image:alt" content="${esc(imageAlt)}" />

${jsonLdBlock(page.jsonLd || [])}
    ${omitResolver ? '' : CANONICAL_RESOLVER}
    ${SEO_END}`;
}

/**
 * Head entity graph for every page.
 * Google Site Name SEO rule: emit `@type: WebSite` ONLY on the homepage (`/`);
 * inner pages link back via `isPartOf: { "@id": "https://www.animesky.cv/#website" }`.
 */
export function baseJsonLd({
  path,
  title,
  description,
  type = 'WebPage',
  image,
  extra = [],
  webApp = false,
}) {
  const url = absolute(path);
  return [
    ORGANIZATION_LD,
    ...(path === '/' ? [WEBSITE_LD] : []),
    ...(webApp ? [WEBAPP_LD] : []),
    webPageLd({ url, name: title, description, type, image }),
    ...extra,
  ];
}

// ---------------------------------------------------------------------------
// Body shell
// ---------------------------------------------------------------------------

const SHELL_CSS = `
.ask{--ask-bg:#070b14;--ask-fg:#eef2f0;--ask-mut:#9aa6a1;--ask-acc:#ff8a72;background:var(--ask-bg);color:var(--ask-fg);font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.65;min-height:100svh;padding:clamp(1rem,3vw,2rem)}
.ask *{box-sizing:border-box}
.ask a{color:var(--ask-acc);text-decoration:none}
.ask a:hover,.ask a:focus-visible{text-decoration:underline}
.ask__wrap{max-width:72rem;margin:0 auto}
.ask h1{font-size:clamp(1.6rem,4vw,2.6rem);line-height:1.12;letter-spacing:-.02em;margin:1rem 0 .75rem}
.ask h2{font-size:clamp(1.05rem,2vw,1.3rem);line-height:1.3;margin:1.8rem 0 .5rem}
.ask h3{font-size:1rem;margin:1.2rem 0 .25rem}
.ask p,.ask li{color:#c9d3cf;max-width:68ch}
.ask .ask__lede{font-size:1.05rem;color:#dde5e1}
.ask .ask__kicker{margin:0;text-transform:uppercase;letter-spacing:.14em;font-size:.72rem;color:var(--ask-mut)}
.ask .ask__crumbs{display:flex;flex-wrap:wrap;gap:.4rem;list-style:none;padding:0;margin:0 0 1rem;font-size:.82rem;color:var(--ask-mut)}
.ask .ask__crumbs li+li::before{content:"/";margin-right:.4rem;color:#5d6864}
.ask .ask__links{display:flex;flex-wrap:wrap;gap:.5rem 1.1rem;list-style:none;padding:0;margin:1rem 0}
.ask .ask__titles{display:grid;gap:.35rem;padding:0;margin:.5rem 0;list-style:none}
.ask .ask__titles li{max-width:60ch}
.ask .ask__titles .ask__meta{color:var(--ask-mut);font-size:.85rem}
.ask dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.3rem 1rem;margin:.5rem 0}
.ask dt{color:var(--ask-mut)}
.ask dd{margin:0}
.ask footer{margin-top:2.5rem;border-top:1px solid #1c2421;padding-top:1rem;font-size:.85rem;color:var(--ask-mut)}
@media (max-width:560px){.ask dl{grid-template-columns:1fr}.ask dt{font-size:.8rem}}
.ask{visibility:hidden}
`;

export const BREADCRUMB = (items) =>
  `<nav aria-label="Breadcrumb"><ol class="ask__crumbs">${items
    .map((item, index) => {
      const label = esc(item.name);
      return item.path && index < items.length - 1
        ? `<li><a href="${esc(item.path)}">${label}</a></li>`
        : `<li aria-current="page">${label}</li>`;
    })
    .join('')}</ol></nav>`;

export const SITE_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Series', path: '/series' },
  { label: 'Movies', path: '/movies' },
  { label: 'Trending', path: '/trending' },
  { label: 'Schedule', path: '/schedule' },
  { label: 'Shorts', path: '/shorts' },
  { label: 'About', path: '/about' },
  { label: 'FAQ', path: '/faq' },
  { label: 'Privacy', path: '/privacy' },
  { label: 'Terms', path: '/terms' },
  { label: 'DMCA', path: '/dmca' },
  { label: 'Cookies', path: '/cookies' },
  { label: 'Community', path: '/community-guidelines' },
];

export function siteFooter() {
  return `<footer><nav aria-label="${esc(BRAND)}"><ul class="ask__links">${SITE_LINKS.map(
    (link) => `<li><a href="${esc(link.path)}">${esc(link.label)}</a></li>`,
  ).join(
    '',
  )}</ul><p>${esc(BRAND)} does not host, store, or distribute media files. Catalog data from AniList. Not affiliated with any anime studio or streaming network.</p></footer>`;
}

/**
 * Wrap body content in the pre-hydration shell.
 */
export function renderShell(body) {
  return `<div id="root"><div class="ask"><style>${SHELL_CSS}</style><div class="ask__wrap">${body}</div></div><noscript><style>.ask{visibility:visible}</style></noscript></div>`;
}

// ---------------------------------------------------------------------------
// Static pages
// ---------------------------------------------------------------------------

function collectionListItems(items, limit = 60) {
  if (!items || items.length === 0) return '';
  return `<ul class="ask__titles">${items
    .slice(0, limit)
    .map((item) => {
      const title = esc(item.titleText);
      const bits = [
        formatLabel(item.format),
        item.year ? String(item.year) : '',
        item.episodes ? `${item.episodes} ep` : '',
        item.score ? `${item.score}/100` : '',
      ].filter(Boolean);
      return `<li><a href="${esc(item.path)}">${title}</a> <span class="ask__meta">${esc(
        bits.join(' · '),
      )}</span></li>`;
    })
    .join('')}</ul>`;
}

function faqSection(faqs, heading = 'Frequently asked questions') {
  return `<section aria-labelledby="animesky-faq"><h2 id="animesky-faq">${esc(
    heading,
  )}</h2>${faqs
    .map(
      (item) =>
        `<h3 id="${esc(item.id)}">${esc(item.question)}</h3><p>${esc(item.answer)}</p>`,
    )
    .join('')}</section>`;
}

function sectionsHtml(sections) {
  return (sections || [])
    .map((section) => `<h2>${esc(section.h2)}</h2>${section.html}`)
    .join('\n');
}

export function renderStaticBody(
  page,
  { collectionItems = [], faqs = [] } = {},
) {
  const crumbs = [
    { name: 'Home', path: '/' },
    ...(page.path === '/' ? [] : [{ name: page.h1, path: null }]),
  ];

  const body = [
    BREADCRUMB(crumbs),
    `<p class="ask__kicker">${esc(page.kicker || BRAND)}</p>`,
    `<h1>${esc(page.h1)}</h1>`,
    `<p class="ask__lede">${esc(page.lede || page.description)}</p>`,
    ...(page.revision
      ? [`<p class="ask__meta">Last revised: ${esc(page.revision)}</p>`]
      : []),
    sectionsHtml(page.sections),
    ...(page.collection
      ? [
          `<h2>${esc(page.collectionHeading || 'Popular titles')}</h2>`,
          collectionListItems(collectionItems),
          `<p><a href="${esc(page.path === '/' ? '/trending' : page.path)}">Open the live ${esc(
            page.collection === 'airing' ? 'schedule' : 'catalog',
          )} →</a></p>`,
        ]
      : []),
    ...(page.faq ? [faqSection(faqs)] : []),
    `<nav aria-label="Site"><ul class="ask__links">${[
      { label: 'Browse series', path: '/series' },
      { label: 'Browse movies', path: '/movies' },
      { label: 'Airing schedule', path: '/schedule' },
      { label: 'Trending', path: '/trending' },
      { label: 'About', path: '/about' },
      { label: 'FAQ', path: '/faq' },
    ]
      .map(
        (link) => `<li><a href="${esc(link.path)}">${esc(link.label)}</a></li>`,
      )
      .join('')}</ul></nav>`,
  ].join('\n');

  return renderShell(`${body}${siteFooter()}`);
}

export function staticPageJsonLd(
  page,
  { faqs = [], collectionItems = [] } = {},
) {
  const extra = [breadcrumbLd(page.h1 || page.title, page.path)];
  if (page.faq && faqs.length > 0) {
    extra.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${absolute(page.path)}#faq`,
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    });
  }
  if (collectionItems.length > 0) {
    extra.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      '@id': `${absolute(page.path)}#items`,
      name: page.collectionHeading || page.h1 || page.title,
      numberOfItems: collectionItems.length,
      itemListElement: collectionItems.slice(0, 60).map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: absolute(item.path),
        name: item.titleText,
      })),
    });
  }
  return baseJsonLd({
    path: page.path,
    title: page.title,
    description: page.description,
    type: page.schema && page.schema !== 'FAQPage' ? page.schema : 'WebPage',
    extra,
    webApp: page.path === '/',
  });
}

// ---------------------------------------------------------------------------
// Anime pages
// ---------------------------------------------------------------------------

function animeFaqs(item) {
  const title = item.titleText;
  const faqs = [
    {
      id: 'free-to-watch',
      question: `Is ${title} free to watch?`,
      answer: `Yes. ${title} is free to watch on ${BRAND}, with no subscription and no payment details. Subtitled and dubbed versions are listed whenever a source provides them.`,
    },
  ];

  if (item.episodes > 0) {
    faqs.push({
      id: 'episode-count',
      question: `How many episodes does ${title} have?`,
      answer: `${title} has ${item.episodes} ${
        item.episodes === 1 ? 'episode' : 'episodes'
      }${item.status === 'RELEASING' ? ', and new episodes are still airing' : ''}. The full episode list is on the series page.`,
    });
  } else {
    faqs.push({
      id: 'episode-count',
      question: `How many episodes does ${title} have?`,
      answer: `The episode count for ${title} has not been published yet. The series page updates automatically when AniList lists new episodes.`,
    });
  }

  if (item.start) {
    faqs.push({
      id: 'release-date',
      question: `When did ${title} come out?`,
      answer: `${title} started airing on ${humanDate(item.start)}${
        item.studio ? ` and was animated by ${item.studio}` : ''
      }.`,
    });
  }

  if (item.genres?.length) {
    faqs.push({
      id: 'genre',
      question: `What genre is ${title}?`,
      answer: `${title} is listed as ${item.genres.join(', ')}. The series page groups it with related titles in the same genres.`,
    });
  }

  return faqs;
}

function episodeQuestionList(item) {
  if (!item.episodes || item.episodes <= 0) {
    return '<p>Episode numbers appear here as soon as the source publishes them.</p>';
  }
  const count = Math.min(Number(item.episodes), 36);
  const eps = Array.from(
    { length: count },
    (_, index) => `<li>Episode ${index + 1}</li>`,
  );
  const more =
    Number(item.episodes) > count
      ? `<li>…and ${Number(item.episodes) - count} more episodes</li>`
      : '';
  return `<ol>${eps.join('')}${more}</ol>`;
}

export function animePageData(item) {
  const title = item.titleText;
  const kind = item.format === 'MOVIE' ? 'movie' : 'series';
  const genres = (item.genres || []).join(', ');
  const desc = item.descText;
  const season = seasonLabel(item.season, item.year);
  const details = [
    ['Title', title],
    item.alt && item.alt !== title ? ['Japanese / romaji', item.alt] : null,
    ['Type', formatLabel(item.format)],
    ['Episodes', item.episodes ? String(item.episodes) : 'Not announced'],
    ['Status', statusLabel(item.status) || item.status],
    item.start ? ['First aired', humanDate(item.start)] : null,
    season ? ['Season', season] : null,
    item.studio ? ['Studio', item.studio] : null,
    item.score ? ['AniList score', `${item.score} / 100`] : null,
    genres ? ['Genres', genres] : null,
    ['Streaming', `Free on ${BRAND}, with subtitles and dub when available`],
  ].filter(Boolean);

  const detailList = `<dl>${details
    .map(([term, value]) => `<dt>${esc(term)}</dt><dd>${esc(value)}</dd>`)
    .join('')}</dl>`;

  const faqs = animeFaqs(item);

  return {
    kind,
    title,
    desc,
    genres,
    season,
    details,
    detailList,
    faqs,
    faqHtml: faqSection(faqs, `${title} — common questions`),
    episodeHtml: episodeQuestionList(item),
  };
}

export function animeSchema(item, pageKind) {
  const title = item.titleText;
  const url = absolute(pageKind === 'watch' ? item.watchPath : item.infoPath);
  const image = item.cover || undefined;
  const type = item.format === 'MOVIE' ? 'Movie' : 'TVSeries';

  const node = {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': `${absolute(item.infoPath)}#anime`,
    name: title,
    ...(item.alt && item.alt !== title ? { alternateName: item.alt } : {}),
    url: absolute(item.infoPath),
    ...(item.descText ? { description: item.descText } : {}),
    ...(image ? { image } : {}),
    ...(item.genres?.length ? { genre: item.genres } : {}),
    ...(item.start ? { startDate: item.start } : {}),
    ...(item.end ? { endDate: item.end } : {}),
    ...(item.episodes > 0 && type !== 'Movie'
      ? { numberOfEpisodes: item.episodes }
      : {}),
    inLanguage: 'ja',
    isAccessibleForFree: true,
    ...(item.studio
      ? { productionCompany: { '@type': 'Organization', name: item.studio } }
      : {}),
    sameAs: `https://anilist.co/anime/${item.id}`,
    provider: { '@id': `${SITE}/#organization` },
    isPartOf: { '@id': `${SITE}/#website` },
  };

  return { node, url, image };
}

export function renderAnimeBody(item, pageKind, related = []) {
  const data = animePageData(item);
  const isWatch = pageKind === 'watch';
  const parent = item.format === 'MOVIE' ? 'Movies' : 'Series';
  const parentPath = item.format === 'MOVIE' ? '/movies' : '/series';
  const canonicalPath = isWatch ? item.watchPath : item.infoPath;
  const otherPath = isWatch ? item.infoPath : item.watchPath;
  const otherLabel = isWatch
    ? `Synopsis, details and episode list for ${data.title}`
    : `Watch ${data.title} online`;

  const intro = isWatch
    ? `<p class="ask__lede">Watch ${esc(data.title)} online free on ${esc(BRAND)}. Stream ${
        item.episodes
          ? `all ${item.episodes} episodes`
          : 'the available episodes'
      } in HD with subtitles or an English dub, and pick up where you left off.</p>`
    : `<p class="ask__lede">Watch ${esc(data.title)} online free on ${esc(BRAND)}. ${esc(
        formatLabel(item.format),
      )}${
        item.episodes ? ` · ${item.episodes} episodes` : ''
      }${data.season ? ` · ${esc(data.season)}` : ''}${
        data.genres ? ` · ${esc(data.genres)}` : ''
      }. Stream in HD with subtitles and dub.</p>`;

  const sections = isWatch
    ? `<h2>${esc(data.title)} episodes</h2>${data.episodeHtml}
       <h2>How to watch ${esc(data.title)} on ${esc(BRAND)}</h2>
       <ol><li>Open the series page to check the synopsis, score and episode count.</li>
       <li>Start an episode from the player; subtitled and dubbed sources are selectable in the server and audio bar.</li>
       <li>Use the episode list to continue, and the watch-history page to resume later.</li></ol>`
    : `<h2>${esc(data.title)} synopsis</h2><p>${esc(
        data.desc || `${data.title} is listed in the ${BRAND} catalog.`,
      )}</p>
       <h2>${esc(data.title)}: details</h2>${data.detailList}
       <h2>Episodes</h2>${data.episodeHtml}
       <p><a href="${esc(item.watchPath)}">Watch ${esc(data.title)} online</a></p>`;

  const relatedBlock =
    related.length > 0
      ? `<h2>Related anime</h2>${collectionListItems(related, 8)}`
      : '';

  const body = [
    BREADCRUMB([
      { name: 'Home', path: '/' },
      { name: parent, path: parentPath },
      { name: data.title, path: canonicalPath },
    ]),
    `<p class="ask__kicker">${esc(
      isWatch ? 'Watch online' : formatLabel(item.format),
    )}</p>`,
    `<h1>${esc(
      isWatch
        ? `Watch ${data.title} online free`
        : `${data.title} — episodes, synopsis and where to watch`,
    )}</h1>`,
    intro,
    `<p><a href="${esc(otherPath)}">${esc(otherLabel)}</a></p>`,
    sections,
    data.faqHtml,
    relatedBlock,
    `<nav aria-label="Site"><ul class="ask__links">${SITE_LINKS.slice(0, 8)
      .map(
        (link) => `<li><a href="${esc(link.path)}">${esc(link.label)}</a></li>`,
      )
      .join('')}</ul></nav>`,
  ].join('\n');

  return renderShell(`${body}${siteFooter()}`);
}

export function renderAnimeHead(item, pageKind, suffix = '') {
  const data = animePageData(item);
  const isWatch = pageKind === 'watch';
  const canonicalPath = isWatch ? item.watchPath : item.infoPath;
  const type = item.format === 'MOVIE' ? 'video.movie' : 'video.tv_show';

  const name = suffix ? `${data.title}${suffix}` : data.title;
  const title = isWatch
    ? `Watch ${name} Online Free — Episodes & Dub | ${BRAND}`
    : `${name} — Watch ${formatLabel(item.format)} Online Free | ${BRAND}`;

  const rawDescription = isWatch
    ? `Watch ${data.title} online free on ${BRAND}. Stream ${
        item.episodes
          ? `all ${item.episodes} episodes`
          : 'the available episodes'
      } in HD with subtitles or an English dub.`
    : `Watch ${data.title} online for free on ${BRAND}. ${formatLabel(item.format)}${
        item.episodes ? ` · ${item.episodes} episodes` : ''
      }${data.genres ? ` · ${data.genres}` : ''}. Stream in HD with subtitles and dub.`;
  const description = truncate(rawDescription, 158);

  const keywords = [
    data.title,
    item.alt,
    `watch ${data.title} online`,
    `watch ${data.title} free`,
    ...(item.genres || []),
    "anime sky",
    'anime',
  ]
    .filter(Boolean)
    .join(', ');

  const { node } = animeSchema(item, pageKind);
  const parentName = item.format === 'MOVIE' ? 'Movies' : 'Series';
  const parentPath = item.format === 'MOVIE' ? '/movies' : '/series';
  const extra = [
    breadcrumbLd(data.title, canonicalPath, {
      name: parentName,
      path: parentPath,
    }),
  ];
  if (isWatch) {
    extra.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${absolute(canonicalPath)}#watch`,
      url: absolute(canonicalPath),
      name: `Watch ${data.title} online`,
      isPartOf: { '@id': `${SITE}/#website` },
      mainEntity: { '@id': `${absolute(item.infoPath)}#anime` },
      potentialAction: {
        '@type': 'WatchAction',
        target: absolute(item.watchPath),
      },
    });
  } else {
    extra.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${absolute(canonicalPath)}#faq`,
      mainEntity: data.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    });
  }

  return {
    head: renderHead({
      title,
      description,
      path: canonicalPath,
      ogType: type,
      image: `https://img.anili.st/media/${item.id}`,
      imageType: 'image/jpeg',
      imageAlt: `${data.title} | ${BRAND}`,
      ogDescription: truncate(data.desc, 200) || description,
      keywords,
      jsonLd: baseJsonLd({
        path: canonicalPath,
        title,
        description,
        type: 'WebPage',
        image: item.cover || undefined,
        extra: [node, ...extra],
      }),
    }),
    title,
    description,
    canonicalPath,
  };
}

/** Body for the neutral fallback shell (`/app.html`). */
export function renderFallbackBody() {
  return renderShell(
    [
      BREADCRUMB([
        { name: 'Home', path: '/' },
        { name: BRAND, path: null },
      ]),
      `<p class="ask__kicker">${esc(BRAND)}</p>`,
      `<h1>${esc(SITE_TITLE)}</h1>`,
      `<p class="ask__lede">${esc(SITE_DESCRIPTION)}</p>`,
      '<p>This page is loading the catalog. If the app does not start, use the links below.</p>',
      `<nav aria-label="Site"><ul class="ask__links">${SITE_LINKS.map(
        (link) => `<li><a href="${esc(link.path)}">${esc(link.label)}</a></li>`,
      ).join('')}</ul></nav>`,
      siteFooter(),
    ].join('\n'),
  );
}

export function renderFallbackHead() {
  const title = `Anime Catalog | ${BRAND}`;
  const description = SITE_DESCRIPTION;
  return {
    title,
    description,
    noindex: false,
    head: renderHead({
      title,
      description,
      keywords: SITE_KEYWORDS,
      path: '/app.html',
      omitCanonical: true,
      jsonLd: [ORGANIZATION_LD],
    }),
  };
}

/** Real 404 document (`dist/404.html`). */
export function renderNotFoundHead() {
  const title = `Page Not Found | ${BRAND}`;
  const description = `The page you requested does not exist. Browse anime series, movies and the airing schedule on ${BRAND}.`;
  return {
    title,
    description,
    noindex: true,
    head: renderHead({
      title,
      description,
      path: '/404.html',
      noindex: true,
      omitCanonical: true,
      omitResolver: true,
      jsonLd: [ORGANIZATION_LD],
    }),
  };
}

export function renderNotFoundBody() {
  return renderShell(
    [
      BREADCRUMB([
        { name: 'Home', path: '/' },
        { name: 'Page not found', path: null },
      ]),
      '<p class="ask__kicker">404</p>',
      '<h1>Page not found</h1>',
      '<p class="ask__lede">The page you requested does not exist, or it moved. The catalog and the links below are still available.</p>',
      `<nav aria-label="Site"><ul class="ask__links">${SITE_LINKS.map(
        (link) => `<li><a href="${esc(link.path)}">${esc(link.label)}</a></li>`,
      ).join('')}</ul></nav>`,
      siteFooter(),
    ].join('\n'),
  );
}

export function renderNoindexBody(page) {
  return renderShell(
    [
      BREADCRUMB([
        { name: 'Home', path: '/' },
        { name: page.h1, path: null },
      ]),
      `<h1>${esc(page.h1)}</h1>`,
      page.body,
      '<p><a href="/">Return to the catalog</a></p>',
      siteFooter(),
    ].join('\n'),
  );
}

// ---------------------------------------------------------------------------
// Document assembly
// ---------------------------------------------------------------------------

/** Replace the SEO region and #root in a built document. */
export function assembleDocument(baseHtml, { head, body, htmlAttrs = '' }) {
  const start = baseHtml.indexOf(SEO_START);
  const end = baseHtml.indexOf(SEO_END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error(
      `Base HTML is missing ${SEO_START} … ${SEO_END} markers — refusing to render.`,
    );
  }
  let out =
    baseHtml.slice(0, start) + head + baseHtml.slice(end + SEO_END.length);

  if (body) {
    const rootIndex = out.indexOf(ROOT_EMPTY);
    if (rootIndex === -1) {
      throw new Error(
        `Base HTML is missing ${ROOT_EMPTY} — refusing to render.`,
      );
    }
    out =
      out.slice(0, rootIndex) +
      body +
      out.slice(rootIndex + ROOT_EMPTY.length);
  }

  if (htmlAttrs) {
    out = out.replace(/<html\b([^>]*)>/i, `<html$1 ${htmlAttrs}>`);
  }
  return out;
}
