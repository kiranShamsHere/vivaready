export function VivaScene() {
  return (
    <svg className="art" viewBox="0 0 420 340" role="img" aria-label="A student answering an examiner">
      <circle className="art-sun" cx="320" cy="90" r="64" fill="#FFD166" />
      <path d="M20 300Q110 230 210 285T400 270V340H20Z" fill="#B9A7FF" opacity=".45" />
      <g className="art-float">
        <rect x="190" y="30" width="170" height="78" rx="22" fill="#fff" stroke="#1E1636" strokeWidth="3" />
        <path d="M300 106l18 28 6-30Z" fill="#fff" stroke="#1E1636" strokeWidth="3" />
        <text x="275" y="64" textAnchor="middle" fontSize="15" fill="#1E1636">What is a</text>
        <text x="275" y="88" textAnchor="middle" fontSize="19" fontWeight="700" fill="#7C5CFF">deadlock?</text>
      </g>
      <g stroke="#1E1636" strokeWidth="3" strokeLinejoin="round">
        <path d="M70 285c0-70 25-100 65-100s65 30 65 100Z" fill="#FF8A70" />
        <circle cx="135" cy="145" r="42" fill="#F2C9A5" />
        <path d="M91 150c-8-70 96-74 88-4-30-4-52-18-60-32-4 18-14 30-28 36Z" fill="#1E1636" />
        <path d="M122 152v.1M153 152v.1" strokeLinecap="round" strokeWidth="7" />
        <ellipse className="art-mouth" cx="138" cy="170" rx="9" ry="6" fill="#1E1636" />
        <path d="M30 285h360" strokeLinecap="round" />
        <path d="M215 285l18-58h82l-18 58Z" fill="#7C5CFF" />
      </g>
      {[0, 1, 2].map((i) => (
        <path key={i} className="art-ring" style={{ animationDelay: `${i * 0.4}s` }} d={`M${195 + i * 14} ${150 - i * 8}q14 20 0 ${40 + i * 16}`} fill="none" stroke="#7C5CFF" strokeWidth="4" strokeLinecap="round" />
      ))}
    </svg>
  );
}

const ICONS = [
  'M18 8h22l12 12v36H18ZM40 8v12h12M26 34h18M26 44h18',
  'M32 8a9 9 0 0 1 9 9v13a9 9 0 0 1-18 0V17a9 9 0 0 1 9-9ZM16 28a16 16 0 0 0 32 0M32 45v11M22 56h20',
  'M8 56h48M14 56V36h8v20M28 56V24h8v32M42 56V10h8v46',
];

export function StepArt({ index }: { index: number }) {
  return (
    <svg className="step-art" viewBox="0 0 64 64" aria-hidden="true">
      <path d={ICONS[index % 3]} pathLength="1" />
    </svg>
  );
}
