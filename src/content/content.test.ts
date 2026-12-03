// Checks the real content in /content, so a broken clip file fails `npm test`.
import { describe, expect, it } from 'vitest';
import { toRubySegments, hasKanji } from '../logic/furigana';
import { isCountable } from '../logic/words';
import { buildLibrary, library } from './library';
import { validateClip } from './validate';

describe('content library', () => {
  it('loads every story and clip without errors', () => {
    expect(library.errors).toEqual([]);
    expect(library.stories.length).toBeGreaterThan(0);
    expect(library.clips.length).toBeGreaterThan(0);
  });

  it('has consecutive episodes starting at 1 for every story', () => {
    for (const story of library.stories) {
      const eps = library.clips.filter((c) => c.storyId === story.id).map((c) => c.episode);
      expect(eps).toEqual(eps.map((_, i) => i + 1));
    }
  });

  it('has readings that line up with the kanji of every token', () => {
    const misaligned: string[] = [];
    for (const clip of library.clips)
      for (const s of clip.sentences)
        for (const t of s.tokens) {
          if (!hasKanji(t.surface)) continue;
          const segs = toRubySegments(t.surface, t.reading);
          // Fallback (whole word with ruby) is only expected for all-kanji words.
          if (segs.length === 1 && segs[0]!.ruby && !/^[㐀-鿿々]+$/.test(t.surface))
            misaligned.push(`${clip.id}: ${t.surface} / ${t.reading}`);
        }
    expect(misaligned).toEqual([]);
  });

  it('gives every countable token a gloss', () => {
    for (const clip of library.clips)
      for (const s of clip.sentences) for (const t of s.tokens) if (isCountable(t)) expect(t.gloss.length).toBeGreaterThan(0);
  });
});

describe('validation', () => {
  it('reports readable errors for a broken clip', () => {
    const { errors } = validateClip(
      {
        id: 'x',
        storyId: 's',
        episode: 0,
        title: 't',
        titleEn: 't',
        scene: { backdrop: 'moon', place: '🌙', cast: [] },
        sentences: [{ ja: 'ねこです', en: 'cat', tokens: [{ surface: 'ねこ', reading: 'ネコ', base: 'ねこ', pos: 'noun', gloss: 'cat' }] }],
      },
      'x.json',
    );
    expect(errors).toEqual([
      'x.json: "episode" must be a positive integer',
      'x.json: scene.backdrop must be one of sky, street, shop, train, campus, cafe, home, night, park',
      'x.json: sentence 1, token 1 (ねこ): reading must be hiragana, got "ネコ"',
      'x.json: sentence 1: tokens spell "ねこ" but ja is "ねこです"',
    ]);
  });

  it('flags duplicate ids and unknown stories', () => {
    const clip = {
      id: 'a', storyId: 'nope', episode: 1, title: 't', titleEn: 't',
      scene: { backdrop: 'sky', place: '☀️', cast: [] },
      sentences: [{ ja: 'ね', en: 'n', tokens: [{ surface: 'ね', reading: 'ね', base: 'ね', pos: 'particle', gloss: 'n' }] }],
    };
    const lib = buildLibrary({}, { '/a.json': clip, '/b.json': clip });
    expect(lib.errors).toContain('duplicate clip id "a"');
    expect(lib.errors).toContain('clip "a" refers to unknown story "nope"');
  });
});
