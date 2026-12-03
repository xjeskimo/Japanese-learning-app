import { describe, expect, it } from 'vitest';
import { makeClip } from '../logic/testUtils';
import { exportState, importState, normalizeState } from './persistence';
import { actions, store } from './store';

const clip = makeClip('c1', 's', 1, ['ねこ', 'いぬ']);

describe('store actions', () => {
  it('records a full listening session', () => {
    const id = actions.startSession('c1');
    actions.addListening(id, 30_000);
    actions.tapWord(id, 'ねこ');
    actions.tapWord(id, 'ねこ');
    actions.finishSession(id, clip);
    actions.finishSession(id, clip); // second call is ignored

    const s = store.get();
    const session = s.sessions.find((x) => x.id === id)!;
    expect(session).toMatchObject({ finished: true, listenedMs: 30_000, tappedWordIds: ['ねこ'] });
    expect(s.words['ねこ']).toMatchObject({ status: 'unknown', tapCount: 2, totalExposures: 1 });
    expect(s.words['いぬ']).toMatchObject({ status: 'new', untappedExposures: 1, totalExposures: 1 });
    expect(Object.values(s.dailyMs).reduce((a, b) => a + b, 0)).toBe(30_000);
  });

  it('replaces feedback instead of stacking it when you change your mind', () => {
    const id = actions.startSession('c1');
    const before = store.get().comfortShift;
    actions.giveFeedback(id, 'lost-me');
    actions.giveFeedback(id, 'lost-me');
    expect(store.get().comfortShift).toBeCloseTo(before + 0.03);
    actions.giveFeedback(id, 'got-it');
    expect(store.get().comfortShift).toBeCloseTo(before - 0.01);
  });

  it('discards sessions that never played', () => {
    const id = actions.startSession('c1');
    actions.discardEmptySession(id);
    expect(store.get().sessions.some((x) => x.id === id)).toBe(false);
  });
});

describe('persistence', () => {
  it('round-trips a backup', () => {
    const text = exportState(store.get());
    expect(importState(text)).toEqual(store.get());
  });

  it('rejects files that are not backups', () => {
    expect(() => importState('{"hello": 1}')).toThrow('not a Kikitori backup');
  });

  it('fills in settings added after a save was made', () => {
    const s = normalizeState({ version: 1, onboarded: true, settings: { dailyGoalMinutes: 20 } });
    expect(s.settings.dailyGoalMinutes).toBe(20);
    expect(s.settings.restDaysPerWeek).toBe(2);
    expect(s.onboarded).toBe(true);
  });
});
