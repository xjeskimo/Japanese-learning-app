import { useState } from 'react';
import { starterWords } from '../content/wordIndex';
import { actions } from '../storage/store';

/** First launch: optionally tick words you already know. */
export function Onboarding() {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const candidates = starterWords(40);

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="screen onboarding">
      <h1 lang="ja">ようこそ</h1>
      <p>
        Welcome. This app is for <strong>listening</strong>: short stories in easy Japanese, with pictures to help. You
        don't need to understand every word. Getting the gist is how you learn.
      </p>
      <ul className="onboarding-points">
        <li>🎧 Listen to a clip (under a minute).</li>
        <li>👆 Tap any word you don't know to see what it means.</li>
        <li>🙂 Say whether you followed it. The app picks the next clip to match.</li>
      </ul>

      <h2>Already know some of these?</h2>
      <p className="muted small">Tap the ones you know. Skip this if you're brand new; it's fine either way.</p>
      <div className="chips">
        {candidates.map((w) => (
          <button
            key={w.wordId}
            type="button"
            className="chip"
            aria-pressed={picked.has(w.wordId)}
            onClick={() => toggle(w.wordId)}
          >
            <span lang="ja">{w.base}</span>
            <span className="chip-gloss">{w.gloss}</span>
          </button>
        ))}
      </div>

      <button type="button" className="button big onboarding-go" onClick={() => actions.completeOnboarding([...picked])}>
        {picked.size > 0 ? `Start (${picked.size} known)` : 'Start from zero'}
      </button>
    </div>
  );
}
