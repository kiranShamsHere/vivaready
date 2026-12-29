interface LogoProps {
  tone?: 'dark' | 'light';
}

export default function Logo({ tone = 'dark' }: LogoProps) {
  const isLight = tone === 'light';
  const ring = isLight ? '#B9A7FF' : '#1E1636';
  const dot = '#FF8A70';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path d="M6 3h20a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H15l-8 6v-6H6a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z" fill={ring} />
        <path d="m9 14 5 5 9-10" stroke={dot} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span
        className={`font-display text-[1.2rem] font-semibold tracking-[-0.02em] ${
          isLight ? 'text-[#FAF7FF]' : 'text-[#1E1636]'
        }`}
      >
        VivaReady
      </span>
    </span>
  );
}
