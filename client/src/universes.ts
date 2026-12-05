import { Universe } from './types';

export const UNIVERSES: Universe[] = [
  {
    id: 'anime',
    name: 'Anime Universe',
    companion: 'Kaze',
    tagline: 'A treasure-hunt adventure awaits, cadet!',
    desc: 'Mission-based quests, expressive animations and adventure analogies for every concept.',
    icon: '⚔️',
  },
  {
    id: 'cartoon',
    name: 'Comedy Cartoon Universe',
    companion: 'Bloop',
    tagline: 'Warning: may contain accidental wisdom and mild chaos.',
    desc: 'A goofy detective, silly analogies and everyday-life examples that make learning fun.',
    icon: '🎈',
  },
  {
    id: 'robot',
    name: 'Futuristic Robot Universe',
    companion: 'NOVA-7',
    tagline: 'Search protocols initialized. Efficiency is beauty.',
    desc: 'Holographic missions, scan-based explanations and a precise machine personality.',
    icon: '🤖',
  },
  {
    id: 'minimal',
    name: 'Minimal Learning Universe',
    companion: 'Sage',
    tagline: 'A calm space for focused thinking.',
    desc: 'Clean visuals, plain language and zero distractions for deep focus.',
    icon: '🌿',
  },
];

export function universeById(id: string): Universe {
  return UNIVERSES.find((u) => u.id === id) ?? UNIVERSES[3];
}
