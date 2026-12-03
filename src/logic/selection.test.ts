import { describe, expect, it } from 'vitest';
import { DAY_MS } from './dates';
import { recordTap, setManualStatus, type WordMap } from './knowledge';
import {
  applyFeedback,
  bandScore,
  computeCoverage,
  DEFAULT_SELECTION_CONFIG,
  dueReviewWords,
  rankClips,
  recommendNext,
  targetBand,
  type SelectionInput,
} from './selection';
import { finishedSession, makeClip, makeStory, words } from './testUtils';

const NOW = new Date(2026, 11, 3, 12).getTime();

function knowAll(ids: string[], base: WordMap = {}): WordMap {
  return ids.reduce((w, id) => setManualStatus(w, id, 'known', 0), base);
}

function input(partial: Partial<SelectionInput>): SelectionInput {
  return { clips: [], stories: [makeStory('a', 1), makeStory('b', 2)], words: {}, sessions: [], comfortShift: 0, now: NOW, ...partial };
}

describe('computeCoverage', () => {
  it('measures running words and skips names', () => {
    const clip = makeClip('c', 'a', 1, ['x', 'x', 'y', 'z', 'proper-noun:ケン']);
    const cov = computeCoverage(clip, knowAll(['x']));
    expect(cov.totalWords).toBe(4);
    expect(cov.known).toBe(0.5);
    expect(cov.unfamiliarWordIds.sort()).toEqual(['y', 'z']);
  });

  it('treats a clip with no countable words as fully covered', () => {
    expect(computeCoverage(makeClip('c', 'a', 1, ['proper-noun:ケン']), {}).known).toBe(1);
  });
});

describe('band and feedback', () => {
  it('scores 1 inside the band and falls off outside', () => {
    const band = { min: 0.9, max: 0.98 };
    expect(bandScore(0.95, band, 0.3)).toBe(1);
    expect(bandScore(0.75, band, 0.3)).toBeCloseTo(0);
    expect(bandScore(0.1, band, 0.3)).toBe(-1);
    expect(bandScore(0.99, band, 0.3)).toBeLessThan(1);
  });

  it('"Lost me" makes the band easier, "Got it" slightly harder, within limits', () => {
    expect(applyFeedback(0, 'lost-me')).toBeCloseTo(0.03);
    expect(applyFeedback(0, 'got-it')).toBeCloseTo(-0.01);
    let shift = 0;
    for (let i = 0; i < 20; i++) shift = applyFeedback(shift, 'lost-me');
    expect(shift).toBe(DEFAULT_SELECTION_CONFIG.shiftLimits[1]);
    for (let i = 0; i < 40; i++) shift = applyFeedback(shift, 'got-it');
    expect(shift).toBe(DEFAULT_SELECTION_CONFIG.shiftLimits[0]);
  });

  it('never pushes the band above 100%', () => {
    expect(targetBand(0.06).max).toBe(1);
    expect(targetBand(0.06).min).toBeCloseTo(0.96);
  });
});

