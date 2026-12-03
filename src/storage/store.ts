// A tiny observable store: React subscribes via useSyncExternalStore, and
// every change is persisted. Actions are plain functions below.

import { useSyncExternalStore } from 'react';
import { addListening } from '../logic/progress';
import { applyFeedback } from '../logic/selection';
import { recordFinishedClip, recordTap, setManualStatus } from '../logic/knowledge';
import type { AppState, Clip, Feedback, ListeningSession, Settings, WordStatus } from '../types';
import { initialState } from './defaults';
import { localStoragePersistence, type Persistence } from './persistence';

type Listener = () => void;

export class Store {
  private state: AppState;
  private listeners = new Set<Listener>();

  constructor(private persistence: Persistence) {
    this.state = persistence.load();
  }

  get = (): AppState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  update(fn: (s: AppState) => AppState): void {
    this.state = fn(this.state);
    this.persistence.save(this.state);
    this.listeners.forEach((l) => l());
  }
}

export const store = new Store(
  typeof localStorage === 'undefined' ? { load: initialState, save: () => {} } : localStoragePersistence,
);

export function useAppState(): AppState {
  return useSyncExternalStore(store.subscribe, store.get);
}

// ---------- Actions ----------

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const actions = {
  updateSettings(patch: Partial<Settings>) {
    store.update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  },

  completeOnboarding(knownWordIds: string[]) {
    const now = Date.now();
    store.update((s) => ({
      ...s,
      onboarded: true,
      words: knownWordIds.reduce((w, id) => setManualStatus(w, id, 'known', now), s.words),
    }));
  },

  startSession(clipId: string): string {
    const session: ListeningSession = {
      id: newId(),
      clipId,
      startedAt: Date.now(),
      listenedMs: 0,
      finished: false,
      tappedWordIds: [],
    };
    store.update((s) => ({ ...s, sessions: [...s.sessions, session] }));
    return session.id;
  },

  /** Adds playback time to the session and today's total. */
  addListening(sessionId: string, ms: number) {
    if (ms <= 0) return;
    const now = Date.now();
    store.update((s) => ({
      ...s,
      dailyMs: addListening(s.dailyMs, ms, now),
      sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, listenedMs: x.listenedMs + ms, endedAt: now } : x)),
    }));
  },

  tapWord(sessionId: string, wordId: string) {
    const now = Date.now();
    store.update((s) => ({
      ...s,
      words: recordTap(s.words, wordId, now),
      sessions: s.sessions.map((x) =>
        x.id === sessionId && !x.tappedWordIds.includes(wordId)
          ? { ...x, tappedWordIds: [...x.tappedWordIds, wordId] }
          : x,
      ),
    }));
  },

  /** Called once when playback reaches the end of the clip. */
  finishSession(sessionId: string, clip: Clip) {
    const now = Date.now();
    store.update((s) => {
      const session = s.sessions.find((x) => x.id === sessionId);
      if (!session || session.finished) return s;
      return {
        ...s,
        words: recordFinishedClip(s.words, clip, session.tappedWordIds, now),
        sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, finished: true, endedAt: now } : x)),
      };
    });
  },

  giveFeedback(sessionId: string, feedback: Feedback) {
    store.update((s) => {
      const session = s.sessions.find((x) => x.id === sessionId);
      if (!session) return s;
      // Changing your mind replaces the earlier answer instead of stacking.
      const before = session.comfortShiftBefore ?? s.comfortShift;
      return {
        ...s,
        comfortShift: applyFeedback(before, feedback),
        sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, feedback, comfortShiftBefore: before } : x)),
      };
    });
  },

  setWordStatus(wordId: string, status: WordStatus) {
    store.update((s) => ({ ...s, words: setManualStatus(s.words, wordId, status, Date.now()) }));
  },

  replaceState(next: AppState) {
    store.update(() => next);
  },

  /** Drops sessions that were opened but never played, to keep the log tidy. */
  discardEmptySession(sessionId: string) {
    store.update((s) => ({
      ...s,
      sessions: s.sessions.filter((x) => !(x.id === sessionId && x.listenedMs === 0 && !x.finished)),
    }));
  },
};
