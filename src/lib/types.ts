export type ExaminerStyle = 'Friendly' | 'Normal' | 'Strict';
export type ExaminerLanguage = 'English' | 'Roman Urdu';

export interface UploadedNoteFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data?: string;
  textContent?: string;
}

export interface HistoryTurn {
  model?: string;
  stats?: string;
  question: string;
  answer: string;
  score: number;
  topic: string;
  right: string;
  missed: string;
  tip: string;
}

export interface ChatMessage {
  id: string;
  role: 'examiner' | 'student' | 'hint' | 'system';
  text: string;
  topic?: string;
  questionNumber?: number;
  feedback?: {
    score: number;
    right: string;
    missed: string;
    tip: string;
  };
  timestamp: string;
}

export interface VivaReport {
  overallScore: number;
  summary: string;
  strongTopics: string[];
  weakTopics: string[];
  revisions: string[];
}

export interface StartResponse {
  greeting: string;
  question: string;
  topic: string;
  questionNumber: number;
}

export interface AnswerResponse {
  score: number;
  right: string;
  missed: string;
  tip: string;
  nextQuestion: string;
  topic: string;
  questionNumber: number;
}

export interface HintResponse {
  hint: string;
}
