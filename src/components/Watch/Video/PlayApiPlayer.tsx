import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import { TbPlayerTrackPrev, TbPlayerTrackNext } from 'react-icons/tb';
import { FaCheck } from 'react-icons/fa6';
import { RiCheckboxBlankFill } from 'react-icons/ri';
import { FaExpand, FaLightbulb } from 'react-icons/fa';
import { useSettings } from '../../Profile/SettingsProvider';
import { useTheme } from '../../ThemeContext';
import { showToast } from '../../Toaster';
import { PROVIDER_LABELS, publishHistoryNow } from '../../../lib/sync';
import {
  LOCAL_HISTORY_KEYS,
  readLocalHistoryRows,
} from '../../../lib/watchHistory';
import { syncWatchProgress } from '../../../lib/providerSync';

// Configurable PlayAPI player origin (override via VITE_PLAYAPI_ORIGIN if needed).
export const PLAYAPI_ORIGIN = (
  (import.meta.env.VITE_PLAYAPI_ORIGIN as string | undefined) ||
  'https://anime.playapi.cyou'
).replace(/\/+$/, '');

export interface PlayApiAudioOption {
  id: string;
  label: string;
  tag?: string;
}

export interface PlayApiAudioTrack {
  i: number;
  label: string;
  lang?: string;
}

export interface PlayApiServerInfo {
  available?: boolean;
  label?: string;
  name?: string;
  status?: string;
}

export interface PlayApiSyncedState {
  server?: string;
  audio?: string;
  audios?: PlayApiAudioOption[];
  hasSub?: boolean;
  hasDub?: boolean;
  servers?: Record<string, PlayApiServerInfo | boolean>;
  audioTracks?: PlayApiAudioTrack[];
  activeAudioTrack?: number;
}

export const PLAYAPI_DEFAULT_SERVERS: Array<{ id: string; label: string }> = [
  { id: 'megaplay', label: 'MegaPlay' },
  { id: 'vidstream', label: 'VidStream' },
  { id: 'flixcloud', label: 'FlixCloud' },
  { id: 'acdn', label: 'ACDN' },
  { id: 'hindi', label: 'Hindi' },
];

// Minimum stored position (seconds) before passing ?t= to resume playback.
const RESUME_MIN_TIME = 30;
const COMPLETE_PERCENT_THRESHOLD = 90;

const isHistoryPaused = (): boolean => {
  try {
    const record = localStorage.getItem('animesky:watching');
    if (record) {
      const parsed = JSON.parse(record);
      if (parsed && typeof parsed.historyPaused === 'boolean') {
        return parsed.historyPaused;
      }
    }
    const legacy = localStorage.getItem('animesky:watching:history-paused');
    if (legacy !== null) return JSON.parse(legacy) === true;
  } catch {
    // Malformed record — treat as not paused.
  }
  return false;
};

function normalizeHexColor(color?: string | null): string | null {
  if (!color || typeof color !== 'string') return null;
  const cleaned = color.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(cleaned)) {
    return `${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`;
  }
  if (/^[0-9a-f]{6}$/.test(cleaned)) return cleaned;
  return null;
}

function readSavedResumeSeconds(animeId: number, episode: number): number {
  if (!animeId || !episode) return 0;
  const episodeKey = `${animeId}-episode-${episode}`;
  let best = 0;

  try {
    const playback = JSON.parse(
      localStorage.getItem(LOCAL_HISTORY_KEYS.EPISODE_PLAYBACK) || '{}',
    ) as Record<string, { currentTime?: number; playbackPercentage?: number }>;
    const entry = playback?.[episodeKey];
    const t = Math.floor(Number(entry?.currentTime) || 0);
    const pct = Number(entry?.playbackPercentage) || 0;
    if (t > RESUME_MIN_TIME && pct < 98) {
      best = Math.max(best, t);
    }
  } catch {
    // ignore storage errors
  }

  try {
    const rows = readLocalHistoryRows();
    const row = rows.find(
      (r) => r.anime_id === animeId && r.episode_number === episode,
    );
    if (row) {
      const t = Math.floor(Number(row.progress) || 0);
      const dur = Math.floor(Number(row.duration) || 0);
      const pct = dur > 0 ? (t / dur) * 100 : 0;
      if (t > RESUME_MIN_TIME && pct < 98) {
        best = Math.max(best, t);
      }
    }
  } catch {
    // ignore storage errors
  }

  return best;
}

const PlayerWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  width: 100%;
`;

const IframeViewport = styled.div<{ $aspect?: string }>`
  position: relative;
  width: 100%;
  aspect-ratio: ${({ $aspect }) => $aspect ?? '16 / 9'};
  min-height: 12rem;
  background-color: #000;
  border-radius: var(--global-border-radius);
  overflow: hidden;
`;

const PlayApiIframe = styled.iframe`
  display: block;
  width: 100%;
  height: 100%;
  border: none;
  border-radius: var(--global-border-radius);
  background-color: #000;
`;

const ControlBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.45rem 0.65rem;
  background-color: var(--global-div-tr);
  border: 1px solid var(--global-border-color);
  border-radius: var(--global-border-radius);
`;

const ControlGroup = styled.div`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
`;

const ControlButton = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
  font-weight: 500;
  color: ${({ $active }) =>
    $active ? 'var(--primary-accent)' : 'var(--global-text-muted)'};
  background-color: ${({ $active }) =>
    $active ? 'var(--primary-accent-tr)' : 'var(--global-primary-bg)'};
  border: 1px solid
    ${({ $active }) =>
      $active ? 'var(--primary-accent)' : 'var(--global-border-color)'};
  border-radius: var(--global-border-radius);
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease,
    border-color 0.15s ease, transform 0.1s ease;

  &:hover:not(:disabled),
  &:focus-visible:not(:disabled) {
    color: var(--global-text);
    border-color: var(--primary-accent);
  }
  &:active:not(:disabled) {
    transform: scale(0.96);
  }
  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  @media (max-width: 500px) {
    font-size: 0.72rem;
    padding: 0.3rem 0.48rem;
  }
