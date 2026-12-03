import type { AppState, Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  dailyGoalMinutes: 10,
  restDaysPerWeek: 2,
  playbackRate: 1,
  subtitleMode: 'unknown-only',
  showTranslation: false,
  theme: 'system',
};

export function initialState(): AppState {
  return {
    version: 1,
    onboarded: false,
    settings: { ...DEFAULT_SETTINGS },
    words: {},
    sessions: [],
    dailyMs: {},
    comfortShift: 0,
  };
}
