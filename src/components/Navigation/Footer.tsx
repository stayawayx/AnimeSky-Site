import { Link } from 'react-router-dom';
import { FaDiscord, FaTelegram } from 'react-icons/fa';
import { FaXTwitter } from 'react-icons/fa6';
import { BRAND_LOGO } from '../../lib/brand';
import {
  APP_VERSION,
  BRAND_NAME,
  CONTACT_EMAIL,
  SOCIAL_LINKS,
} from '../../config/brand';
import { useTheme } from '../ThemeContext';

const THEMES = ['dark', 'anilist', 'catppuccin'] as const;
type ThemeName = (typeof THEMES)[number];

const THEME_LABELS: Record<ThemeName, string> = {
  dark: 'Dark',
  anilist: 'AniList',
  catppuccin: 'Catppuccin',
};

const Footer = () => {
  const { theme, setTheme } = useTheme();

  return (
    <footer className='siteFooter'>
      <Link to='/' className='footerBrand' aria-label={`${BRAND_NAME} home`}>
        <img src={BRAND_LOGO} alt='' width='40' height='40' />
        <span>{BRAND_NAME}</span>
      </Link>

      <p className='footerDisclaimer'>
        {BRAND_NAME} does not host, store, or distribute media files. All
        content is linked from third-party providers.
      </p>

      <nav className='footerNav' aria-label='Footer'>
        <Link to='/about'>About</Link>
        <Link to='/faq'>FAQ</Link>
        <Link to='/privacy'>Privacy</Link>
        <Link to='/cookies'>Cookies</Link>
        <Link to='/terms'>Terms</Link>
        <Link to='/dmca'>DMCA</Link>
        <Link to='/community-guidelines'>Community Guidelines</Link>
      </nav>

      <div className='footerMeta'>
        <span>
          © 2026 {BRAND_NAME} · v{APP_VERSION}
        </span>
        <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
        <a
          href={SOCIAL_LINKS.discord}
          target='_blank'
          rel='noopener noreferrer'
        >
          <FaDiscord aria-hidden='true' />
          Discord
        </a>
        <a
          href={SOCIAL_LINKS.telegram}
          target='_blank'
          rel='noopener noreferrer'
        >
          <FaTelegram aria-hidden='true' />
          Telegram
        </a>
        <a
          href={SOCIAL_LINKS.twitter}
          target='_blank'
          rel='noopener noreferrer'
        >
          <FaXTwitter aria-hidden='true' />
          X (Twitter)
        </a>
        <details className='footerTheme'>
          <summary>Theme</summary>
          <div className='footerThemeOptions'>
            {THEMES.map((name) => (
              <button
                key={name}
                type='button'
                onClick={() => setTheme(name as never)}
                data-current={theme === name}
                aria-pressed={theme === name}
              >
                {THEME_LABELS[name]}
              </button>
            ))}
          </div>
        </details>
      </div>

      <p className='footerAttribution'>
        This product uses TMDB and the TMDB APIs but is not endorsed, certified,
        or otherwise approved by TMDB. Not affiliated with AniList or any
        studio.
      </p>
    </footer>
  );
};

export default Footer;
