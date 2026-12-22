// Support prompt (USDT TRC20 & BEP20). Auto-prompts after 30 minutes of active
// time, dismisses for 7 days, and stays off /watch/*. It also opens from the
// navbar menu via the `animesky:open-support` event.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import styled from 'styled-components';
import { FaCheck, FaCopy, FaHeart, FaTimes } from 'react-icons/fa';
import { BRAND_NAME } from '../config/brand';
import {
  DONATION_WALLETS,
  SUPPORT_FUNDING_COPY,
  SUPPORT_PROMPT_DISMISS_KEY,
  dismissSupportPrompt,
  isSupportPromptExcluded,
  shouldShowSupportPrompt,
} from '../lib/support';

const TICK_MS = 15_000;

const SupportPrompt = () => {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyWalletAddress = async (id: string, address: string) => {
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

  const activeMsRef = useRef(0);
  const activeStartedAtRef = useRef(Date.now());
  const dismissedUntilRef = useRef(0);
  const visibleRef = useRef(
    typeof document === 'undefined' ? false : document.visibilityState === 'visible',
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    dismissedUntilRef.current =
      Number(window.localStorage.getItem(SUPPORT_PROMPT_DISMISS_KEY) || 0) || 0;

    const openOnRequest = () => setOpen(true);

    const updateVisibility = () => {
      const now = Date.now();
      const isVisible = document.visibilityState === 'visible';
      if (visibleRef.current && !isVisible) {
        activeMsRef.current += now - activeStartedAtRef.current;
      }
      if (!visibleRef.current && isVisible) {
        activeStartedAtRef.current = now;
      }
      visibleRef.current = isVisible;
    };

    document.addEventListener('visibilitychange', updateVisibility);
    window.addEventListener('animesky:open-support', openOnRequest);
    return () => {
      document.removeEventListener('visibilitychange', updateVisibility);
      window.removeEventListener('animesky:open-support', openOnRequest);
    };
  }, []);

  useEffect(() => {
    if (isSupportPromptExcluded(pathname)) setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const evaluate = () => {
      if (open || !visibleRef.current) return;
      const now = Date.now();
      const elapsed = activeMsRef.current + (now - activeStartedAtRef.current);
      if (
        shouldShowSupportPrompt({
          activeMs: elapsed,
          pathname,
          dismissedUntil: dismissedUntilRef.current,
          now,
        })
      ) {
        setOpen(true);
      }
    };
    evaluate();
    const interval = window.setInterval(evaluate, TICK_MS);
    return () => window.clearInterval(interval);
  }, [open, pathname]);

  const dismiss = () => {
    dismissedUntilRef.current = dismissSupportPrompt(window.localStorage);
    setOpen(false);
  };

  if (!open) return null;

  return (
    <Backdrop
      role='presentation'
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <Sheet
        role='dialog'
        aria-modal='true'
        aria-labelledby='support-prompt-title'
        aria-describedby='support-prompt-copy'
      >
        <Top>
          <Signal aria-hidden='true'>
            <i />
            <i />
            <i />
            <i />
          </Signal>
          <span>Community support</span>
          <CloseButton
            type='button'
            onClick={dismiss}
            aria-label='Dismiss support prompt'
          >
            <FaTimes />
          </CloseButton>
        </Top>
        <Mark aria-hidden='true'>
          <FaHeart />
        </Mark>
        <h2 id='support-prompt-title'>
          Keep {BRAND_NAME}
          <br />
          <em>moving.</em>
        </h2>
        <p id='support-prompt-copy'>
          If {BRAND_NAME} has helped you find something to watch, voluntary
          support funds {SUPPORT_FUNDING_COPY.toLowerCase()}
        </p>

        {DONATION_WALLETS.map((wallet) => {
          const isCopied = copiedId === wallet.id;
          return (
            <UsdtPanel key={wallet.id}>
              <UsdtHead>
                <span>{wallet.network}</span>
                <b>USDT</b>
              </UsdtHead>
              <UsdtBody>
                <code>{wallet.address}</code>
                <button
                  type='button'
                  onClick={() => void copyWalletAddress(wallet.id, wallet.address)}
                >
                  {isCopied ? <FaCheck /> : <FaCopy />}{' '}
                  {isCopied ? 'ADDRESS COPIED' : 'COPY ADDRESS'}
                </button>
              </UsdtBody>
              <SupportNote>{wallet.warning}</SupportNote>
            </UsdtPanel>
          );
        })}

        <GlobalSafetyNote>
          Staff will never DM you first asking for money.
        </GlobalSafetyNote>
        <LaterButton type='button' onClick={dismiss}>
          NOT NOW · ASK AGAIN IN 7 DAYS
        </LaterButton>
      </Sheet>
    </Backdrop>
  );
};

