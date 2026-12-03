import { useEffect, useMemo, useState } from 'react';
import { library } from './content/library';
import { rankClips, type RankedClip } from './logic/selection';
import { useAppState } from './storage/store';

/** Current time, refreshed every `intervalMs` (for "today" calculations). */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function useRanking(): RankedClip[] {
  const state = useAppState();
  const now = useNow();
  return useMemo(
    () =>
      rankClips({
        clips: library.clips,
        stories: library.stories,
        words: state.words,
        sessions: state.sessions,
        comfortShift: state.comfortShift,
        now,
      }),
    [state.words, state.sessions, state.comfortShift, now],
  );
}

/** Applies the theme preference to <html data-theme>. */
export function useTheme(theme: 'system' | 'light' | 'dark') {
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);
}

export type Route =
  | { name: 'home' }
  | { name: 'library' }
  | { name: 'words' }
  | { name: 'progress' }
  | { name: 'settings' }
  | { name: 'player'; clipId: string; autoplay: boolean };

export function parseRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/');
  switch (parts[0]) {
    case 'library':
    case 'words':
    case 'progress':
    case 'settings':
      return { name: parts[0] };
    case 'play':
      if (parts[1]) return { name: 'player', clipId: decodeURIComponent(parts[1]), autoplay: query.includes('autoplay') };
      return { name: 'home' };
    default:
      return { name: 'home' };
  }
}

export function routeHref(route: Route): string {
  if (route.name === 'player') return `#/play/${encodeURIComponent(route.clipId)}${route.autoplay ? '?autoplay' : ''}`;
  return route.name === 'home' ? '#/' : `#/${route.name}`;
}

export function navigate(route: Route) {
  window.location.hash = routeHref(route);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
