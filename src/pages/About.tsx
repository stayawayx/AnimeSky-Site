import { useState } from 'react';
import { FaCheck, FaCheckCircle, FaCopy } from 'react-icons/fa';
import {
  BRAND_NAME,
  CONTACT_EMAIL,
  DONATION_WALLETS,
} from '../config/brand';
import { useSeo, breadcrumbLd } from '../utils/seo';

const FEATURES = [
  {
    title: 'A deep catalog',
    body: 'Old classics and current seasons sit on the same shelf, powered by AniList metadata.',
  },
  {
    title: 'Sub and dub',
    body: 'Choose the audio track and subtitle language that fit the way you watch.',
  },
  {
    title: 'Built for the couch',
    body: 'A cinematic desktop layout and a thumb-friendly phone layout, from the same source.',
  },
  {
    title: 'Your list follows you',
    body: 'Sign in only when you want to sync bookmarks, history, ratings, MAL and AniList across devices.',
  },
  {
    title: 'No account required',
    body: 'Browse, search and watch as a guest. An account is optional, not a toll gate.',
  },
  {
    title: 'Installable web app',
    body: 'Watch in any modern browser or install directly to your home screen as a fast PWA.',
  },
];

function DonateBlock() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = async (id: string, address: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(address);
      } else {
        const input = document.createElement('textarea');
        input.value = address;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
      }
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className='supportPanel'>
      <div className='supportCopy'>
        {DONATION_WALLETS.map((wallet) => {
          const isCopied = copiedId === wallet.id;
          return (
            <div key={wallet.id} style={{ marginBottom: '0.85rem' }}>
              <p className='supportMethod'>{wallet.network}</p>
              <div className='supportUid'>
                <code>{wallet.address}</code>
                <button
                  type='button'
                  onClick={() => void copy(wallet.id, wallet.address)}
                >
                  {isCopied ? (
                    <FaCheck aria-hidden='true' />
                  ) : (
                    <FaCopy aria-hidden='true' />
                  )}
                  {isCopied ? 'Copied' : 'Copy address'}
                </button>
              </div>
              <p className='supportWarning'>{wallet.warning}</p>
            </div>
          );
        })}
        <p>
          Want a title added or have feedback?{' '}
          <a href={`mailto:${CONTACT_EMAIL}`}>Send a request</a>.
        </p>
      </div>
    </div>
  );
}

const About = () => {
  useSeo({
    title: `About ${BRAND_NAME} — Watch Anime Online Free | ${BRAND_NAME}`,
    description: `Learn about ${BRAND_NAME} — a free anime streaming site powered by AniList metadata, with HD sub and dub playback, no ads, and optional cloud sync.`,
    canonicalPath: '/about',
    jsonLd: breadcrumbLd('About', '/about'),
  });

  return (
    <div className='pageShell editorialPage'>
      <header className='pageIntro editorialIntro'>
        <p className='pageKicker'>About {BRAND_NAME}</p>
        <h1 className='pageTitle'>A quieter place to watch anime.</h1>
        <p className='pageLede'>
          {BRAND_NAME} is a free platform for discovering and watching anime
          online. It is built around the catalog, not the clutter: one clear
          shelf, a fast HD player that stays out of the way, and an account you
          only need when you want one.
        </p>
      </header>

      <div className='editorialSplit'>
        <section className='editorialCard'>
          <h2>What this is</h2>
          <p>
            {BRAND_NAME} is an anime streaming site where you can watch in HD
            with English subtitles or dubbing without creating an account.
            Titles, artwork, scores and airing data come from AniList; playback
            comes from third-party streaming providers.
          </p>
          <h2>Is it safe?</h2>
          <p>
            No payment details, no identity documents and no intrusive
            advertising. Guest activity stays in your browser. If something
            looks wrong, report it from any episode page, email{' '}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>, or use the
            contact address on the DMCA page.
          </p>
          <h2>Why it exists</h2>
          <p>
            {BRAND_NAME} was created as a cleaner, faster way to browse, track
            and watch anime across desktop, mobile and TV browsers with optional
            MyAnimeList and AniList sync.
          </p>
        </section>

        <aside className='editorialCard supportCard'>
          <p className='pageKicker'>Support {BRAND_NAME}</p>
          <h2>Keep the lights on</h2>
          <p>
            Hosting, uptime and sync run on paid infrastructure. If you want{' '}
            {BRAND_NAME} to stay fast and online, a small USDT contribution goes
            directly toward hosting costs.
          </p>
          <DonateBlock />
        </aside>
      </div>

      <section className='editorialCard featureSection'>
        <h2>What you get</h2>
        <div className='featureGrid'>
          {FEATURES.map((feature) => (
            <div className='featureRow' key={feature.title}>
              <FaCheckCircle aria-hidden='true' />
              <div>
                <strong>{feature.title}</strong>
                <p>{feature.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default About;
