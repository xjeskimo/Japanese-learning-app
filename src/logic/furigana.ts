// Splits a token into ruby segments so furigana sits only over kanji:
//   食べました / たべました  ->  [食|た] べました
//   引っ越し   / ひっこし    ->  [引|ひ] っ [越|こ] し

export interface RubySegment {
  text: string;
  /** Present only for segments that contain kanji. */
  ruby?: string;
}

const KANJI = /[㐀-鿿豈-﫿々〆ヵヶ]/;

export function hasKanji(text: string): boolean {
  return KANJI.test(text);
}

export function katakanaToHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toRubySegments(surface: string, reading: string): RubySegment[] {
  if (!hasKanji(surface)) return [{ text: surface }];

  // Group the surface into alternating runs of kanji / non-kanji.
  const runs: { text: string; kanji: boolean }[] = [];
  for (const ch of surface) {
    const kanji = KANJI.test(ch);
    const last = runs[runs.length - 1];
    if (last && last.kanji === kanji) last.text += ch;
    else runs.push({ text: ch, kanji });
  }

  // Kana runs must appear literally in the reading; kanji runs capture the rest.
  const pattern = runs
    .map((r) => (r.kanji ? '(.+?)' : escapeRegExp(katakanaToHiragana(r.text))))
    .join('');
  const match = new RegExp(`^${pattern}$`).exec(katakanaToHiragana(reading));
  if (!match) return [{ text: surface, ruby: reading }];

  let group = 1;
  return runs.map((r) => (r.kanji ? { text: r.text, ruby: match[group++] } : { text: r.text }));
}
