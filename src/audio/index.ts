import type { Clip } from '../types';
import type { AudioEngine } from './engine';
import { FileEngine } from './fileEngine';
import { SpeechEngine } from './speechEngine';

export type { AudioEngine, PlaybackEvent } from './engine';

/** Recorded audio when the clip has it, otherwise speech synthesis. */
export function createEngine(clip: Clip, options: { voiceURI?: string; rate: number }): AudioEngine {
  const engine: AudioEngine = clip.audio ? new FileEngine(clip.audio) : new SpeechEngine(clip.sentences, options.voiceURI);
  engine.setRate(options.rate);
  return engine;
}