`;

export interface PlayApiPlayerProps {
  animeId: number;
  episode: number;
  malId?: string | number;
  /** Controlled PlayAPI server id (megaplay | vidstream | flixcloud | acdn | hindi). */
  server?: string;
  /** Controlled PlayAPI audio key (sub | dub | hindi | fandub | hindisub) or `track:<index>`. */
  audio?: string;
  /** Monotonic nonce bumped when user explicitly chooses server/audio from parent UI. */
  controlNonce?: number;
  aspectRatio?: string;
  hasPrev?: boolean;
  hasNext?: boolean;
  lightsOn?: boolean;
  theaterMode?: boolean;
  onEpisodeEnd: () => Promise<void>;
  onPrevEpisode: () => void;
  onNextEpisode: () => void;
  onPlaybackStart?: () => void;
  onReady?: () => void;
  onPosterHidden?: () => void;
  /** Called when PlayAPI reports a different episode number from inside the player. */
  onRemoteEpisodeChange?: (nextEp: number) => void;
  /** Called whenever PlayAPI emits live server/audio state or multi-audio tracks. */
  onStateSync?: (state: PlayApiSyncedState) => void;
}

interface PlayApiMessage {
  type: string;
  id?: number | string;
  malId?: number | string;
  ep?: number;
  server?: string;
  audio?: string;
  theme?: string;
  title?: string;
  currentTime?: number;
  duration?: number;
  percent?: number;
  paused?: boolean;
  hasNext?: boolean;
  nextEp?: number;
  audios?: PlayApiAudioOption[];
  hasSub?: boolean;
  hasDub?: boolean;
  servers?: Record<string, PlayApiServerInfo | boolean>;
  tracks?: PlayApiAudioTrack[];
  active?: number;
  code?: string;
  message?: string;
}

export const PlayApiPlayer: React.FC<PlayApiPlayerProps> = ({
  animeId,
  episode,
  malId,
  server = 'megaplay',
  audio = 'sub',
  controlNonce = 0,
  aspectRatio = '16 / 9',
  hasPrev = false,
  hasNext = false,
  lightsOn = false,
  theaterMode = false,
  onEpisodeEnd,
  onPrevEpisode,
  onNextEpisode,
  onPlaybackStart,
  onReady,
  onPosterHidden,
  onRemoteEpisodeChange,
  onStateSync,
}) => {
  const { settings, setSettings } = useSettings();
  const { theme } = useTheme();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const readyRef = useRef(false);
  const loadedAnimeIdRef = useRef<number>(0);
  const activeEpisodeRef = useRef<number>(episode);
  const lastControlNonceRef = useRef<number>(controlNonce);
  const playbackStartRecordedRef = useRef<string>('');
  const watchingSyncedKeyRef = useRef<string>('');
  const completedKeyRef = useRef<string>('');
  const lastProgressFlushRef = useRef<number>(0);
  const transitionLockUntilRef = useRef<number>(0);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  // Keep latest callbacks in refs so the single message listener never stales.
  const callbacksRef = useRef({
    onEpisodeEnd,
    onPlaybackStart,
    onReady,
    onPosterHidden,
    onRemoteEpisodeChange,
    onStateSync,
  });
  useEffect(() => {
    callbacksRef.current = {
      onEpisodeEnd,
      onPlaybackStart,
      onReady,
      onPosterHidden,
      onRemoteEpisodeChange,
      onStateSync,
    };
  });

  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Resolve current theme's primary accent hex from CSS variables / settings record.
  const accentHex = useMemo(() => {
    try {
      const raw = localStorage.getItem('animesky:settings');
      const storedAccent = raw ? JSON.parse(raw)?.settings?.accentColor : null;
      const fromStore = normalizeHexColor(storedAccent);
      if (fromStore) return fromStore;
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      const cssAccent = getComputedStyle(document.documentElement)
        .getPropertyValue('--primary-accent')
        .trim();
      const fromCss = normalizeHexColor(cssAccent);
      if (fromCss) return fromCss;
    }
    return 'ff5c3d';
  }, [theme]);

  // Build the initial iframe src ONCE per animeId so episode, server, audio,
  // and theme switches inside the same series happen seamlessly via postMessage
  // without reloading the iframe.
  const initialMountRef = useRef<{ animeId: number; url: string }>({
    animeId: 0,
    url: '',
  });

  const iframeSrc = useMemo(() => {
    if (!animeId || !episode) return '';
    if (
      initialMountRef.current.animeId === animeId &&
      initialMountRef.current.url
    ) {
      return initialMountRef.current.url;
    }

    const params = new URLSearchParams();
    params.set('id', String(animeId));
    if (malId && Number(malId) > 0) {
      params.set('mal', String(malId));
    }
    params.set('ep', String(episode));
    params.set('server', server || 'megaplay');
    params.set('audio', audio.startsWith('track:') ? 'sub' : audio || 'sub');
    params.set('autonext', '0');
    if (accentHex) {
      params.set('theme', accentHex);
    }
    const resumeSec = readSavedResumeSeconds(animeId, episode);
    if (resumeSec > RESUME_MIN_TIME) {
      params.set('t', String(resumeSec));
    }

    const url = `${PLAYAPI_ORIGIN}/embed?${params.toString()}`;
    initialMountRef.current = { animeId, url };
    return url;
    // Intentionally keyed on animeId (and initial mount readiness); in-series
    // updates are sent live via postMessage below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animeId, Boolean(episode)]);

  const sendCommand = useCallback((payload: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(payload, PLAYAPI_ORIGIN);
    } catch {
      // Cross-origin frame not ready yet
    }
  }, []);

  // Reset per-anime ready flags when switching to a different series.
  useEffect(() => {
    if (loadedAnimeIdRef.current !== animeId) {
      loadedAnimeIdRef.current = animeId;
      readyRef.current = false;
      setIframeLoaded(false);
    }
  }, [animeId]);

  // Switch episode without reloading the iframe once PlayAPI is ready.
  useEffect(() => {
    const prevEp = activeEpisodeRef.current;
    activeEpisodeRef.current = episode;
    if (!animeId || !episode || prevEp === episode) return;
    if (!readyRef.current) return;
    const resumeSec = readSavedResumeSeconds(animeId, episode);
    sendCommand({
      type: 'playapi:setState',
      ep: episode,
      ...(resumeSec > RESUME_MIN_TIME ? { time: resumeSec } : { time: 0 }),
    });
  }, [animeId, episode, sendCommand]);

  // Live theme color sync without reloading the iframe.
  useEffect(() => {
    if (!readyRef.current || !accentHex) return;
    sendCommand({ type: 'playapi:setState', theme: `#${accentHex}` });
  }, [accentHex, sendCommand]);

  // Parent -> Player: push explicit server / audio changes from MediaSource
  // dropdowns directly into the live iframe without reloading.
  useEffect(() => {
    if (controlNonce === lastControlNonceRef.current) return;
    lastControlNonceRef.current = controlNonce;
    if (!iframeLoaded && !readyRef.current) return;

    if (audio.startsWith('track:')) {
      const idx = Number.parseInt(audio.slice('track:'.length), 10);
      if (Number.isFinite(idx) && idx >= 0) {
        sendCommand({ type: 'playapi:setAudioTrack', index: idx });
        return;
      }
    }

    sendCommand({
      type: 'playapi:setState',
      server,
      audio,
    });
  }, [controlNonce, server, audio, iframeLoaded, sendCommand]);

  // Push progress to connected MAL / AniList providers (throttled inside lib/providerSync).
  const pushProviderProgress = useCallback(
    (
      mode: 'watching' | 'completed',
      epNum: number,
      positionSec: number,
      durationSec: number,
    ) => {
      if (isHistoryPaused()) return;
      if (!settingsRef.current.autoSync) return;
      const dur = Math.floor(Number(durationSec) || 0);
      if (dur <= 0 || !animeId || !epNum) return;

      const key = `${animeId}:${epNum}:${mode}`;
      if (mode === 'watching' && watchingSyncedKeyRef.current === key) return;
      if (mode === 'completed' && completedKeyRef.current === key) return;

      if (mode === 'watching') watchingSyncedKeyRef.current = key;
      if (mode === 'completed') completedKeyRef.current = key;

      void syncWatchProgress({
        animeId,
        episode: epNum,
        progress: Math.floor(Number(positionSec) || 0),
        duration: dur,
        mode,
      }).then(({ synced }) => {
        if (synced.length > 0 && mode === 'completed') {
          const names = synced
            .map((p) => PROVIDER_LABELS[p] ?? p)
            .join(' & ');
          showToast(`Synced Episode ${epNum} to ${names}`, {
            type: 'success',
          });
        }
      });
    },
    [animeId],
  );

  // Persist watch progress into AnimeSky's canonical `all_episode_times` store
  // so Continue Watching, History, and Supabase cloud sync all work identically.
  const persistPlaybackProgress = useCallback(
    (
      epNum: number,
      currentTime: number,
      duration: number,
      percentInput?: number,
      forceComplete = false,
    ) => {
      if (isHistoryPaused() || !animeId || !epNum) return;
      const dur = Math.floor(Number(duration) || 0);
      const pos = forceComplete && dur > 0 ? dur : Math.floor(Number(currentTime) || 0);
      if (pos <= 0 && !forceComplete) return;

      const computedPercent =
        forceComplete
          ? 100
          : typeof percentInput === 'number' && Number.isFinite(percentInput)
            ? Math.max(0, Math.min(100, Math.round(percentInput)))
            : dur > 0
              ? Math.max(0, Math.min(100, Math.round((pos / dur) * 100)))
              : 0;

      const episodeKey = `${animeId}-episode-${epNum}`;
      try {
        const all = JSON.parse(
          localStorage.getItem(LOCAL_HISTORY_KEYS.EPISODE_PLAYBACK) || '{}',
        ) as Record<
          string,
          { currentTime: number; playbackPercentage: number; timestamp: number }
        >;
        const existing = all[episodeKey];
        if (
          forceComplete &&
          existing &&
          Number(existing.playbackPercentage) >= 100 &&
          Number(existing.currentTime) >= pos
        ) {
          return;
        }
        all[episodeKey] = {
          currentTime: pos,
          playbackPercentage: computedPercent,
          timestamp: Date.now(),
        };
        localStorage.setItem(
          LOCAL_HISTORY_KEYS.EPISODE_PLAYBACK,
          JSON.stringify(all),
        );
      } catch {
        // localStorage unavailable
      }

      const startKey = `${animeId}:${epNum}`;
      if (pos > 0 && playbackStartRecordedRef.current !== startKey) {
        playbackStartRecordedRef.current = startKey;
        callbacksRef.current.onPlaybackStart?.();
      }

      const now = Date.now();
      if (forceComplete || now - lastProgressFlushRef.current >= 15_000) {
        lastProgressFlushRef.current = now;
        void publishHistoryNow().catch(() => {});
      }

      const syncThreshold = Number(settingsRef.current.syncThreshold) || 80;
      if (forceComplete || computedPercent >= COMPLETE_PERCENT_THRESHOLD) {
        pushProviderProgress('completed', epNum, dur || pos, dur || pos);
      } else if (computedPercent >= syncThreshold) {
        pushProviderProgress('watching', epNum, pos, dur);
      }
    },
    [animeId, pushProviderProgress],
  );

  // Two-way PlayAPI postMessage bridge (strict origin check).
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== PLAYAPI_ORIGIN) return;
      const msg = event.data as PlayApiMessage | null;
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
        return;
      }

      const epNum = Math.floor(Number(msg.ep) || activeEpisodeRef.current || 0);

      switch (msg.type) {
        case 'playapi:ready': {
          readyRef.current = true;
          callbacksRef.current.onReady?.();
          callbacksRef.current.onPosterHidden?.();
          callbacksRef.current.onStateSync?.({
            server: msg.server,
            audio: msg.audio,
          });
          sendCommand({ type: 'playapi:getState' });
          break;
        }
        case 'playapi:state': {
          readyRef.current = true;
          callbacksRef.current.onReady?.();
          callbacksRef.current.onPosterHidden?.();
          callbacksRef.current.onStateSync?.({
            server: msg.server,
            audio: msg.audio,
            audios: Array.isArray(msg.audios) ? msg.audios : undefined,
            hasSub: typeof msg.hasSub === 'boolean' ? msg.hasSub : undefined,
            hasDub: typeof msg.hasDub === 'boolean' ? msg.hasDub : undefined,
            servers:
              msg.servers && typeof msg.servers === 'object'
                ? msg.servers
                : undefined,
          });
          if (
            epNum > 0 &&
            epNum !== activeEpisodeRef.current &&
            Number(msg.id) === animeId
          ) {
            activeEpisodeRef.current = epNum;
            callbacksRef.current.onRemoteEpisodeChange?.(epNum);
          }
          break;
        }
        case 'playapi:audioTracks': {
          callbacksRef.current.onStateSync?.({
            server: msg.server,
            audioTracks: Array.isArray(msg.tracks) ? msg.tracks : [],
            activeAudioTrack:
              typeof msg.active === 'number' ? msg.active : undefined,
          });
          break;
        }
        case 'playapi:play': {
          callbacksRef.current.onReady?.();
          callbacksRef.current.onPosterHidden?.();
          if (epNum > 0 && Number(msg.currentTime) > 0) {
            persistPlaybackProgress(
              epNum,
              Number(msg.currentTime) || 0,
              Number(msg.duration) || 0,
              msg.percent,
              false,
            );
          } else if (epNum > 0) {
            const startKey = `${animeId}:${epNum}`;
            if (playbackStartRecordedRef.current !== startKey) {
              playbackStartRecordedRef.current = startKey;
              callbacksRef.current.onPlaybackStart?.();
            }
          }
          break;
        }
        case 'playapi:progress':
        case 'playapi:pause':
        case 'playapi:seek': {
          if (epNum > 0) {
            persistPlaybackProgress(
              epNum,
              Number(msg.currentTime) || 0,
              Number(msg.duration) || 0,
              msg.percent,
              false,
            );
          }
          break;
        }
        case 'playapi:ended': {
          if (Date.now() < transitionLockUntilRef.current) return;
          transitionLockUntilRef.current = Date.now() + 2500;
          if (epNum > 0) {
            const dur =
              Number(msg.duration) || Number(msg.currentTime) || 1440;
            persistPlaybackProgress(epNum, dur, dur, 100, true);
          }
          if (settingsRef.current.autoNext) {
            void callbacksRef.current.onEpisodeEnd();
          }
          break;
        }
        case 'playapi:error': {
          console.warn('[PlayAPI] stream error:', msg.server, msg.code, msg.message);
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [animeId, persistPlaybackProgress, sendCommand]);

  const handleIframeLoad = useCallback(() => {
    setIframeLoaded(true);
    callbacksRef.current.onReady?.();
    callbacksRef.current.onPosterHidden?.();
    // Request state once the iframe finishes loading as well.
    sendCommand({ type: 'playapi:getState' });
  }, [sendCommand]);

  const toggleAutoNext = () => {
    setSettings({ autoNext: !settings.autoNext });
  };

  const dispatchShortcut = (action: 'lights' | 'theater') => {
    window.dispatchEvent(
      new CustomEvent('animesky:shortcut', { detail: { action } }),
    );
  };

  return (
    <PlayerWrapper>
      <IframeViewport $aspect={aspectRatio}>
        {iframeSrc ? (
          <PlayApiIframe
            ref={iframeRef}
            key={animeId}
            id='anime-playapi-frame'
            src={iframeSrc}
            title={`Anime Player Episode ${episode}`}
            allowFullScreen
            allow='autoplay; fullscreen; encrypted-media; picture-in-picture'
            referrerPolicy='origin'
            onLoad={handleIframeLoad}
            data-loaded={iframeLoaded ? 'true' : 'false'}
          />
        ) : null}
      </IframeViewport>

      <ControlBar aria-label='Player controls'>
        <ControlGroup>
          <ControlButton
            type='button'
            onClick={toggleAutoNext}
            $active={Boolean(settings.autoNext)}
            title='Automatically play the next episode when this one finishes'
          >
            {settings.autoNext ? <FaCheck size={11} /> : <RiCheckboxBlankFill size={11} />}
            Auto Next
          </ControlButton>
          <ControlButton
            type='button'
            onClick={() => dispatchShortcut('lights')}
            $active={lightsOn}
            title='Dim background lights'
          >
            <FaLightbulb size={11} />
            Lights
          </ControlButton>
          <ControlButton
            type='button'
            onClick={() => dispatchShortcut('theater')}
            $active={theaterMode}
            title='Toggle theater width'
          >
            <FaExpand size={11} />
            Theater
          </ControlButton>
        </ControlGroup>

        <ControlGroup>
          <ControlButton
            type='button'
            onClick={onPrevEpisode}
            disabled={!hasPrev}
            title='Previous episode (Shift+P)'
          >
            <TbPlayerTrackPrev size={14} />
            Prev
          </ControlButton>
          <ControlButton
            type='button'
            onClick={onNextEpisode}
            disabled={!hasNext}
            title='Next episode (Shift+N)'
          >
            Next
            <TbPlayerTrackNext size={14} />
          </ControlButton>
        </ControlGroup>
      </ControlBar>
    </PlayerWrapper>
  );
};

export default PlayApiPlayer;
