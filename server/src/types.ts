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

export type LanguageCode = 'en' | 'hi' | 'hinglish' | 'mr';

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
  demo_mode?: boolean;
  enforced?: string[];
}

export interface RunState {
  learnerTurns: number;
  hintsUsed: number;
  clarificationUsed: boolean;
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

export interface HistoryEntry {
  id: string;
  title: string;
  query: string;
  notes: string;
  universe: string;
  language: LanguageCode;
  understandingLabel: UnderstandingLabel;
  createdAt: number;
  updatedAt: number;
}

/* ---------- General-Purpose AI Platform Types ---------- */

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

export interface Session {
  id: string;
  userId?: string;
  theme: string;
  language: LanguageCode;
  interaction: 'text' | 'voice';
  createdAt: number;
  run: RunState;
  history: ChatMessage[];
  researchHistory: HistoryEntry[];
  xp: number;
  streakDays: number;
  lastActiveDay: string | null;
  badges: string[];
  games: Record<string, { plays: number; bestScore: number }>;
  events: { type: string; at: number; meta?: Record<string, unknown> }[];
}

/* ---------- AI Search & Deep Research ---------- */

export interface ResearchSource {
  title: string;
  url: string;
  publisher?: string;
  publishedDate?: string | null;
  accessedAt: string; // ISO date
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
  report: string; // markdown
  sources: ResearchSource[];
  videos: YouTubeVideo[];
  steps?: string[]; // real completed research steps for deep mode
  insufficientSources?: boolean;
  createdAt: number;
  updatedAt: number;
}
