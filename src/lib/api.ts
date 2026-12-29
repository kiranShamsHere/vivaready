import type {
  AnswerResponse,
  ExaminerLanguage,
  ExaminerStyle,
  HintResponse,
  HistoryTurn,
  StartResponse,
  UploadedNoteFile,
  VivaReport,
} from './types';

export interface ExaminerCallResult<T> {
  data?: T;
  unavailable?: boolean;
  error?: string;
  code?: string;
}

interface ExaminerPayload {
  action: 'start' | 'answer' | 'hint' | 'report';
  subject: string;
  style: ExaminerStyle;
  language: ExaminerLanguage;
  files?: UploadedNoteFile[];
  history?: Array<{
    question: string;
    answer: string;
    score?: number;
    topic?: string;
  }>;
  currentQuestion?: string;
  studentAnswer?: string;
  questionNumber?: number;
}

async function callExaminerApi<T>(payload: ExaminerPayload): Promise<ExaminerCallResult<T>> {
  try {
    const response = await fetch('/api/examiner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    if (response.status === 404 || response.status === 502 || response.status === 504) {
      return {
        unavailable: true,
        error: 'The /api/examiner endpoint is unavailable in this environment.',
        code: 'API_UNAVAILABLE',
      };
    }

    if (!isJson) {
      return {
        unavailable: true,
        error: 'The /api/examiner endpoint did not return JSON.',
        code: 'API_UNAVAILABLE',
      };
    }

    const body = (await response.json()) as { error?: string; code?: string } & T;

    if (!response.ok) {
      if (response.status === 503 && body.code === 'API_UNAVAILABLE') {
        return {
          unavailable: true,
          error: body.error || 'Examiner API is not configured.',
          code: 'API_UNAVAILABLE',
        };
      }
      return {
        unavailable: false,
        error: body.error || `Examiner request failed (${response.status}).`,
        code: body.code || 'EXAMINER_ERROR',
      };
    }

    return { data: body };
  } catch {
    return {
      unavailable: true,
      error: 'Could not reach /api/examiner.',
      code: 'API_UNAVAILABLE',
    };
  }
}

export function startVivaRequest(params: {
  subject: string;
  style: ExaminerStyle;
  language: ExaminerLanguage;
  files: UploadedNoteFile[];
}) {
  return callExaminerApi<StartResponse>({
    action: 'start',
    ...params,
  });
}

export function submitAnswerRequest(params: {
  subject: string;
  style: ExaminerStyle;
  language: ExaminerLanguage;
  files: UploadedNoteFile[];
  history: HistoryTurn[];
  currentQuestion: string;
  studentAnswer: string;
  questionNumber: number;
}) {
  return callExaminerApi<AnswerResponse>({
    action: 'answer',
    subject: params.subject,
    style: params.style,
    language: params.language,
    files: params.files,
    history: params.history.map((h) => ({
      question: h.question,
      answer: h.answer,
      score: h.score,
      topic: h.topic,
    })),
    currentQuestion: params.currentQuestion,
    studentAnswer: params.studentAnswer,
    questionNumber: params.questionNumber,
  });
}

export function requestHintApi(params: {
  subject: string;
  style: ExaminerStyle;
  language: ExaminerLanguage;
  files: UploadedNoteFile[];
  currentQuestion: string;
}) {
  return callExaminerApi<HintResponse>({
    action: 'hint',
    ...params,
  });
}

export function requestReportApi(params: {
  subject: string;
  style: ExaminerStyle;
  language: ExaminerLanguage;
  files: UploadedNoteFile[];
  history: HistoryTurn[];
}) {
  return callExaminerApi<VivaReport>({
    action: 'report',
    subject: params.subject,
    style: params.style,
    language: params.language,
    files: params.files,
    history: params.history.map((h) => ({
      question: h.question,
      answer: h.answer,
      score: h.score,
      topic: h.topic,
    })),
  });
}
