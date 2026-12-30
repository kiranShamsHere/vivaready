import type { Attempt } from '../lib/history';

export default function ProgressChart({ past }: { past: Attempt[] }) {
  const groups = new Map<string, number[]>();
  [...past].reverse().forEach((a) => {
    const key = a.subject.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), a.report.overallScore]);
  });
  return (
    <>
      {[...groups].map(([subject, scores]) => {
        const points = scores.map((v, i) => [scores.length === 1 ? 150 : 10 + (i * 280) / (scores.length - 1), 70 - v * 6]);
        return (
          <figure key={subject} style={{ margin: 0 }}>
            <figcaption>{subject}: latest {scores[scores.length - 1]}/10</figcaption>
            <svg viewBox="0 0 300 80" role="img" aria-label={`Scores: ${scores.join(', ')}`}>
              <polyline points={points.join(' ')} fill="none" stroke="#7c5cff" strokeWidth="3" />
              {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#ff8a70" />)}
            </svg>
          </figure>
        );
      })}
    </>
  );
}
