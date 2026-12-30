import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Avatar3D from '../components/Avatar3D';
import Lyrics from '../components/Lyrics';
import { speakText, stopSpeaking } from '../lib/speech';
import '../viva.css';

const WELCOME = 'Welcome to VivaReady. Take a deep breath. Your viva starts when you are ready.';
const TIPS = ["Arranging the examiner's chair", 'Shuffling questions', 'Testing your mic'];

export default function LoaderPage() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(0);
  const [talking, setTalking] = useState(false);
  const [started, setStarted] = useState(false);
  const [at, setAt] = useState(-1);
  const ready = progress >= 100;

  useEffect(() => {
    const timer = window.setInterval(() => setProgress((p) => Math.min(100, p + 2)), 60);
    return () => { window.clearInterval(timer); stopSpeaking(); };
  }, []);

  useEffect(() => {
    if (!talking) return;
    const timer = window.setInterval(() => setAt((a) => a + 1), 360);
    return () => window.clearInterval(timer);
  }, [talking]);

  const enter = () => {
    setStarted(true);
    speakText(WELCOME, {
      onStart: () => setTalking(true),
      onWord: (i) => setAt(WELCOME.slice(0, i).split(/\s+/).filter(Boolean).length),
      onEnd: () => { setTalking(false); window.setTimeout(() => navigate('/home'), 600); },
    });
  };

  return (
    <main className="loader">
      <div className={talking ? 'bloom on' : 'bloom'}>
        <i /><i /><i />
        <Avatar3D who="Girl" talking={talking} asleep={!ready} />
      </div>
      <h1>Viva<span>Ready</span></h1>
      {started ? <Lyrics text={WELCOME} at={at} /> : <p role="status">{ready ? 'Your examiner is awake' : TIPS[Math.min(2, Math.floor(progress / 34))]}</p>}
      {!ready && <progress value={progress} max={100} aria-label="Loading" />}
      {ready && !started && <button onClick={enter}>Enter the viva room</button>}
      <Link to="/home" onClick={stopSpeaking}>Skip</Link>
    </main>
  );
}
