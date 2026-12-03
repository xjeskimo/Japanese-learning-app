import type { Clip, ListeningSession, PartOfSpeech, Story, Token } from '../types';

/** Builds a clip whose single sentence contains the given words (all nouns unless `pos:word`). */
export function makeClip(id: string, storyId: string, episode: number, words: string[]): Clip {
  const tokens: Token[] = words.map((w) => {
    const [pos, base] = w.includes(':') ? (w.split(':') as [PartOfSpeech, string]) : (['noun', w] as const);
    return { surface: base, reading: base, base, pos, gloss: base };
  });
  return {
    id,
    storyId,
    episode,
    title: id,
    titleEn: id,
    scene: { backdrop: 'sky', place: '🏙️', cast: [] },
    sentences: [{ ja: tokens.map((t) => t.surface).join(''), en: id, tokens }],
  };
}

export function makeStory(id: string, order: number): Story {
  return { id, title: id, titleEn: id, order, description: '', characters: [] };
}

let sessionCounter = 0;
export function finishedSession(clipId: string, startedAt: number, extra: Partial<ListeningSession> = {}): ListeningSession {
  sessionCounter += 1;
  return {
    id: `s${sessionCounter}`,
    clipId,
    startedAt,
    endedAt: startedAt + 60_000,
    listenedMs: 60_000,
    finished: true,
    tappedWordIds: [],
    ...extra,
  };
}

/** A list of n distinct word ids with a prefix. */
export function words(prefix: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => `${prefix}${i}`);
}
