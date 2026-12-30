import { GoogleGenAI } from '@google/genai';

type ExaminerStyle = 'Friendly' | 'Normal' | 'Strict';
type ExaminerLanguage = 'English' | 'Roman Urdu';

interface UploadedNoteFile {
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data?: string;
  textContent?: string;
}

interface HistoryItem {
  question: string;
  answer: string;
  score?: number;
  topic?: string;
}

interface ExaminerRequestBody {
  action?: 'start' | 'answer' | 'hint' | 'report';
  subject?: string;
  style?: ExaminerStyle;
  language?: ExaminerLanguage;
  files?: UploadedNoteFile[];
  history?: HistoryItem[];
  currentQuestion?: string;
  studentAnswer?: string;
  questionNumber?: number;
}

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: (data?: string) => void;
}

const MODEL_NAME = 'gemini-3.5-flash-lite';
const MAX_TOTAL_FILE_BYTES = 3 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
]);

function getStyleGuidance(style: ExaminerStyle): string {
  if (style === 'Friendly') {
    return 'Tone: Warm, encouraging, and patient like a supportive teaching assistant. Still grade honestly and point out missing concepts gently.';
  }
  if (style === 'Strict') {
    return 'Tone: Formal, exacting, and rigorous like a senior external viva examiner. Expect precise definitions, edge cases, and clear terminology. Be fair, never rude.';
  }
  return 'Tone: Calm, balanced, and professional like a university lecturer conducting a standard oral viva.';
}

function getLanguageGuidance(language: ExaminerLanguage): string {
  if (language === 'Roman Urdu') {
    return 'Language: Write every spoken/visible field in natural Roman Urdu (Urdu written in the Latin/English alphabet), keeping standard technical terms in English (e.g., "deadlock", "mutex", "normalization"). Do not use Urdu script.';
  }
  return 'Language: Write every field in clear, natural academic English.';
}

function buildSystemInstruction(
  subject: string,
  style: ExaminerStyle,
  language: ExaminerLanguage
): string {
  return [
    `You are VivaReady, a university oral viva examiner testing a student on "${subject}".`,
    getStyleGuidance(style),
    getLanguageGuidance(language),
    'Rules:',
    '- If class notes (PDF or TXT) are provided, base your questions directly on those notes and follow up on their concepts.',
    '- Ask only ONE short, focused viva question at a time (1 to 2 sentences max).',
    '- Never include markdown headings, bullet lists, or code fences inside JSON string fields.',
    '- Keep feedback concise, specific, and practical so it works well both read on screen and spoken aloud.',
  ].join('\n');
}

function buildNotesContentBlocks(files: UploadedNoteFile[]) {
  const blocks: Array<
    | { type: 'text'; text: string }
    | { type: 'document'; mime_type: string; data: string }
  > = [];

  for (const file of files) {
    if (file.mimeType === 'application/pdf' && file.base64Data) {
      blocks.push({
        type: 'text',
        text: `Attached PDF study notes: "${file.name}"`,
      });
      blocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: file.base64Data,
      });
    } else if (file.textContent) {
      blocks.push({
        type: 'text',
        text: `Attached text study notes ("${file.name}"):\n${file.textContent.slice(0, 45000)}`,
      });
    }
  }

  return blocks;
}

function formatHistory(history: HistoryItem[]): string {
  if (!history.length) return 'No prior exchanges yet.';
  return history
    .map(
      (item, idx) =>
        `Q${idx + 1} (${item.topic || 'General'}): ${item.question}\nStudent Answer: ${item.answer}${
          typeof item.score === 'number' ? `\nScore given: ${item.score}/10` : ''
        }`
    )
    .join('\n\n');
}

function parseBody(raw: unknown): ExaminerRequestBody {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as ExaminerRequestBody;
    } catch {
      return {};
    }
  }
  return raw as ExaminerRequestBody;
}

function extractJsonObject(rawText: string | undefined): Record<string, unknown> {
  if (!rawText) {
    throw new Error('The examiner returned an empty response.');
  }
  const trimmed = rawText.trim();
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(withoutFences) as Record<string, unknown>;
}

function mapGeminiError(error: unknown): { status: number; message: string; code: string } {
  const err = error as { status?: number; message?: string; code?: string };
  const rawMessage = err?.message || 'Unexpected examiner API error.';
  const status = typeof err?.status === 'number' ? err.status : 500;

  if (status === 400 && /api.?key/i.test(rawMessage)) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'The server Gemini API key looks invalid. Please verify GEMINI_API_KEY configuration.',
    };
  }
  if (status === 403 || /permission_denied/i.test(rawMessage)) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Access to the Gemini API was denied. Please check your GEMINI_API_KEY permissions.',
    };
  }
  if (status === 429 || /resource_exhausted|quota/i.test(rawMessage)) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many requests reached the examiner API. Please wait a few seconds and try again.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: 'EXAMINER_ERROR',
    message: rawMessage,
  };
}

