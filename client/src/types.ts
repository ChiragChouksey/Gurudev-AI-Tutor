export type ResponseType =
  | 'question' | 'hint' | 'explanation' | 'redirect' | 'solution' | 'summary';

export type CharacterState =
  | 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy'
  | 'encouraging' | 'celebrating' | 'explaining';

export interface TutorResponse {
  response: string;
  response_type: ResponseType;
  character_state: CharacterState;
  hint_number: number;
  turn_number: number;
  assessment: 'correct' | 'incorrect' | 'partial' | 'pending';
  show_solution: boolean;
  run_completed: boolean;
  understanding_label: string | null;
  next_step: string | null;
  provider?: string;
  demo_mode?: boolean;
}

export interface RunState {
  learnerTurns: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  solutionShown: boolean;
  completed: boolean;
  understandingLabel: string | null;
  nextStep: string | null;
  summary: string | null;
}

export interface ChatMsg {
  role: 'learner' | 'tutor';
  text: string;
  turn?: number;
  at: number;
}

export interface SessionInfo {
  session_id: string;
  theme: string;
  interaction?: 'text' | 'voice';
  run: RunState;
  xp: number;
  streak_days: number;
  badges: string[];
  games: Record<string, { plays: number; bestScore: number }>;
  history: ChatMsg[];
}

export interface Universe {
  id: string;
  name: string;
  companion: string;
  tagline: string;
  desc: string;
  icon: string;
}
