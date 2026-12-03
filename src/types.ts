// Core data types for the app. Content types (Story, Clip, Sentence, Token)
// mirror the JSON files in /content; the rest describe locally stored state.

// ---------- Content ----------

export type PartOfSpeech =
  | 'noun'
  | 'pronoun'
  | 'proper-noun'
  | 'verb'
  | 'i-adjective'
  | 'na-adjective'
  | 'adverb'
  | 'particle'
  | 'copula'
  | 'auxiliary'
  | 'conjunction'
  | 'interjection'
  | 'number'
  | 'counter'
  | 'prefix'
  | 'suffix'
  | 'expression'
  | 'punctuation';

export interface Token {
  /** Text exactly as it appears in the sentence, e.g. "食べました". */
  surface: string;
  /** Hiragana reading of `surface`, e.g. "たべました". */
  reading: string;
  /** Dictionary form, e.g. "食べる". Used as the word's identity by default. */
  base: string;
  pos: PartOfSpeech;
  /** Short English gloss for this occurrence, e.g. "ate". */
  gloss: string;
  /** Hiragana reading of `base`, when it differs from `reading` (e.g. "たべる"). */
  baseReading?: string;
  /** Optional explicit word id, only needed to tell apart words with the same base form. */
  id?: string;
}

export interface Sentence {
  /** Full Japanese text; must equal the concatenation of token surfaces. */
  ja: string;
  /** Full English translation (hidden by default in the player). */
  en: string;
  tokens: Token[];
  /** Optional text for the speech engine when `ja` would be misread (e.g. kana only). */
  speak?: string;
  /** Optional emoji illustrating this sentence, shown while it is spoken. */
  visual?: string;
}

export type Backdrop =
  | 'sky'
  | 'street'
  | 'shop'
  | 'train'
  | 'campus'
  | 'cafe'
  | 'home'
  | 'night'
  | 'park';

export interface Scene {
  backdrop: Backdrop;
  /** One big emoji that represents the place, e.g. "🏪". */
  place: string;
  /** Emoji for the characters in the clip. */
  cast: string[];
}

/** Pre-recorded audio for a clip (optional; falls back to speech synthesis). */
export interface ClipAudio {
  /** Path relative to the app's base URL, e.g. "audio/s1e01.mp3". */
  src: string;
  /** Start time of each sentence in seconds; same length as `sentences`. */
  sentenceStarts: number[];
}

export interface Clip {
  id: string;
  storyId: string;
  /** 1-based episode number within the story. */
  episode: number;
  title: string;
  /** English title, shown under the Japanese one. */
  titleEn: string;
  scene: Scene;
  sentences: Sentence[];
  audio?: ClipAudio;
}

export interface Character {
  name: string;
  reading: string;
  emoji: string;
  description: string;
}

export interface Story {
  id: string;
  title: string;
  titleEn: string;
  /** Lower numbers are easier and are offered first. */
  order: number;
  description: string;
  characters: Character[];
}

// ---------- Learner state ----------

/**
 * new     - seen (or not) but no evidence either way yet
 * unknown - tapped in a clip, or marked unknown by hand
 * known   - survived enough finished clips untapped, or marked known by hand
 */
export type WordStatus = 'new' | 'unknown' | 'known';

export interface WordKnowledge {
  wordId: string;
  status: WordStatus;
  /** 'manual' marks are never changed by the automatic rules (a tap still counts). */
  source: 'auto' | 'manual';
  /** Finished clips containing the word since it was last tapped, without a tap. */
  untappedExposures: number;
  /** Total finished clips containing the word. */
  totalExposures: number;
  tapCount: number;
  firstSeenAt?: number;
  lastSeenAt?: number;
  lastTappedAt?: number;
}

export type Feedback = 'got-it' | 'lost-me';

export interface ListeningSession {
  id: string;
  clipId: string;
  startedAt: number;
  endedAt?: number;
  /** Milliseconds of actual playback (pauses excluded). */
  listenedMs: number;
  finished: boolean;
  feedback?: Feedback;
  /** Difficulty shift before this session's feedback, so a changed answer replaces the old one. */
  comfortShiftBefore?: number;
  tappedWordIds: string[];
}

export type SubtitleMode = 'off' | 'full' | 'unknown-only';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface Settings {
  dailyGoalMinutes: number;
  /** Missed days per week that don't break the streak. */
  restDaysPerWeek: number;
  playbackRate: 0.75 | 1;
  subtitleMode: SubtitleMode;
  showTranslation: boolean;
  theme: ThemePreference;
  /** Preferred speech-synthesis voice (voiceURI); undefined = best available. */
  voiceURI?: string;
}

export interface AppState {
  version: 1;
  onboarded: boolean;
  settings: Settings;
  words: Record<string, WordKnowledge>;
  sessions: ListeningSession[];
  /** Listening milliseconds per local date ("YYYY-MM-DD"). */
  dailyMs: Record<string, number>;
  /**
   * Shifts the target coverage band. Positive = easier (higher coverage).
   * Moved by "Lost me" / "Got it" feedback.
   */
  comfortShift: number;
}
