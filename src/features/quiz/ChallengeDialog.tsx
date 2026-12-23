import { useId, useRef } from 'react';
import type { Messages } from '@/i18n';
import { Dialog, type DialogAction } from '../shared/dialog/Dialog';
import { ShareNotice, canShare, copy, share, useShare } from '../shared/share';

interface Props {
  m: Messages;
  /** The text that goes with the link. */
  message: string;
  url: string;
  onClose: () => void;
}

/** Sends a friend challenge: only the link, or the message with the link. */
export function ChallengeDialog({ m, message, url, onClose }: Props) {
  const linkRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const { notice, run } = useShare();
  // Rendered only after a click, never on the server.
  const native = canShare();
  const text = `${message}\n${url}`;
  const c = m.challenge;
  const messageNotices = { copied: c.copied, failed: c.copyFailed };

  const copyLink = async () => {
    const outcome = await run(copy(url), { copied: c.linkCopied, failed: c.copyFailed });
    // Leaves the link ready for a manual copy.
    if (outcome === 'failed') linkRef.current?.focus();
  };

  const copyMessage: DialogAction = {
    label: c.copyMessage,
    appearance: native ? 'secondary' : 'primary',
    initialFocus: !native,
    keepOpen: true,
    onClick: () => void run(copy(text), messageNotices),
  };
  const shareMessage: DialogAction = {
    label: c.share,
    initialFocus: true,
    keepOpen: true,
    onClick: () => void run(share(text), messageNotices),
  };

  return (
    <Dialog
      title={c.dialogTitle}
      closeLabel={c.close}
      actions={native ? [shareMessage, copyMessage] : [copyMessage]}
      onClose={onClose}
    >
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
        <p className="rounded-lg bg-panel px-3 py-2.5 break-words whitespace-pre-line">{message}</p>
      </div>

      <ShareNotice notice={notice} />
    </Dialog>
  );
}
