export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getVoicePrefs(): { voice: string; rate: number } {
  try {
    return { voice: '', rate: 1, ...JSON.parse(localStorage.getItem('vr-voice') || '{}') };
  } catch {
    return { voice: '', rate: 1 };
  }
}

export function setVoicePrefs(prefs: { voice: string; rate: number }): void {
  try {
    localStorage.setItem('vr-voice', JSON.stringify(prefs));
  } catch {
    // storage can be blocked
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

export function speakText(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    lang?: string;
    onStart?: () => void;
    onWord?: (charIndex: number) => void;
    onEnd?: () => void;
  }
): () => void {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    const timer = window.setTimeout(() => options?.onEnd?.(), 1400);
    return () => window.clearTimeout(timer);
  }

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    options?.onEnd?.();
  };

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const prefs = getVoicePrefs();
    utterance.rate = prefs.rate;
    utterance.pitch = options?.pitch ?? 1.0;
    utterance.lang = options?.lang ?? 'en-GB';

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.voiceURI === prefs.voice) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-gb') && v.localService) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ||
      voices[0];
    if (preferred) utterance.voice = preferred;

    utterance.onstart = () => options?.onStart?.();
    utterance.onboundary = (e) => { if (e.name === 'word') options?.onWord?.(e.charIndex); };
    utterance.onend = finish;
    utterance.onerror = finish;

    window.speechSynthesis.speak(utterance);

    // Fallback safety timer in case a browser swallows onend
    const maxMs = Math.max(3500, (text.length * 95) / prefs.rate + 4000);
    const safety = window.setTimeout(finish, maxMs);

    return () => {
      window.clearTimeout(safety);
      stopSpeaking();
    };
  } catch {
    const timer = window.setTimeout(finish, 1400);
    return () => window.clearTimeout(timer);
  }
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}
