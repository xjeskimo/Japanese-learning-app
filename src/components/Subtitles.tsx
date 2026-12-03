import { useEffect, useRef } from 'react';
import { hasKanji } from '../logic/furigana';
import { isCountable, wordIdOf } from '../logic/words';
import type { Sentence, SubtitleMode, Token, WordKnowledge } from '../types';
import { Furigana } from './Furigana';

interface Props {
  sentences: Sentence[];
  current: number;
  mode: SubtitleMode;
  words: Record<string, WordKnowledge>;
  showAllTranslations: boolean;
  revealed: ReadonlySet<number>;
  onToggleTranslation: (index: number) => void;
  onTapToken: (token: Token, sentenceIndex: number) => void;
  /** In "off" mode, temporarily show the current sentence. */
  peek: boolean;
}

export function Subtitles(props: Props) {
  const { sentences, current, mode, peek } = props;
  const currentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [current, mode]);

  if (mode === 'off' && !peek) return null;

  const visible = mode === 'off' ? [current] : sentences.map((_, i) => i);
  return (
    <div className="subtitles" lang="ja">
      {visible.map((i) => (
        <SentenceView key={i} index={i} {...props} refFor={i === current ? currentRef : undefined} />
      ))}
    </div>
  );
}

function SentenceView({
  index,
  sentences,
  current,
  mode,
  words,
  showAllTranslations,
  revealed,
  onToggleTranslation,
  onTapToken,
  refFor,
}: Props & { index: number; refFor?: React.Ref<HTMLDivElement> }) {
  const sentence = sentences[index]!;
  const state = index === current ? 'current' : index < current ? 'past' : 'future';
  const showEn = showAllTranslations || revealed.has(index);

  return (
    <div ref={refFor} className={`sentence ${state}`}>
      <div className="sentence-row">
        <p className="sentence-ja">
          {sentence.tokens.map((token, j) => {
            if (token.pos === 'punctuation') return <span key={j}>{token.surface}</span>;
            const word = isCountable(token) ? words[wordIdOf(token)] : undefined;
            const known = word?.status === 'known';
            const furigana = hasKanji(token.surface) && (mode !== 'unknown-only' || !known);
            const cls = ['tok', word?.status === 'unknown' ? 'tok-unknown' : ''].join(' ');
            return (
              <button key={j} type="button" className={cls} onClick={() => onTapToken(token, index)}>
                <Furigana surface={token.surface} reading={token.reading} show={furigana} />
              </button>
            );
          })}
        </p>
        {!showAllTranslations && (
          <button
            type="button"
            className="en-toggle"
            onClick={() => onToggleTranslation(index)}
            aria-pressed={showEn}
            aria-label={showEn ? 'Hide translation' : 'Show translation'}
          >
            EN
          </button>
        )}
      </div>
      {showEn && (
        <p className="sentence-en" lang="en">
          {sentence.en}
        </p>
      )}
    </div>
  );
}
