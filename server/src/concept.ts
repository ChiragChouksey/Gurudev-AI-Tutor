// The Binary Search Concept Card — the single source of truth for all
// tutoring content. The AI may only teach concepts supported here.

export const PRACTICE_ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56];
export const PRACTICE_TARGET = 31;
export const PRACTICE_TARGET_INDEX = 5;

export const CONCEPT_CARD = `
# Binary Search — Concept Card (Source of Truth)

## What it is
Binary Search is an algorithm for finding a target value in a SORTED array by
repeatedly dividing the search range in half.

## Preconditions (mandatory)
- The array MUST be sorted in ascending (or consistently descending) order.
- If the array is not sorted, Binary Search gives no correctness guarantee.

## Core mechanics
- Maintain three pointers over the current search range:
  - low: index of the first element still under consideration
  - high: index of the last element still under consideration
  - mid: the middle index of [low, high], computed as low + floor((high - low) / 2)
- Compare the element at mid with the target:
  - If arr[mid] === target: found — return mid.
  - If arr[mid] < target: the target (if present) must be to the RIGHT, so low = mid + 1.
  - If arr[mid] > target: the target (if present) must be to the LEFT, so high = mid - 1.
- Repeat until low > high (target absent) or the target is found.

## Why it is efficient
- Each step halves the remaining search space.
- Time complexity: O(log n) — far better than checking every element (O(n)).
- Space complexity: O(1) for the iterative version (no extra data structures).

## Worked example for the practice problem
Array (sorted): [3, 8, 12, 17, 23, 31, 38, 42, 56], indices 0..8. Target: 31.
- Step 1: low=0, high=8, mid=4 → arr[4]=23 < 31 → search right: low=5.
- Step 2: low=5, high=8, mid=6 → arr[6]=38 > 31 → search left: high=5.
- Step 3: low=5, high=5, mid=5 → arr[5]=31 === 31 → FOUND at index 5.
Total: 3 comparisons instead of up to 9 with linear search.

## Common misconceptions to watch for
- Thinking Binary Search works on unsorted arrays.
- Checking elements one by one instead of halving the range (that is linear search).
- Off-by-one errors when updating low/high (must skip mid: mid+1 / mid-1).
- Confusing the mid INDEX with the mid VALUE.
- Forgetting that low > high means "not present".

## Teaching rules the tutor MUST follow
- Never state the final answer (index 5 / "31 is at position 6") before the
  learner has demonstrated understanding or exhausted allowed hints.
- Ask Socratic questions; give progressive hints, not solutions.
- Use the learner's selected universe's analogy style, but keep technical
  accuracy identical across universes.
- Only teach content supported by this card. Do not introduce other algorithms
  or unsupported claims.
`;

export const UNIVERSES = {
  anime: {
    id: 'anime',
    name: 'Anime Universe',
    companion: 'Kaze',
    tagline: 'A treasure-hunt adventure awaits, cadet!',
    analogy:
      'Frame explanations as a treasure-hunting adventure: the sorted array is a ' +
      'row of numbered treasure chests, low/high are the edges of the search ' +
      'zone, mid is where you dig first, and each comparison shrinks the zone. ' +
      'Use mission/challenge language. Never reveal the treasure location.',
    paletteHint: 'sakura pink, indigo, gold accents',
  },
  cartoon: {
    id: 'cartoon',
    name: 'Comedy Cartoon Universe',
    companion: 'Bloop',
    tagline: 'Warning: may contain accidental wisdom and mild chaos.',
    analogy:
      'Frame explanations as a silly cartoon mystery: the array is a row of ' +
      'numbered mystery boxes, and the learner is a detective narrowing down ' +
      'which box hides the prize. Use playful, funny but kind language, ' +
      'everyday-life comparisons, and light jokes. Never reveal the answer.',
    paletteHint: 'bright primaries, teal, sunny yellow',
  },
  robot: {
    id: 'robot',
    name: 'Futuristic Robot Universe',
    companion: 'NOVA-7',
    tagline: 'Search protocols initialized. Efficiency is beauty.',
    analogy:
      'Frame explanations as a futuristic search mission: the sorted array is a ' +
      'grid of data vaults, low/high/mid are scan boundaries, each comparison ' +
      'is a scan result that halves the sector. Use precise, slightly formal ' +
      'but friendly machine-personality language. Never reveal the answer.',
    paletteHint: 'cyan, deep space blue, neon green',
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal Learning Universe',
    companion: 'Sage',
    tagline: 'A calm space for focused thinking.',
    analogy:
      'Frame explanations plainly and visually: the array is a row of cells, ' +
      'low/high/mid are boundary markers, each step halves the highlighted ' +
      'range. Calm, concise, distraction-free language. Never reveal the answer.',
    paletteHint: 'soft neutrals, single accent colour',
  },
} as const;

export type UniverseId = keyof typeof UNIVERSES;