// best effort: memory is per server instance and resets on cold starts
const hits = new Map<string, number[]>();
function tooMany(req: unknown): boolean {
  const ip = String((req as { headers?: Record<string, unknown> }).headers?.['x-forwarded-for'] ?? 'local').split(',')[0];
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 60;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  if (tooMany(req)) {
    return res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      code: 'API_UNAVAILABLE',
    });
  }

  const body = parseBody(req.body);
  const action = body.action;
  if (!action || !['start', 'answer', 'hint', 'report', 'model', 'lesson', 'tts'].includes(action)) {
    return res.status(400).json({ error: 'Invalid or missing action.' });
  }

  if ((action as string) === 'tts') {
    const { text, voice } = body as { text?: unknown; voice?: unknown };
    const tts = new GoogleGenAI({ apiKey });
    let reason = 'No audio returned';
    // try the newer voice model first, then the older one
    for (const model of ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts']) {
      try {
        const out = await tts.models.generateContent({
          model,
          contents: `The text below is Urdu written in Roman letters. Read it aloud as a native Pakistani Urdu speaker: ${String(text ?? '').slice(0, 900)}`,
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice === 'Puck' ? 'Puck' : 'Kore' } } },
          },
        });
        const audio = out.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (audio) return res.status(200).json({ audio });
      } catch (error) {
        reason = error instanceof Error ? error.message : String(error);
        console.error('TTS failed', model, reason);
      }
    }
    return res.status(502).json({ error: reason.slice(0, 400) });
  }

  const subject = (body.subject || 'General Computer Science').trim().slice(0, 140);
  const style: ExaminerStyle =
    body.style === 'Friendly' || body.style === 'Strict' ? body.style : 'Normal';
  const language: ExaminerLanguage =
    body.language === 'Roman Urdu' ? 'Roman Urdu' : 'English';
  const urduRule = (body.language as string) === 'Urdu'
    ? '\nWrite every greeting, question, feedback, hint and report text in Roman Urdu (Urdu language written with English letters), never in Urdu script or plain English. Common technical terms may stay in English.'
    : '';

  const files = Array.isArray(body.files) ? body.files : [];
  let totalBytes = 0;
  for (const file of files) {
    if (!file || typeof file.name !== 'string') {
      return res.status(400).json({ error: 'Invalid file attachment format.' });
    }
    if (file.mimeType && !ALLOWED_MIME_TYPES.has(file.mimeType)) {
      return res.status(400).json({
        error: `Unsupported file type for "${file.name}". Please upload PDF or TXT files only.`,
      });
    }
    const estimatedBytes =
      typeof file.sizeBytes === 'number'
        ? file.sizeBytes
        : file.base64Data
          ? Math.floor((file.base64Data.length * 3) / 4)
          : (file.textContent || '').length;
    totalBytes += estimatedBytes;
  }

  if (totalBytes > MAX_TOTAL_FILE_BYTES) {
    return res.status(413).json({
      error: 'Uploaded notes exceed the 3 MB total limit. Remove a file and try again.',
      code: 'FILE_TOO_LARGE',
    });
  }

  const history = Array.isArray(body.history) ? body.history.slice(-20) : [];
  const questionNumber = Math.max(1, Number(body.questionNumber) || 1);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const focus = String((body as { focus?: unknown }).focus ?? '').slice(0, 700);
  const systemInstruction = `${buildSystemInstruction(subject, style, language)}\nStudent preferences: ${focus}${urduRule}`;
  const noteBlocks = buildNotesContentBlocks(files);

  try {
    if ((action as string) === 'model' || (action as string) === 'lesson') {
      const question = String((body as { currentQuestion?: unknown }).currentQuestion ?? '').slice(0, 600);
      const reply = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: [...noteBlocks, { type: 'text', text: (action as string) === 'lesson'
          ? `Teach this topic to a student who is weak in it, with one simple example, under 120 words, plain text only: ${question}`
          : `Give a strong model answer a student could say aloud to this viva question, under 90 words, plain text only: ${question}` }],
        store: false,
      });
      return res.status(200).json({ model: (reply.output_text ?? '').trim() });
    }

    if (action === 'start') {
      const promptText = [
        `Start a new oral viva exam for the subject: "${subject}".`,
        files.length > 0
          ? 'Ground your very first question in the uploaded class notes.'
          : 'No notes were uploaded, so ask a clear foundational question on this subject.',
        'Respond strictly in JSON matching the schema. Keep greeting brief (1 sentence) and question short (1-2 sentences).',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: [...noteBlocks, { type: 'text', text: promptText }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              greeting: { type: 'string' },
              question: { type: 'string' },
              topic: { type: 'string' },
            },
            required: ['greeting', 'question', 'topic'],
          },
        },
      });

      const parsed = extractJsonObject(interaction.output_text);
      return res.status(200).json({
        greeting: String(parsed.greeting || 'Welcome. Let us begin your viva.'),
        question: String(parsed.question || `Could you explain the core idea of ${subject}?`),
        topic: String(parsed.topic || subject),
        questionNumber: 1,
      });
    }

    if (action === 'answer') {
      const currentQuestion = (body.currentQuestion || '').trim();
      const studentAnswer = (body.studentAnswer || '').trim();
      if (!currentQuestion || !studentAnswer) {
        return res.status(400).json({
          error: 'Both currentQuestion and studentAnswer are required.',
        });
      }

      const promptText = [
        `Previous conversation:\n${formatHistory(history)}`,
        `\nCurrent question (Q${questionNumber}): ${currentQuestion}`,
        `Student's answer: ${studentAnswer}`,
        '\nEvaluate the student answer fairly with:',
        '1. score: integer from 0 to 10.',
        '2. right: 1-2 short sentences on what the student got right (if nothing was right, gently acknowledge the attempt).',
        '3. missed: 1-2 short sentences on what key points were missed or imprecise.',
        '4. tip: exactly 1 short actionable tip for delivering a stronger viva answer.',
        '5. nextQuestion: ONE short follow-up or next question (do not repeat previous questions).',
        '6. topic: short 2-4 word topic label for the next question.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: [...noteBlocks, { type: 'text', text: promptText }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              score: { type: 'integer' },
              right: { type: 'string' },
              missed: { type: 'string' },
              tip: { type: 'string' },
              nextQuestion: { type: 'string' },
              topic: { type: 'string' },
            },
            required: ['score', 'right', 'missed', 'tip', 'nextQuestion', 'topic'],
          },
        },
      });

      const parsed = extractJsonObject(interaction.output_text);
      const rawScore = Number(parsed.score);
      const clampedScore = Number.isFinite(rawScore)
        ? Math.max(0, Math.min(10, Math.round(rawScore)))
        : 5;

      return res.status(200).json({
        score: clampedScore,
        right: String(parsed.right || 'You made a reasonable start on the concept.'),
        missed: String(parsed.missed || 'Try to add more precise terminology and a concrete example.'),
        tip: String(parsed.tip || 'State the core definition first, then give one real example.'),
        nextQuestion: String(parsed.nextQuestion || 'Can you give a practical example of this concept?'),
        topic: String(parsed.topic || subject),
        questionNumber: questionNumber + 1,
      });
    }

    if (action === 'hint') {
      const currentQuestion = (body.currentQuestion || '').trim();
      if (!currentQuestion) {
        return res.status(400).json({ error: 'currentQuestion is required for a hint.' });
      }

      const promptText = [
        `The student asked for a hint on this viva question: "${currentQuestion}"`,
        'Give one short, calm hint (1-2 sentences) that nudges their memory toward the right concept without giving away the complete answer.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: [...noteBlocks, { type: 'text', text: promptText }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              hint: { type: 'string' },
            },
            required: ['hint'],
          },
        },
      });

      const parsed = extractJsonObject(interaction.output_text);
      return res.status(200).json({
        hint: String(parsed.hint || 'Think about the basic definition and one everyday example.'),
      });
    }

    // action === 'report'
    const promptText = [
      `The viva for "${subject}" has ended. Full transcript:\n${formatHistory(history)}`,
      '\nGenerate a fair end-of-viva report.',
      '- overallScore: integer from 0 to 10 (or 0 to 100 rounded? Use 0 to 10 scale matching question scores).',
      '- summary: 2 calm, honest sentences summarizing performance.',
      '- strongTopics: 1 to 3 short topic names the student handled well (empty or brief honest note if none).',
      '- weakTopics: 1 to 3 short topic names that need more work.',
      '- revisions: exactly 3 concise, concrete things to revise before the real viva.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: systemInstruction,
      input: [...noteBlocks, { type: 'text', text: promptText }],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallScore: { type: 'integer' },
            summary: { type: 'string' },
            strongTopics: { type: 'array', items: { type: 'string' } },
            weakTopics: { type: 'array', items: { type: 'string' } },
            revisions: { type: 'array', items: { type: 'string' } },
          },
          required: ['overallScore', 'summary', 'strongTopics', 'weakTopics', 'revisions'],
        },
      },
    });

    const parsed = extractJsonObject(interaction.output_text);
    const rawOverall = Number(parsed.overallScore);
    const clampedOverall = Number.isFinite(rawOverall)
      ? Math.max(0, Math.min(10, Math.round(rawOverall)))
      : 0;

    const toStringArray = (val: unknown, fallback: string[]) =>
      Array.isArray(val)
        ? val.map((item) => String(item).trim()).filter(Boolean)
        : fallback;

    const revisions = toStringArray(parsed.revisions, [
      'Review core definitions and say them aloud concisely.',
      'Prepare one concrete example for each major topic.',
      'Practise answering follow-up "why" and "how" questions.',
    ]).slice(0, 3);

    while (revisions.length < 3) {
      revisions.push('Revisit your uploaded notes and explain each heading in one minute.');
    }

    return res.status(200).json({
      overallScore: clampedOverall,
      summary: String(
        parsed.summary || 'You completed your practice viva. Focus on the revision items below.'
      ),
      strongTopics: toStringArray(parsed.strongTopics, []).slice(0, 4),
      weakTopics: toStringArray(parsed.weakTopics, []).slice(0, 4),
      revisions,
    });
  } catch (error) {
    const mapped = mapGeminiError(error);
    return res.status(mapped.status).json({
      error: mapped.message,
      code: mapped.code,
    });
  }
}
