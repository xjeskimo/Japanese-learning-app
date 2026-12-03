// i+1 clip selection.
//
// Every clip gets a score from a few independent signals; the highest score
// wins. All weights live in SelectionConfig so they can be tuned in one place,
// and `rankClips` returns the per-signal breakdown to make tuning easy.

import type { Clip, ListeningSession, Story } from '../types';
import { DAY_MS } from './dates';
import { DEFAULT_KNOWLEDGE_CONFIG, familiarity, type KnowledgeConfig, type WordMap } from './knowledge';
import { countableTokens, wordIdOf } from './words';

export interface SelectionConfig {
  /** Target coverage band before comfort adjustments (fractions, 0..1). */
  band: { min: number; max: number };
  /** How far the band moves after "Lost me" (towards easier). */
  lostMeStep: number;
  /** How far the band moves after "Got it" (towards harder). */
  gotItStep: number;
  /** Limits for the accumulated shift: [hardest, easiest]. */
  shiftLimits: [number, number];
  /** Distance outside the band at which the band score reaches its minimum. */
  bandFalloff: number;
  /** Bonus for the next episode of the story you listened to most recently. */
  currentStoryBonus: number;
  /** Bonus for the next episode of any other story you have started. */
  startedStoryBonus: number;
  /** Bonus per due review word contained in the clip... */
  reviewBonusPerWord: number;
  /** ...capped at this total. */
  reviewBonusCap: number;
  /** A word marked unknown becomes "due" for re-exposure this many days later... */
  reviewAfterDays: number;
  /** ...and stays due until this many days after the tap. */
  reviewUntilDays: number;
  /** Penalty for a clip already finished (re-listening is fine, new is better). */
  finishedPenalty: number;
  /** Extra penalty for a clip played in the last `recentHours`. */
  recentPenalty: number;
  recentHours: number;
  knowledge: KnowledgeConfig;
}

export const DEFAULT_SELECTION_CONFIG: SelectionConfig = {
  band: { min: 0.9, max: 0.98 },
  lostMeStep: 0.03,
  gotItStep: 0.01,
  shiftLimits: [-0.05, 0.06],
  bandFalloff: 0.5,
  currentStoryBonus: 0.6,
  startedStoryBonus: 0.3,
  reviewBonusPerWord: 0.08,
  reviewBonusCap: 0.24,
  reviewAfterDays: 2,
  reviewUntilDays: 10,
  finishedPenalty: 1.2,
  recentPenalty: 0.5,
  recentHours: 12,
  knowledge: DEFAULT_KNOWLEDGE_CONFIG,
};

// ---------- Coverage ----------

export interface Coverage {
  /** Share of running words that are known (strict). */
  known: number;
  /** Share of running words weighted by familiarity (partial credit for words heard before). */
  effective: number;
  totalWords: number;
  /** Unique word ids in the clip that are not known yet. */
  unfamiliarWordIds: string[];
}

export function computeCoverage(
  clip: Clip,
  words: WordMap,
  config: KnowledgeConfig = DEFAULT_KNOWLEDGE_CONFIG,
): Coverage {
  const tokens = countableTokens(clip);
  if (tokens.length === 0) return { known: 1, effective: 1, totalWords: 0, unfamiliarWordIds: [] };
  let known = 0;
  let effective = 0;
  const unfamiliar = new Set<string>();
  for (const token of tokens) {
    const word = words[wordIdOf(token)];
    const f = familiarity(word, config);
    effective += f;
    if (f >= 1) known += 1;
    else unfamiliar.add(wordIdOf(token));
  }
  return {
    known: known / tokens.length,
    effective: effective / tokens.length,
    totalWords: tokens.length,
    unfamiliarWordIds: [...unfamiliar],
  };
}

// ---------- Difficulty feedback ----------

export function targetBand(
  comfortShift: number,
  config: SelectionConfig = DEFAULT_SELECTION_CONFIG,
): { min: number; max: number } {
  return {
    min: Math.min(config.band.min + comfortShift, 0.99),
    max: Math.min(config.band.max + comfortShift, 1),
  };
}

export function applyFeedback(
  comfortShift: number,
  feedback: 'got-it' | 'lost-me',
  config: SelectionConfig = DEFAULT_SELECTION_CONFIG,
): number {
  const delta = feedback === 'lost-me' ? config.lostMeStep : -config.gotItStep;
  const [lo, hi] = config.shiftLimits;
  const next = Math.min(hi, Math.max(lo, comfortShift + delta));
  return Math.round(next * 1000) / 1000;
}

// ---------- Ranking ----------

export interface SelectionInput {
  clips: Clip[];
  stories: Story[];
  words: WordMap;
  sessions: ListeningSession[];
  comfortShift: number;
  now: number;
}

export interface ScoreBreakdown {
  band: number;
  story: number;
  review: number;
  repeat: number;
}

export interface RankedClip {
  clip: Clip;
  score: number;
  coverage: Coverage;
  breakdown: ScoreBreakdown;
  /** Due review words this clip would re-expose you to. */
  reviewWordIds: string[];
  /** Short human-readable reasons, for the UI and for tuning. */
  reasons: string[];
}

