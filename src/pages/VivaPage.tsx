import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Link } from 'react-router-dom';
import { getSpeechRecognitionCtor, getVoicePrefs, setVoicePrefs, speakText, stopSpeaking, SpeechRecognitionLike } from '../lib/speech';
import type { AnswerResponse, HistoryTurn, StartResponse, UploadedNoteFile, VivaReport } from '../lib/types';
import Avatar3D from '../components/Avatar3D';
import Lyrics from '../components/Lyrics';
import { Attempt, exportAttempt, loadAttempts, storeAttempts } from '../lib/history';
import MicCheck from '../components/MicCheck';
import ProgressChart from '../components/ProgressChart';
import { speakingStats } from '../lib/extras';
import { speakUrdu, stopUrdu } from '../lib/urduVoice';
import '../viva.css';

const STEPS = ['Your examiner', 'Speaking speed', 'Subject', 'Study material', 'Main topics', 'Timer', 'Questions', 'Question type', 'Style and language'];
const TYPES = ['Conceptual', 'Logical', 'Practical', 'Scenario based', 'Mixed'];

// browsers do not report voice gender, so go by the voice name
const FEMALE = /female|zira|hazel|susan|samantha|aria|jenny|heera|sonia|libby|natasha|karen|moira|tessa|neerja|google us english/i;
const MALE = /\bmale\b|david|mark|george|ravi|guy|ryan|daniel|alex|fred|rishi|prabhat|thomas|william|christopher|eric/i;
const fits = (name: string, who: string) => (who === 'Girl' ? FEMALE : MALE).test(name);

