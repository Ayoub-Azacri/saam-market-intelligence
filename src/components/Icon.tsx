import type { ReactNode } from 'react';

/** Jeu d'icônes volontairement court : seulement ce qui porte du sens (action, alerte, état). */
const symbols = {
  check: <path d="m5 12.5 4.2 4.2L19 7" />,
  arrow: <path d="M5 12h14m-5.5-5.5L19 12l-5.5 5.5" />,
  external: <path d="M14 5h5v5m0-5-8 8m-3-6H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-2" />,
  download: <path d="M12 4v11m-4-4 4 4 4-4M5 19h14" />,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" /></>,
  warning: <><path d="M10.3 4.6 3 18a1.6 1.6 0 0 0 1.4 2.4h15.2A1.6 1.6 0 0 0 21 18L13.7 4.6a1.9 1.9 0 0 0-3.4 0Z" /><path d="M12 9.5v4m0 3h.01" /></>,
  error: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5m0 3h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  pen: <><path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z" /><path d="M13 20h7" /></>,
  arrowLeft: <path d="M19 12H5m5.5 5.5L5 12l5.5-5.5" />,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" /></>,
  users: <><path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 4.1a4 4 0 0 1 0 7.8" /><circle cx="9" cy="8" r="4" /></>,
  building: <><path d="M4 21h16m-2 0V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16m4 0v-4h4v4M9 7h.01M15 7h.01M9 12h.01M15 12h.01" /></>,
  layers: <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" />,
  document: <><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Zm0 0v7h7M8 14h8m-8 3h5" /></>,
  upload: <><path d="M12 16V4m-4 4 4-4 4 4m-12 7v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></>,
  chat: <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2 1.2-4.7A7.5 7.5 0 0 1 10.5 4h2a7.5 7.5 0 0 1 7.5 7.5ZM8 11h8m-8 3h5" />,
  bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z" />,
  heart: <path d="M20.8 8.4c0 5.1-8.8 10.6-8.8 10.6S3.2 13.5 3.2 8.4A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.8 2.4Z" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  eye: <><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
  shield: <><path d="M12 21s7-3.5 7-9V6l-7-3-7 3v6c0 5.5 7 9 7 9Z" /><path d="m9 12 2 2 4-4" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof symbols;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ flex: '0 0 auto' }}>{symbols[name]}</svg>;
}