/** 1 inside the band, falling linearly to -1 at `bandFalloff` outside it. */
export function bandScore(coverage: number, band: { min: number; max: number }, falloff: number): number {
  const distance = coverage < band.min ? band.min - coverage : coverage > band.max ? coverage - band.max : 0;
  return 1 - 2 * Math.min(distance / falloff, 1);
}

/** Highest finished episode per story. */
function finishedEpisodes(clips: Clip[], sessions: ListeningSession[]): Map<string, number> {
  const byId = new Map(clips.map((c) => [c.id, c]));
  const result = new Map<string, number>();
  for (const s of sessions) {
    if (!s.finished) continue;
    const clip = byId.get(s.clipId);
    if (!clip) continue;
    result.set(clip.storyId, Math.max(result.get(clip.storyId) ?? 0, clip.episode));
  }
  return result;
}

/** Story of the most recently finished clip, if any. */
function currentStoryId(clips: Clip[], sessions: ListeningSession[]): string | undefined {
  const byId = new Map(clips.map((c) => [c.id, c]));
  let latest: ListeningSession | undefined;
  for (const s of sessions) {
    if (s.finished && byId.has(s.clipId) && (!latest || s.startedAt > latest.startedAt)) latest = s;
  }
  return latest ? byId.get(latest.clipId)!.storyId : undefined;
}

/** Words marked unknown that are due for re-exposure. */
export function dueReviewWords(
  words: WordMap,
  now: number,
  config: SelectionConfig = DEFAULT_SELECTION_CONFIG,
): Set<string> {
  const due = new Set<string>();
  for (const w of Object.values(words)) {
    if (w.status !== 'unknown' || w.lastTappedAt === undefined) continue;
    const age = now - w.lastTappedAt;
    if (age >= config.reviewAfterDays * DAY_MS && age <= config.reviewUntilDays * DAY_MS) due.add(w.wordId);
  }
  return due;
}

/**
 * Clips are only eligible when they don't skip ahead in a story: episode 1,
 * or the previous episode has been finished. (Spoilers break the cliffhangers.)
 */
function isUnlocked(clip: Clip, finished: Map<string, number>): boolean {
  return clip.episode <= (finished.get(clip.storyId) ?? 0) + 1;
}

export function rankClips(
  input: SelectionInput,
  config: SelectionConfig = DEFAULT_SELECTION_CONFIG,
): RankedClip[] {
  const { clips, stories, words, sessions, comfortShift, now } = input;
  const band = targetBand(comfortShift, config);
  const finished = finishedEpisodes(clips, sessions);
  const current = currentStoryId(clips, sessions);
  const due = dueReviewWords(words, now, config);
  const storyOrder = new Map(stories.map((s) => [s.id, s.order]));

  const finishedClipIds = new Set(sessions.filter((s) => s.finished).map((s) => s.clipId));
  const lastPlayed = new Map<string, number>();
  for (const s of sessions) lastPlayed.set(s.clipId, Math.max(lastPlayed.get(s.clipId) ?? 0, s.startedAt));

  const ranked = clips
    .filter((clip) => isUnlocked(clip, finished))
    .map((clip): RankedClip => {
      const coverage = computeCoverage(clip, words, config.knowledge);
      const reasons: string[] = [];

      let story = 0;
      const isNextEpisode = clip.episode === (finished.get(clip.storyId) ?? 0) + 1;
      if (isNextEpisode && clip.storyId === current) {
        story = config.currentStoryBonus;
        reasons.push('next episode');
      } else if (isNextEpisode && finished.has(clip.storyId)) {
        story = config.startedStoryBonus;
        reasons.push('continues a story');
      }

      const band_ = bandScore(coverage.effective, band, config.bandFalloff);
      if (band_ === 1) reasons.push('right level');
      else if (coverage.effective < band.min) reasons.push('a bit of a stretch');
      else reasons.push('easy listening');

      const reviewWordIds = coverage.unfamiliarWordIds.filter((id) => due.has(id));
      const review = Math.min(reviewWordIds.length * config.reviewBonusPerWord, config.reviewBonusCap);
      if (reviewWordIds.length > 0) reasons.push(`revisits ${reviewWordIds.length} word${reviewWordIds.length > 1 ? 's' : ''}`);

      let repeat = 0;
      if (finishedClipIds.has(clip.id)) {
        repeat -= config.finishedPenalty;
        reasons.push('heard before');
      }
      const played = lastPlayed.get(clip.id);
      if (played !== undefined && now - played < config.recentHours * 60 * 60 * 1000) repeat -= config.recentPenalty;

      const breakdown = { band: band_, story, review, repeat };
      return {
        clip,
        score: band_ + story + review + repeat,
        coverage,
        breakdown,
        reviewWordIds,
        reasons,
      };
    });

  // Ties: easier story first, then earlier episode, then id for determinism.
  return ranked.sort(
    (a, b) =>
      b.score - a.score ||
      (storyOrder.get(a.clip.storyId) ?? 0) - (storyOrder.get(b.clip.storyId) ?? 0) ||
      a.clip.episode - b.clip.episode ||
      a.clip.id.localeCompare(b.clip.id),
  );
}

export function recommendNext(
  input: SelectionInput,
  config: SelectionConfig = DEFAULT_SELECTION_CONFIG,
): RankedClip | undefined {
  return rankClips(input, config)[0];
}
