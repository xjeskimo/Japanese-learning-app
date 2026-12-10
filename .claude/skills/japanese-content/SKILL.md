---
name: japanese-content
description: Conventions for adding or editing Japanese learning content in this app — vocabulary, kanji, kana, grammar points, example sentences, quizzes. Use whenever creating or changing lesson data, flashcards, readings, romanization, or anything that displays Japanese text to learners.
---

# Japanese learning content

This app teaches Japanese, so wrong content is the worst kind of bug: a learner
memorizes it. Accuracy comes before volume or polish.

## Entry fields

Every vocabulary or kanji entry should carry:

| Field | Example | Notes |
|---|---|---|
| `written` | 食べる | The usual written form. Don't force kanji onto words normally written in kana (e.g. 有難う → ありがとう). |
| `reading` | たべる | Kana only: hiragana for native words, katakana for loanwords (コーヒー). |
| `romaji` | taberu | Modified Hepburn (see below). |
| `meaning` | to eat | Short English gloss; several senses separated by `;`. |
| `pos` | ichidan verb | Part of speech; for verbs, give the class (godan / ichidan / irregular). |
| `jlpt` | N5 | N5 (easiest) → N1. Leave empty if unsure. Don't guess. |

Kanji entries also need `onyomi` (katakana), `kunyomi` (hiragana, okurigana after a dot: た.べる),
`strokes`, and `meanings`.

## Romanization: modified Hepburn

- し shi, ち chi, つ tsu, ふ fu, じ ji, ぢ ji, づ zu
- Small っ doubles the next consonant: きって kitte; before ch use t: まっちゃ matcha
- ん before a vowel or y takes an apostrophe: きんえん kin'en, ほんや hon'ya
- Long vowels: pick one style for the whole app and stick to it. Default: macrons
  (とうきょう Tōkyō, がっこう gakkō); but えい stays ei (せんせい sensei).
- Particles are written as pronounced: は → wa, へ → e, を → o.

Romaji is a crutch: show it optionally, never as the only form.

## Text and typography

- Normalize all Japanese strings to Unicode NFC.
- Use Japanese punctuation in Japanese text: 。、「」『』？！ and the long-vowel mark ー
  (not a hyphen or a dash).
- Furigana: render with `<ruby>漢字<rt>かんじ</rt></ruby>`, one ruby per word or kanji
  group, never over kana.
- Specify `lang="ja"` on elements with Japanese text so fonts pick Japanese glyphs
  (otherwise some kanji render in Chinese forms).

## Example sentences

- Natural, everyday Japanese, matching the entry's level: an N5 word gets N5-level
  grammar around it.
- Default to polite form (です/ます) for beginners; mark casual sentences as casual.
- Give: the sentence, its reading in kana, and an English translation.
- Do not invent rare idioms or set phrases. If unsure a sentence sounds natural, say so
  in the PR or to the user instead of shipping it.

## Grammar points

Each grammar point needs: the pattern (e.g. 〜てもいい), its conjugation rule, meaning,
politeness level, JLPT level, at least two example sentences, and common mistakes.

## Checks before finishing

1. Readings match the written form, including rendaku (ひと + ひと → ひとびと) and
   sound changes (いっぽん, さんぼん, ろっぽん).
2. Verb conjugations follow the verb's class; watch exceptions (行く → 行って,
   帰る is godan despite ending in -eru).
3. Romaji is consistent with the reading field.
4. No duplicate entries (same `written` + `reading`).
5. If the project has a content validation script or tests, run them.

When the user asks for content you can't verify, flag the uncertain items rather
than presenting them as fact.