const Backdrop = styled.div`
  position: fixed; z-index: 1450; inset: 0; display: grid; align-items: center; justify-items: center; padding: 24px;
  background: rgba(0, 0, 0, 0.78);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  animation: supportFadeIn 180ms cubic-bezier(0.23, 1, 0.32, 1);
  @keyframes supportFadeIn { from { opacity: 0; } to { opacity: 1; } }
  @media (max-width: 520px) { align-items: end; padding: 12px; }
`;

const Sheet = styled.section`
  position: relative; width: min(100%, 520px); max-height: min(85vh, 760px); padding: clamp(18px, 4vw, 26px); overflow-y: auto; color: var(--global-text);
  border: 1px solid var(--line-strong); border-radius: 1.15rem;
  background: var(--surface-1); box-shadow: 0 24px 70px rgba(0,0,0,.62);
  scrollbar-width: thin;
  animation: supportSheetIn 240ms cubic-bezier(.23,1,.32,1);
  @media (prefers-reduced-motion: reduce) { animation: none; }
  > * { position: relative; z-index: 1; }
  h2 { margin: 12px 0 8px; max-width: 22ch; font-size: clamp(1.55rem, 5vw, 2.05rem); font-weight: 760; letter-spacing: -.05em; line-height: 1.04; }
  h2 em { color: var(--primary-accent); font-style: normal; }
  > p { margin: 0 0 12px; color: var(--global-text-muted-strong); font-size: .86rem; line-height: 1.65; }
  @keyframes supportSheetIn { from { opacity: 0; transform: translateY(16px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
`;

const Top = styled.div`
  display: flex; align-items: center; gap: 8px; color: var(--global-text-muted); font-size: .72rem; font-weight: 600;
  > span { flex: 1; }
`;

const Signal = styled.span`
  display: grid; grid-template-columns: repeat(2,4px); gap: 3px; width: 11px;
  i { width: 4px; height: 4px; border-radius: 50%; background: var(--primary-accent); }
`;

const CloseButton = styled.button`
  display: grid; width: 32px; height: 32px; place-items: center; color: var(--global-text-muted); border: 1px solid var(--global-border-color); border-radius: var(--radius-sm); background: transparent; transition: color 150ms ease, border-color 150ms ease;
  &:hover { color: var(--global-text); border-color: var(--global-text); }
`;

const Mark = styled.div`
  display: grid; width: 40px; height: 40px; place-items: center; margin-top: 16px; color: var(--primary-accent-contrast); background: var(--primary-accent); border-radius: 0.65rem; font-size: 1.05rem;
`;

const UsdtPanel = styled.div`
  margin-top: 10px;
  padding: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line-soft);
  border-radius: 0.8rem;
`;

const UsdtHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--global-text);
  font-size: 0.72rem;
  font-weight: 650;

  b {
    color: var(--ongoing);
    font-size: 0.58rem;
    letter-spacing: 0.08em;
  }
`;

const UsdtBody = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-top: 8px;

  code {
    flex: 1 1 100%;
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--global-text-muted);
    font-size: 0.68rem;
    line-height: 1.45;
    letter-spacing: 0.02em;
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 1.9rem;
    padding: 0 0.65rem;
    color: var(--global-text);
    font: inherit;
    font-size: 0.64rem;
    font-weight: 650;
    background: transparent;
    border: 1px solid var(--line-soft);
    border-radius: 999px;
    cursor: pointer;
  }

  button:hover {
    color: var(--primary-accent);
    border-color: var(--primary-accent);
  }
`;

const SupportNote = styled.p`
  margin: 8px 0 0;
  padding: 0 2px;
  color: var(--global-text-muted);
  font-size: 0.66rem;
  line-height: 1.45;
`;

const GlobalSafetyNote = styled.p`
  margin: 10px 0 0;
  padding: 0 2px;
  color: var(--global-text-muted);
  font-size: 0.68rem;
  line-height: 1.45;
`;

const LaterButton = styled.button`
  display: block; width: 100%; margin-top: 7px; padding: 10px; color: var(--global-text-muted); background: transparent; border: none; cursor: pointer; font-size: .7rem; font-weight: 600; &:hover { color: var(--global-text); }
`;

export default SupportPrompt;
