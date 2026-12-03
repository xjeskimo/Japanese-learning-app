#!/usr/bin/env node
// Prints, for each clip in story order: sentences, running words, unique words,
// and which words are new (not in any earlier clip). Use it to check that
// new clips only introduce a few new words.
//
//   npm run content:report            # summary table
//   npm run content:report -- --words # also list the new words

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', 'content');
const read = (dir) =>
  readdirSync(join(root, dir))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(root, dir, f), 'utf8')));

const stories = read('stories').sort((a, b) => a.order - b.order);
const order = new Map(stories.map((s) => [s.id, s.order]));
const clips = read('clips').sort((a, b) => order.get(a.storyId) - order.get(b.storyId) || a.episode - b.episode);
const showWords = process.argv.includes('--words');

const countable = (t) => t.pos !== 'proper-noun' && t.pos !== 'punctuation';
const wordId = (t) => t.id ?? t.base;
const seen = new Set();

console.log('clip          sent  words  unique  new  new%');
for (const clip of clips) {
  const tokens = clip.sentences.flatMap((s) => s.tokens.filter(countable));
  const unique = [...new Set(tokens.map(wordId))];
  const fresh = unique.filter((w) => !seen.has(w));
  const freshRunning = tokens.filter((t) => !seen.has(wordId(t))).length;
  fresh.forEach((w) => seen.add(w));
  const pct = ((freshRunning / tokens.length) * 100).toFixed(0);
  console.log(
    `${clip.id.padEnd(13)} ${String(clip.sentences.length).padStart(4)} ${String(tokens.length).padStart(6)} ${String(unique.length).padStart(7)} ${String(fresh.length).padStart(4)} ${pct.padStart(4)}%`,
  );
  if (showWords && fresh.length) console.log(`              ${fresh.join(' ')}`);
}
console.log(`\n${clips.length} clips, ${seen.size} distinct words`);
