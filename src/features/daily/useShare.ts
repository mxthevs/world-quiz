import { useCallback, useState } from 'react';
import type { Messages } from '@/i18n';
import { share } from './share';

/**
 * Shares a text and keeps the message to show afterwards (null when there is none).
 * `copied` replaces the default message for a text copied to the clipboard.
 */
export function useShare(m: Messages): {
  message: string | null;
  shareIt: (text: string, copied?: string) => Promise<void>;
} {
  const [message, setMessage] = useState<string | null>(null);
  const shareIt = useCallback(
    async (text: string, copied = m.daily.copied) => {
      const outcome = await share(text);
      setMessage(outcome === 'copied' ? copied : outcome === 'failed' ? m.daily.shareFailed : null);
    },
    [m],
  );
  return { message, shareIt };
}
