// Versioned persistence for AppState. Everything goes through this module,
// so moving to IndexedDB later only touches this file.

import type { AppState } from '../types';
import { initialState } from './defaults';

const KEY = 'kikitori:state:v1';

export interface Persistence {
  load(): AppState;
  save(state: AppState): void;
}

/** Fills in any fields missing from older or hand-edited saves. */
export function normalizeState(raw: unknown): AppState {
  const base = initialState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppState>;
  if (r.version !== 1) return base;
  return {
    ...base,
    ...r,
    settings: { ...base.settings, ...(r.settings ?? {}) },
    words: r.words ?? {},
    sessions: Array.isArray(r.sessions) ? r.sessions : [],
    dailyMs: r.dailyMs ?? {},
  };
}

export const localStoragePersistence: Persistence = {
  load() {
    try {
      const text = localStorage.getItem(KEY);
      return text ? normalizeState(JSON.parse(text)) : initialState();
    } catch (err) {
      console.error('Could not load saved progress', err);
      return initialState();
    }
  },
  save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Could not save progress', err);
    }
  },
};

export function exportState(state: AppState): string {
  return JSON.stringify({ app: 'kikitori', exportedAt: new Date().toISOString(), state }, null, 2);
}

/** Parses a backup file; throws a friendly error if it isn't one. */
export function importState(text: string): AppState {
  const parsed = JSON.parse(text) as { app?: string; state?: unknown };
  if (parsed?.app !== 'kikitori' || !parsed.state) throw new Error('This file is not a Kikitori backup.');
  return normalizeState(parsed.state);
}
