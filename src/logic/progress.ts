// Input-based progress: listening time, daily goal, a forgiving streak, milestones.

import { addDays, dateKey, weekStartKey } from './dates';

export const MILESTONE_HOURS = [1, 5, 10, 25, 50, 100, 250, 500, 1000] as const;

/** Minimum listening on a day for it to count as a listening day. */
export const LISTENING_DAY_MIN_MS = 60 * 1000;

export function addListening(dailyMs: Record<string, number>, ms: number, now: number): Record<string, number> {
  if (ms <= 0) return dailyMs;
  const key = dateKey(now);
  return { ...dailyMs, [key]: (dailyMs[key] ?? 0) + ms };
}

export function totalListeningMs(dailyMs: Record<string, number>): number {
  return Object.values(dailyMs).reduce((sum, ms) => sum + ms, 0);
}

export function todayListeningMs(dailyMs: Record<string, number>, now: number): number {
  return dailyMs[dateKey(now)] ?? 0;
}

export interface MilestoneProgress {
  reached: number[];
  next?: number;
  /** 0..1 progress from the previous milestone (or zero) to the next one. */
  fractionToNext: number;
}

export function milestoneProgress(totalMs: number): MilestoneProgress {
  const hours = totalMs / 3_600_000;
  const reached = MILESTONE_HOURS.filter((h) => hours >= h);
  const next = MILESTONE_HOURS.find((h) => hours < h);
  const prev = reached[reached.length - 1] ?? 0;
  return {
    reached: [...reached],
    next,
    fractionToNext: next === undefined ? 1 : (hours - prev) / (next - prev),
  };
}

export interface Streak {
  /** Listening days in the current run. */
  listeningDays: number;
  /** Calendar days the run spans (listening days + rest days), up to today. */
  spanDays: number;
  /** Rest days used in the current week. */
  restDaysUsedThisWeek: number;
  restDaysLeftThisWeek: number;
  listenedToday: boolean;
}

/**
 * A streak that tolerates missed days: each calendar week (Mon–Sun) allows
 * `restDaysPerWeek` days without listening. The run only ends when a week has
 * more missed days than that. Today never counts as missed — it isn't over yet.
 */
export function computeStreak(
  dailyMs: Record<string, number>,
  now: number,
  restDaysPerWeek: number,
): Streak {
  const today = dateKey(now);
  const listened = (key: string) => (dailyMs[key] ?? 0) >= LISTENING_DAY_MIN_MS;
  const listenedToday = listened(today);
  const thisWeek = weekStartKey(today);

  const activeKeys = Object.keys(dailyMs).filter(listened).sort();
  const earliest = activeKeys[0];

  const missedPerWeek = new Map<string, number>();
  let listeningDays = listenedToday ? 1 : 0;
  let firstDayOfRun: string | undefined = listenedToday ? today : undefined;

  if (earliest !== undefined) {
    for (let key = addDays(today, -1); key >= earliest; key = addDays(key, -1)) {
      if (listened(key)) {
        listeningDays += 1;
        firstDayOfRun = key;
        continue;
      }
      const week = weekStartKey(key);
      const missed = (missedPerWeek.get(week) ?? 0) + 1;
      if (missed > restDaysPerWeek) break;
      missedPerWeek.set(week, missed);
    }
  }

  // Rest days used this week only count after the run started.
  let restUsed = 0;
  if (firstDayOfRun !== undefined) {
    for (let key = thisWeek; key < today; key = addDays(key, 1)) {
      if (key > firstDayOfRun && !listened(key)) restUsed += 1;
    }
  }

  const spanDays =
    firstDayOfRun === undefined
      ? 0
      : Math.round((new Date(`${today}T12:00`).getTime() - new Date(`${firstDayOfRun}T12:00`).getTime()) / 86_400_000) + 1;

  return {
    listeningDays,
    spanDays,
    restDaysUsedThisWeek: restUsed,
    restDaysLeftThisWeek: Math.max(0, restDaysPerWeek - restUsed),
    listenedToday,
  };
}

/** Listening per day for the last `days` days, oldest first. */
export function recentDays(
  dailyMs: Record<string, number>,
  now: number,
  days: number,
): { key: string; ms: number }[] {
  const today = dateKey(now);
  return Array.from({ length: days }, (_, i) => {
    const key = addDays(today, i - days + 1);
    return { key, ms: dailyMs[key] ?? 0 };
  });
}
