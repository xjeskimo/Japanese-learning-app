// Hand-written validation for content JSON, with messages that point at the
// exact sentence/token so mistakes in new clip files are easy to fix.

import type { Backdrop, Clip, PartOfSpeech, Story } from '../types';

export const PARTS_OF_SPEECH: readonly PartOfSpeech[] = [
  'noun', 'pronoun', 'proper-noun', 'verb', 'i-adjective', 'na-adjective', 'adverb', 'particle',
  'copula', 'auxiliary', 'conjunction', 'interjection', 'number', 'counter', 'prefix', 'suffix',
  'expression', 'punctuation',
];

export const BACKDROPS: readonly Backdrop[] = ['sky', 'street', 'shop', 'train', 'campus', 'cafe', 'home', 'night', 'park'];

const HIRAGANA_READING = /^[ぁ-ゟー]*$/;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

export function validateClip(raw: unknown, file = 'clip'): { clip?: Clip; errors: string[] } {
  const errors: string[] = [];
  const err = (msg: string) => errors.push(`${file}: ${msg}`);
  if (!isObj(raw)) return { errors: [`${file}: not an object`] };

  for (const key of ['id', 'storyId', 'title', 'titleEn'] as const) if (!isStr(raw[key])) err(`missing "${key}"`);
  if (!Number.isInteger(raw.episode) || (raw.episode as number) < 1) err('"episode" must be a positive integer');

  const scene = raw.scene;
  if (!isObj(scene)) err('missing "scene"');
  else {
    if (!BACKDROPS.includes(scene.backdrop as Backdrop)) err(`scene.backdrop must be one of ${BACKDROPS.join(', ')}`);
    if (!isStr(scene.place)) err('scene.place must be an emoji');
    if (!Array.isArray(scene.cast)) err('scene.cast must be an array');
  }

  if (!Array.isArray(raw.sentences) || raw.sentences.length === 0) err('"sentences" must be a non-empty array');
  else
    raw.sentences.forEach((s: unknown, i: number) => {
      const where = `sentence ${i + 1}`;
      if (!isObj(s)) return err(`${where}: not an object`);
      if (!isStr(s.ja)) err(`${where}: missing "ja"`);
      if (!isStr(s.en)) err(`${where}: missing "en"`);
      if (!Array.isArray(s.tokens) || s.tokens.length === 0) return err(`${where}: missing "tokens"`);
      s.tokens.forEach((t: unknown, j: number) => {
        const tw = `${where}, token ${j + 1}`;
        if (!isObj(t)) return err(`${tw}: not an object`);
        for (const key of ['surface', 'reading', 'base', 'gloss'] as const) if (!isStr(t[key])) err(`${tw}: missing "${key}"`);
        if (!PARTS_OF_SPEECH.includes(t.pos as PartOfSpeech)) err(`${tw} (${String(t.surface)}): unknown pos "${String(t.pos)}"`);
        if (isStr(t.reading) && t.pos !== 'punctuation' && !HIRAGANA_READING.test(t.reading))
          err(`${tw} (${String(t.surface)}): reading must be hiragana, got "${t.reading}"`);
        if (t.baseReading !== undefined && (!isStr(t.baseReading) || !HIRAGANA_READING.test(t.baseReading)))
          err(`${tw} (${String(t.surface)}): baseReading must be hiragana`);
      });
      const joined = s.tokens.map((t) => (isObj(t) ? String(t.surface) : '')).join('');
      if (isStr(s.ja) && joined !== s.ja) err(`${where}: tokens spell "${joined}" but ja is "${s.ja}"`);
    });

  if (raw.audio !== undefined) {
    const a = raw.audio;
    if (!isObj(a) || !isStr(a.src) || !Array.isArray(a.sentenceStarts)) err('audio must have "src" and "sentenceStarts"');
    else if (Array.isArray(raw.sentences) && a.sentenceStarts.length !== raw.sentences.length)
      err('audio.sentenceStarts must have one entry per sentence');
  }

  return errors.length ? { errors } : { clip: raw as unknown as Clip, errors };
}

export function validateStory(raw: unknown, file = 'story'): { story?: Story; errors: string[] } {
  const errors: string[] = [];
  if (!isObj(raw)) return { errors: [`${file}: not an object`] };
  for (const key of ['id', 'title', 'titleEn', 'description'] as const) if (!isStr(raw[key])) errors.push(`${file}: missing "${key}"`);
  if (typeof raw.order !== 'number') errors.push(`${file}: "order" must be a number`);
  if (!Array.isArray(raw.characters)) errors.push(`${file}: "characters" must be an array`);
  return errors.length ? { errors } : { story: raw as unknown as Story, errors };
}

/** Cross-file checks: unique ids, stories exist, episodes are not duplicated. */
export function validateLibrary(stories: Story[], clips: Clip[]): string[] {
  const errors: string[] = [];
  const storyIds = new Set(stories.map((s) => s.id));
  const seen = new Set<string>();
  const episodes = new Set<string>();
  for (const c of clips) {
    if (seen.has(c.id)) errors.push(`duplicate clip id "${c.id}"`);
    seen.add(c.id);
    if (!storyIds.has(c.storyId)) errors.push(`clip "${c.id}" refers to unknown story "${c.storyId}"`);
    const ep = `${c.storyId}#${c.episode}`;
    if (episodes.has(ep)) errors.push(`story "${c.storyId}" has two episode ${c.episode}s`);
    episodes.add(ep);
  }
  return errors;
}
