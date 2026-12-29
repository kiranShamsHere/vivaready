import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getVoicePrefs, setVoicePrefs, speakText } from '../lib/speech';

export default function VoiceDock() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [talking, setTalking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [prefs, setPrefs] = useState(getVoicePrefs);

  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const load = () => setVoices(synth.getVoices().filter((v) => v.lang.startsWith('en')));
    load();
    synth.addEventListener('voiceschanged', load);
    const timer = window.setInterval(() => setTalking(synth.speaking), 200);
    return () => {
      synth.removeEventListener('voiceschanged', load);
      window.clearInterval(timer);
    };
  }, []);

  const update = (next: typeof prefs) => {
    setPrefs(next);
    setVoicePrefs(next);
  };

  if (pathname === '/') return null;

  return (
    <div className="dock">
      {open && (
        <div className="dock-panel">
          <label>
            Examiner voice
            <select value={prefs.voice} onChange={(e) => update({ ...prefs, voice: e.target.value })}>
              <option value="">Default</option>
              {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
            </select>
          </label>
          <div className="dock-speeds" role="group" aria-label="Speaking speed">
            {([['Slow', 0.75], ['Normal', 1], ['Fast', 1.3]] as const).map(([name, rate]) => (
              <button key={name} aria-pressed={prefs.rate === rate} onClick={() => update({ ...prefs, rate })}>{name}</button>
            ))}
          </div>
          <button onClick={() => speakText('Hello. Can you explain what a deadlock is?')}>Test voice</button>
        </div>
      )}
      <button className={talking ? 'dock-toggle talking' : 'dock-toggle'} aria-expanded={open} aria-label="Voice settings" onClick={() => setOpen(!open)}>
        {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 0.12}s` }} />)}
      </button>
    </div>
  );
}
