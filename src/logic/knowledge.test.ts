import { describe, expect, it } from 'vitest';
import {
  countKnown,
  familiarity,
  recordFinishedClip,
  recordTap,
  setManualStatus,
  type WordMap,
} from './knowledge';
import { makeClip } from './testUtils';

const clip = makeClip('c1', 's', 1, ['ねこ', 'いぬ', 'particle:は', 'proper-noun:ケン']);

function finish(words: WordMap, tapped: string[] = [], times = 1): WordMap {
  let w = words;
  for (let i = 0; i < times; i++) w = recordFinishedClip(w, clip, tapped, 1000 + i);
  return w;
}

describe('recordTap', () => {
  it('marks a word unknown and counts the tap', () => {
    const w = recordTap({}, 'ねこ', 500);
    expect(w['ねこ']).toMatchObject({ status: 'unknown', tapCount: 1, lastTappedAt: 500 });
  });

  it('resets the untapped run of a known word', () => {
    let w = finish({}, [], 3);
    expect(w['ねこ']!.status).toBe('known');
    w = recordTap(w, 'ねこ', 9000);
    expect(w['ねこ']).toMatchObject({ status: 'unknown', untappedExposures: 0, source: 'auto' });
  });

  it('overrides a manual "known" mark (the tap is newer evidence)', () => {
    let w = setManualStatus({}, 'ねこ', 'known', 1);
    w = recordTap(w, 'ねこ', 2);
    expect(w['ねこ']!.status).toBe('unknown');
  });
});

describe('recordFinishedClip', () => {
  it('becomes known after 3 finished clips without a tap', () => {
    let w = finish({}, [], 2);
    expect(w['ねこ']!.status).toBe('new');
    w = finish(w, [], 1);
    expect(w['ねこ']!.status).toBe('known');
    expect(w['ねこ']!.totalExposures).toBe(3);
  });

  it('does not advance words tapped in that clip', () => {
    let w = recordTap({}, 'ねこ', 1);
    w = finish(w, ['ねこ'], 1);
    expect(w['ねこ']).toMatchObject({ status: 'unknown', untappedExposures: 0, totalExposures: 1 });
    expect(w['いぬ']!.untappedExposures).toBe(1);
  });

  it('lets an unknown word become known again after 3 untapped clips', () => {
    let w = recordTap({}, 'ねこ', 1);
    w = finish(w, [], 3);
    expect(w['ねこ']!.status).toBe('known');
  });

  it('ignores names and never changes manual marks', () => {
    let w = setManualStatus({}, 'いぬ', 'unknown', 1);
    w = finish(w, [], 5);
    expect(w['ケン']).toBeUndefined();
    expect(w['いぬ']!.status).toBe('unknown');
    expect(w['は']!.status).toBe('known');
  });

  it('counts each word once per clip even if repeated', () => {
    const repeated = makeClip('c2', 's', 2, ['ねこ', 'ねこ', 'ねこ']);
    const w = recordFinishedClip({}, repeated, [], 1);
    expect(w['ねこ']!.totalExposures).toBe(1);
  });
});

describe('setManualStatus', () => {
  it('can mark known and back to new (auto)', () => {
    let w = setManualStatus({}, 'ねこ', 'known', 1);
    expect(w['ねこ']).toMatchObject({ status: 'known', source: 'manual' });
    w = setManualStatus(w, 'ねこ', 'new', 2);
    expect(w['ねこ']).toMatchObject({ status: 'new', source: 'auto' });
  });
});

describe('familiarity', () => {
  it('gives partial credit while a word is being heard', () => {
    const w = finish({}, [], 1);
    expect(familiarity(undefined)).toBe(0);
    expect(familiarity(w['ねこ'])).toBeCloseTo(0.2);
    expect(familiarity(finish({}, [], 3)['ねこ'])).toBe(1);
    expect(familiarity(recordTap({}, 'ねこ', 1)['ねこ'])).toBe(0);
  });

  it('counts known words', () => {
    expect(countKnown(finish({}, [], 3))).toBe(3);
  });
});