describe('recommendNext', () => {
  it('starts with the first episode of the easiest story on a cold start', () => {
    const clips = [
      makeClip('b1', 'b', 1, ['q']),
      makeClip('a2', 'a', 2, ['p']),
      makeClip('a1', 'a', 1, ['p']),
    ];
    expect(recommendNext(input({ clips }))?.clip.id).toBe('a1');
  });

  it('never skips ahead in a story', () => {
    const known = words('k', 20);
    const clips = [makeClip('a1', 'a', 1, ['hard', ...words('h', 10)]), makeClip('a2', 'a', 2, known)];
    const ranked = rankClips(input({ clips, words: knowAll(known) }));
    expect(ranked.map((r) => r.clip.id)).toEqual(['a1']);
  });

  it('prefers a clip in the 90–98% band', () => {
    const known = words('k', 19);
    const w = knowAll(known);
    const clips = [
      makeClip('b1', 'b', 1, [...known.slice(0, 10), ...words('n', 10)]), // 50%
      makeClip('a1', 'a', 1, [...known, 'new']), // 95%
    ];
    const best = recommendNext(input({ clips, words: w }))!;
    expect(best.clip.id).toBe('a1');
    expect(best.coverage.known).toBeCloseTo(0.95);
  });

  it('prefers the next episode of the current story over a slightly better fit', () => {
    const known = words('k', 19);
    const w = knowAll(known);
    const clips = [
      makeClip('a1', 'a', 1, known),
      makeClip('a2', 'a', 2, [...known.slice(0, 17), 'n1', 'n2', 'n3']), // 85%
      makeClip('b1', 'b', 1, [...known, 'new']), // 95%
    ];
    const sessions = [finishedSession('a1', NOW - DAY_MS)];
    expect(recommendNext(input({ clips, words: w, sessions }))?.clip.id).toBe('a2');
  });

  it('does not let story continuation override a clip that is far too hard', () => {
    const known = words('k', 19);
    const clips = [
      makeClip('a1', 'a', 1, known),
      makeClip('a2', 'a', 2, [...known.slice(0, 5), ...words('n', 15)]), // 25%
      makeClip('b1', 'b', 1, [...known, 'new']), // 95%
    ];
    const sessions = [finishedSession('a1', NOW - DAY_MS)];
    expect(recommendNext(input({ clips, words: knowAll(known), sessions }))?.clip.id).toBe('b1');
  });

  it('moves to easier clips after "Lost me"', () => {
    const known = words('k', 50);
    const w = knowAll(known);
    const clips = [
      makeClip('a1', 'a', 1, [...known.slice(0, 46), ...words('n', 4)]), // 92%
      makeClip('b1', 'b', 1, [...known.slice(0, 49), 'x']), // 98%
    ];
    expect(recommendNext(input({ clips, words: w, comfortShift: -0.02 }))?.clip.id).toBe('a1');
    let shift = 0;
    shift = applyFeedback(shift, 'lost-me');
    shift = applyFeedback(shift, 'lost-me');
    expect(recommendNext(input({ clips, words: w, comfortShift: shift }))?.clip.id).toBe('b1');
  });

  it('prefers new clips over ones already finished', () => {
    const known = words('k', 19);
    const clips = [makeClip('a1', 'a', 1, [...known, 'x']), makeClip('b1', 'b', 1, [...known, 'y'])];
    const sessions = [finishedSession('a1', NOW - 3 * DAY_MS)];
    const ranked = rankClips(input({ clips, words: knowAll(known), sessions }));
    expect(ranked[0]?.clip.id).toBe('b1');
    expect(ranked[1]?.reasons).toContain('heard before');
  });

  it('still recommends something when every clip has been heard', () => {
    const clips = [makeClip('a1', 'a', 1, ['x'])];
    const sessions = [finishedSession('a1', NOW - 1000)];
    expect(recommendNext(input({ clips, sessions }))?.clip.id).toBe('a1');
  });

  it('returns undefined when there is no content', () => {
    expect(recommendNext(input({ clips: [] }))).toBeUndefined();
  });
});

describe('review as re-exposure', () => {
  const known = words('k', 19);

  it('marks words tapped 2–10 days ago as due', () => {
    let w = recordTap({}, 'fresh', NOW - DAY_MS);
    w = recordTap(w, 'due', NOW - 3 * DAY_MS);
    w = recordTap(w, 'stale', NOW - 30 * DAY_MS);
    expect([...dueReviewWords(w, NOW)]).toEqual(['due']);
  });

  it('prefers a clip containing a due word', () => {
    let w = knowAll(known);
    w = recordTap(w, 'kumo', NOW - 3 * DAY_MS);
    const clips = [
      makeClip('a1', 'a', 1, [...known, 'other']),
      makeClip('b1', 'b', 1, [...known, 'kumo']),
    ];
    const best = recommendNext(input({ clips, words: w }))!;
    expect(best.clip.id).toBe('b1');
    expect(best.reviewWordIds).toEqual(['kumo']);
    expect(best.reasons).toContain('revisits 1 word');
  });

  it('does not resurface a word tapped today', () => {
    let w = knowAll(known);
    w = recordTap(w, 'kumo', NOW - 60_000);
    const clips = [makeClip('b1', 'b', 1, [...known, 'kumo'])];
    expect(recommendNext(input({ clips, words: w }))?.breakdown.review).toBe(0);
  });
});
