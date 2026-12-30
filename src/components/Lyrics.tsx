import { useEffect, useRef } from 'react';

export default function Lyrics({ text, at }: { text: string; at: number }) {
  const box = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = box.current;
    const word = el?.querySelector<HTMLElement>('.now');
    if (el && word) el.scrollTo({ top: word.offsetTop - el.clientHeight / 2, behavior: 'smooth' });
  }, [at]);
  return (
    <p dir="auto" className="lyrics" ref={box} aria-live="polite">
      {text.split(/\s+/).map((w, i) => <span key={i} className={i === at ? 'now' : i < at ? 'said' : ''}>{w} </span>)}
    </p>
  );
}
