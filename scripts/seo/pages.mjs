// scripts/seo/pages.mjs — the indexable static surface of www.animesky.cv.
//
// One entry per route in src/App.tsx. `title`, `description`, `h1` and the
// prose are the source used by scripts/prerender.mjs to build the HTML a
// crawler sees before React hydrates. Keep the wording aligned with the
// React page it mirrors (Faq.tsx imports src/data/faqs.json, which this
// module also reads, so those two can never drift).

import fs from 'node:fs';
import path from 'node:path';
import {
  BRAND,
  CONTACT_EMAIL,
  DMCA_EMAIL,
  SITE_DESCRIPTION,
  SITE_HOST,
  SITE_KEYWORDS,
  SITE_TITLE,
} from './site.mjs';

/** Bump when the prose on a static page changes (sitemap lastmod). */
export const CONTENT_UPDATED = '2026-12-22';

const faqs = JSON.parse(
  fs.readFileSync(path.resolve('src/data/faqs.json'), 'utf8'),
);

export const FAQS = faqs;

export const STATIC_PAGES = [
  {
    path: '/',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    keywords: SITE_KEYWORDS,
    h1: "Anime Sky — Watch Anime Cartoons in Hindi, Tamil & Telugu",
    kicker: BRAND,
    lede: "Watch Anime Cartoons in Your Language – Hindi, Tamil & Telugu on Anime Sky. Stream trending anime series, movies, and classic cartoons online free in HD.",
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '1.0',
    collection: 'trending',
    collectionHeading: `Most-watched anime on ${BRAND}`,
    sections: [
      {
        h2: `What can you watch on ${BRAND}?`,
        html: '<p>The catalog is built from AniList metadata: currently airing TV anime, finished series, movies, OVAs, ONAs and specials. Every title page lists the synopsis, episode count, genres, score and airing status, and links directly to the HD episode player.</p>',
      },
      {
        h2: `Is ${BRAND} free to use?`,
        html: '<p>Yes. There is no subscription, no paywall and no payment details. An optional free account syncs bookmarks, watch history, ratings, and MyAnimeList or AniList progress across devices. Voluntary community support via USDT (TRC20 or BEP20) covers hosting and never unlocks gated features.</p>',
      },
      {
        h2: 'How does streaming work?',
        html: `<p>Open a title, pick an episode, and ${BRAND} loads fast multi-server HD streams for that episode. Subtitled and dubbed versions are selectable inside the player and server controls. If one server is slow, switch servers immediately without losing your place.</p>`,
      },
      {
        h2: 'Where does the anime data come from?',
        html: '<p>Titles, cover art, descriptions, scores and airing schedules come from <a href="https://anilist.co" rel="noopener">AniList</a>, with AniZip and TMDB enrichment for episode artwork and details.</p>',
      },
      {
        h2: `Can I install ${BRAND} on my phone?`,
        html: `<p>Yes. ${BRAND} is a Progressive Web App: open it in a modern browser and choose “Add to Home Screen” (iOS) or “Install app” (Android/Chrome) to get a full-screen, app-like experience without an app store.</p>`,
      },
    ],
  },

  {
    path: '/series',
    title: `Anime Series — Watch TV Anime Online Free | ${BRAND}`,
    description: `Browse ongoing and complete anime series on ${BRAND}. Ongoing shows and finished classics, ordered by popularity, score or release date, streaming free in HD with subtitles and dubs.`,
    h1: 'Anime series',
    kicker: 'Browse shows',
    lede: 'Ongoing and complete series, ordered by what people are watching now. Open any title for its synopsis, episode list and player.',
    schema: 'CollectionPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '0.8',
    collection: 'series',
    collectionHeading: 'Popular anime series',
  },

  {
    path: '/movies',
    title: `Anime Movies — Watch Anime Films Online Free | ${BRAND}`,
    description: `Browse anime films on ${BRAND} — feature-length stories from the AniList catalog, streaming free in HD with subtitles and dubs. Every film links to its synopsis and player.`,
    h1: 'Anime movies',
    kicker: 'Browse films',
    lede: `Feature films from the ${BRAND} catalog — long-form stories, one sitting. Open any film for its synopsis, runtime and player.`,
    schema: 'CollectionPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '0.8',
    collection: 'movies',
    collectionHeading: 'Popular anime movies',
  },

  {
    path: '/trending',
    title: `Trending Anime — Most Popular This Season | ${BRAND}`,
    description: `Browse the top trending anime by season and year on ${BRAND}. Discover the most popular airing, upcoming, and classic titles — watch online free in HD with subtitles and dubs.`,
    h1: 'Trending and most popular anime',
    kicker: 'What people watch',
    lede: `The titles drawing the most attention on ${BRAND} right now, ranked by AniList popularity. Updated as the season and the catalog change.`,
    schema: 'CollectionPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '0.8',
    collection: 'trending',
    collectionHeading: 'Trending anime',
  },

  {
    path: '/schedule',
    title: `Anime Schedule — Airing Calendar | ${BRAND}`,
    description: `Check the latest anime airing schedule on ${BRAND}. Find out what anime episodes are airing today and this season, grouped by weekday and linked to each series.`,
    h1: 'Anime airing schedule',
    kicker: 'Airing calendar',
    lede: 'What is airing today and this season. The live schedule groups episodes by weekday and refreshes from AniList as episodes air.',
    schema: 'CollectionPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '0.7',
    collection: 'airing',
    collectionHeading: 'Currently airing anime',
    sections: [
      {
        h2: 'How the schedule works',
        html: `<p>AniList publishes the next airing episode for every ongoing series. ${BRAND} reads that feed, groups it by day and shows the broadcast time. Times are shown in your local timezone, so the list matches the clock on your device.</p>`,
      },
      {
        h2: 'Where to watch an episode after it airs',
        html: '<p>Open any series from the schedule to see its episode list. New episodes normally appear shortly after they air; if a source has not published yet, the episode page will offer the servers that are available.</p>',
      },
    ],
  },

  {
    path: '/shorts',
    title: `Shorts — Anime Trailers | ${BRAND}`,
    description: `Watch anime trailers and teasers in a fast vertical feed on ${BRAND}. Swipe through upcoming and airing series, then open the full title page to watch.`,
    h1: 'Anime trailers and shorts',
    kicker: 'Trailers',
    lede: 'A vertical feed of anime trailers and teasers. Swipe through upcoming and airing series, then open the full title page to watch.',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'weekly',
    priority: '0.5',
    sections: [
      {
        h2: 'What are Shorts?',
        html: '<p>Shorts is a trailer-first way to discover anime. Each card plays a short promotional video for a series in the catalog; open the card to reach the full title page, its synopsis and the episode list.</p>',
      },
      {
        h2: 'Finding something to watch',
        html: '<p>If you would rather browse than swipe, the <a href="/trending">trending page</a> ranks titles by popularity, <a href="/series">series</a> and <a href="/movies">movies</a> list the catalog by type, and the <a href="/schedule">schedule</a> shows what is airing this week.</p>',
      },
    ],
  },

  {
    path: '/about',
    title: `About ${BRAND} — Watch Anime Online Free | ${BRAND}`,
    description: `Learn about ${BRAND} — a free anime streaming site powered by AniList metadata, with HD sub and dub playback, no ads, and optional cloud sync.`,
    h1: `About ${BRAND}`,
    kicker: `About ${BRAND}`,
    lede: `${BRAND} is a free platform for discovering and watching anime online. It is built around the catalog: one clear shelf, a fast HD player that stays out of the way, and an account you only need when you want one.`,
    schema: 'AboutPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.5',
    sections: [
      {
        h2: `What ${BRAND} is`,
        html: `<p>${BRAND} is an anime streaming site where you can watch in HD with subtitles or dubbing. The catalog, cover art, scores and airing schedule come from AniList; playback is provided via third-party streaming servers. ${BRAND} is an independent media client and is not affiliated with AniList, TMDB, or any anime studio.</p>`,
      },
      {
        h2: 'Why it exists',
        html: `<p>Most streaming sites bury the catalog under clutter, banners and account walls. ${BRAND} focuses on a searchable catalog, a clean title page, multi-server HD playback, and optional MyAnimeList / AniList sync across desktop and mobile.</p>`,
      },
      {
        h2: `Is ${BRAND} safe?`,
        html: `<p>${BRAND} does not ask for payment details or identity documents, browsing works without signing in, and the site runs no intrusive advertising. Guest history and bookmarks stay in your own browser. An account is optional and only exists for cross-device sync.</p>`,
      },
      {
        h2: 'Keeping the lights on',
        html: `<p>${BRAND} stays free because the community supports it voluntarily via USDT (TRC20 on TRON or BEP20 on BSC). Support covers hosting and uptime; it never unlocks gated features and there is no paid tier.</p>`,
      },
      {
        h2: 'Contact',
        html: `<p>For general questions, title requests, or bug reports, email <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>. Copyright notices follow the process on the <a href="/dmca">DMCA &amp; copyright page</a> (<a href="mailto:${DMCA_EMAIL}">${DMCA_EMAIL}</a>). Check the <a href="/faq">FAQ</a> for quick answers.</p>`,
      },
    ],
  },

  {
    path: '/faq',
    title: `Frequently Asked Questions | ${BRAND}`,
    description: `Answers to common questions about ${BRAND}: what it is, whether it is free and safe, English sub and dub support, where the data comes from, devices, privacy and how to report a broken video.`,
    h1: 'Frequently asked questions',
    kicker: 'Q&A',
    lede: `Quick answers about ${BRAND} — what the site is, how it stays free, which languages it streams, where the data comes from and how to report a problem.`,
    schema: 'FAQPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.6',
    faq: true,
  },

  {
    path: '/privacy',
    title: `Privacy Policy | ${BRAND}`,
    description: `Privacy policy for ${BRAND} — what information the site may handle, why it is needed, which parts stay in your browser, and the choices you have.`,
    h1: 'Privacy Policy',
    kicker: 'Privacy & data controls',
    lede: `This policy describes the information ${BRAND} may handle, why it is needed, which parts stay in your browser, and which parts are processed by third-party providers.`,
    revision: 'December 22, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'What stays in your browser',
        html: '<p>Guest watch history, bookmarks, settings and episode ratings are stored in your own browser’s local storage. They are not uploaded unless you sign in and enable sync.</p>',
      },
      {
        h2: 'What an account adds',
        html: '<p>An optional account stores the library data you choose to sync — bookmarks, watch history, ratings and external MyAnimeList/AniList links — so it follows you across devices. Accounts are handled by Supabase; passwords are never stored by the client.</p>',
      },
      {
        h2: 'Third-party requests',
        html: '<p>Metadata requests go to AniList (with AniZip and TMDB enrichment for episode artwork and details). Loading a page may disclose your IP address and request headers to those providers, as with any website that loads remote data.</p>',
      },
      {
        h2: 'Your choices',
        html: '<p>You can browse and watch without an account, clear local storage at any time from your browser settings, and delete an account from Settings when signed in. The site runs no advertising and sets no advertising cookies.</p>',
      },
    ],
  },

  {
    path: '/terms',
    title: `Terms of Service | ${BRAND}`,
    description: `Terms of service for ${BRAND} — how the anime catalog, account features, community tools, and third-party metadata sources fit together.`,
    h1: 'Terms of Service',
    kicker: `Using ${BRAND}`,
    lede: `These terms explain how ${BRAND}’s web experience, account features, community tools, and third-party data sources fit together.`,
    revision: 'December 22, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'The service',
        html: `<p>These terms govern your use of ${BRAND} at ${SITE_HOST}. ${BRAND} is an anime catalog and streaming client and does not host or store media files.</p>`,
      },
      {
        h2: 'Accounts and community features',
        html: '<p>An account is optional. If you create one, you are responsible for the activity on it and for the content you post in comments, replies, ratings and your profile. Community contributions are subject to the <a href="/community-guidelines">community guidelines</a>.</p>',
      },
      {
        h2: 'Third-party data and playback',
        html: `<p>Titles, images and schedules come from AniList, with AniZip and TMDB enrichment for episode details. Playback is served by third-party providers whose availability ${BRAND} does not control. ${BRAND} is not affiliated with any studio or streaming network.</p>`,
      },
      {
        h2: 'Changes',
        html: '<p>The service and these terms may change as the platform evolves. The revision date on this page shows when the text last changed; continuing to use the site after a change means you accept the updated terms.</p>',
      },
    ],
  },

  {
    path: '/dmca',
    title: `Copyright & DMCA Notices | ${BRAND}`,
    description: `Copyright and DMCA notices for ${BRAND} — how to submit a copyright concern or community-content report, and how reviews and counter-notices work.`,
    h1: 'Copyright & DMCA',
    kicker: 'Copyright & content reports',
    lede: `This page explains how to report a copyright concern or community-content issue to ${BRAND}.`,
    revision: 'December 22, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'How to submit a notice',
        html: `<p>Email <a href="mailto:${DMCA_EMAIL}">${DMCA_EMAIL}</a> with the exact URL of the page or episode, the title, the episode reference, and enough information to identify the work. Include your name, contact details and a good-faith statement that the use is not authorised.</p>`,
      },
      {
        h2: `What ${BRAND} can and cannot remove`,
        html: `<p>${BRAND} is a discovery and playback client: it does not host or maintain a library of episode files on its own servers. Notices can result in the removal of catalog entries, embedded sources, or links ${BRAND} controls. Sources hosted elsewhere must be addressed to the host that serves them.</p>`,
      },
      {
        h2: 'Community content reports',
        html: `<p>Comments, replies, profiles and ratings can be reported for harassment, hate, spam or other guideline violations by emailing <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>. Community reports follow the <a href="/community-guidelines">community guidelines</a>.</p>`,
      },
    ],
  },

  {
    path: '/license',
    title: `Third-Party Notices & License | ${BRAND}`,
    description: `Third-party software notices, API attributions, and trademark information for ${BRAND}.`,
    h1: 'Third-Party Notices & License',
    kicker: 'Attribution & notices',
    lede: `${BRAND} is built with modern open-source web libraries and third-party metadata APIs. This page summarises attribution notices and ownership boundaries.`,
    revision: 'December 22, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'yearly',
    priority: '0.2',
    sections: [
      {
        h2: 'Third-party APIs and libraries',
        html: `<p>${BRAND} uses open-source libraries under their respective licenses and metadata from AniList and TMDB. AniList and TMDB are not affiliated with or endorsing ${BRAND}.</p>`,
      },
      {
        h2: 'No warranty',
        html: '<p>The service is provided as-is, without warranty of any kind.</p>',
      },
    ],
  },

  {
    path: '/cookies',
    title: `Cookie Policy | ${BRAND}`,
    description: `What ${BRAND} stores in your browser: one cookie for player preferences, local storage for your library and settings, no advertising or tracking cookies, and how to clear it.`,
    h1: 'Cookie Policy',
    kicker: 'Cookies & browser storage',
    lede: `This page lists what ${BRAND} itself stores in your browser, why it is there, and how long it stays. In short: one cookie for player settings, and no advertising or tracking cookies.`,
    revision: 'December 22, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'The one cookie',
        html: `<p>${BRAND} sets a single cookie that remembers your player settings. It is not used for advertising, profiling or cross-site tracking.</p>`,
      },
      {
        h2: 'Local storage',
        html: '<p>Your library, watch history, bookmarks, theme and preferences are kept in local storage on your device so the site works without an account. Signed-in sync data is stored by the account provider, not in a cookie.</p>',
      },
      {
        h2: 'Clearing it',
        html: '<p>You can clear the cookie and local storage at any time from your browser’s site-data settings. Clearing local storage also removes guest history and bookmarks from that device.</p>',
      },
    ],
  },

  {
    path: '/community-guidelines',
    title: `Community Guidelines | ${BRAND}`,
    description: `Community guidelines for ${BRAND} — how to take part in comments, replies, profiles, and ratings, what is not allowed, and how reports work.`,
    h1: 'Community Guidelines',
    kicker: 'Community & safety',
    lede: `${BRAND}’s community should make it easier to talk about anime, not harder to feel safe. These guidelines apply to comments, replies, profiles, ratings, and any other community contribution.`,
    revision: 'December 22, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'Be respectful',
        html: '<p>Disagree with the take, not the person. Harassment, hate speech, threats, doxxing and targeted abuse are not allowed.</p>',
      },
      {
        h2: 'Keep it on topic and spoiler-safe',
        html: '<p>Use the spoiler controls for plot details. Spam, repetitive self-promotion and unrelated links will be removed.</p>',
      },
      {
        h2: 'Reporting and enforcement',
        html: `<p>Report violations by emailing <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>. Reports are reviewed against these guidelines; accounts that repeatedly break them can lose community features.</p>`,
      },
    ],
  },

  {
    path: '/search',
    title: `Search Anime — Browse the Catalog | ${BRAND}`,
    description: `Search the ${BRAND} anime catalog by title, genre, season, and year. Watch anime online for free in HD with subtitles and dubs.`,
    h1: 'Search anime',
    kicker: 'Catalog search',
    lede: `Search the ${BRAND} catalog by title, genre, season and year. Result pages are generated on demand and are kept out of the search index.`,
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'weekly',
    priority: '0.5',
    sitemap: false,
  },
];

