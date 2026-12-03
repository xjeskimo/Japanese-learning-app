import { formatDuration } from '../components/format';
import { useNow } from '../hooks';
import { countKnown } from '../logic/knowledge';
import {
  computeStreak,
  MILESTONE_HOURS,
  milestoneProgress,
  recentDays,
  todayListeningMs,
  totalListeningMs,
} from '../logic/progress';
import { useAppState } from '../storage/store';

const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function Progress() {
  const state = useAppState();
  const now = useNow();
  const total = totalListeningMs(state.dailyMs);
  const today = todayListeningMs(state.dailyMs, now);
  const known = countKnown(state.words);
  const streak = computeStreak(state.dailyMs, now, state.settings.restDaysPerWeek);
  const milestones = milestoneProgress(total);
  const days = recentDays(state.dailyMs, now, 14);
  const goalMs = state.settings.dailyGoalMinutes * 60_000;
  const maxMs = Math.max(goalMs, ...days.map((d) => d.ms));
  const finishedClips = new Set(state.sessions.filter((s) => s.finished).map((s) => s.clipId)).size;

  return (
    <div className="screen">
      <h1>Progress</h1>
      <p className="muted">Progress is measured in hours of listening, not test scores.</p>

      <div className="stats">
        <div className="stat">
          <div className="stat-value">{formatDuration(total)}</div>
          <div className="stat-label">total listening</div>
        </div>
        <div className="stat">
          <div className="stat-value">{formatDuration(today)}</div>
          <div className="stat-label">today</div>
        </div>
        <div className="stat">
          <div className="stat-value">{known}</div>
          <div className="stat-label">words known</div>
        </div>
        <div className="stat">
          <div className="stat-value">{finishedClips}</div>
          <div className="stat-label">clips finished</div>
        </div>
      </div>

      <section className="card">
        <h2>Last two weeks</h2>
        <div className="bars" role="img" aria-label="Minutes listened per day for the last 14 days">
          <div className="bars-goal" style={{ bottom: `${(goalMs / maxMs) * 100}%` }} />
          {days.map((d) => (
            <div key={d.key} className="bar-col">
              <div className="bar" style={{ height: `${(d.ms / maxMs) * 100}%` }} data-met={d.ms >= goalMs} data-empty={d.ms === 0} />
              <span className="bar-label">{WEEKDAY[new Date(`${d.key}T12:00`).getDay()]}</span>
            </div>
          ))}
        </div>
        <p className="muted small">
          {streak.listeningDays > 0
            ? `${streak.listeningDays} listening days in your current run. ${streak.restDaysLeftThisWeek} rest day${streak.restDaysLeftThisWeek === 1 ? '' : 's'} left this week, use them freely.`
            : `You get ${state.settings.restDaysPerWeek} rest days a week. Missing a day is part of the plan.`}
        </p>
      </section>

      <section className="card">
        <h2>Listening milestones</h2>
        <ul className="milestones">
          {MILESTONE_HOURS.map((h) => {
            const reached = milestones.reached.includes(h);
            const isNext = milestones.next === h;
            return (
              <li key={h} className={reached ? 'reached' : isNext ? 'next' : ''}>
                <span className="milestone-badge">{reached ? '★' : h}</span>
                <span className="milestone-text">
                  {h} hour{h > 1 ? 's' : ''}
                  {isNext && (
                    <span className="milestone-bar">
                      <span style={{ width: `${milestones.fractionToNext * 100}%` }} />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
