import { unlockSpeech } from '../audio/speechEngine';
import { Icon } from '../components/Icon';
import { formatPercent } from '../components/format';
import { library } from '../content/library';
import { useRanking } from '../hooks';
import { computeCoverage } from '../logic/selection';
import { useAppState } from '../storage/store';

export function Library() {
  const state = useAppState();
  const ranking = useRanking();
  const recommended = ranking[0]?.clip.id;
  const finished = new Set(state.sessions.filter((s) => s.finished).map((s) => s.clipId));

  return (
    <div className="screen">
      <h1>Stories</h1>
      <p className="muted">
        The Continue button picks for you, but you can listen to anything. Familiar = how much of a clip you
        already know.
      </p>
      {library.stories.map((story) => (
        <section key={story.id} className="card library-story">
          <h2>
            <span lang="ja">{story.title}</span> <span className="muted">{story.titleEn}</span>
          </h2>
          <p className="story-desc">{story.description}</p>
          <p className="cast">
            {story.characters.map((c) => (
              <span key={c.name} title={c.description}>
                {c.emoji} <span lang="ja">{c.name}</span>
              </span>
            ))}
          </p>
          <ol className="episode-list">
            {library.clips
              .filter((c) => c.storyId === story.id)
              .map((clip) => {
                const cov = computeCoverage(clip, state.words);
                return (
                  <li key={clip.id}>
                    <a href={`#/play/${encodeURIComponent(clip.id)}?autoplay`} onClick={unlockSpeech} className="episode">
                      <span className="episode-num">{finished.has(clip.id) ? <Icon name="check" size={18} /> : clip.episode}</span>
                      <span className="episode-title">
                        <span lang="ja">{clip.title}</span>
                        <span className="muted small">
                          {clip.titleEn}
                          {clip.id === recommended ? ' · recommended' : ''}
                        </span>
                      </span>
                      <span className="coverage" title="Familiar words">
                        <span className="coverage-bar">
                          <span style={{ width: formatPercent(cov.effective) }} />
                        </span>
                        <span className="small">{formatPercent(cov.effective)}</span>
                      </span>
                    </a>
                  </li>
                );
              })}
          </ol>
        </section>
      ))}
    </div>
  );
}
