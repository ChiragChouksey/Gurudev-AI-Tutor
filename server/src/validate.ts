import { TutorResponse } from './types.js';

const VALID_TYPES = new Set([
  'question', 'hint', 'explanation', 'redirect', 'solution', 'summary',
]);
const VALID_STATES = new Set([
  'idle', 'listening', 'thinking', 'speaking', 'happy', 'encouraging',
  'celebrating', 'explaining',
]);
const VALID_ASSESSMENTS = new Set(['correct', 'incorrect', 'partial', 'pending']);
const VALID_LABELS = new Set([
  'strong_understanding', 'partial_understanding',
  'needs_more_practice', 'reviewed_solution',
]);

export function validateTutorResponse(raw: unknown): TutorResponse | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.response !== 'string' || r.response.trim().length === 0) return null;
  if (!VALID_TYPES.has(r.response_type as string)) return null;
  if (!VALID_STATES.has(r.character_state as string)) return null;
  if (!VALID_ASSESSMENTS.has(r.assessment as string)) return null;
  const label = r.understanding_label;
  if (label !== null && label !== undefined && !VALID_LABELS.has(label as string)) {
    return null;
  }
  return {
    response: r.response,
    response_type: r.response_type as TutorResponse['response_type'],
    character_state: r.character_state as TutorResponse['character_state'],
    hint_number: typeof r.hint_number === 'number' ? r.hint_number : 0,
    turn_number: typeof r.turn_number === 'number' ? r.turn_number : 0,
    assessment: r.assessment as TutorResponse['assessment'],
    show_solution: r.show_solution === true,
    run_completed: r.run_completed === true,
    understanding_label: (label ?? null) as TutorResponse['understanding_label'],
    next_step: typeof r.next_step === 'string' ? r.next_step : null,
  };
}

// Extract the first JSON object from a model response that may include
// markdown fences or prose around it.
export function extractJson(text: string): unknown | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}
