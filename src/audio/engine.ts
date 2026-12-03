// The player talks to audio only through this interface, so speech synthesis
// can be swapped for pre-recorded or generated audio files per clip.

export type PlaybackEvent =
  | { type: 'sentence'; index: number }
  | { type: 'playing'; playing: boolean }
  | { type: 'ended' }
  | { type: 'error'; message: string };

export type PlaybackListener = (event: PlaybackEvent) => void;

export interface AudioEngine {
  /** Start (or restart) playback at the given sentence. */
  play(fromSentence: number): void;
  pause(): void;
  /** Takes effect immediately where possible, otherwise from the next sentence. */
  setRate(rate: number): void;
  subscribe(listener: PlaybackListener): () => void;
  dispose(): void;
}

/** Small helper the engines share for listener bookkeeping. */
export class Emitter {
  private listeners = new Set<PlaybackListener>();
  subscribe = (l: PlaybackListener) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  emit(e: PlaybackEvent) {
    this.listeners.forEach((l) => l(e));
  }
}
