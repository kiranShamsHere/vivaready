type OrbState = 'idle' | 'speaking' | 'listening' | 'thinking';

interface ExaminerOrbProps {
  state?: OrbState;
  showQuestionMarks?: boolean;
  className?: string;
  label?: string;
}

export default function ExaminerOrb({
  state = 'idle',
  showQuestionMarks = false,
  className = '',
  label = 'VivaReady examiner orb',
}: ExaminerOrbProps) {
  const waveBars = [
    { x: 117, h: 20 },
    { x: 127, h: 34 },
    { x: 137, h: 46 },
    { x: 147, h: 56 },
    { x: 157, h: 44 },
    { x: 167, h: 32 },
    { x: 177, h: 18 },
  ];

  return (
    <div
      className={`vr-orb-wrap vr-orb-state-${state} ${className}`}
      role="img"
      aria-label={label}
    >
      <svg
        viewBox="0 0 300 300"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="vr-orb-svg"
      >
        <defs>
          <radialGradient id="vrOrbGlow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#B9A7FF" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#B9A7FF" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#1E1636" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="vrCoreGrad" cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#9CE0BF" />
            <stop offset="48%" stopColor="#3B8C68" />
            <stop offset="100%" stopColor="#0B221A" />
          </radialGradient>
          <linearGradient id="vrRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FF8A70" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#B9A7FF" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FF8A70" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {/* Soft halo */}
        <circle cx="150" cy="150" r="138" fill="url(#vrOrbGlow)" />

        {/* Outer rotating orbit ring */}
        <g className="vr-orb-ring-outer">
          <circle
            cx="150"
            cy="150"
            r="122"
            stroke="url(#vrRingGrad)"
            strokeWidth="1.5"
            strokeDasharray="10 14 28 12"
            strokeLinecap="round"
            opacity="0.85"
          />
          <circle cx="150" cy="28" r="5" fill="#FF8A70" />
          <circle cx="255" cy="212" r="3.5" fill="#B9A7FF" />
        </g>

        {/* Middle counter-rotating ring */}
        <g className="vr-orb-ring-mid">
          <circle
            cx="150"
            cy="150"
            r="102"
            stroke="#B9A7FF"
            strokeWidth="1.4"
            strokeDasharray="62 18 14 18"
            strokeLinecap="round"
            opacity="0.65"
          />
          <circle cx="62" cy="99" r="3" fill="#FAF7FF" opacity="0.85" />
        </g>

        {/* Inner breathing ring */}
        <circle
          className="vr-orb-ring-inner"
          cx="150"
          cy="150"
          r="84"
          stroke={state === 'listening' ? '#FF8A70' : '#FAF7FF'}
          strokeWidth="1.2"
          opacity={state === 'listening' ? '0.68' : '0.28'}
        />

        {/* Core examiner sphere */}
        <circle cx="150" cy="150" r="70" fill="url(#vrCoreGrad)" />
        <circle
          cx="150"
          cy="150"
          r="70"
          stroke="rgba(250, 247, 255, 0.25)"
          strokeWidth="1.2"
        />

        {/* Voice wave bars */}
        <g aria-hidden="true">
          {waveBars.map((bar) => (
            <rect
              key={bar.x}
              className="vr-wave-bar"
              x={bar.x}
              y={150 - bar.h / 2}
              width="6"
              height={bar.h}
              rx="3"
              fill={state === 'listening' ? '#FF8A70' : '#FAF7FF'}
            />
          ))}
        </g>

        {/* Floating question marks */}
        {showQuestionMarks && (
          <g
            fontFamily="Bricolage Grotesque, Georgia, serif"
            fontWeight="500"
            fill="#FF8A70"
            aria-hidden="true"
          >
            <text className="vr-float-q" x="34" y="80" fontSize="28">
              ?
            </text>
            <text
              className="vr-float-q vr-float-q-2"
              x="248"
              y="92"
              fontSize="24"
              fill="#B9A7FF"
            >
              ?
            </text>
            <text
              className="vr-float-q vr-float-q-3"
              x="44"
              y="240"
              fontSize="22"
              fill="#FAF7FF"
            >
              ?
            </text>
            <text
              className="vr-float-q vr-float-q-4"
              x="242"
              y="236"
              fontSize="26"
            >
              ?
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
