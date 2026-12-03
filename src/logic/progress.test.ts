import { describe, expect, it } from 'vitest';
import { addDays, dateKey, weekStartKey } from './dates';
import {
  addListening,
  computeStreak,
  milestoneProgress,
  recentDays,
  todayListeningMs,
  totalListeningMs,
} from './progress';

// Thursday 3 Dec 2026, noon local time.
const NOW = new Date(2026, 11, 3, 12).getTime();
const TODAY = dateKey(NOW);
const MIN = 60_000;

function days(...offsets: number[]): Record<string, number> {
  return Object.fromEntries(offsets.map((o) => [addDays(TODAY, o), 10 * MIN]));
}

describe('dates', () => {
  it('finds the Monday of the week', () => {
    expect(weekStartKey('2026-12-03')).toBe('2026-11-30');
    expect(weekStartKey('2026-11-30')).toBe('2026-11-30');
    expect(weekStartKey('2026-12-06')).toBe('2026-11-30');
  });
  it('adds days across month boundaries', () => {
    expect(addDays('2026-11-30', -1)).toBe('2026-11-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('listening time', () => {
  it('accumulates per local day', () => {
    let d = addListening({}, 5 * MIN, NOW);
    d = addListening(d, 3 * MIN, NOW);
    d = addListening(d, 0, NOW);
    expect(todayListeningMs(d, NOW)).toBe(8 * MIN);
    expect(totalListeningMs({ ...d, '2026-01-01': MIN })).toBe(9 * MIN);
  });

  it('lists recent days oldest first', () => {
    const r = recentDays(days(0, -2), NOW, 3);
    expect(r.map((x) => x.ms)).toEqual([10 * MIN, 0, 10 * MIN]);
  });
});

describe('milestones', () => {
  it('reports reached and next milestones', () => {
    expect(milestoneProgress(0)).toEqual({ reached: [], next: 1, fractionToNext: 0 });
    const p = milestoneProgress(3 * 3_600_000);
    expect(p.reached).toEqual([1]);
    expect(p.next).toBe(5);
    expect(p.fractionToNext).toBeCloseTo(0.5);
  });
});

describe('computeStreak', () => {
  it('is zero with no listening', () => {
    expect(computeStreak({}, NOW, 2)).toMatchObject({ listeningDays: 0, spanDays: 0, listenedToday: false });
  });

  it('counts consecutive days including today', () => {
    expect(computeStreak(days(0, -1, -2), NOW, 2)).toMatchObject({ listeningDays: 3, spanDays: 3, listenedToday: true });
  });

  it('does not break because today has not happened yet', () => {
    expect(computeStreak(days(-1, -2), NOW, 2)).toMatchObject({ listeningDays: 2, listenedToday: false });
  });

  it('tolerates up to the allowed rest days per week', () => {
    // Thu(0) listened, Wed(-1) rest, Tue(-2) rest, Mon(-3) listened; previous week all listened.
    const s = computeStreak(days(0, -3, -4, -5, -6, -7, -8, -9), NOW, 2);
    expect(s.listeningDays).toBe(8);
    expect(s.spanDays).toBe(10);
    expect(s.restDaysUsedThisWeek).toBe(2);
    expect(s.restDaysLeftThisWeek).toBe(0);
  });

  it('ends the run when a week has too many missed days', () => {
    // This week: Mon(-3) listened, Tue, Wed missed (2 allowed). Last week: Sun(-4) .. Thu(-7) missed (4 > 2).
    const s = computeStreak(days(0, -3, -8, -9), NOW, 2);
    expect(s.listeningDays).toBe(2);
  });

  it('allows a different number of rest days', () => {
    expect(computeStreak(days(0, -2), NOW, 0).listeningDays).toBe(1);
    expect(computeStreak(days(0, -2), NOW, 1).listeningDays).toBe(2);
  });

  it('ignores days with under a minute of listening', () => {
    expect(computeStreak({ [TODAY]: 30_000 }, NOW, 2).listenedToday).toBe(false);
  });
});
