// DMCA page content.
import { Link } from 'react-router-dom';
import { useSeo, breadcrumbLd } from '../utils/seo';
import LegalPage from '../components/LegalPage';
import { BRAND_NAME, CONTACT_EMAIL, DMCA_EMAIL } from '../config/brand';

const sections = [
  { id: 'scope', label: 'What we control' },
  { id: 'notice', label: 'Submit a notice' },
  { id: 'review', label: 'Review process' },
  { id: 'counter', label: 'Counter-notice' },
  { id: 'community', label: 'Community content' },
];

const Dmca = () => {
  useSeo({
    title: `Copyright & DMCA Notices | ${BRAND_NAME}`,
    description: `Copyright and DMCA notices for ${BRAND_NAME} — how to submit a copyright concern or community-content report, and how reviews and counter-notices work.`,
    canonicalPath: '/dmca',
    jsonLd: breadcrumbLd('Copyright & DMCA', '/dmca'),
  });

  return (
    <LegalPage
      title='Copyright & DMCA'
      eyebrow='Copyright & content reports'
      revision='December 22, 2026'
      intro={`This page explains how to report a copyright concern or community-content issue to ${BRAND_NAME}. It is written for transparency and intake; it is not a promise that every notice creates a legal obligation in every jurisdiction.`}
      sections={sections}
    >
      <h2 id='scope'>1. What {BRAND_NAME} controls</h2>
      <p>
        {BRAND_NAME} is an anime discovery and playback client. It uses
        third-party metadata and embed/source-resolution paths; it does not
        host, store, or maintain a library of episode files on {BRAND_NAME}{' '}
        servers. We cannot delete a file from an unrelated third-party host
        through a {BRAND_NAME} notice.
      </p>
      <p>
        When a valid concern identifies a specific {BRAND_NAME}-controlled page,
        metadata record, embed reference, comment, profile, or other controlled
        surface, we can review what the site exposes and may restrict, correct,
        or remove that surface where appropriate.
      </p>

      <h2 id='notice'>2. What to include in a copyright notice</h2>
      <p>
        Send a notice to <a href={`mailto:${DMCA_EMAIL}`}>{DMCA_EMAIL}</a>. This
        inbox is dedicated to copyright and DMCA notices regarding{' '}
        {BRAND_NAME}-controlled pages, metadata, and community content. It
        cannot remove files from an unrelated third-party host.
      </p>
      <p>A useful notice should include all of the following:</p>
      <ol>
        <li>Your name, organization, and contact information.</li>
        <li>A description or identification of the copyrighted work you represent.</li>
        <li>
          The exact {BRAND_NAME} URL, title, anime ID, episode reference, or
          comment URL at issue. Screenshots may help, but a screenshot alone is
          not a precise location.
        </li>
        <li>
          A good-faith statement that the challenged use is not authorized by
          the copyright owner, its agent, or the law.
        </li>
        <li>
          A statement that the information is accurate and, where applicable,
          that you are authorized to act for the owner.
        </li>
        <li>Your physical or electronic signature.</li>
      </ol>
      <p>
        Do not send passwords, payment details, identity documents, or unrelated
        private information. Use a professional contact address and redact
        sensitive material unless it is genuinely needed for review.
      </p>

      <h2 id='review'>3. Review and response</h2>
      <p>
        We may acknowledge receipt, request missing information, compare the
        report with the relevant site data, and take proportionate action.
        Possible actions include correcting or hiding a metadata link,
        restricting a source reference, removing community content, or
        explaining why the reported material is not controlled by {BRAND_NAME}.
        A notice sent to this inbox is not automatically a notice to a
        third-party provider or a substitute for that provider’s own reporting
        process.
      </p>
      <p>
        We cannot guarantee a response time, a particular remedy, or removal
        from third-party hosts. Repeat, fraudulent, incomplete, or abusive
        notices may be declined. When appropriate, we may preserve records
        needed to investigate abuse or comply with law.
      </p>

      <h2 id='counter'>4. Counter-notices</h2>
      <p>
        If a {BRAND_NAME}-controlled page or community item was restricted in
        error, you may reply to{' '}
        <a href={`mailto:${DMCA_EMAIL}`}>{DMCA_EMAIL}</a> with the specific
        material, the reason you believe the action was mistaken, your contact
        information, and any statement or signature required by the law that
        applies to your situation. A counter-notice may be shared with the
        reporting party where required or appropriate. A formal DMCA
        counter-notice can carry legal consequences, so obtain qualified legal
        advice before submitting one.
      </p>

      <h2 id='community'>5. Community and safety reports</h2>
      <p>
        For harassment, threats, spam, doxxing, malware, or other community
        violations, email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the
        relevant URL and a concise description. Read the{' '}
        <Link to='/community-guidelines'>Community Guidelines</Link> first.
        Emergency or immediate safety concerns should be reported to the
        appropriate local emergency or law-enforcement service; {BRAND_NAME} is
        not an emergency-response channel.
      </p>
    </LegalPage>
  );
};

export default Dmca;
