import type { Clip, PartOfSpeech, Token } from '../types';

/** Parts of speech that never count toward coverage or the known-word total. */
const UNCOUNTED: ReadonlySet<PartOfSpeech> = new Set(['proper-noun', 'punctuation']);

/** Identity of the word a token belongs to (its dictionary form unless overridden). */
export function wordIdOf(token: Token): string {
  return token.id ?? token.base;
}

/** Whether a token is a "word" for coverage purposes (names and punctuation are not). */
export function isCountable(token: Token): boolean {
  return !UNCOUNTED.has(token.pos);
}

/** All countable tokens of a clip, in order (running words, with repeats). */
export function countableTokens(clip: Clip): Token[] {
  return clip.sentences.flatMap((s) => s.tokens.filter(isCountable));
}

/** Unique word ids of the countable words in a clip. */
export function uniqueWordIds(clip: Clip): string[] {
  return [...new Set(countableTokens(clip).map(wordIdOf))];
}