async function api<T>(payload: object): Promise<T> {
  const res = await fetch('/api/examiner', { signal: AbortSignal.timeout(45000), method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'The examiner is unavailable. Try again.');
  return data as T;
}

const readFile = (file: File) => new Promise<UploadedNoteFile>((ok, fail) => {
  const pdf = file.name.toLowerCase().endsWith('.pdf');
  const r = new FileReader();
  r.onerror = () => fail(new Error(`Could not read ${file.name}`));
  r.onload = () => ok({
    id: crypto.randomUUID(), name: file.name, sizeBytes: file.size,
    mimeType: pdf ? 'application/pdf' : 'text/plain',
    ...(pdf ? { base64Data: String(r.result).split(',')[1] } : { textContent: String(r.result) }),
  });
  if (pdf) r.readAsDataURL(file); else r.readAsText(file);
});

export default function VivaPage() {
  const [step, setStep] = useState(0);
  const [s, setS] = useState({ who: 'Girl', voice: getVoicePrefs().voice, rate: getVoicePrefs().rate, name: '', subject: '', topics: '', timer: 0, count: 5, type: 'Mixed', extra: '', style: 'Normal', language: 'English', mode: 'Practice' });
  const [files, setFiles] = useState<UploadedNoteFile[]>([]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [current, setCurrent] = useState<{ question: string; topic: string } | null>(null);
  const [history, setHistory] = useState<HistoryTurn[]>([]);
  const [report, setReport] = useState<VivaReport | null>(null);
  const [answer, setAnswer] = useState('');
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [talking, setTalking] = useState(false);
  const [listening, setListening] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [past, setPast] = useState<Attempt[]>(loadAttempts);
  const [showPast, setShowPast] = useState(false);
  const [layout, setLayout] = useState(() => { try { return localStorage.getItem('vr-layout') || 'split'; } catch { return 'split'; } });
  const pickLayout = (id: string) => {
    setLayout(id);
    try { localStorage.setItem('vr-layout', id); } catch { /* storage blocked */ }
  };
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');
  const [line, setLine] = useState({ text: '', at: -1 });
  const ticker = useRef(0);
  const [chosen, setChosen] = useState(false);
  const [auto, setAuto] = useState(false);
  const clock = useRef({ asked: 0, first: 0, mic: 0, micStart: 0 });
  const rec = useRef<SpeechRecognitionLike | null>(null);
  const inStage = Boolean(current) && !showSetup && !report;
  useLayoutEffect(() => {
    if (!inStage || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.stage > *', { y: 28, opacity: 0, scale: 0.97, duration: 0.6, stagger: 0.07, ease: 'back.out(1.5)', clearProps: 'all' });
    });
    return () => ctx.revert();
  }, [layout, inStage]);
  const set = (patch: Partial<typeof s>) => setS((old) => ({ ...old, ...patch }));

  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis?.getVoices().filter((v) => v.lang.startsWith('en')) ?? []);
    load();
    window.speechSynthesis?.addEventListener('voiceschanged', load);
    return () => { window.speechSynthesis?.removeEventListener('voiceschanged', load); stopSpeaking(); stopUrdu(); rec.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!current || !s.timer || busy || talking || showSetup || left <= 0) return;
    const t = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left, current, busy, talking, showSetup, s.timer]);

  const matching = voices.filter((v) => fits(v.name, s.who));
  useEffect(() => {
    if (matching.length && !matching.some((v) => v.voiceURI === s.voice)) set({ voice: matching[0].voiceURI });
  }, [s.who, voices, s.voice]);

  const say = (input: string) => {
    const text = input.trim();
    window.clearInterval(ticker.current);
    setLine({ text, at: -1 });
    if (s.language === 'Urdu') {
      stopSpeaking();
      const total = text.split(/\s+/).length;
      speakUrdu(text, s.who === 'Girl', s.rate, {
        start: () => setTalking(true),
        progress: (part) => setLine({ text, at: Math.floor(part * total) }),
        end: () => { setTalking(false); if (!clock.current.first) clock.current.asked = Date.now(); },
        fail: (reason) => setError(`Urdu voice failed: ${reason}`),
      });
      return;
    }
    let exact = false;
    speakText(text, {
      onStart: () => {
        setTalking(true);
        // some voices send no word events, so estimate until one arrives
        ticker.current = window.setInterval(() => { if (!exact) setLine((l) => ({ ...l, at: l.at + 1 })); }, 380 / s.rate);
      },
      onWord: (i) => { exact = true; setLine({ text, at: text.slice(0, i).split(/\s+/).filter(Boolean).length }); },
      onEnd: () => { window.clearInterval(ticker.current); setTalking(false); if (!clock.current.first) clock.current.asked = Date.now(); },
    });
  };
  const base = () => ({
    subject: s.subject, style: s.style, language: s.language, files,
    focus: `Question type: ${s.type}. Main topics: ${s.topics || 'any'}. Extra wishes: ${s.extra || 'none'}. Total questions: ${s.count}. If the student says they do not know or answers vaguely, make the next question a simpler follow up on the same point.`,
  });

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await task(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };

  const start = () => run(async () => {
    setVoicePrefs({ voice: s.voice, rate: s.rate });
    const data = await api<StartResponse>({ action: 'start', ...base() });
    setCurrent(data);
    setLeft(s.timer);
    say(`${data.greeting} ${data.question}`);
  });

  const finish = async (turns: HistoryTurn[]) => {
    stopSpeaking(); stopUrdu();
    const result = await api<VivaReport>({ action: 'report', ...base(), history: turns });
    const list = [{ id: crypto.randomUUID(), date: new Date().toLocaleString(), name: s.name, subject: s.subject, report: result, turns }, ...past];
    storeAttempts(list);
    setPast(list);
    setReport(result);
  };

  const submit = () => run(async () => {
    if (!current) return;
    rec.current?.abort();
    setHint('');
    const text = answer.trim() || 'I do not know.';
    const data = await api<AnswerResponse>({ action: 'answer', ...base(), history, currentQuestion: current.question, studentAnswer: text, questionNumber: history.length + 1 });
    const c = clock.current;
    const mic = c.mic + (listening ? Date.now() - c.micStart : 0);
    const stats = speakingStats(text, c.asked && c.first ? c.first - c.asked : 0, mic);
    clock.current = { asked: 0, first: 0, mic: 0, micStart: 0 };
    const turns = [...history, { stats, question: current.question, answer: text, topic: current.topic, score: data.score, right: data.right, missed: data.missed, tip: data.tip }];
    setHistory(turns);
    setAnswer('');
    if (turns.length >= s.count) return finish(turns);
    setCurrent({ question: data.nextQuestion, topic: data.topic });
    setLeft(s.timer);
    say(s.mode === 'Exam' ? data.nextQuestion : s.language === 'Urdu' ? `Aap ke das mein se ${data.score} number hain. ${data.tip} Agla sawal. ${data.nextQuestion}` : `${data.score} out of 10. ${data.tip} Next question. ${data.nextQuestion}`);
  });

  const getHint = () => run(async () => {
    const data = await api<{ hint: string }>({ action: 'hint', ...base(), history, currentQuestion: current?.question, questionNumber: history.length + 1 });
    setHint(data.hint);
  });

  const showModel = (index: number) => run(async () => {
    const data = await api<{ model: string }>({ action: 'model', ...base(), currentQuestion: past[0].turns[index].question });
    const turns = past[0].turns.map((t, i) => (i === index ? { ...t, model: data.model } : t));
    const list = [{ ...past[0], turns }, ...past.slice(1)];
    storeAttempts(list);
    setPast(list);
  });
  const [lessons, setLessons] = useState<Record<string, string>>({});
  const explain = (topic: string) => run(async () => {
    const data = await api<{ model: string }>({ action: 'lesson', ...base(), currentQuestion: topic });
    setLessons((old) => ({ ...old, [topic]: data.model }));
  });
  const practiceWeak = (subject: string, weak: string[]) => {
    stopSpeaking(); stopUrdu();
    set({ subject, topics: weak.join(', ').slice(0, 300) });
    setReport(null); setCurrent(null); setHistory([]); setAnswer(''); setHint(''); setShowPast(false);
    setChosen(true);
    setAuto(true);
  };
  useEffect(() => {
    if (!auto) return;
    setAuto(false);
    start();
  }, [auto]);

  const mic = () => {
    if (listening) return rec.current?.stop();
    const SR = getSpeechRecognitionCtor();
    if (!SR) return setError('Voice input needs Chrome. You can type your answer.');
    stopSpeaking(); stopUrdu();
    setTalking(false);
    const r = new SR();
    r.continuous = true;
    r.interimResults = false;
    r.lang = s.language === 'Urdu' ? 'ur-PK' : 'en-US';
    const before = answer.trim();
    // rebuild from the whole session so a phrase is never added twice
    r.onresult = (e) => {
      const spoken = Array.from(e.results).filter((x) => x.isFinal).map((x) => x[0].transcript.trim())
        .reduce((all, part) => (part.toLowerCase().startsWith(all.toLowerCase()) ? part : `${all} ${part}`), '');
      if (spoken && !clock.current.first) clock.current.first = Date.now();
      setAnswer(`${before} ${spoken}`.trim());
    };
    r.onerror = () => setError('Mic is blocked or unavailable. You can type instead.');
    clock.current.micStart = Date.now();
    r.onend = () => { clock.current.mic += Date.now() - clock.current.micStart; setListening(false); };
    rec.current = r;
    r.start();
    setListening(true);
  };

  const addFiles = (list: FileList | null) => run(async () => {
    const picked = [...(list ?? [])];
    if (picked.length + files.length > 20) throw new Error('You can add up to 20 files.');
    if (picked.some((f) => !/\.(pdf|txt)$/i.test(f.name))) throw new Error('Use PDF or TXT. Save slides or Word files as PDF first.');
    if ([...files.map((f) => f.sizeBytes), ...picked.map((f) => f.size)].reduce((a, b) => a + b, 0) > 3 * 1024 * 1024) throw new Error('Files must be under 3 MB in total.');
    const read = await Promise.all(picked.map(readFile));
    setFiles((old) => [...old, ...read]);
  });

  const chips = (items: (string | number)[], value: string | number, pick: (v: any) => void, label = (v: string | number) => String(v)) => (
    <div className="chips">{items.map((v) => <button key={v} aria-pressed={value === v} onClick={() => pick(v)}>{label(v)}</button>)}</div>
  );

  const openSetup = () => {
    stopSpeaking(); stopUrdu();
    rec.current?.abort();
    window.clearInterval(ticker.current);
    setTalking(false);
    setShowSetup(true);
  };
  const resume = () => {
    setVoicePrefs({ voice: s.voice, rate: s.rate });
    set({ count: Math.max(s.count, history.length + 1) });
    setLeft(s.timer);
    setError('');
    setShowSetup(false);
  };

  const panels = [
    <>{chips(['Girl', 'Boy'], s.who, (who) => set({ who }))}{!current && <Avatar3D who={s.who} talking={talking} />}
      <select value={s.voice} onChange={(e) => set({ voice: e.target.value })} aria-label="Voice">{!matching.length && <option value="">Default voice</option>}{matching.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}</select>{voices.length > 0 && !matching.length && <p>This device has no {s.who === 'Girl' ? 'female' : 'male'} English voice, so the default is used.</p>}</>,
    <><input type="range" min="0.5" max="1.5" step="0.1" value={s.rate} aria-label="Speed" onChange={(e) => set({ rate: Number(e.target.value) })} /><p>{s.rate}x</p>
      <button onClick={() => { setVoicePrefs({ voice: s.voice, rate: s.rate }); say('This is how fast I will ask your questions.'); }}>Test voice</button></>,
    <><input value={s.name} maxLength={60} placeholder="Your name (optional)" aria-label="Student name" onChange={(e) => set({ name: e.target.value })} />
      <input value={s.subject} maxLength={140} placeholder="Subject, e.g. Operating Systems" aria-label="Subject" onChange={(e) => set({ subject: e.target.value })} /></>,
    <><p>Optional. Up to 20 PDF or TXT files, 3 MB total.</p><input type="file" multiple accept=".pdf,.txt" aria-label="Files" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      <ul>{files.map((f) => <li key={f.id}>{f.name} <button onClick={() => setFiles(files.filter((x) => x.id !== f.id))}>Remove</button></li>)}</ul></>,
    <><textarea rows={3} maxLength={300} value={s.topics} placeholder="Deadlock, paging (or leave empty to skip)" aria-label="Topics" onChange={(e) => set({ topics: e.target.value })} /></>,
    chips([0, 30, 60, 120], s.timer, (timer) => set({ timer }), (v) => (v ? `${v}s per answer` : 'No timer')),
    chips([3, 5, 10, 15], s.count, (count) => set({ count })),
    <>{chips(TYPES, s.type, (type) => set({ type }))}<input value={s.extra} maxLength={150} placeholder="Anything else? e.g. ask for examples" aria-label="Anything else" onChange={(e) => set({ extra: e.target.value })} /></>,
    <>{chips(['Friendly', 'Normal', 'Strict'], s.style, (style) => set({ style }))}{chips(['English', 'Urdu'], s.language, (language) => set({ language }))}<MicCheck /></>,
  ];
  if (report) return (
    <main className="viva"><div className="card">
      <h1>{report.overallScore} out of 10</h1>
      <p>{report.summary}</p>
      {([['Strong', report.strongTopics], ['Weak', report.weakTopics], ['Revise', report.revisions]] as const).map(([name, list]) => (
        <section key={name}><h2>{name}</h2><ul>{list.map((x) => <li key={x}>{x}</li>)}</ul></section>
      ))}
      <h2>Explain it to me</h2>
      {report.weakTopics.map((topic) => (
        <div key={topic}>
          {lessons[topic] ? <p><b>{topic}:</b> {lessons[topic]}</p> : <button disabled={busy} onClick={() => explain(topic)}>Explain {topic}</button>}
        </div>
      ))}
      <h2>Your answers</h2>
      {past[0].turns.map((t, i) => (
        <details key={i}>
          <summary>Q{i + 1}: {t.score}/10. {t.question}</summary>
          <p><b>You said:</b> {t.answer}</p>
          <p><b>Right:</b> {t.right}</p>
          <p><b>Missed:</b> {t.missed}</p>
          <p><b>Tip:</b> {t.tip}</p>
          <p><b>Speaking:</b> {t.stats}</p>
          {t.model ? <p><b>Model answer:</b> {t.model}</p> : <button disabled={busy} onClick={() => showModel(i)}>Show model answer</button>}
        </details>
      ))}
      {error && <p role="alert">{error}</p>}
      <div className="chips">
        <button onClick={() => exportAttempt(past[0])}>Export with answers</button>
        <button onClick={() => practiceWeak(s.subject, report.weakTopics)}>Practise weak topics</button>
        <button className="go" onClick={() => location.reload()}>Try again</button>
      </div>
    </div></main>
  );

  if (showPast) return (
    <main className="viva"><div className="card">
      <h1>Past vivas</h1>
      <ProgressChart past={past} />
      {!past.length && <p>No saved vivas yet. Finish one and it appears here.</p>}
      {past.map((a) => (
        <details key={a.id}>
          <summary>{a.subject} · {a.report.overallScore}/10 · {a.name || 'Student'} · {a.date}</summary>
          <ol>{a.turns.map((t, i) => <li key={i}><b>{t.question}</b><br />{t.answer}</li>)}</ol>
          <div className="chips">
            <button onClick={() => exportAttempt(a)}>Export</button>
            <button onClick={() => practiceWeak(a.subject, a.report.weakTopics)}>Weak topics</button>
            <button onClick={() => { const list = past.filter((x) => x.id !== a.id); storeAttempts(list); setPast(list); }}>Delete</button>
          </div>
        </details>
      ))}
      <button className="go" onClick={() => setShowPast(false)}>Back to setup</button>
    </div></main>
  );

  if (current && showSetup) return (
    <main className="viva editor">
      <h1>Paused at question {history.length + 1}</h1>
      <p>Changes apply from the next question. Voice and speed apply right away.</p>
      {STEPS.map((title, i) => <section className="card" key={title}><h2>{title}</h2>{panels[i]}</section>)}
      {error && <p role="alert">{error}</p>}
      {!s.subject.trim() && <p role="status">Add a subject to resume.</p>}
      <button className="go resume" disabled={!s.subject.trim()} onClick={resume}>Resume viva</button>
    </main>
  );

  if (!chosen && !current) return (
    <main className="viva">
      <div className="chips top"><Link to="/home">← Home</Link><button onClick={() => setShowPast(true)}>Past vivas ({past.length})</button></div>
      <h1>What do you want to do?</h1>
      <div className="modes">
        {[['Practice', '🎯', 'Hints, repeat and feedback after every answer.'], ['Exam', '📝', 'Like the real viva. No hints, repeats or spoken scores.']].map(([mode, icon, text]) => (
          <button key={mode} onClick={() => { set({ mode }); setChosen(true); }}><b>{icon}</b><strong>{mode}</strong><span>{text}</span></button>
        ))}
      </div>
    </main>
  );

  if (current) return (
    <main className={`viva stage ${layout}`}>
      <header className="bar">
        <button onClick={openSetup}>☰ Setup</button>
        <div className="switch" role="group" aria-label="Layout">
          {[['call', 'Call'], ['split', 'Split'], ['orbit', 'Orbit']].map(([id, name]) => <button key={id} aria-pressed={layout === id} onClick={() => pickLayout(id)}>{name}</button>)}
        </div>
      </header>
      <p className="count">Question {history.length + 1} of {s.count}{s.timer ? ` · ${left}s left` : ''}</p>
      <div className="av" style={{ '--done': `${((history.length + 1) / s.count) * 100}%` } as React.CSSProperties}>
        <Avatar3D who={s.who} talking={talking} />
      </div>
      <div className="talk">
        <Lyrics text={line.text} at={line.at} />
        {hint && <p>💡 {hint}</p>}
        {s.timer > 0 && left === 0 && <p role="status">Time is up. Send what you have.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="reply">
        <div className={listening ? 'wave on' : 'wave'} aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 5) * 0.11}s` }} />)}</div>
        <textarea rows={2} value={answer} onChange={(e) => { if (!clock.current.first) clock.current.first = Date.now(); setAnswer(e.target.value); }} placeholder="Speak, or type here" aria-label="Your answer" />
      </div>
      <nav className="controls">
        {s.mode !== 'Exam' && <button data-tip="Repeat" aria-label="Repeat question" onClick={() => say(current.question)}><b>↻</b></button>}
        {s.mode !== 'Exam' && <button data-tip="Hint" aria-label="Get a hint" disabled={busy} onClick={getHint}><b>💡</b></button>}
        <button className="mic" data-tip={listening ? 'Stop' : 'Speak'} aria-label={listening ? 'Stop mic' : 'Speak'} aria-pressed={listening} onClick={mic}><b>{listening ? '■' : '🎤'}</b></button>
        <button className="go" data-tip="Send" aria-label="Send answer" aria-busy={busy} disabled={busy} onClick={submit}><b>➤</b></button>
        <button data-tip="End viva" aria-label="End viva" disabled={busy} onClick={() => run(() => finish(history))}><b>✕</b></button>
      </nav>
    </main>
  );

  const last = step === STEPS.length - 1;

  return (
    <main className="viva wizard">
      <div className="chips top"><Link to="/home">← Home</Link><button onClick={() => setChosen(false)}>{s.mode} mode ⇄</button></div>
      <div className="deck">
        <div className="card" key={step}>
          <span className="of">{step + 1} of {STEPS.length}</span>
          <h1>{STEPS[step]}</h1>
          {panels[step]}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
      <nav className="pager">
        <button className="arrow" aria-label="Previous" disabled={step === 0} onClick={() => setStep(step - 1)}>←</button>
        <div className="dots">
          {STEPS.map((title, i) => <button key={title} aria-label={title} title={title} aria-current={i === step} disabled={i > 2 && !s.subject.trim()} onClick={() => setStep(i)} />)}
        </div>
        {last
          ? <button className="arrow start" disabled={busy || !s.subject.trim()} onClick={start}>{busy ? 'Starting...' : 'Start viva'}</button>
          : <button className="arrow next" aria-label="Next" disabled={step === 2 && !s.subject.trim()} onClick={() => setStep(step + 1)}>→</button>}
      </nav>
    </main>
  );
}
