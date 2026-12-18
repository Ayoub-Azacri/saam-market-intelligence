'use client';

export function StudioIcon({ name, size = 18 }: { name: 'chevronLeft' | 'chevronRight' | 'arrowUpRight' | 'sparkle' | 'compass' | 'pen' | 'grid'; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.85, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (name === 'chevronLeft') return <svg {...p}><path d="M15 18l-6-6 6-6" /></svg>;
  if (name === 'chevronRight') return <svg {...p}><path d="M9 18l6-6-6-6" /></svg>;
  if (name === 'arrowUpRight') return <svg {...p}><path d="M7 17L17 7M9 7h8v8" /></svg>;
  if (name === 'sparkle') return <svg {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" /></svg>;
  if (name === 'pen') return <svg {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>;
  if (name === 'grid') return <svg {...p}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>;
  return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1z" /></svg>;
}

export function FormatThumb({ format }: { format: string }) {
  if (format === 'LinkedIn post') {
    return (
      <svg className="studio-thumb" viewBox="0 0 64 42" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="60" height="38" rx="6" fill="#ffffff" stroke="#e2e2e8" strokeWidth="1.5" />
        <rect x="9" y="9" width="18" height="5" rx="2.5" fill="#6b3fd4" />
        <rect x="9" y="19" width="44" height="3" rx="1.5" fill="#e2e2e8" />
        <rect x="9" y="25" width="38" height="3" rx="1.5" fill="#e2e2e8" />
        <rect x="9" y="31" width="28" height="3" rx="1.5" fill="#e2e2e8" />
      </svg>
    );
  }
  if (format === 'LinkedIn post + image') {
    return (
      <svg className="studio-thumb" viewBox="0 0 64 42" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="60" height="38" rx="6" fill="#ffffff" stroke="#e2e2e8" strokeWidth="1.5" />
        <rect x="9" y="8" width="20" height="4" rx="2" fill="#6b3fd4" />
        <rect x="9" y="16" width="46" height="19" rx="4" fill="#efeafb" stroke="#6b3fd4" strokeWidth="1" />
        <path d="M14 31l8-7 6 5 5-4 8 6" stroke="#6b3fd4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="21" r="2" fill="#6b3fd4" />
      </svg>
    );
  }
  if (format === 'LinkedIn carousel') {
    return (
      <svg className="studio-thumb" viewBox="0 0 64 42" fill="none" aria-hidden="true">
        <rect x="5" y="7" width="18" height="28" rx="4" fill="#efeafb" stroke="#e2e2e8" strokeWidth="1.2" />
        <rect x="41" y="7" width="18" height="28" rx="4" fill="#efeafb" stroke="#e2e2e8" strokeWidth="1.2" />
        <rect x="19" y="3" width="26" height="36" rx="5" fill="#6b3fd4" />
        <rect x="24" y="24" width="14" height="3" rx="1.5" fill="#ffffff" />
        <rect x="24" y="30" width="9" height="2.5" rx="1.25" fill="#efeafb" />
      </svg>
    );
  }
  if (format === 'Blog article') {
    return (
      <svg className="studio-thumb" viewBox="0 0 64 42" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="60" height="38" rx="6" fill="#ffffff" stroke="#e2e2e8" strokeWidth="1.5" />
        <rect x="8" y="7" width="48" height="12" rx="3" fill="#efeafb" />
        <rect x="12" y="11" width="22" height="4" rx="2" fill="#6b3fd4" />
        <rect x="8" y="23" width="46" height="3" rx="1.5" fill="#e2e2e8" />
        <rect x="8" y="29" width="38" height="3" rx="1.5" fill="#e2e2e8" />
      </svg>
    );
  }
  if (format === 'Newsletter') {
    return (
      <svg className="studio-thumb" viewBox="0 0 64 42" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="60" height="38" rx="6" fill="#efeafb" stroke="#e2e2e8" strokeWidth="1.5" />
        <rect x="10" y="9" width="44" height="24" rx="4" fill="#ffffff" stroke="#6b3fd4" strokeWidth="1.3" />
        <path d="M12 12l20 12 20-12" stroke="#6b3fd4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="studio-thumb" viewBox="0 0 64 42" fill="none" aria-hidden="true">
      <rect x="15" y="2" width="30" height="38" rx="4" fill="#ffffff" stroke="#e2e2e8" strokeWidth="1.5" />
      <rect x="15" y="2" width="30" height="5" rx="2" fill="#6b3fd4" />
      <rect x="20" y="12" width="16" height="3.5" rx="1.5" fill="#18181b" />
      <rect x="20" y="19" width="20" height="2.5" rx="1.25" fill="#e2e2e8" />
      <rect x="20" y="24" width="18" height="2.5" rx="1.25" fill="#e2e2e8" />
      <rect x="35" y="27" width="20" height="10" rx="3" fill="#6b3fd4" />
      <text x="45" y="34.5" textAnchor="middle" fill="#ffffff" fontSize="7" fontWeight="700" fontFamily="system-ui, sans-serif">PDF</text>
    </svg>
  );
}
