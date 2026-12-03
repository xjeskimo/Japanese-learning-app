// Word-knowledge rules. All functions are pure: they take the current word
// records and return new ones, so they are easy to test and to tune.

import type { Clip, WordKnowledge, WordStatus } from '../types';
import { uniqueWordIds } from './words';

export interface KnowledgeConfig {
  /** Finished clips a word must appear in, untapped, before it counts as known. */
  exposuresToKnown: number;
  /**
   * Coverage credit (0..1) for a word that has been heard in finished clips
   * but not yet enough times to count as known. Scaled by progress toward
   * `exposuresToKnown`, so 1 of 3 exposures earns a third of this.
   */
  partialCredit: number;
}

export const DEFAULT_KNOWLEDGE_CONFIG: KnowledgeConfig = {
  exposuresToKnown: 3,
  partialCredit: 0.6,
};

export type WordMap = Record<string, WordKnowledge>;

export function emptyWord(wordId: string): WordKnowledge {
  return {
    wordId,
    status: 'new',
    source: 'auto',
    untappedExposures: 0,
    totalExposures: 0,
    tapCount: 0,
  };
}

/** Tapping a word in the subtitles: it's unknown, and its untapped run restarts. */
export function recordTap(words: WordMap, wordId: string, now: number): WordMap {
  const prev = words[wordId] ?? emptyWord(wordId);
  return {
    ...words,
    [wordId]: {
      ...prev,
      status: 'unknown',
      source: 'auto',
      untappedExposures: 0,
      tapCount: prev.tapCount + 1,
      lastTappedAt: now,
      firstSeenAt: prev.firstSeenAt ?? now,
    },
  };
}

/**
 * A clip was played to the end. Every word in it counts one exposure; words
 * that were not tapped this time move toward "known".
 */
export function recordFinishedClip(
  words: WordMap,
  clip: Clip,
  tappedWordIds: Iterable<string>,
  now: number,
  config: KnowledgeConfig = DEFAULT_KNOWLEDGE_CONFIG,
): WordMap {
  const tapped = new Set(tappedWordIds);
  const next: WordMap = { ...words };
  for (const wordId of uniqueWordIds(clip)) {
    const prev = next[wordId] ?? emptyWord(wordId);
    const updated: WordKnowledge = {
      ...prev,
      totalExposures: prev.totalExposures + 1,
      firstSeenAt: prev.firstSeenAt ?? now,
      lastSeenAt: now,
    };
    if (!tapped.has(wordId)) {
      updated.untappedExposures = prev.untappedExposures + 1;
      if (prev.source === 'auto' && updated.untappedExposures >= config.exposuresToKnown) {
        updated.status = 'known';
      }
    }
    next[wordId] = updated;
  }
  return next;
}

/** Manual mark from the word list. Manual marks stick until the next tap. */
export function setManualStatus(
  words: WordMap,
  wordId: string,
  status: WordStatus,
  now: number,
): WordMap {
  const prev = words[wordId] ?? emptyWord(wordId);
  return {
    ...words,
    [wordId]: {
      ...prev,
      status,
      source: status === 'new' ? 'auto' : 'manual',
      untappedExposures: status === 'unknown' ? 0 : prev.untappedExposures,
      firstSeenAt: prev.firstSeenAt ?? now,
      lastTappedAt: status === 'unknown' ? now : prev.lastTappedAt,
    },
  };
}

/** How well a word is known, from 0 (not at all) to 1 (known). */
export function familiarity(
  word: WordKnowledge | undefined,
  config: KnowledgeConfig = DEFAULT_KNOWLEDGE_CONFIG,
): number {
  if (!word) return 0;
  if (word.status === 'known') return 1;
  if (word.status === 'unknown') return 0;
  const progress = Math.min(word.untappedExposures / config.exposuresToKnown, 1);
  return config.partialCredit * progress;
}

export function isKnown(word: WordKnowledge | undefined): boolean {
  return word?.status === 'known';
}

export function countKnown(words: WordMap): number {
  return Object.values(words).filter(isKnown).length;
}
