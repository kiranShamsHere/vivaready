import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ExaminerOrb from '../components/ExaminerOrb';
import Logo from '../components/Logo';
import { speakText, stopSpeaking } from '../lib/speech';

const STATUS_MESSAGES = [
  "Arranging the examiner's chair",
  'Shuffling questions',
  'Testing your mic',
];

const WELCOME_LINE =
  'Welcome to VivaReady. Take a deep breath. Your viva starts when you are ready.';

const LOADER_DURATION_MS = 3000;

export default function LoaderPage() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'speaking'>('loading');
  const cancelSpeechRef = useRef<(() => void) | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min(100, Math.round((elapsed / LOADER_DURATION_MS) * 100));
      setProgress(pct);
      if (elapsed < LOADER_DURATION_MS) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        setPhase('ready');
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      cancelSpeechRef.current?.();
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
      stopSpeaking();
    };
  }, []);

  const currentStatusIndex =
    progress < 34 ? 0 : progress < 67 ? 1 : 2;

  const handleSkip = () => {
    cancelSpeechRef.current?.();
    if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
    stopSpeaking();
    navigate('/home', { replace: true });
  };

  const handleEnterRoom = () => {
    setPhase('speaking');
    cancelSpeechRef.current = speakText(WELCOME_LINE, {
      rate: 0.96,
      onEnd: () => {
        redirectTimerRef.current = window.setTimeout(() => {
          navigate('/home', { replace: true });
        }, 350);
      },
    });
  };

  return (
    <main className="vr-loader" aria-label="Preparing your viva room">
      <div className="vr-loader-top">
        <Logo tone="light" />
        <button type="button" className="vr-link-quiet" onClick={handleSkip}>
          Skip
        </button>
      </div>

      <section className="vr-loader-center">
        <div className="vr-loader-orb-box">
          <ExaminerOrb
            state={phase === 'speaking' ? 'speaking' : 'idle'}
            showQuestionMarks
            label="VivaReady examiner orb warming up"
          />
        </div>

        {phase === 'loading' && (
          <div className="vr-loader-progress-wrap" aria-live="polite">
            <div
              className="vr-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Preparing examiner room"
            >
              <div
                className="vr-progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="vr-loader-status-row">
              <span>{STATUS_MESSAGES[currentStatusIndex]}</span>
              <span className="tabular-nums font-medium">{progress}%</span>
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <div className="flex flex-col items-center gap-5">
            <p className="vr-loader-caption m-0">
              Your calm practice room is ready.
            </p>
            <button
              type="button"
              className="vr-btn vr-btn-amber"
              onClick={handleEnterRoom}
            >
              Enter the viva room
            </button>
          </div>
        )}

        {phase === 'speaking' && (
          <div className="flex flex-col items-center gap-4" aria-live="polite">
            <p className="vr-loader-caption m-0">{WELCOME_LINE}</p>
            <button
              type="button"
              className="vr-btn vr-btn-outline-light vr-btn-sm"
              onClick={handleSkip}
            >
              Continue to home
            </button>
          </div>
        )}
      </section>

      <p className="vr-loader-footer m-0">
        Turn sound on for the spoken welcome, or select Skip anytime.
      </p>
    </main>
  );
}
