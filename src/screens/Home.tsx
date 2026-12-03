import { unlockSpeech } from '../audio/speechEngine';
import { Icon } from '../components/Icon';
import { ProgressRing } from '../components/ProgressRing';
import { Scene } from '../components/Scene';
import { formatDuration, formatPercent, greeting } from '../components/format';
import { getStory, library } from '../content/library';
import { navigate, useNow, useRanking } from '../hooks';
import { countKnown } from '../logic/knowledge';
import { computeStreak, todayListeningMs } from '../logic/progress';
import { useAppState } from '../storage/store';

export function Home() {
  const state = useAppState();
  const now = useNow();
  const ranking = useRanking();
  const best = ranking[0];

  const todayMs = todayListeningMs(state.dailyMs, now);
  const goalMs = state.settings.dailyGoalMinutes * 60_000;
  const streak = computeStreak(state.dailyMs, now, state.settings.restDaysPerWeek);
  const known = countKnown(state.words);

  const story = best ? getStory(best.clip.storyId) : undefined;
  const storyClips = story ? library.clips.filter((c) => c.storyId === story.id) : [];
  const finishedIds = new Set(state.sessions.filter((s) => s.finished).map((s) => s.clipId));

  const start = () => {
    if (!best) return;
    unlockSpeech();
    navigate({ name: 'player', clipId: best.clip.id, autoplay: true });
  };

  return (
    <div className="screen home">
      <header className="home-header">
        <h1 lang="ja">{greeting(now)}</h1>
        <a className="icon-button" href="#/settings" aria-label="Settings">
          <Icon name="gear" />
        </a>
      </header>

      <section className="card today">
        <ProgressRing value={todayMs / goalMs}>
          <div className="ring-number">{Math.floor(todayMs / 60_000)}</div>
          <div className="ring-unit">of {state.settings.dailyGoalMinutes} min</div>
        </ProgressRing>
        <div className="today-text">
          <p className="today-title">{todayMs >= goalMs ? 'Today’s goal reached 🌱' : 'Today’s listening'}</p>
          <p className="muted">
            {todayMs >= goalMs
              ? 'Anything more is a bonus.'
              : todayMs > 0
                ? `${formatDuration(goalMs - todayMs)} to go. No rush.`
                : 'A few minutes is plenty.'}
          </p>
          {streak.listeningDays > 1 && (
            <p className="streak">
              🔥 {streak.listeningDays} listening days
              {streak.spanDays > streak.listeningDays ? ` in ${streak.spanDays} days` : ' in a row'}
            </p>
          )}
        </div>
      </section>

      {best ? (
        <button type="button" className="continue" onClick={start}>
          <span className="continue-icon">
            <Icon name="play" size={34} />
          </span>
          <span className="continue-text">
            <span className="continue-label">{finishedIds.size === 0 ? 'Start listening' : 'Continue'}</span>
            <span className="continue-clip">
              <span lang="ja">{best.clip.title}</span> · {best.clip.titleEn}
            </span>
            <span className="continue-reasons">
              {best.reasons.join(' · ')} · {formatPercent(best.coverage.effective)} familiar
            </span>
          </span>
        </button>
      ) : (
        <p className="notice">No clips found. Add JSON files to content/clips.</p>
      )}

      {story && best && (
        <section className="card story-card">
          <Scene scene={best.clip.scene} compact />
          <div>
            <p className="muted small">Current story</p>
            <h2>
              <span lang="ja">{story.title}</span> <span className="muted">{story.titleEn}</span>
            </h2>
            <p className="story-desc">{story.description}</p>
            <div className="episode-dots" aria-label="Episodes">
              {storyClips.map((c) => (
                <span
                  key={c.id}
                  className={finishedIds.has(c.id) ? 'done' : c.id === best.clip.id ? 'now' : ''}
                  title={`Episode ${c.episode}: ${c.titleEn}`}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      <p className="home-footer muted small">
        {known} words known · <a href="#/library">browse all clips</a>
      </p>
    </div>
  );
}
