export type ResponseType =
  | 'question'
  | 'hint'
  | 'explanation'
  | 'redirect'
  | 'solution'
  | 'summary';

export type CharacterState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'happy'
  | 'encouraging'
  | 'celebrating'
  | 'explaining';

export type Assessment = 'correct' | 'incorrect' | 'partial' | 'pending';

export type UnderstandingLabel =
  | 'strong_understanding'
  | 'partial_understanding'
  | 'needs_more_practice'
  | 'reviewed_solution'
  | null;

export interface TutorResponse {
  response: string;
  response_type: ResponseType;
  character_state: CharacterState;
  hint_number: number;
  turn_number: number;
  assessment: Assessment;
  show_solution: boolean;
  run_completed: boolean;
  understanding_label: UnderstandingLabel;
  next_step: string | null;
  // Server-added metadata
  demo_mode?: boolean;
  enforced?: string[];
}

export interface RunState {
  learnerTurns: number; // learner messages that consumed a turn (max 3)
  hintsUsed: number; // max 2
  clarificationUsed: boolean; // max 1
  solutionShown: boolean;
  completed: boolean;
  understandingLabel: UnderstandingLabel;
  nextStep: string | null;
  summary: string | null;
}

export interface ChatMessage {
  role: 'learner' | 'tutor';
  text: string;
  turn?: number;
  at: number;
}

export interface Session {
  id: string;
  theme: string; // universe id
  interaction: 'text' | 'voice';
  createdAt: number;
  run: RunState;
  history: ChatMessage[];
  xp: number;
  streakDays: number;
  lastActiveDay: string | null;
  badges: string[];
  games: Record<string, { plays: number; bestScore: number }>;
  events: { type: string; at: number; meta?: Record<string, unknown> }[];
}
