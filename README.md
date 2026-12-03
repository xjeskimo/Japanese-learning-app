# Kikitori (聞き取り): Japanese listening practice

A personal, calm listening app for beginner Japanese, built around Stephen Krashen's
**comprehensible input** idea: you acquire a language by understanding messages slightly above your
level ("i+1"), with low anxiety. So there are no quizzes, timers, lives or leaderboards. You listen to
short story clips, tap words you don't know, and say whether you followed. The app tracks which words
you know and picks the next clip you'll understand *almost* all of.

- Vite + React + TypeScript, installable as a PWA (works offline once loaded)
- Everything is stored on the device (localStorage, with export/import backup)
- Audio is the browser's built-in Japanese voice (Web Speech API), behind an interface so recorded audio
  can replace it per clip
- No backend, no accounts, no external services

## Running it

```bash
npm install
```

```bash
npm run dev
```

Open the printed URL. To try it on your phone over your local network, run `npm run dev -- --host`.
Speech and "Add to Home Screen" work best over HTTPS, so use the GitHub Pages deploy below for daily use.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm test` | Unit tests (selection, word knowledge, progress, furigana, content validation, store) |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run content:report` | Per-clip table of running words and new words (add `-- --words` to list them) |

### Installing on your phone

The included workflow (`.github/workflows/deploy.yml`) tests, builds and publishes to GitHub Pages on
every push to `main`. One-time setup: **repo Settings → Pages → Source: GitHub Actions**. Then open
`https://<user>.github.io/Japanese-learning-app/` on your phone and use **Share → Add to Home Screen**
(iPhone) or **Install app** (Android Chrome).

Japanese voice:
- **iPhone**: works out of the box. For a better voice, go to Settings → Accessibility → Spoken Content →
  Voices → Japanese and download an enhanced voice (e.g. Kyoko (Enhanced)), then pick it in the app's
  Settings.
- **Android**: Chrome uses Google's text-to-speech. Make sure Japanese voice data is installed (Android
  Settings → Text-to-speech → Google → Install voice data → Japanese).

## How it works

### Clip selection (i+1): `src/logic/selection.ts`
For every clip the app computes **coverage**: the share of its running words you know. Names and
punctuation don't count. Words you've heard in finished clips but don't fully know yet get partial credit
(`partialCredit` in `knowledge.ts`), so coverage rises gradually as you listen.

Each clip then gets a score from independent signals; the highest wins:

| Signal | Default | Meaning |
| --- | --- | --- |
| band | +1 … −1 | +1 inside the target band (90–98% coverage), falling to −1 at 50 points outside it |
| story | +0.6 / +0.3 | next episode of the story you're on / of another story you've started |
| review | +0.08 per word, max +0.24 | contains words you tapped 2–10 days ago (re-exposure instead of flashcards) |
| repeat | −1.2, −0.5 | already finished / played in the last 12 hours |

Episodes are never offered out of order, so cliffhangers aren't spoiled. **"Lost me"** moves the target band 3
points toward easier clips; **"Got it"** moves it 1 point toward harder ones (bounded). Every weight is in
`DEFAULT_SELECTION_CONFIG`, and `rankClips()` returns a per-signal breakdown, which makes tuning easy.
The tests in `selection.test.ts` describe the intended behaviour.

### Word knowledge: `src/logic/knowledge.ts`
- Tapping a word in the subtitles shows its meaning and marks it **new to me** (unknown).
- A word heard in **3 finished clips without being tapped** becomes **known** automatically. That includes
  words you once tapped.
- On the Words screen you can mark any word known or not known by hand. The automatic rules leave
  manual marks alone (a later tap still counts).

### Progress: `src/logic/progress.ts`
Listening time counts only while audio plays. A day counts as a listening day after 1 minute. The streak
allows 2 rest days per calendar week (adjustable), and never warns you about losing it. Milestones are at
1, 5, 10, 25, 50, 100, 250, 500 and 1000 hours.

## Adding clips

Drop a JSON file into `content/clips/` (and, for a new story, one into `content/stories/`), then rebuild
or restart the dev server. No code changes. Files are validated when the app loads:
- `npm test` fails with a precise message (file, sentence, token) if anything is wrong.
- The app skips broken files and lists them under Settings → Content problems.

### Story format (`content/stories/*.json`)

```json
{
  "id": "tokyo",
  "order": 1,
  "title": "ケンの東京",
  "titleEn": "Ken's Tokyo",
  "description": "Ken has just moved to Tokyo to study…",
  "characters": [
    { "name": "ケン", "reading": "けん", "emoji": "🧑‍🎓", "description": "A student who just arrived." }
  ]
}
```

Lower `order` = easier; it's used to break ties between stories.

### Clip format (`content/clips/*.json`)

