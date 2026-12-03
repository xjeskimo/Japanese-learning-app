// Dictionary of every word that appears in the content, built from the tokens.

import type { PartOfSpeech } from '../types';
import { isCountable, wordIdOf } from '../logic/words';
import { library } from './library';

export interface WordInfo {
  wordId: string;
  base: string;
  reading: string;
  gloss: string;
  pos: PartOfSpeech;
  /** Clips the word appears in, in library order. */
  clipIds: string[];
  /** Total occurrences across all clips. */
  frequency: number;
}

function build(): Map<string, WordInfo> {
  const index = new Map<string, WordInfo>();
  const hasDictionaryGloss = new Set<string>();
  for (const clip of library.clips)
    for (const sentence of clip.sentences)
      for (const token of sentence.tokens) {
        if (!isCountable(token)) continue;
        const id = wordIdOf(token);
        const isDictionaryForm = token.surface === token.base;
        let info = index.get(id);
        if (!info) {
          info = {
            wordId: id,
            base: token.base,
            reading: token.baseReading ?? token.reading,
            gloss: token.gloss,
            pos: token.pos,
            clipIds: [],
            frequency: 0,
          };
          index.set(id, info);
        }
        // Prefer the gloss of the dictionary form ("to eat" over "ate").
        if (isDictionaryForm && !hasDictionaryGloss.has(id)) {
          info.gloss = token.gloss;
          hasDictionaryGloss.add(id);
        }
        if (!info.clipIds.includes(clip.id)) info.clipIds.push(clip.id);
        info.frequency += 1;
      }
  return index;
}

export const wordIndex: ReadonlyMap<string, WordInfo> = build();

/** The most frequent words — offered as "I already know these" on first launch. */
export function starterWords(count: number): WordInfo[] {
  return [...wordIndex.values()].sort((a, b) => b.frequency - a.frequency).slice(0, count);
}
