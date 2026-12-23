import { useEffect, useId, useRef } from 'react';
import type { Messages } from '@/i18n';
import { ShareNotice, canShare, copy, share, useShare } from '../shared/share';

interface Props {
  m: Messages;
  /** The text that goes with the link. */
  message: string;
  url: string;
  onClose: () => void;
}

/**
 * Sends a friend challenge: only the link, or the message with the link. Opens
 * when mounted; the native dialog keeps the focus inside, closes on Escape and
 * gives the focus back to the button that opened it.
 */
export function ChallengeDialog({ m, message, url, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const { notice, run } = useShare();
  // Rendered only after a click, never on the server.
  const native = canShare();
  const text = `${message}\n${url}`;
  const c = m.challenge;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    mainRef.current?.focus();
  }, []);

  const copyLink = async () => {
    const outcome = await run(copy(url), { copied: c.linkCopied, failed: c.copyFailed });
    // Leaves the link ready for a manual copy.
    if (outcome === 'failed') linkRef.current?.focus();
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onClose={onClose}
      aria-labelledby={`${id}-title`}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] overscroll-contain rounded-2xl border border-line bg-paper text-ink backdrop:bg-black/60"
    >
      <div className="grid grid-cols-1 gap-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id={`${id}-title`} className="text-2xl font-extrabold">
            {c.dialogTitle}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={c.close}
            className="btn-ghost -mt-1 -mr-2 grid size-10 shrink-0 place-items-center"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <p className="text-muted">{c.dialogIntro}</p>

        <div className="grid grid-cols-1 gap-2">
          <label htmlFor={`${id}-link`} className="text-sm text-muted">
            {c.link}
          </label>
          <div className="flex gap-2">
            <input
              ref={linkRef}
              id={`${id}-link`}
              type="text"
              readOnly
              value={url}
              onFocus={(e) => e.currentTarget.select()}
              className="field min-w-0 flex-1 px-3 py-2.5 text-ellipsis"
            />
            <button
              type="button"
              onClick={() => void copyLink()}
              className="btn-secondary shrink-0 px-4 py-2"
            >
              {c.copyLink}
            </button>
          </div>
        </div>

        <div className="grid gap-2">
          <p className="text-sm text-muted">{c.message}</p>
          <p className="rounded-lg bg-panel px-3 py-2.5 break-words whitespace-pre-line">
            {message}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {native && (
            <button
              ref={mainRef}
              type="button"
              onClick={() => void run(share(text), { copied: c.copied, failed: c.copyFailed })}
              className="btn-primary px-5 py-3"
            >
              {c.share}
            </button>
          )}
          <button
            ref={native ? undefined : mainRef}
            type="button"
            onClick={() => void run(copy(text), { copied: c.copied, failed: c.copyFailed })}
            className={`${native ? 'btn-secondary' : 'btn-primary'} px-5 py-3`}
          >
            {c.copyMessage}
          </button>
        </div>
        <ShareNotice notice={notice} />
      </div>
    </dialog>
  );
}
