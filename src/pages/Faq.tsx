// src/pages/Faq.tsx — Anime Sky FAQ (SEO/GEO page).
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { useSeo, breadcrumbLd } from '../utils/seo';
import { BRAND_NAME, CONTACT_EMAIL } from '../config/brand';
// Single source of truth: the build-time prerenderer reads this same file,
// so the visible Q/A pairs and the FAQPage JSON-LD can never drift apart.
import faqs from '../data/faqs.json';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQS = faqs as FaqItem[];

const Page = styled.main`
  width: min(100%, 62rem);
  margin: 0 auto;
  padding: clamp(1rem, 3vw, 2.5rem) 0 4rem;
  color: var(--global-text);
`;

const HeaderCard = styled.header`
  padding: clamp(1.4rem, 3vw, 2.4rem);
  border: 1px solid var(--line-soft);
  border-radius: 1.1rem;
  background: var(--surface-1);

  h1 {
    margin: 0 0 0.7rem;
    font-size: clamp(2rem, 4.5vw, 3.4rem);
    letter-spacing: -0.055em;
    line-height: 1;
  }
  p {
    max-width: 68ch;
    margin: 0;
    color: var(--global-text-muted-strong);
    font-size: 14px;
    line-height: 1.7;

    a {
      color: var(--primary-accent);
      font-weight: 600;
      text-decoration: none;
      &:hover {
        text-decoration: underline;
      }
    }
  }

  @media (max-width: 480px) {
    padding: 18px 16px;
  }
`;

const Contents = styled.nav`
  display: flex;
  flex-wrap: wrap;
  gap: 6px 8px;
  margin-top: 16px;

  a {
    padding: 5px 10px;
    border: 1px solid var(--global-border-color);
    border-radius: 9999px;
    background: var(--global-primary-bg);
    color: var(--global-text-muted-strong);
    font-size: 11.5px;
    font-weight: 600;
    text-decoration: none;

    &:hover {
      border-color: var(--primary-accent);
      color: var(--global-text);
    }
  }
`;

const FaqList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 18px;
`;

const FaqItemCard = styled.section`
  padding: clamp(1rem, 2.5vw, 1.6rem);
  border: 1px solid var(--line-soft);
  border-radius: 0.9rem;
  background: var(--surface-1);

  h2 {
    margin: 0 0 0.45rem;
    color: var(--global-text);
    font-size: clamp(1rem, 2vw, 1.18rem);
    letter-spacing: -0.02em;
    line-height: 1.35;
    scroll-margin-top: 6rem;
  }
  p {
    margin: 0;
    color: var(--global-text-muted-strong);
    font-size: 14px;
    line-height: 1.75;

    a {
      color: var(--primary-accent);
    }
  }
`;

const Support = styled.footer`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
  padding: clamp(1rem, 2.5vw, 1.6rem);
  border: 1px solid var(--line-soft);
  border-radius: 0.9rem;
  background: var(--surface-2);

  p {
    width: 100%;
    margin: 0 0 4px;
    color: var(--global-text-muted-strong);
    font-size: 13.5px;
    line-height: 1.7;
  }
  a,
  button {
    display: inline-flex;
    min-height: 38px;
    align-items: center;
    padding: 0 12px;
    border: 1px solid var(--global-border-color);
    border-radius: 8px;
    background: transparent;
    color: var(--global-text-muted-strong);
    font: inherit;
    font-size: 12px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;

    &:hover {
      border-color: var(--primary-accent);
      color: var(--global-text);
    }
  }
`;

const Faq = () => {
  useSeo({
    title: `Frequently Asked Questions | ${BRAND_NAME}`,
    description: `Answers to common questions about ${BRAND_NAME}: what it is, whether it is free and safe, English sub and dub support, where the data comes from, devices, privacy and how to report a broken video.`,
    canonicalPath: '/faq',
    jsonLd: [
      breadcrumbLd('Frequently Asked Questions', '/faq'),
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  });

  return (
    <Page>
      <HeaderCard>
        <h1>Frequently Asked Questions</h1>
        <p>
          Quick answers about {BRAND_NAME} — what the site is, how it stays
          free, which languages it streams, where the data comes from and how to
          report a problem. Everything below applies to the whole site; the
          <Link to='/about'> About page</Link> has the longer version.
        </p>
        <Contents aria-label='FAQ contents'>
          {FAQS.map((item) => (
            <a key={item.id} href={`#${item.id}`}>
              {item.question}
            </a>
          ))}
        </Contents>
      </HeaderCard>

      <FaqList>
        {FAQS.map((item) => (
          <FaqItemCard key={item.id} id={item.id}>
            <h2>{item.question}</h2>
            <p>{item.answer}</p>
          </FaqItemCard>
        ))}
      </FaqList>

      <Support>
        <p>
          Still stuck? Reach out by email for bug reports or broken sources, and
          use the DMCA page for copyright notices.
        </p>
        <a href={`mailto:${CONTACT_EMAIL}`}>Contact us</a>
        <Link to='/dmca'>DMCA &amp; copyright</Link>
        <Link to='/privacy'>Privacy policy</Link>
        <Link to='/terms'>Terms</Link>
        <button
          type='button'
          onClick={() =>
            window.dispatchEvent(new Event('animesky:open-support'))
          }
        >
          Support {BRAND_NAME}
        </button>
      </Support>
    </Page>
  );
};

export default Faq;