/**
 * Auth / private routes. Generated as static documents with `noindex, nofollow`
 * and never included in the sitemap.
 */
export const NOINDEX_PAGES = [
  {
    path: '/login',
    title: `Sign In | ${BRAND}`,
    description:
      'Sign in to sync bookmarks, watch history and ratings across devices.',
    h1: `Sign in to ${BRAND}`,
    body: '<p>Signing in is optional. It syncs bookmarks, watch history, ratings and external library links across devices. You can browse and watch as a guest without an account.</p>',
  },
  {
    path: '/signup',
    title: `Create Account | ${BRAND}`,
    description: `Create a free ${BRAND} account to sync your library across devices.`,
    h1: `Create a ${BRAND} account`,
    body: '<p>An account is free and optional. It keeps bookmarks, history and ratings in sync across devices. Watching does not require one.</p>',
  },
  {
    path: '/history',
    title: `Watch History | ${BRAND}`,
    description: `Your ${BRAND} watch history.`,
    h1: 'Your watch history',
    body: '<p>Your watch history is stored on your device, and synced to your account when you are signed in.</p>',
  },
  {
    path: '/profile',
    title: `Profile | ${BRAND}`,
    description: `Your ${BRAND} profile.`,
    h1: 'Your profile',
    body: '<p>Your profile and library are private to your account.</p>',
  },
  {
    path: '/settings',
    title: `Settings | ${BRAND}`,
    description: `${BRAND} settings.`,
    h1: 'Settings',
    body: '<p>Playback, subtitle, theme and account settings live here.</p>',
  },
  {
    path: '/lists',
    title: `My List | ${BRAND}`,
    description: 'Your saved anime.',
    h1: 'My list',
    body: '<p>Your saved anime, bookmarks and ratings live here.</p>',
  },
  {
    path: '/auth/forgot-password',
    title: `Reset Password | ${BRAND}`,
    description: `Reset your ${BRAND} account password.`,
    h1: 'Reset your password',
    body: '<p>Enter the email address on your account to receive a password reset link.</p>',
  },
  {
    path: '/auth/new-password',
    title: `Choose a New Password | ${BRAND}`,
    description: `Choose a new password for your ${BRAND} account.`,
    h1: 'Choose a new password',
    body: `<p>Set a new password for your ${BRAND} account.</p>`,
  },
  {
    path: '/auth/confirm',
    title: `Confirming Account | ${BRAND}`,
    description: `Confirm your ${BRAND} account.`,
    h1: 'Confirm your account',
    body: '<p>Your account confirmation link is being verified.</p>',
  },
  {
    path: '/sync/callback',
    title: `Library Sync | ${BRAND}`,
    description: `Finishing your ${BRAND} library sync.`,
    h1: 'Library sync',
    body: '<p>Completing the authentication handshake. You can return to Settings if this does not continue.</p>',
  },
];

export const INDEXABLE_STATIC_PAGES = STATIC_PAGES.filter(
  (page) => page.sitemap !== false && page.noindex !== true,
);
