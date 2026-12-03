import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { wordIndex, type WordInfo } from '../content/wordIndex';
import { actions, useAppState } from '../storage/store';
import type { WordKnowledge, WordStatus } from '../types';

type Filter = 'met' | 'unknown' | 'known' | 'all';

const STATUS_LABEL: Record<WordStatus, string> = { new: 'learning', unknown: 'new to me', known: 'known' };

export function Words() {
  const { words } = useAppState();
  const [filter, setFilter] = useState<Filter>('met');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: { info: WordInfo; word?: WordKnowledge }[] = [];
    for (const info of wordIndex.values()) {
      const word = words[info.wordId];
      const status = word?.status ?? 'new';
      const met = !!word && (word.totalExposures > 0 || word.tapCount > 0 || word.source === 'manual');
      if (filter === 'met' && !met) continue;
      if (filter === 'unknown' && status !== 'unknown') continue;
      if (filter === 'known' && status !== 'known') continue;
      if (q && !`${info.base} ${info.reading} ${info.gloss}`.toLowerCase().includes(q)) continue;
      list.push({ info, word });
    }
    const rank = (s?: WordStatus) => (s === 'unknown' ? 0 : s === 'known' ? 2 : 1);
    return list.sort((a, b) => rank(a.word?.status) - rank(b.word?.status) || a.info.reading.localeCompare(b.info.reading, 'ja'));
  }, [words, filter, query]);

  const counts = useMemo(() => {
    const c = { known: 0, unknown: 0, learning: 0 };
    for (const w of Object.values(words)) {
      if (w.status === 'known') c.known++;
      else if (w.status === 'unknown') c.unknown++;
      else if (w.totalExposures > 0) c.learning++;
    }
    return c;
  }, [words]);

  return (
    <div className="screen">
      <h1>Words</h1>
      <p className="muted">
        {counts.known} known · {counts.learning} learning · {counts.unknown} new to me. Words become known on their own
        when you hear them in 3 finished clips without tapping them.
      </p>

      <div className="search">
        <Icon name="search" size={20} />
        <input
          type="search"
          placeholder="Search (kana, kanji or English)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search words"
        />
      </div>

      <div className="segmented" role="tablist">
        {(['met', 'unknown', 'known', 'all'] as Filter[]).map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}>
            {f === 'met' ? 'Heard' : f === 'unknown' ? 'New to me' : f === 'known' ? 'Known' : 'All'}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="empty muted">
          {filter === 'met' ? 'Words you hear will show up here after your first clip.' : 'Nothing here yet.'}
        </p>
      ) : (
        <ul className="word-list">
          {rows.map(({ info, word }) => {
            const status = word?.status ?? 'new';
            return (
              <li key={info.wordId} className={`word-row status-${status}`}>
                <div className="word-main">
                  <span className="word-base" lang="ja">
                    {info.base}
                  </span>
                  {info.reading !== info.base && (
                    <span className="word-reading" lang="ja">
                      {info.reading}
                    </span>
                  )}
                  <span className="word-gloss">{info.gloss}</span>
                </div>
                <div className="word-actions">
                  <span className={`pill status-pill-${status}`}>
                    {STATUS_LABEL[status]}
                    {word?.source === 'manual' ? ' ✎' : ''}
                  </span>
                  <button
                    type="button"
                    className="word-toggle"
                    onClick={() => actions.setWordStatus(info.wordId, status === 'known' ? 'unknown' : 'known')}
                    aria-label={status === 'known' ? `Mark ${info.base} as new to me` : `Mark ${info.base} as known`}
                  >
                    {status === 'known' ? 'Unmark' : 'Know it'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
