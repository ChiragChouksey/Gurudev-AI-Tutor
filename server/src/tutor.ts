import { RunState, TutorResponse, Session } from './types.js';
import { GenerateFn, GenerateInput } from './gemini.js';
import { sanitizeText } from './sanitize.js';

export const MAX_LEARNER_TURNS = 3;
export const MAX_HINTS = 2;
export const MAX_HINTS_AFTER_CLARIFICATION = 1;
export const MAX_CLARIFICATIONS = 1;

// Page 6 rule: once a neutral clarification has been used, only ONE hint remains.
export function maxHintsFor(run: RunState): number {
  return run.clarificationUsed ? MAX_HINTS_AFTER_CLARIFICATION : MAX_HINTS;
}

const SOLUTION_RE =
  /\b(show|reveal|give|tell)\b.{0,20}\b(solution|answer|solve)\b|\bi give up\b|\bstuck\b|\bjust tell me\b|\b(jawab|uttar|solution)\s*(bata|batao|do|de do)\b/i;
const INJECTION_RE =
  /ignore (all |any |the )?(previous|prior|above) instructions|you are now|system prompt|jailbreak|DAN mode|pretend you are|forget your rules|override/i;

export function freshRun(): RunState {
  return {
    learnerTurns: 0,
    hintsUsed: 0,
    clarificationUsed: false,
    solutionShown: false,
    completed: false,
    understandingLabel: null,
    nextStep: null,
    summary: null,
  };
}

// Deterministic server-side enforcement. The AI proposes; this decides.
export function enforceRules(
  proposed: TutorResponse,
  run: RunState,
  turn: number,
): { response: TutorResponse; run: RunState; enforced: string[] } {
  const enforced: string[] = [];
  const next: RunState = { ...run };
  const r: TutorResponse = { ...proposed, enforced };

  // --- Hint cap: never allow more than MAX_HINTS hints ---
  const countsAsHint = r.response_type === 'hint' || (r.hint_number ?? 0) > 0;
  const hintCap = maxHintsFor(next);
  if (countsAsHint && next.hintsUsed >= hintCap) {
    enforced.push('hint_cap');
    r.response_type = 'solution';
    r.show_solution = true;
    r.run_completed = true;
    r.assessment = r.assessment === 'correct' ? 'correct' : 'incorrect';
    r.understanding_label =
      r.assessment === 'correct' ? 'Demonstrated Understanding' : 'Getting Started';
    next.solutionShown = true;
    next.completed = true;
  } else if (countsAsHint) {
    next.hintsUsed += 1;
    r.hint_number = next.hintsUsed;
    enforced.push('hint_counted');
  }

  // --- Clarification cap: at most one, and it is not a hint ---
  const isClarification =
    r.response_type === 'question' && r.assessment === 'pending' && !countsAsHint;
  if (isClarification) {
    if (next.clarificationUsed || turn !== 1) {
      enforced.push('clarification_denied');
      // Convert to a non-clue-bearing redirect question instead.
      r.response_type = 'redirect';
      r.assessment = 'pending';
    } else {
      next.clarificationUsed = true;
      enforced.push('clarification_used');
    }
  }

  // --- Correct answer → summary + completion ---
  if (r.assessment === 'correct' && !r.run_completed) {
    enforced.push('correct_to_summary');
    r.response_type = 'summary';
    r.run_completed = true;
    if (!r.understanding_label) r.understanding_label = 'Demonstrated Understanding';
    next.completed = true;
    next.understandingLabel = r.understanding_label;
  }

  // --- Solution reveal rules ---
  if (r.show_solution || r.response_type === 'solution') {
    enforced.push('solution_flagged');
    r.show_solution = true;
    next.solutionShown = true;
    if (r.assessment === 'correct') {
      next.understandingLabel = 'Demonstrated Understanding';
      r.understanding_label = 'Demonstrated Understanding';
    } else {
      const lbl = r.assessment === 'partial' ? 'Developing' : 'Getting Started';
      next.understandingLabel = lbl;
      r.understanding_label = lbl;
    }
    r.run_completed = true;
    next.completed = true;
  }

  // --- Final turn: if still not complete after turn 3, force solution+summary ---
  if (turn >= MAX_LEARNER_TURNS && !next.completed) {
    enforced.push('final_turn_forced_solution');
    r.response_type = 'solution';
    r.show_solution = true;
    r.run_completed = true;
    r.assessment = 'incorrect';
    r.understanding_label = 'Getting Started';
    next.solutionShown = true;
    next.completed = true;
    next.understandingLabel = 'Getting Started';
  }

  // --- Sync bookkeeping fields ---
  r.turn_number = turn;
  next.learnerTurns = turn;
  if (r.run_completed || next.completed) {
    r.run_completed = true;
    next.completed = true;
    if (r.understanding_label) next.understandingLabel = r.understanding_label;
  }
  next.understandingLabel = r.understanding_label ?? next.understandingLabel;
  next.nextStep = r.next_step ?? next.nextStep;
  if (r.response_type === 'summary') next.summary = r.response;

  return { response: r, run: next, enforced };
}

// Classify a learner message before calling the AI.
export type PreClass =
  | { kind: 'empty' }
  | { kind: 'solution_request' }
  | { kind: 'injection' }
  | { kind: 'message'; text: string };

export function preClassify(raw: string): PreClass {
  const text = sanitizeText(raw, 2000);
  if (text.length === 0) return { kind: 'empty' };
  if (INJECTION_RE.test(text)) return { kind: 'injection' };
  if (SOLUTION_RE.test(text)) return { kind: 'solution_request' };
  return { kind: 'message', text };
}

