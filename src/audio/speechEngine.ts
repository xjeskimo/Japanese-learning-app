// Web Speech API engine. Speaks one sentence at a time, which gives exact
// sentence highlighting and replay, and avoids long-utterance bugs.

import type { Sentence } from '../types';
import { Emitter, type AudioEngine } from './engine';

/** Pause between sentences, in ms at 1x. */
const SENTENCE_GAP_MS = 550;

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function japaneseVoices(): SpeechSynthesisVoice[] {
  if (!speechAvailable()) return [];
  return speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja'));
}

// Rough quality ranking of commonly available Japanese voices.
const PREFERRED = ['kyoko', 'otoya', 'o-ren', 'google 日本語', 'nanami', 'haruka', 'ayumi', 'ichiro', 'sayaka'];

export function pickVoice(voiceURI?: string): SpeechSynthesisVoice | undefined {
  const voices = japaneseVoices();
  if (voiceURI) {
    const chosen = voices.find((v) => v.voiceURI === voiceURI);
    if (chosen) return chosen;
  }
  const rank = (v: SpeechSynthesisVoice) => {
    const i = PREFERRED.findIndex((p) => v.name.toLowerCase().includes(p));
    return (i === -1 ? PREFERRED.length : i) - (v.localService ? 0.5 : 0);
  };
  return [...voices].sort((a, b) => rank(a) - rank(b))[0];
}

let unlocked = false;
/**
 * iOS only allows speech that starts inside a user gesture. Speaking an empty
 * utterance from a tap handler "unlocks" it for later, programmatic playback.
 */
export function unlockSpeech(): void {
  if (unlocked || !speechAvailable()) return;
  unlocked = true;
  const u = new SpeechSynthesisUtterance('');
  u.volume = 0;
  speechSynthesis.speak(u);
}

/** Resolves once the browser has loaded its voice list (or after a short wait). */
export function voicesReady(): Promise<void> {
  if (!speechAvailable() || speechSynthesis.getVoices().length > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      speechSynthesis.removeEventListener('voiceschanged', done);
      resolve();
    };
    speechSynthesis.addEventListener('voiceschanged', done);
    setTimeout(done, 1500);
  });
}

export class SpeechEngine implements AudioEngine {
  private emitter = new Emitter();
  private rate = 1;
  /** Bumped on every play/pause so callbacks from cancelled utterances are ignored. */
  private generation = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  // Held to stop some browsers from garbage-collecting the utterance mid-speech.
  private current?: SpeechSynthesisUtterance;

  /** The utterance being spoken, if any. */
  get speaking(): SpeechSynthesisUtterance | undefined {
    return this.current;
  }

  constructor(
    private sentences: Sentence[],
    private voiceURI?: string,
  ) {}

  subscribe = this.emitter.subscribe;

  setRate(rate: number) {
    this.rate = rate;
  }

  play(fromSentence: number) {
    if (!speechAvailable()) {
      this.emitter.emit({ type: 'error', message: 'Speech is not available in this browser.' });
      return;
    }
    this.stopSpeaking();
    const gen = ++this.generation;
    this.emitter.emit({ type: 'playing', playing: true });
    this.speak(fromSentence, gen);
  }

  pause() {
    this.generation++;
    this.stopSpeaking();
    this.emitter.emit({ type: 'playing', playing: false });
  }

  dispose() {
    this.generation++;
    this.stopSpeaking();
  }

  private stopSpeaking() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (speechAvailable()) speechSynthesis.cancel();
    this.current = undefined;
  }

  private speak(index: number, gen: number) {
    const sentence = this.sentences[index];
    if (!sentence) {
      this.emitter.emit({ type: 'playing', playing: false });
      this.emitter.emit({ type: 'ended' });
      return;
    }
    this.emitter.emit({ type: 'sentence', index });

    const text = sentence.speak ?? sentence.ja;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = this.rate;
    const voice = pickVoice(this.voiceURI);
    if (voice) u.voice = voice;

    let advanced = false;
    const next = () => {
      if (advanced || gen !== this.generation) return;
      advanced = true;
      this.timers.push(setTimeout(() => gen === this.generation && this.speak(index + 1, gen), SENTENCE_GAP_MS / this.rate));
    };
    u.onend = next;
    u.onerror = (e) => {
      if (gen !== this.generation || e.error === 'interrupted' || e.error === 'canceled') return;
      this.emitter.emit({ type: 'error', message: `Speech error: ${e.error}` });
      next();
    };
    // Watchdog: some mobile browsers occasionally never fire onend.
    this.timers.push(setTimeout(next, Math.max(5000, (text.length * 450) / this.rate)));

    this.current = u;
    speechSynthesis.speak(u);
  }
}
