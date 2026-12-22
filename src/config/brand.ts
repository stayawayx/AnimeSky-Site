// Single source of truth for Anime Sky branding across the client app.
// Matches `scripts/seo/site.mjs` identically so Google's automated Site Name
// evaluation sees one unambiguous site name (`Anime Sky`) across
// WebSite JSON-LD, og:site_name, <title>, <h1>, and visible UI chrome.

export const BRAND_NAME = "Anime Sky";
export const SITE_NAME = "Anime Sky";
export const SITE_TITLE = "Anime Sky - Watch Anime Cartoons in Your Language – Hindi, Tamil & Telugu";
export const SITE_DESCRIPTION = "Watch Anime Cartoons in Your Language – Hindi, Tamil & Telugu";
export const SITE_KEYWORDS = "anime sky, animesky, animesky.cv, watch anime hindi, hindi dubbed anime, tamil dubbed anime, telugu dubbed anime, anime cartoons hindi, watch anime online free, indian anime streaming, hindi sub dub anime, doraemon, shinchan, naruto hindi, jujutsu kaisen hindi, demon slayer hindi, one piece hindi";

export const SITE_URL = "https://www.animesky.cv";
export const SITE_HOST = "www.animesky.cv";

export const CONTACT_EMAIL = "contact@animesky.cv";
export const DMCA_EMAIL = "dmca@animesky.cv";

export const SOCIAL_LINKS = {
  discord: "https://discord.animesky.cv",
  telegram: "https://telegram.animesky.cv",
  twitter: "https://x.animesky.cv",
} as const;

export const DONATION_WALLETS = [
  {
    id: 'trc20',
    network: 'USDT · TRC20 (TRON)',
    address: 'TKqiTSJYT2P7vvJds88X7i4xqobhfQ8nra',
    warning: 'Send USDT on TRON (TRC20) only — other networks can be lost.',
  },
  {
    id: 'bep20',
    network: 'USDT · BEP20 (BSC)',
    address: '0x6C46848c68cc620e755703Db06374773dff1e993',
    warning: 'Send USDT on BSC (BEP20) only — other networks can be lost.',
  },
] as const;

export const APP_VERSION = '2.1.0';
