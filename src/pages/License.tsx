// Third-party notices and license attributions.
import { useSeo, breadcrumbLd } from '../utils/seo';
import LegalPage from '../components/LegalPage';
import { BRAND_NAME, CONTACT_EMAIL } from '../config/brand';

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'third-party', label: 'Third-party notices' },
  { id: 'trademarks', label: 'Trademarks & media' },
  { id: 'contact', label: 'Contact' },
];

const License = () => {
  useSeo({
    title: `Third-Party Notices & License | ${BRAND_NAME}`,
    description: `Third-party software notices, API attributions, and trademark information for ${BRAND_NAME}.`,
    canonicalPath: '/license',
    jsonLd: breadcrumbLd('Notices & License', '/license'),
  });

  return (
    <LegalPage
      title='Third-Party Notices & License'
      eyebrow='Attribution & notices'
      revision='December 22, 2026'
      intro={`${BRAND_NAME} is built with modern open-source web libraries and third-party metadata APIs. This page summarizes attribution notices and ownership boundaries.`}
      sections={sections}
    >
      <h2 id='overview'>1. Overview</h2>
      <p>
        Copyright © 2026 {BRAND_NAME}. This web application uses open-source
        libraries distributed under their respective licenses (including MIT,
        Apache-2.0, BSD, and GNU licenses where applicable).
      </p>
      <p>
        The service is provided &quot;as is&quot; and <strong>without warranty</strong>,
        including without implied warranties of merchantability or fitness for a
        particular purpose.
      </p>

      <h2 id='third-party'>2. Third-party notices</h2>
      <ul>
        <li>
          <strong>AniList:</strong> Anime catalog metadata, cover art, scores,
          character profiles, and airing schedules are sourced via the AniList
          GraphQL API.
        </li>
        <li>
          <strong>TMDB:</strong> This product uses TMDB and the TMDB APIs for
          optional artwork and episode metadata enrichment, but is not endorsed,
          certified, or otherwise approved by TMDB.
        </li>
        <li>
          <strong>Infrastructure &amp; Libraries:</strong> React, React Router,
          styled-components, Supabase, and Cloudflare Pages power the interface
          and account features.
        </li>
      </ul>

      <h2 id='trademarks'>3. Trademarks &amp; media</h2>
      <p>
        All anime titles, artwork, characters, studio names, logos, and
        trademarks belong to their respective copyright owners. {BRAND_NAME} is
        not affiliated with or endorsed by AniList, MyAnimeList, TMDB, or any
        anime studio or streaming network.
      </p>

      <h2 id='contact'>4. Contact</h2>
      <p>
        For attribution or licensing inquiries, please contact{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
};

export default License;
