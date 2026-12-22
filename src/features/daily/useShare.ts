import { useCallback, useState } from 'react';
import type { Messages } from '@/i18n';
import { share } from './share';

/** Shares a text and keeps the message to show afterwards (null when there is none). */
export function useShare(m: Messages): {
  message: string | null;
  shareIt: (text: string) => Promise<void>;
} {
  const [message, setMessage] = useState<string | null>(null);
  const shareIt = useCallback(
    async (text: string) => {
      const outcome = await share(text);
      setMessage(
        outcome === 'copied' ? m.daily.copied : outcome === 'failed' ? m.daily.shareFailed : null,
      );
    },
    [m],
  );
  return { message, shareIt };
}