```json
{
  "id": "tokyo-02",
  "storyId": "tokyo",
  "episode": 2,
  "title": "コンビニ",
  "titleEn": "The konbini",
  "scene": { "backdrop": "shop", "place": "🏪", "cast": ["🧑‍🎓", "👨‍🏫"] },
  "sentences": [
    {
      "ja": "ケンはおにぎりを買います。",
      "en": "Ken buys a rice ball.",
      "visual": "🍙",
      "tokens": [
        { "surface": "ケン", "reading": "けん", "base": "ケン", "pos": "proper-noun", "gloss": "Ken" },
        { "surface": "は", "reading": "は", "base": "は", "pos": "particle", "gloss": "topic marker (said 'wa')" },
        { "surface": "おにぎり", "reading": "おにぎり", "base": "おにぎり", "pos": "noun", "gloss": "rice ball" },
        { "surface": "を", "reading": "を", "base": "を", "pos": "particle", "gloss": "object marker (said 'o')" },
        { "surface": "買います", "reading": "かいます", "base": "買う", "baseReading": "かう", "pos": "verb", "gloss": "buys" },
        { "surface": "。", "reading": "。", "base": "。", "pos": "punctuation", "gloss": "。" }
      ]
    }
  ]
}
```

**Clip fields**
- `id`: unique, e.g. `tokyo-07`.
- `storyId`: must match a story's `id`.
- `episode`: 1, 2, 3… with no gaps within a story.
- `scene.backdrop`: one of `sky street shop train campus cafe home night park`.
- `scene.place`: one emoji for the location.
- `scene.cast`: emoji for the characters.
- `audio` (optional): recorded audio, see below.

**Sentence fields**
- `ja`: must equal the token surfaces joined together. The validator checks this.
- `en`: the translation, hidden by default.
- `visual` (optional): emoji shown while the sentence is spoken.
- `speak` (optional): text to give the speech engine instead of `ja`, e.g. kana when it misreads a kanji.

**Token fields**
- `surface`: the text as written.
- `reading`: hiragana reading of the surface. Use the reading for the context: 九時 → 九 is `く`.
- `base`: dictionary form. It is the word's identity for knowledge tracking, so 買います and 買った are
  the same word.
- `baseReading` (optional): reading of `base` when it differs from `reading`. Shown in the word list.
- `pos`: one of `noun pronoun proper-noun verb i-adjective na-adjective adverb particle copula auxiliary
  conjunction interjection number counter prefix suffix expression punctuation`. `proper-noun` and
  `punctuation` are excluded from coverage.
- `gloss`: short English meaning *in this context* ("bought", "takes (a photo)").
- `id` (optional): only needed to tell apart two different words with the same `base`. The seed content
  uses `"id": "あれ~huh"` for the interjection あれ ("huh?") vs. the pronoun あれ ("that").

Furigana is placed over the kanji only (食べる → た over 食), derived automatically from `surface` +
`reading`.

**Tips for writing clips** (narrow input):
- Reuse the same characters and places, so vocabulary repeats on its own.
- Keep sentences short.
- Run `npm run content:report -- --words` to see how many new words each clip introduces.

### Recorded audio (optional)

Put the file in `public/audio/` and add to the clip:

```json
"audio": { "src": "audio/tokyo-02.mp3", "sentenceStarts": [0, 2.4, 5.1, 7.9] }
```

`sentenceStarts` holds one start time in seconds per sentence. It drives highlighting and "replay
sentence". Clips with `audio` use `FileEngine`; the rest use speech synthesis. Both implement the
`AudioEngine` interface in `src/audio/engine.ts`, so adding another source (e.g. generated audio) means
writing one class and choosing it in `src/audio/index.ts`.

## Project structure

```
content/
  stories/*.json            story metadata
  clips/*.json              one clip per file (loaded automatically)
scripts/content-report.mjs  new-words-per-clip report
src/
  types.ts                  Clip, Sentence, Token, Story, WordKnowledge, ListeningSession, Settings, AppState
  logic/                    pure, unit-tested logic
    selection.ts            coverage + i+1 ranking + difficulty feedback
    knowledge.ts            tap / finish / manual rules for word status
    progress.ts             listening time, forgiving streak, milestones
    furigana.ts             splits readings over kanji
    words.ts, dates.ts      helpers
  content/                  JSON loading, validation, word index
  audio/                    AudioEngine interface, speech + file engines
  storage/                  AppState store (useSyncExternalStore), persistence, backup
  screens/                  Home, Player, Library, Words, Progress, Settings, Onboarding
  components/               Subtitles, WordSheet, Scene, Furigana, ProgressRing, Icon
```

## Data & privacy

All progress lives in `localStorage` on the device (`kikitori:state:v1`). Browsers can clear storage for
sites you haven't opened in a while (especially iOS), so use **Settings → Export backup** now and then.
Storage goes through `src/storage/persistence.ts`, so switching to IndexedDB only touches that file.
