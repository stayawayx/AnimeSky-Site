// Terms of service content.
import { Link } from 'react-router-dom';
import LegalPage from '../components/LegalPage';
import { useSeo, breadcrumbLd } from '../utils/seo';
import { BRAND_NAME, CONTACT_EMAIL } from '../config/brand';

const sections = [
  { id: 'service', label: 'The service' },
  { id: 'accounts', label: 'Accounts & sync' },
  { id: 'community', label: 'Community conduct' },
  { id: 'sources', label: 'Third-party sources' },
  { id: 'reports', label: 'Reports & enforcement' },
  { id: 'availability', label: 'Availability & limits' },
  { id: 'changes', label: 'Updates & contact' },
];

const Terms = () => {
  useSeo({
    title: `Terms of Service | ${BRAND_NAME}`,
    description: `Terms of service for ${BRAND_NAME} — how the anime catalog, account features, community tools, and third-party metadata sources fit together.`,
    canonicalPath: '/terms',
    jsonLd: breadcrumbLd('Terms of Service', '/terms'),
  });

  return (
    <LegalPage
      title='Terms of Service'
      revision='December 22, 2026'
      intro={`These terms explain how ${BRAND_NAME}’s web experience, account features, community tools, and third-party data sources fit together. They are written to be readable; please review them before using an account or posting content.`}
      sections={sections}
    >
      <h2 id='service'>1. What {BRAND_NAME} is</h2>
      <p>
        {BRAND_NAME} is an anime discovery and playback web client. The service
        uses AniList and other configured metadata sources to help people find
        titles, view episode information, track progress, maintain bookmarks,
        and participate in community features.
      </p>
      <p>
        <strong>
          {BRAND_NAME} does not represent itself as the owner, studio,
          distributor, or official streaming service for the anime titles shown
          in the interface.
        </strong>{' '}
        {BRAND_NAME} does not host, store, or maintain a library of episode
        files. Playback availability depends on third-party sources and may vary
        by title, device, region, or time.
      </p>

      <h2 id='accounts'>2. Accounts, sync, and local data</h2>
      <p>
        You may browse and watch on {BRAND_NAME} without an account. An account
        is needed for cloud-backed features such as synced watch history,
        ratings, bookmarks, profile information, and optional MyAnimeList or
        AniList library sync.
      </p>
      <p>
        You are responsible for keeping your login credentials secure and for
        activity performed through your account. Progress and bookmark
        information can be stored locally in your browser for guest use. Local
        data may not follow you to another device until you sign in and the
        relevant feature has synchronized successfully.
      </p>
      <p>
        You can review or clear supported history, bookmarks, connected
        services, and account data from Settings. Account deletion is intended
        to remove the {BRAND_NAME} profile data controlled by the service, but
        copies in backups, logs, browser storage, third-party providers, or
        public posts may have separate retention rules.
      </p>

      <h2 id='community'>3. Community conduct and user content</h2>
      <p>
        Comments, replies, profiles, ratings, and other user-submitted material
        must be lawful, relevant, and respectful. Do not post harassment,
        threats, targeted abuse, hate, sexual material involving minors,
        doxxing, malware, spam, impersonation, copyright-infringing uploads, or
        instructions intended to compromise the service or another person’s
        account.
      </p>
      <p>
        You keep ownership of material you submit, but you grant {BRAND_NAME}{' '}
        the limited permission needed to store, display, moderate, and
        technically distribute it as part of the community features you use. Do
        not submit material you do not have permission to share.
      </p>
      <p>
        See the <Link to='/community-guidelines'>Community Guidelines</Link> for
        the short version of these rules.
      </p>

      <h2 id='sources'>4. Metadata, playback, and third-party sources</h2>
      <p>
        Anime titles, images, descriptions, scores, airing information, and
        relationships are requested directly by the client from third-party
        metadata providers, primarily AniList. Episode enrichment may use{' '}
        {BRAND_NAME}’s configured API endpoints together with AniZip and TMDB.
        Stream playback uses third-party embed providers. Those providers
        control their own availability, content, policies, and retention.
      </p>
      <p>
        Links and metadata can be inaccurate, incomplete, stale, geo-restricted,
        or unavailable. A provider can also reject a browser request because of
        rate limits or network policy. Do not assume that a title, thumbnail,
        source label, or rating is an endorsement by {BRAND_NAME}. If a source
        or metadata record appears unsafe, misleading, or incorrect, report it
        through the episode report form or by emailing{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2 id='reports'>5. Reports, moderation, and enforcement</h2>
      <p>
        Use the <Link to='/dmca'>DMCA &amp; content-report page</Link> for
        copyright notices and{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> for product
        defects or source problems. Community reports may be reviewed by
        moderators. We may hide, remove, restrict, or preserve content when
        reasonably necessary to protect users, comply with law, investigate
        abuse, or maintain the service.
      </p>
      <p>
        We do not promise a particular response time or outcome. Never send
        passwords, payment details, or unrelated sensitive personal data.
      </p>

      <h2 id='availability'>6. Availability, safety, and limitations</h2>
      <p>
        The service is provided on an “as available” basis. We may change,
        suspend, limit, or discontinue features; third-party failures may
        prevent playback or metadata access; and maintenance or abuse protection
        may temporarily restrict requests. No feature is a guarantee that a
        title or episode will be playable on a particular device or network.
      </p>
      <p>
        You must use {BRAND_NAME} only where your use of the service and the
        underlying third-party sources is lawful. You must not bypass access
        controls, overload APIs, scrape aggressively, distribute malware,
        interfere with another user, or use the service to facilitate unlawful
        activity.
      </p>

      <h2 id='changes'>7. Changes and contact</h2>
      <p>
        We may update these terms by posting a revised version with a new
        revision date. Continued use after an update means you have had an
        opportunity to review it. Questions about these terms can be sent to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
};

export default Terms;
