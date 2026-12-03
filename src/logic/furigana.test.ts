import { describe, expect, it } from 'vitest';
import { hasKanji, katakanaToHiragana, toRubySegments } from './furigana';

describe('toRubySegments', () => {
  it('leaves kana-only words alone', () => {
    expect(toRubySegments('これ', 'これ')).toEqual([{ text: 'これ' }]);
    expect(toRubySegments('コンビニ', 'こんびに')).toEqual([{ text: 'コンビニ' }]);
  });

  it('puts the whole reading over an all-kanji word', () => {
    expect(toRubySegments('大学生', 'だいがくせい')).toEqual([{ text: '大学生', ruby: 'だいがくせい' }]);
  });

  it('keeps okurigana outside the ruby', () => {
    expect(toRubySegments('食べました', 'たべました')).toEqual([
      { text: '食', ruby: 'た' },
      { text: 'べました' },
    ]);
  });

  it('handles kana between kanji', () => {
    expect(toRubySegments('引っ越し', 'ひっこし')).toEqual([
      { text: '引', ruby: 'ひ' },
      { text: 'っ' },
      { text: '越', ruby: 'こ' },
      { text: 'し' },
    ]);
  });

  it('handles kanji mixed with katakana', () => {
    expect(toRubySegments('お茶', 'おちゃ')).toEqual([{ text: 'お' }, { text: '茶', ruby: 'ちゃ' }]);
    expect(toRubySegments('新宿駅', 'しんじゅくえき')).toEqual([{ text: '新宿駅', ruby: 'しんじゅくえき' }]);
  });

  it('falls back to whole-word ruby when the reading does not align', () => {
    expect(toRubySegments('食べる', 'のむ')).toEqual([{ text: '食べる', ruby: 'のむ' }]);
  });
});

describe('helpers', () => {
  it('detects kanji', () => {
    expect(hasKanji('ひらがな')).toBe(false);
    expect(hasKanji('日本')).toBe(true);
    expect(hasKanji('時々')).toBe(true);
  });
  it('converts katakana to hiragana', () => {
    expect(katakanaToHiragana('ケン')).toBe('けん');
  });
});
