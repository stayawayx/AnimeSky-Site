// Support prompt rules and links.
import { DONATION_WALLETS } from '../config/brand';

export { DONATION_WALLETS };

export const SUPPORT_FUNDING_COPY =
  'Hosting, uptime, and continuous improvements.';

export const USDT_TRC20_ADDRESS = DONATION_WALLETS[0].address;
export const USDT_TRC20_NETWORK = DONATION_WALLETS[0].network;

export const USDT_BSC_ADDRESS = DONATION_WALLETS[1].address;
export const USDT_BSC_NETWORK = DONATION_WALLETS[1].network;

export const SUPPORT_PROMPT_ACTIVE_MS = 30 * 60 * 1000;
export const SUPPORT_PROMPT_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
export const SUPPORT_PROMPT_DISMISS_KEY = 'animesky.support.dismissed-until';

export function isSupportPromptExcluded(pathname: string): boolean {
  return String(pathname || '').startsWith('/watch/');
}

export function supportDismissedUntil(now: number = Date.now()): number {
  return now + SUPPORT_PROMPT_DISMISS_MS;
}

export function isSupportPromptDismissed(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  now: number = Date.now()
): boolean {
  return Number(storage?.getItem(SUPPORT_PROMPT_DISMISS_KEY) || 0) > now;
}

export function dismissSupportPrompt(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  now: number = Date.now()
): number {
  const until = supportDismissedUntil(now);
  storage?.setItem(SUPPORT_PROMPT_DISMISS_KEY, String(until));
  return until;
}

export function shouldShowSupportPrompt({
  activeMs,
  pathname,
  dismissedUntil,
  now = Date.now(),
}: {
  activeMs: number;
  pathname: string;
  dismissedUntil: number;
  now?: number;
}): boolean {
  return (
    activeMs >= SUPPORT_PROMPT_ACTIVE_MS &&
    !isSupportPromptExcluded(pathname) &&
    Number(dismissedUntil || 0) <= now
  );
}
