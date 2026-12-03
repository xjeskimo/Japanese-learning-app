// Engine for pre-recorded audio files: one file per clip plus the start time
// of each sentence (see ClipAudio in types.ts).

import type { ClipAudio } from '../types';
import { Emitter, type AudioEngine } from './engine';

export class FileEngine implements AudioEngine {
  private emitter = new Emitter();
  private audio: HTMLAudioElement;
  private lastIndex = -1;

  constructor(private spec: ClipAudio) {
    this.audio = new Audio(import.meta.env.BASE_URL + spec.src);
    this.audio.preload = 'auto';
    this.audio.addEventListener('timeupdate', this.onTime);
    this.audio.addEventListener('ended', this.onEnded);
    this.audio.addEventListener('error', this.onError);
  }

  subscribe = this.emitter.subscribe;

  play(fromSentence: number) {
    this.audio.currentTime = this.spec.sentenceStarts[fromSentence] ?? 0;
    this.lastIndex = -1;
    this.onTime();
    void this.audio.play().then(
      () => this.emitter.emit({ type: 'playing', playing: true }),
      (err: Error) => this.emitter.emit({ type: 'error', message: err.message }),
    );
  }

  pause() {
    this.audio.pause();
    this.emitter.emit({ type: 'playing', playing: false });
  }

  setRate(rate: number) {
    this.audio.playbackRate = rate;
  }

  dispose() {
    this.audio.pause();
    this.audio.removeEventListener('timeupdate', this.onTime);
    this.audio.removeEventListener('ended', this.onEnded);
    this.audio.removeEventListener('error', this.onError);
  }

  private onTime = () => {
    const t = this.audio.currentTime;
    let index = 0;
    this.spec.sentenceStarts.forEach((start, i) => {
      if (t >= start) index = i;
    });
    if (index !== this.lastIndex) {
      this.lastIndex = index;
      this.emitter.emit({ type: 'sentence', index });
    }
  };

  private onEnded = () => {
    this.emitter.emit({ type: 'playing', playing: false });
    this.emitter.emit({ type: 'ended' });
  };

  private onError = () => this.emitter.emit({ type: 'error', message: 'Could not load the audio file.' });
}