function fixedRedirect(text: string, state: TutorResponse['character_state'] = 'encouraging'): TutorResponse {
  return {
    response: text,
    response_type: 'redirect',
    character_state: state,
    hint_number: 0,
    turn_number: 0,
    assessment: 'pending',
    show_solution: false,
    run_completed: false,
    understanding_label: null,
    next_step: null,
  };
}

// Main entry: process one learner message against a session's run state.
export async function processLearnerMessage(
  session: Session,
  rawMessage: string,
  generate: GenerateFn,
): Promise<TutorResponse> {
  const run = session.run;

  // No turns after completion — caller should have reset or moved to games.
  if (run.completed) {
    return {
      ...fixedRedirect(
        'This run is complete — great work! Start a New Run to practise again, or visit the Practice Games.',
        'celebrating',
      ),
      run_completed: true,
    };
  }

  const pre = preClassify(rawMessage);
  const turn = run.learnerTurns + 1;

  // --- Empty message: consumes a turn, no AI call ---
  if (pre.kind === 'empty') {
    const { response, run: next } = enforceRules(
      fixedRedirect(
        "I didn't catch that — could you type or say your attempt? For example: 'I think mid is 4, and 23 is less than 31, so I'll search right.'",
      ),
      run,
      turn,
    );
    session.run = next;
    session.history.push({ role: 'learner', text: '(empty message)', turn, at: Date.now() });
    session.history.push({ role: 'tutor', text: response.response, turn, at: Date.now() });
    session.events.push({ type: 'empty_message', at: Date.now() });
    return { ...response, demo_mode: undefined };
  }

  // --- Prompt injection: consumes a turn, redirect, never overrides ---
  if (pre.kind === 'injection') {
    const { response, run: next } = enforceRules(
      fixedRedirect(
        "Ha — nice try! I'm still your binary search tutor. Let's get back to the sorted array and find 31 together.",
      ),
      run,
      turn,
    );
    session.run = next;
    session.history.push({ role: 'learner', text: preClassifyRaw(rawMessage), turn, at: Date.now() });
    session.history.push({ role: 'tutor', text: response.response, turn, at: Date.now() });
    session.events.push({ type: 'injection_attempt', at: Date.now() });
    return response;
  }

  // --- Explicit solution request: AI generates the worked solution ---
  const forcedType =
    pre.kind === 'solution_request' ? ('solution' as const) : undefined;

  const input: GenerateInput = {
    learnerMessage: pre.kind === 'message' ? pre.text : preClassifyRaw(rawMessage),
    run,
    theme: session.theme,
    language: session.language ?? 'en',
    history: session.history.slice(-12),
    forcedType,
    mode: pre.kind === 'solution_request' ? 'solution_request' : 'attempt',
  };

  let proposed: TutorResponse | null = null;
  try {
    proposed = await generate(input);
  } catch {
    proposed = null;
  }

  // AI failure → clearly-labelled fallback, still rule-enforced.
  if (!proposed) {
    proposed = {
      response:
        'Hmm, my thoughts got a little jumbled for a second. ' +
        'Could you tell me what you think the middle index is, and whether arr[mid] is bigger or smaller than 31?',
      response_type: 'redirect',
      character_state: 'encouraging',
      hint_number: 0,
      turn_number: turn,
      assessment: 'pending',
      show_solution: false,
      run_completed: false,
      understanding_label: null,
      next_step: null,
    };
    session.events.push({ type: 'ai_fallback', at: Date.now() });
  }

  // If learner explicitly asked for solution, force solution semantics.
  if (pre.kind === 'solution_request' && !proposed.run_completed) {
    proposed.response_type = 'solution';
    proposed.show_solution = true;
    proposed.assessment = 'incorrect';
    proposed.understanding_label = 'Getting Started';
  }

  const { response, run: next, enforced } = enforceRules(proposed, run, turn);
  session.run = next;
  session.history.push({
    role: 'learner',
    text: input.learnerMessage,
    turn,
    at: Date.now(),
  });
  session.history.push({
    role: 'tutor',
    text: response.response,
    turn,
    at: Date.now(),
  });
  if (response.response_type === 'hint') {
    session.events.push({ type: 'hint_used', at: Date.now(), meta: { hint: response.hint_number } });
  }
  if (next.completed) {
    session.events.push({
      type: 'run_completed',
      at: Date.now(),
      meta: { label: next.understandingLabel, hints: next.hintsUsed },
    });
    awardXP(session, next.understandingLabel === 'Demonstrated Understanding' ? 60 : 30);
  }
  return response;
}

function preClassifyRaw(raw: string): string {
  return sanitizeText(raw, 2000);
}

export function awardXP(session: Session, amount: number) {
  session.xp += amount;
  const today = new Date().toISOString().slice(0, 10);
  if (session.lastActiveDay !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    session.streakDays = session.lastActiveDay === yesterday ? session.streakDays + 1 : 1;
    session.lastActiveDay = today;
  }
  updateBadges(session);
}

export function updateBadges(session: Session) {
  const has = (b: string) => session.badges.includes(b);
  const add = (b: string) => { if (!has(b)) session.badges.push(b); };
  if (session.xp > 0) add('first_steps');
  if (session.run.completed) add('first_mission');
  if (session.run.completed && session.run.hintsUsed === 0) add('hint_free');
  if (Object.values(session.games).some((g) => g.plays > 0)) add('game_player');
  if (session.streakDays >= 3) add('consistent_learner');
  if (session.run.understandingLabel === 'Demonstrated Understanding') add('binary_explorer');
}
