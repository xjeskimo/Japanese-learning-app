import { wordIndex } from '../content/wordIndex';
import { isCountable, wordIdOf } from '../logic/words';
import type { Token, WordKnowledge } from '../types';
import { Icon } from './Icon';

const POS_LABEL: Record<string, string> = {
  noun: 'noun',
  pronoun: 'pronoun',
  'proper-noun': 'name',
  verb: 'verb',
  'i-adjective': 'い-adjective',
  'na-adjective': 'な-adjective',
  adverb: 'adverb',
  particle: 'particle',
  copula: 'copula',
  auxiliary: 'auxiliary',
  conjunction: 'conjunction',
  interjection: 'interjection',
  number: 'number',
  counter: 'counter',
  prefix: 'prefix',
  suffix: 'suffix',
  expression: 'expression',
};

/** Bottom sheet shown after tapping a word in the subtitles. */
export function WordSheet({
  token,
  word,
  onClose,
  onMarkKnown,
}: {
  token: Token;
  word?: WordKnowledge;
  onClose: () => void;
  onMarkKnown: () => void;
}) {
  const countable = isCountable(token);
  const info = wordIndex.get(wordIdOf(token));
  const showBase = token.base !== token.surface;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={`Word: ${token.surface}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon-button sheet-close" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
        <div className="sheet-word" lang="ja">
          {token.surface}
        </div>
        <div className="sheet-reading" lang="ja">
          {token.reading}
        </div>
        <div className="sheet-gloss">{token.gloss}</div>
        <div className="sheet-meta">
          <span className="pill">{POS_LABEL[token.pos] ?? token.pos}</span>
          {showBase && (
            <span lang="ja">
              dictionary form: {token.base}
              {info && info.reading !== token.base ? `（${info.reading}）` : ''}
            </span>
          )}
        </div>
        {countable ? (
          <>
            <p className="sheet-note">
              Noted as new to you. Clips with this word will come back in a few days. No need to memorize it.
            </p>
            <button type="button" className="button secondary" onClick={onMarkKnown}>
              <Icon name="check" size={20} /> Actually, I know this
            </button>
          </>
        ) : (
          <p className="sheet-note">Names aren't tracked. Just enjoy the story.</p>
        )}
        {word && word.tapCount > 1 && <p className="sheet-small">You've looked this up {word.tapCount} times.</p>}
      </div>
    </div>
  );
}
