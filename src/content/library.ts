// Loads every JSON file in /content at build time. To add content, drop a
// file into content/clips (or content/stories) — no code changes needed.

import type { Clip, Story } from '../types';
import { validateClip, validateLibrary, validateStory } from './validate';

export interface Library {
  stories: Story[];
  /** Sorted by story order, then episode. */
  clips: Clip[];
  errors: string[];
}

export function buildLibrary(storyFiles: Record<string, unknown>, clipFiles: Record<string, unknown>): Library {
  const errors: string[] = [];
  const stories: Story[] = [];
  for (const [path, raw] of Object.entries(storyFiles)) {
    const r = validateStory(raw, path.split('/').pop());
    if (r.story) stories.push(r.story);
    errors.push(...r.errors);
  }
  const clips: Clip[] = [];
  for (const [path, raw] of Object.entries(clipFiles)) {
    const r = validateClip(raw, path.split('/').pop());
    if (r.clip) clips.push(r.clip);
    errors.push(...r.errors);
  }
  errors.push(...validateLibrary(stories, clips));

  const order = new Map(stories.map((s) => [s.id, s.order]));
  stories.sort((a, b) => a.order - b.order);
  clips.sort((a, b) => (order.get(a.storyId) ?? 99) - (order.get(b.storyId) ?? 99) || a.episode - b.episode);
  return { stories, clips, errors };
}

const storyFiles = import.meta.glob('../../content/stories/*.json', { eager: true, import: 'default' });
const clipFiles = import.meta.glob('../../content/clips/*.json', { eager: true, import: 'default' });

export const library: Library = buildLibrary(storyFiles, clipFiles);

if (library.errors.length) console.warn('Content problems:\n' + library.errors.join('\n'));

export function getClip(id: string): Clip | undefined {
  return library.clips.find((c) => c.id === id);
}

export function getStory(id: string): Story | undefined {
  return library.stories.find((s) => s.id === id);
}
