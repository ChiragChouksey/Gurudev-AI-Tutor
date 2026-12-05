export type LanguageCode = 'en' | 'hi' | 'hinglish' | 'mr';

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

export interface HistoryEntry {
  id: string;
  title: string;
  query: string;
  notes: string;
  universe: string;
  language: LanguageCode;
  understandingLabel: string | null;
  createdAt: number;
  updatedAt: number;
}

export type TeachingStyle = 'balanced' | 'socratic' | 'direct' | 'step_by_step' | 'practice';

export interface CustomTutor {
  id: string;
  ownerId: string;
  name: string;
  avatar: string;
  description: string;
  subject: string;
  instructions: string;
  language: LanguageCode;
  teachingStyle: TeachingStyle;
  createdAt: number;
  updatedAt: number;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName?: string;
  feedback?: 'up' | 'down' | null;
  createdAt: number;
  demoMode?: boolean;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  tutorId?: string | null;
  subject?: string;
  language: LanguageCode;
  messages: ConversationMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedItem {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  conversationId?: string;
  createdAt: number;
}

export type QuizDifficulty = 'easy' | 'medium' | 'hard';
export type QuizQuestionType = 'mcq' | 'output' | 'debug' | 'recall';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DynamicQuiz {
  id: string;
  ownerId: string;
  conversationId: string;
  topic: string;
  difficulty: QuizDifficulty;
  language: LanguageCode;
  questions: QuizQuestion[];
  score?: number;
  completedAt?: number;
  createdAt: number;
  demoMode?: boolean;
}

export interface SyntheticAccount {
  id: string;
  displayName: string;
  handle: string;
  isGuest: boolean;
  preferredLanguage: LanguageCode;
  preferredUniverse: string;
  createdAt: number;
}

export interface SessionInfo {
  session_id: string;
  owner_id?: string;
  account?: SyntheticAccount | null;
  theme: string;
  language: LanguageCode;
  interaction: 'text' | 'voice';
  run: RunState;
  xp: number;
  streak_days: number;
  badges: string[];
  games: Record<string, { plays: number; bestScore: number }>;
  history: ChatMsg[];
  researchHistory: HistoryEntry[];
  provider?: string;
}

export interface Universe {
  id: string;
  name: string;
  companion: string;
  tagline: string;
  desc: string;
  icon: string;
}

/* ---------- AI Search & Deep Research ---------- */

export interface ResearchSource {
  title: string;
  url: string;
  publisher?: string;
  publishedDate?: string | null;
  accessedAt: string;
  snippet?: string;
}

export interface YouTubeVideo {
  videoId: string;
  title: string;
  channelName: string;
  url: string;
  thumbnail: string;
  publishedAt?: string | null;
  duration?: string | null;
  relevanceNote?: string;
}

export interface ResearchReport {
  id: string;
  ownerId: string;
  query: string;
  mode: 'quick' | 'deep';
  language: LanguageCode;
  title: string;
  summary: string;
  report: string;
  sources: ResearchSource[];
  videos: YouTubeVideo[];
  steps?: string[];
  insufficientSources?: boolean;
  createdAt: number;
  updatedAt: number;
}
