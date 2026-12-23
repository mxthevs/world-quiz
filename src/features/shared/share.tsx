// Sharing and copying, with the message that says how it went.

import { useCallback, useState } from 'react';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Whether the browser has a share sheet (Web Share API). Browser only. */
export const canShare = () => typeof navigator.share === 'function';

export async function copy(text: string): Promise<ShareOutcome> {
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** Opens the share sheet; copies the text where there is none or it does not open. */
export async function share(text: string): Promise<ShareOutcome> {
  if (canShare()) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  return copy(text);
}

/**
 * For one-click buttons: the share sheet on touch screens, where it is the usual
 * way to share, and a plain copy elsewhere.
 */
export const quickShare = (text: string) => {
  return matchMedia('(pointer: coarse)').matches ? share(text) : copy(text);
};

interface Notice {
  ok: boolean;
  text: string;
  /** Changes on every attempt, so repeating one is announced and animated again. */
  id: number;
}

/** Runs share actions and keeps the notice to show for the last one. */
export function useShare() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const run = useCallback(
    async (action: Promise<ShareOutcome>, messages: { copied: string; failed: string }) => {
      const outcome = await action;
      setNotice((last) => {
        // The share sheet gives its own feedback.
        if (outcome === 'shared' || outcome === 'cancelled') return null;
        return { ok: outcome === 'copied', text: messages[outcome], id: (last?.id ?? 0) + 1 };
      });
      return outcome;
    },
    [],
  );
  return { notice, run };
}

/** Live region for the notice; always rendered, so screen readers announce changes. */
export function ShareNotice({ notice }: { notice: Notice | null }) {
  return (
    <div className="min-h-6" role="status">
      {notice && (
        <p key={notice.id} className="enter flex items-start gap-2 font-bold">
          {notice.ok && <CheckIcon />}
          {notice.text}
        </p>
      )}
    </div>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true" data-check>
      <circle cx="12" cy="12" r="11" className="fill-ok" />
      <path
        d="m7 12.5 3.5 3.5L17 9"
        fill="none"
        className="stroke-paper"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
