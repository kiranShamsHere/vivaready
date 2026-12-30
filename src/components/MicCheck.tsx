import { useState } from 'react';
import { getSpeechRecognitionCtor, speakText } from '../lib/speech';

export default function MicCheck() {
  const [status, setStatus] = useState('');

  const listen = () => {
    const SR = getSpeechRecognitionCtor();
    if (!SR) return setStatus('Voice input is not supported here. Use Chrome, or type your answers.');
    const r = new SR();
    r.lang = 'en-US';
    r.continuous = false;
    r.interimResults = false;
    let heard = false;
    r.onresult = (e) => { heard = true; setStatus(`Mic works. I heard: ${e.results[0][0].transcript}`); };
    r.onerror = () => { heard = true; setStatus('Mic is blocked or silent. Allow it in the address bar.'); };
    r.onend = () => { if (!heard) setStatus('I did not hear anything. Try again.'); };
    setStatus('Say something...');
    r.start();
  };

  return (
    <div className="checks">
      <button onClick={() => speakText('If you can hear me, your speaker works.')}>Test speaker</button>
      <button onClick={listen}>Test mic</button>
      {status && <p role="status">{status}</p>}
    </div>
  );
}
