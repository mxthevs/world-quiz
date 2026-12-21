import type { ReactElement } from 'react';
import type { QuizMode } from '@/domain/config';

/** Decorative icon of a quiz mode (hidden from assistive technology). */
const ICONS: Record<QuizMode, ReactElement> = {
  flag: (
    <svg viewBox="0 0 48 36" className="h-9 w-12" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="46"
        height="34"
        rx="3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect x="1" y="1" width="15.3" height="34" fill="currentColor" opacity=".9" />
      <rect x="31.7" y="1" width="15.3" height="34" fill="currentColor" opacity=".35" />
    </svg>
  ),
  silhouette: (
    <svg viewBox="0 0 48 36" className="h-9 w-12" aria-hidden="true">
      <path
        fill="currentColor"
        d="M9 6l7-3 6 3 7-1 5 4 6 1 2 6-4 4 1 6-5 5-7-1-4 4-6-2-2-5-6-2-3-6 2-5z"
      />
    </svg>
  ),
  capital: (
    <svg
      viewBox="0 0 48 36"
      className="h-9 w-12"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <path d="M24 33s-10-9.5-10-17a10 10 0 0 1 20 0c0 7.5-10 17-10 17z" />
      <path
        d="M24 10.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  ),
};

export function ModeIcon({ mode }: { mode: QuizMode }) {
  return ICONS[mode];
}
