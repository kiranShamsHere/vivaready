import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  Lightbulb,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ExaminerOrb from '../components/ExaminerOrb';
import {
  requestHintApi,
  requestReportApi,
  startVivaRequest,
  submitAnswerRequest,
} from '../lib/api';
import { demoAnswer, demoHint, demoReport, demoStart } from '../lib/demoExaminer';
import {
  getSpeechRecognitionCtor,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../lib/speech';
import type {
  ChatMessage,
  ExaminerLanguage,
  ExaminerStyle,
  HistoryTurn,
  UploadedNoteFile,
  VivaReport,
} from '../lib/types';

type PracticePhase = 'setup' | 'chat' | 'report';

const MAX_TOTAL_BYTES = 3 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.md'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsText(file);
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function PracticePage() {
  const [phase, setPhase] = useState<PracticePhase>('setup');

  // Setup state
  const [subject, setSubject] = useState('');
  const [files, setFiles] = useState<UploadedNoteFile[]>([]);
  const [style, setStyle] = useState<ExaminerStyle>('Normal');
  const [language, setLanguage] = useState<ExaminerLanguage>('English');
  const [isDragging, setIsDragging] = useState(false);

  // Session state
  const [demoMode, setDemoMode] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<HistoryTurn[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [currentTopic, setCurrentTopic] = useState('');
  const [questionNumber, setQuestionNumber] = useState(1);
  const [answerDraft, setAnswerDraft] = useState('');
  const [report, setReport] = useState<VivaReport | null>(null);
  const [showTranscriptInReport, setShowTranscriptInReport] = useState(false);

  // Status & errors
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('');
  const [setupError, setSetupError] = useState('');
  const [chatError, setChatError] = useState('');
  const [micError, setMicError] = useState('');
  const [apiErrorCanUseDemo, setApiErrorCanUseDemo] = useState(false);

  // Voice state
  const [muted, setMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const speechSupported = getSpeechRecognitionCtor() !== null;
  const ttsSupported = isSpeechSynthesisSupported();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const cancelSpeechRef = useRef<(() => void) | null>(null);

  const totalBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      cancelSpeechRef.current?.();
      stopSpeaking();
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore abort errors
      }
    };
  }, []);

  const speakIfUnmuted = (text: string) => {
    if (muted || !ttsSupported || !text.trim()) return;
    cancelSpeechRef.current?.();
    cancelSpeechRef.current = speakText(text, {
      lang: language === 'Roman Urdu' ? 'en-PK' : 'en-GB',
      rate: 0.96,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      if (next) {
        cancelSpeechRef.current?.();
        stopSpeaking();
        setIsSpeaking(false);
      }
      return next;
    });
  };

  const stopMic = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
  };

  const toggleMic = () => {
    setMicError('');
    if (isListening) {
      stopMic();
      return;
    }

    const RecognitionCtor = getSpeechRecognitionCtor();
    if (!RecognitionCtor) {
      setMicError(
        'Voice input is not supported in this browser. Please use Google Chrome or type your answer below.'
      );
      return;
    }

    // Stop examiner speech while the student speaks
    cancelSpeechRef.current?.();
    stopSpeaking();
    setIsSpeaking(false);

    try {
      const recognition = new RecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language === 'Roman Urdu' ? 'en-PK' : 'en-US';

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += `${text} `;
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk.trim()) {
          setAnswerDraft((prev) =>
            prev.trim() ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()
          );
        }
        setInterimTranscript(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError(
            'Microphone access was denied. Allow microphone permission in your browser settings, or type your answer below.'
          );
        } else if (event.error === 'no-speech') {
          setMicError('No speech was detected. Try speaking closer to your mic or type your answer.');
        } else if (event.error === 'audio-capture') {
          setMicError('No microphone was found on this device. You can type your answer instead.');
        } else if (event.error !== 'aborted') {
          setMicError(`Voice input stopped (${event.error}). You can try again or type your answer.`);
        }
        setIsListening(false);
        setInterimTranscript('');
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setMicError('Could not start voice input. Please try Chrome or type your answer below.');
      setIsListening(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setSetupError('');

    const added: UploadedNoteFile[] = [];
    let runningBytes = totalBytes;

    for (const file of Array.from(fileList)) {
      const lowerName = file.name.toLowerCase();
      const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
      const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
      const isTxt =
        file.type === 'text/plain' ||
        file.type === 'text/markdown' ||
        lowerName.endsWith('.txt') ||
        lowerName.endsWith('.md');

      if (!hasValidExt && !isPdf && !isTxt) {
        setSetupError(
          `"${file.name}" is not supported. Please upload PDF or TXT files only.`
        );
        continue;
      }

      if (runningBytes + file.size > MAX_TOTAL_BYTES) {
        setSetupError(
          `Adding "${file.name}" would exceed the 3 MB total limit. Remove a file or choose a smaller handout.`
        );
        continue;
      }

      try {
        if (isPdf) {
          const base64Data = await readFileAsBase64(file);
          added.push({
            id: makeId('file'),
            name: file.name,
            mimeType: 'application/pdf',
            sizeBytes: file.size,
            base64Data,
          });
        } else {
          const textContent = await readFileAsText(file);
          added.push({
            id: makeId('file'),
            name: file.name,
            mimeType: 'text/plain',
            sizeBytes: file.size,
            textContent,
          });
        }
        runningBytes += file.size;
      } catch (err) {
        setSetupError(err instanceof Error ? err.message : `Could not read "${file.name}".`);
      }
    }

    if (added.length > 0) {
      setFiles((prev) => [...prev, ...added]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setSetupError('');
  };

  const enterDemoSession = (effectiveSubject: string) => {
    setDemoMode(true);
    setApiErrorCanUseDemo(false);
    setSetupError('');
    setChatError('');
    const started = demoStart(effectiveSubject, style, language);
    setMessages([
      {
        id: makeId('ex'),
        role: 'examiner',
        text: `${started.greeting} ${started.question}`,
        topic: started.topic,
        questionNumber: 1,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setHistory([]);
    setCurrentQuestion(started.question);
    setCurrentTopic(started.topic);
    setQuestionNumber(1);
    setReport(null);
    setPhase('chat');
    speakIfUnmuted(started.question);
  };

  const handleStartViva = async (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    const effectiveSubject = subject.trim() || 'Operating Systems';

    if (totalBytes > MAX_TOTAL_BYTES) {
      setSetupError('Uploaded notes exceed the 3 MB total limit. Remove a file and try again.');
      return;
    }

    setSetupError('');
    setChatError('');
    setMicError('');
    setApiErrorCanUseDemo(false);
    setLoading(true);
    setLoadingLabel('Preparing your first question...');

    const result = await startVivaRequest({
      subject: effectiveSubject,
      style,
      language,
      files,
    });

    setLoading(false);
    setLoadingLabel('');

    if (result.unavailable) {
      enterDemoSession(effectiveSubject);
      return;
    }

    if (result.error || !result.data) {
      setSetupError(result.error || 'Could not start the viva session. Please try again.');
      setApiErrorCanUseDemo(true);
      return;
    }

    setDemoMode(false);
    const data = result.data;
    setMessages([
      {
        id: makeId('ex'),
        role: 'examiner',
        text: `${data.greeting} ${data.question}`,
        topic: data.topic,
        questionNumber: data.questionNumber,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setHistory([]);
    setCurrentQuestion(data.question);
    setCurrentTopic(data.topic);
    setQuestionNumber(data.questionNumber);
    setReport(null);
    setPhase('chat');
    speakIfUnmuted(data.question);
  };

  const handleSendAnswer = async () => {
    const trimmed = answerDraft.trim();
    if (!trimmed || loading) return;

    stopMic();
    cancelSpeechRef.current?.();
    stopSpeaking();
    setIsSpeaking(false);
    setChatError('');
    setApiErrorCanUseDemo(false);

    const effectiveSubject = subject.trim() || 'Operating Systems';
    const studentMsg: ChatMessage = {
      id: makeId('st'),
      role: 'student',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, studentMsg]);
    setAnswerDraft('');
    setLoading(true);
    setLoadingLabel('Reviewing your answer...');

    if (demoMode) {
      window.setTimeout(() => {
        const evaluated = demoAnswer(questionNumber, trimmed, style, language);
        const turn: HistoryTurn = {
          question: currentQuestion,
          answer: trimmed,
          score: evaluated.score,
          topic: currentTopic,
          right: evaluated.right,
          missed: evaluated.missed,
          tip: evaluated.tip,
        };
        setHistory((prev) => [...prev, turn]);
        setMessages((prev) => [
          ...prev,
          {
            id: makeId('ex'),
            role: 'examiner',
            text: evaluated.nextQuestion,
            topic: evaluated.topic,
            questionNumber: evaluated.questionNumber,
            feedback: {
              score: evaluated.score,
              right: evaluated.right,
              missed: evaluated.missed,
              tip: evaluated.tip,
            },
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setCurrentQuestion(evaluated.nextQuestion);
        setCurrentTopic(evaluated.topic);
        setQuestionNumber(evaluated.questionNumber);
        setLoading(false);
        setLoadingLabel('');
        speakIfUnmuted(evaluated.nextQuestion);
      }, 450);
      return;
    }

    const result = await submitAnswerRequest({
      subject: effectiveSubject,
      style,
      language,
      files,
      history,
      currentQuestion,
      studentAnswer: trimmed,
      questionNumber,
    });

    setLoading(false);
    setLoadingLabel('');

    if (result.unavailable) {
      setDemoMode(true);
      const evaluated = demoAnswer(questionNumber, trimmed, style, language);
      const turn: HistoryTurn = {
        question: currentQuestion,
        answer: trimmed,
        score: evaluated.score,
        topic: currentTopic,
        right: evaluated.right,
        missed: evaluated.missed,
        tip: evaluated.tip,
      };
      setHistory((prev) => [...prev, turn]);
      setMessages((prev) => [
        ...prev,
        {
          id: makeId('ex'),
          role: 'examiner',
          text: evaluated.nextQuestion,
          topic: evaluated.topic,
          questionNumber: evaluated.questionNumber,
          feedback: {
            score: evaluated.score,
            right: evaluated.right,
            missed: evaluated.missed,
            tip: evaluated.tip,
          },
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setCurrentQuestion(evaluated.nextQuestion);
      setCurrentTopic(evaluated.topic);
      setQuestionNumber(evaluated.questionNumber);
      speakIfUnmuted(evaluated.nextQuestion);
      return;
    }

    if (result.error || !result.data) {
      setChatError(result.error || 'Could not evaluate your answer. Please try again.');
      setAnswerDraft(trimmed);
      setMessages((prev) => prev.filter((m) => m.id !== studentMsg.id));
      setApiErrorCanUseDemo(true);
      return;
    }

    const evaluated = result.data;
    const turn: HistoryTurn = {
      question: currentQuestion,
      answer: trimmed,
      score: evaluated.score,
      topic: currentTopic,
      right: evaluated.right,
      missed: evaluated.missed,
      tip: evaluated.tip,
    };
    setHistory((prev) => [...prev, turn]);
    setMessages((prev) => [
      ...prev,
      {
        id: makeId('ex'),
        role: 'examiner',
        text: evaluated.nextQuestion,
        topic: evaluated.topic,
        questionNumber: evaluated.questionNumber,
        feedback: {
          score: evaluated.score,
          right: evaluated.right,
          missed: evaluated.missed,
          tip: evaluated.tip,
        },
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setCurrentQuestion(evaluated.nextQuestion);
    setCurrentTopic(evaluated.topic);
    setQuestionNumber(evaluated.questionNumber);
    speakIfUnmuted(evaluated.nextQuestion);
  };

  const handleGiveHint = async () => {
    if (loading || !currentQuestion) return;
    setChatError('');
    setLoading(true);
    setLoadingLabel('Preparing a hint...');

    if (demoMode) {
      const hint = demoHint(questionNumber, language).hint;
      setMessages((prev) => [
        ...prev,
        {
          id: makeId('hint'),
          role: 'hint',
          text: hint,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setLoading(false);
      setLoadingLabel('');
      speakIfUnmuted(hint);
      return;
    }

    const result = await requestHintApi({
      subject: subject.trim() || 'Operating Systems',
      style,
      language,
      files,
      currentQuestion,
    });

    setLoading(false);
    setLoadingLabel('');

    if (result.unavailable) {
      setDemoMode(true);
      const hint = demoHint(questionNumber, language).hint;
      setMessages((prev) => [
        ...prev,
        {
          id: makeId('hint'),
          role: 'hint',
          text: hint,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakIfUnmuted(hint);
      return;
    }

    if (result.error || !result.data) {
      setChatError(result.error || 'Could not load a hint right now.');
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: makeId('hint'),
        role: 'hint',
        text: result.data!.hint,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    speakIfUnmuted(result.data.hint);
  };

  const handleEndAndReport = async () => {
    stopMic();
    cancelSpeechRef.current?.();
    stopSpeaking();
    setIsSpeaking(false);
    setChatError('');
    setLoading(true);
    setLoadingLabel('Writing your viva report...');

    if (demoMode || history.length === 0) {
      const builtReport = demoReport(history, language);
      setReport(builtReport);
      setPhase('report');
      setShowTranscriptInReport(false);
      setLoading(false);
      setLoadingLabel('');
      return;
    }

    const result = await requestReportApi({
      subject: subject.trim() || 'Operating Systems',
      style,
      language,
      files,
      history,
    });

    setLoading(false);
    setLoadingLabel('');

    if (result.unavailable) {
      setDemoMode(true);
      setReport(demoReport(history, language));
      setPhase('report');
      setShowTranscriptInReport(false);
      return;
    }

    if (result.error || !result.data) {
      setChatError(result.error || 'Could not generate the report. Try again or use a demo summary.');
      setApiErrorCanUseDemo(true);
      return;
    }

    setReport(result.data);
    setPhase('report');
    setShowTranscriptInReport(false);
  };

  const handleTryAgain = () => {
    stopMic();
    cancelSpeechRef.current?.();
    stopSpeaking();
    setIsSpeaking(false);
    setPhase('setup');
    setMessages([]);
    setHistory([]);
    setReport(null);
    setAnswerDraft('');
    setChatError('');
    setMicError('');
    setSetupError('');
    setQuestionNumber(1);
    setCurrentQuestion('');
    setCurrentTopic('');
    setDemoMode(false);
    setApiErrorCanUseDemo(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const orbState = loading
    ? 'thinking'
    : isListening
      ? 'listening'
      : isSpeaking
        ? 'speaking'
        : 'idle';

  const scorePct = report ? Math.max(0, Math.min(100, report.overallScore * 10)) : 0;
  const ringCircumference = 2 * Math.PI * 52;
  const ringOffset = ringCircumference - (scorePct / 100) * ringCircumference;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7FF] text-[#1B1530]">
      <Navbar />

      <main className="vr-practice-main flex-1">
        <div className="vr-container">
          {/* SETUP PHASE */}
          {phase === 'setup' && (
            <>
              <div className="mb-8 max-w-2xl">
                <p className="vr-section-eyebrow">Practice room</p>
                <h1 className="font-display text-[clamp(2rem,4vw,2.9rem)] font-medium text-[#1E1636] m-0">
                  Set up your viva session
                </h1>
              </div>

              <div className="vr-setup-grid">
                <form className="vr-card" onSubmit={handleStartViva}>
                  {setupError && (
                    <div className="vr-alert vr-alert-error" role="alert">
                      <div className="flex items-start gap-2.5">
                        <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="m-0 font-medium">{setupError}</p>
                          {apiErrorCanUseDemo && (
                            <button
                              type="button"
                              className="mt-2 text-sm font-semibold underline bg-transparent border-0 p-0 text-[#9B2C2C] cursor-pointer min-h-[44px]"
                              onClick={() => enterDemoSession(subject.trim() || 'Operating Systems')}
                            >
                              Practise in demo mode (5 sample questions)
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Subject */}
                  <div className="vr-field">
                    <label htmlFor="subject-input" className="vr-label">
                      Subject
                    </label>
                    <input
                      id="subject-input"
                      type="text"
                      className="vr-input"
                      placeholder="e.g. Operating Systems, Database Management, Cell Biology"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      maxLength={140}
                    />
                    <span className="vr-help">
                      Leave blank to practise Operating Systems.
                    </span>
                  </div>

                  {/* File upload */}
                  <div className="vr-field">
                    <label htmlFor="notes-upload" className="vr-label">
                      Class notes (optional)
                    </label>
                    <div
                      className={`vr-dropzone ${isDragging ? 'dragging' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        void handleFilesSelected(e.dataTransfer.files);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      aria-label="Upload PDF or TXT class notes, maximum 3 MB total"
                    >
                      <Upload
                        size={22}
                        className="mx-auto mb-2 text-[#1E1636]"
                        aria-hidden="true"
                      />
                      <p className="m-0 font-medium text-[#1E1636]">
                        Drop PDF or TXT notes here, or tap to browse
                      </p>
                      <p className="m-0 mt-1 text-sm text-[#544D6B] tabular-nums">
                        Max 3 MB total · {formatBytes(totalBytes)} used
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      id="notes-upload"
                      type="file"
                      accept=".pdf,.txt,.md,application/pdf,text/plain"
                      multiple
                      className="sr-only"
                      onChange={(e) => void handleFilesSelected(e.target.files)}
                    />

                    {files.length > 0 && (
                      <div className="vr-file-list">
                        {files.map((file) => (
                          <div key={file.id} className="vr-file-row">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText
                                size={16}
                                className="shrink-0 text-[#1E1636]"
                                aria-hidden="true"
                              />
                              <span className="vr-file-name">{file.name}</span>
                              <span className="text-[#544D6B] tabular-nums shrink-0">
                                {formatBytes(file.sizeBytes)}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-transparent border-0 text-[#9B2C2C] hover:bg-[#FDECEC] cursor-pointer shrink-0"
                              aria-label={`Remove ${file.name}`}
                              onClick={() => removeFile(file.id)}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Examiner style */}
                  <div className="vr-field">
                    <span className="vr-label" id="style-label">
                      Examiner style
                    </span>
                    <div className="vr-segmented" role="group" aria-labelledby="style-label">
                      {(['Friendly', 'Normal', 'Strict'] as ExaminerStyle[]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          className={`vr-seg-btn ${style === option ? 'active' : ''}`}
                          aria-pressed={style === option}
                          onClick={() => setStyle(option)}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Language */}
                  <div className="vr-field">
                    <span className="vr-label" id="lang-label">
                      Language
                    </span>
                    <div
                      className="vr-segmented vr-segmented-2"
                      role="group"
                      aria-labelledby="lang-label"
                    >
                      {(['English', 'Roman Urdu'] as ExaminerLanguage[]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          className={`vr-seg-btn ${language === option ? 'active' : ''}`}
                          aria-pressed={language === option}
                          onClick={() => setLanguage(option)}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="vr-btn vr-btn-primary w-full"
                    disabled={loading}
                  >
                    {loading ? loadingLabel || 'Starting viva...' : 'Start viva'}
                  </button>
                </form>

                {/* Side guide */}
                <aside className="vr-side-panel">
                  <div className="vr-side-orb">
                    <ExaminerOrb state={loading ? 'thinking' : 'idle'} />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-medium text-[#FAF7FF] m-0 mb-3">
                      What to expect
                    </h2>
                    <ul className="vr-side-list">
                      <li>One short question at a time, read aloud if unmuted.</li>
                      <li>After every answer: score out of 10, what was right, what was missed, and one tip.</li>
                      <li>Answer by voice in Chrome or type anytime.</li>
                      <li>If the examiner API is unavailable, demo mode opens automatically with 5 sample questions.</li>
                    </ul>
                  </div>
                  {!speechSupported && (
                    <div className="text-sm text-[#FFEDE8] bg-white/10 rounded-xl p-3.5 leading-relaxed">
                      Your browser does not support voice recognition. You can still complete the full viva by typing your answers.
                    </div>
                  )}
                </aside>
              </div>
            </>
          )}

          {/* CHAT PHASE */}
          {phase === 'chat' && (
            <>
              {demoMode && (
                <div className="vr-alert vr-alert-amber mb-5" role="status">
                  <div>
                    <strong>Demo mode active:</strong> The live examiner API (/api/examiner) is
                    unavailable right now, so you are practising with 5 sample questions.
                  </div>
                  <button
                    type="button"
                    className="vr-btn vr-btn-outline vr-btn-sm"
                    onClick={handleTryAgain}
                  >
                    Exit demo
                  </button>
                </div>
              )}

              <div className="vr-chat-shell">
                {/* Orb stage */}
                <aside className="vr-chat-stage">
                  <div className="vr-chat-orb-box">
                    <ExaminerOrb
                      state={orbState}
                      label={`Examiner is ${orbState}`}
                    />
                  </div>
                  <div>
                    <p className="font-display text-xl font-medium text-[#FAF7FF] m-0 mb-1">
                      {loading
                        ? 'Thinking...'
                        : isListening
                          ? 'Listening to you'
                          : isSpeaking
                            ? 'Speaking question'
                            : 'Ready for your answer'}
                    </p>
                    <p className="vr-chat-meta m-0">
                      {subject.trim() || 'Operating Systems'} · {style} · {language}
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      className="vr-btn vr-btn-outline-light vr-btn-sm"
                      onClick={toggleMute}
                      aria-pressed={muted}
                    >
                      {muted ? (
                        <>
                          <VolumeX size={16} aria-hidden="true" />
                          Muted
                        </>
                      ) : (
                        <>
                          <Volume2 size={16} aria-hidden="true" />
                          Voice on
                        </>
                      )}
                    </button>

                    {ttsSupported && currentQuestion && (
                      <button
                        type="button"
                        className="vr-btn vr-btn-outline-light vr-btn-sm"
                        onClick={() => speakIfUnmuted(currentQuestion)}
                        disabled={muted}
                        title="Read current question aloud"
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        Replay
                      </button>
                    )}
                  </div>
                </aside>

                {/* Chat panel */}
                <section className="vr-chat-panel" aria-label="Viva conversation">
                  <div className="vr-chat-topbar">
                    <div className="text-sm text-[#544D6B] tabular-nums">
                      <strong className="text-[#1E1636]">Question {questionNumber}</strong>
                      {currentTopic && (
                        <>
                          <span className="mx-2" aria-hidden="true">·</span>
                          <span>{currentTopic}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      className="vr-btn vr-btn-danger-outline vr-btn-sm"
                      onClick={() => void handleEndAndReport()}
                      disabled={loading}
                    >
                      End and get report
                    </button>
                  </div>

                  <div className="vr-messages" aria-live="polite">
                    {messages.map((msg) => {
                      if (msg.role === 'student') {
                        return (
                          <div key={msg.id} className="vr-msg vr-msg-student">
                            <div className="vr-msg-label">You · {msg.timestamp}</div>
                            <p className="m-0 whitespace-pre-wrap">{msg.text}</p>
                          </div>
                        );
                      }

                      if (msg.role === 'hint') {
                        return (
                          <div key={msg.id} className="vr-msg vr-msg-hint">
                            <div className="vr-msg-label">Hint · {msg.timestamp}</div>
                            <p className="m-0">{msg.text}</p>
                          </div>
                        );
                      }

                      return (
                        <div key={msg.id} className="vr-msg vr-msg-examiner">
                          <div className="vr-msg-label">
                            Examiner{msg.questionNumber ? ` · Question ${msg.questionNumber}` : ''}
                          </div>

                          {msg.feedback && (
                            <div className="vr-feedback-grid">
                              <div className="vr-feedback-score tabular-nums">
                                Score: {msg.feedback.score}/10
                              </div>
                              <div>
                                <strong>What was right:</strong> {msg.feedback.right}
                              </div>
                              <div>
                                <strong>What was missed:</strong> {msg.feedback.missed}
                              </div>
                              <div>
                                <strong>Tip:</strong> {msg.feedback.tip}
                              </div>
                            </div>
                          )}

                          <p className="vr-question-text">{msg.text}</p>
                        </div>
                      );
                    })}

                    {loading && (
                      <div className="vr-msg vr-msg-examiner" role="status">
                        <div className="vr-msg-label">Examiner</div>
                        <p className="m-0 text-[#544D6B]">{loadingLabel || 'Thinking...'}</p>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  <div className="vr-composer">
                    {chatError && (
                      <div className="vr-alert vr-alert-error m-0" role="alert">
                        <div>
                          <p className="m-0">{chatError}</p>
                          {apiErrorCanUseDemo && !demoMode && (
                            <button
                              type="button"
                              className="mt-1 text-sm font-semibold underline bg-transparent border-0 p-0 text-[#9B2C2C] cursor-pointer min-h-[44px]"
                              onClick={() => {
                                setDemoMode(true);
                                setChatError('');
                                if (history.length > 0) {
                                  setReport(demoReport(history, language));
                                }
                              }}
                            >
                              Switch to demo mode
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {micError && (
                      <div className="vr-alert vr-alert-amber m-0" role="alert">
                        <span>{micError}</span>
                      </div>
                    )}

                    {isListening && (
                      <div className="vr-transcript-live" aria-live="polite">
                        <strong>Live transcript:</strong>{' '}
                        {interimTranscript || 'Listening... speak your answer clearly.'}
                      </div>
                    )}

                    <label htmlFor="answer-textarea" className="sr-only">
                      Your answer
                    </label>
                    <textarea
                      id="answer-textarea"
                      className="vr-textarea"
                      rows={3}
                      placeholder={
                        language === 'Roman Urdu'
                          ? 'Apna jawab bol kar ya likh kar bhejein...'
                          : 'Speak using the mic or type your answer here...'
                      }
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          e.preventDefault();
                          void handleSendAnswer();
                        }
                      }}
                      disabled={loading}
                    />

                    <div className="vr-composer-actions">
                      <div className="vr-composer-group">
                        <button
                          type="button"
                          className={`vr-mic-btn ${isListening ? 'recording' : ''}`}
                          onClick={toggleMic}
                          disabled={loading}
                          aria-pressed={isListening}
                        >
                          {isListening ? (
                            <>
                              <MicOff size={17} aria-hidden="true" />
                              Stop mic
                            </>
                          ) : (
                            <>
                              <Mic size={17} aria-hidden="true" />
                              Speak answer
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          className="vr-btn vr-btn-outline vr-btn-sm"
                          onClick={() => void handleGiveHint()}
                          disabled={loading}
                        >
                          <Lightbulb size={16} aria-hidden="true" />
                          Give me a hint
                        </button>
                      </div>

                      <button
                        type="button"
                        className="vr-btn vr-btn-primary"
                        onClick={() => void handleSendAnswer()}
                        disabled={loading || !answerDraft.trim()}
                      >
                        <Send size={16} aria-hidden="true" />
                        Send answer
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}

          {/* REPORT PHASE */}
          {phase === 'report' && report && (
            <section aria-label="Viva performance report">
              <div className="mb-6">
                <p className="vr-section-eyebrow">Session complete</p>
                <h1 className="font-display text-[clamp(2rem,4vw,2.8rem)] font-medium text-[#1E1636] m-0">
                  Your viva report
                </h1>
              </div>

              {demoMode && (
                <div className="vr-alert vr-alert-amber mb-5" role="status">
                  This report was generated in clearly labelled demo mode because /api/examiner was unavailable.
                </div>
              )}

              <div className="vr-report-hero">
                <svg
                  width="126"
                  height="126"
                  viewBox="0 0 126 126"
                  className="shrink-0"
                  role="img"
                  aria-label={`Overall score ${report.overallScore} out of 10`}
                >
                  <circle
                    cx="63"
                    cy="63"
                    r="52"
                    fill="none"
                    stroke="rgba(250, 247, 255, 0.2)"
                    strokeWidth="9"
                  />
                  <circle
                    cx="63"
                    cy="63"
                    r="52"
                    fill="none"
                    stroke="#FF8A70"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 63 63)"
                  />
                  <text
                    x="63"
                    y="60"
                    textAnchor="middle"
                    fill="#FAF7FF"
                    fontFamily="Bricolage Grotesque, Georgia, serif"
                    fontSize="30"
                    fontWeight="600"
                  >
                    {report.overallScore}
                  </text>
                  <text
                    x="63"
                    y="80"
                    textAnchor="middle"
                    fill="#B9A7FF"
                    fontFamily="Inter, sans-serif"
                    fontSize="13"
                    fontWeight="600"
                  >
                    out of 10
                  </text>
                </svg>

                <div>
                  <p className="text-sm text-[#B9A7FF] font-medium m-0 mb-2">
                    {subject.trim() || 'Operating Systems'} · {style} · {language}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#FAF7FF] m-0 mb-3">
                    Overall score: <span className="tabular-nums">{report.overallScore}/10</span>
                  </h2>
                  <p className="m-0 text-[#FAF7FF]/88 max-w-xl leading-relaxed">
                    {report.summary}
                  </p>
                </div>
              </div>

              <div className="vr-report-grid">
                <div className="vr-card">
                  <h3 className="font-display text-xl font-medium text-[#1E1636] m-0 mb-4">
                    Strong topics
                  </h3>
                  {report.strongTopics.length > 0 ? (
                    <ul className="vr-report-list">
                      {report.strongTopics.map((topic) => (
                        <li key={topic}>{topic}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 text-[#544D6B]">
                      Answer a few more questions confidently to surface your strongest topics.
                    </p>
                  )}
                </div>

                <div className="vr-card">
                  <h3 className="font-display text-xl font-medium text-[#1E1636] m-0 mb-4">
                    Weak topics
                  </h3>
                  {report.weakTopics.length > 0 ? (
                    <ul className="vr-report-list">
                      {report.weakTopics.map((topic) => (
                        <li key={topic}>{topic}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 text-[#544D6B]">
                      No weak topics flagged in this session.
                    </p>
                  )}
                </div>
              </div>

              <div className="vr-card mb-7">
                <h3 className="font-display text-2xl font-medium text-[#1E1636] m-0 mb-5">
                  3 things to revise
                </h3>
                <ol className="m-0 p-0 list-none flex flex-col gap-4">
                  {report.revisions.slice(0, 3).map((item, index) => (
                    <li
                      key={item}
                      className="flex items-start gap-4 pb-4 border-b border-[rgba(30, 22, 54,0.1)] last:border-b-0 last:pb-0"
                    >
                      <span className="font-display text-xl font-semibold text-[#1E1636] tabular-nums shrink-0">
                        0{index + 1}
                      </span>
                      <span className="text-[#1B1530] leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="vr-btn vr-btn-primary"
                  onClick={handleTryAgain}
                >
                  Try again
                </button>
                {history.length > 0 && (
                  <button
                    type="button"
                    className="vr-btn vr-btn-outline"
                    onClick={() => setShowTranscriptInReport((prev) => !prev)}
                  >
                    {showTranscriptInReport ? 'Hide Q&A summary' : 'View Q&A summary'}
                  </button>
                )}
              </div>

              {showTranscriptInReport && history.length > 0 && (
                <div className="vr-card mt-6 flex flex-col gap-5">
                  <h3 className="font-display text-xl font-medium text-[#1E1636] m-0">
                    Session transcript
                  </h3>
                  {history.map((turn, idx) => (
                    <div
                      key={`${turn.topic}-${idx}`}
                      className="pb-5 border-b border-[rgba(30, 22, 54,0.1)] last:border-b-0 last:pb-0"
                    >
                      <p className="m-0 text-sm text-[#544D6B] tabular-nums mb-1">
                        Question {idx + 1} · {turn.topic} · Score {turn.score}/10
                      </p>
                      <p className="font-display text-lg text-[#1E1636] m-0 mb-2">
                        {turn.question}
                      </p>
                      <p className="m-0 mb-2">
                        <strong>Your answer:</strong> {turn.answer}
                      </p>
                      <p className="m-0 text-sm text-[#544D6B]">
                        <strong>Tip:</strong> {turn.tip}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
