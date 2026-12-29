interface LogoProps {
  tone?: 'dark' | 'light';
}

export default function Logo({ tone = 'dark' }: LogoProps) {
  const isLight = tone === 'light';
  const primary = isLight ? '#F4F7F2' : '#0F2E24';
  const ring = isLight ? '#7FCFA8' : '#0F2E24';
  const dot = '#F2B84B';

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
        <circle cx="16" cy="16" r="13.5" stroke={ring} strokeWidth="2" />
        <rect x="11" y="13" width="2.4" height="6" rx="1.2" fill={primary} />
        <rect x="14.8" y="9.5" width="2.4" height="13" rx="1.2" fill={primary} />
        <rect x="18.6" y="12" width="2.4" height="8" rx="1.2" fill={primary} />
        <circle cx="25.5" cy="7.5" r="2.8" fill={dot} />
      </svg>
      <span
        className={`font-display text-[1.2rem] font-semibold tracking-[-0.02em] ${
          isLight ? 'text-[#F4F7F2]' : 'text-[#0F2E24]'
        }`}
      >
        VivaReady
      </span>
    </span>
  );
}
