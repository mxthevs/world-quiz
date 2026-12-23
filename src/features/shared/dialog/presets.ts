import type { ConfirmOptions } from './DialogProvider';

interface ConfirmText {
  title: string;
  content: string;
  confirm: string;
  cancel: string;
}

/** Confirmation of an action that loses something (quit, delete), from its strings. */
export const confirmLoss = (text: ConfirmText): ConfirmOptions => ({
  variant: 'warning',
  title: text.title,
  content: text.content,
  confirm: { label: text.confirm, appearance: 'danger' },
  cancel: { label: text.cancel },
});
