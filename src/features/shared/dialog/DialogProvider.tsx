import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Dialog,
  type DialogAction,
  type DialogProps,
  type DialogVariant,
  VariantLabels,
} from './Dialog';

/** A button that answers the dialog with `value`. */
export interface DialogChoice<T> extends DialogAction {
  value: T;
}

interface Message {
  title: string;
  /** Text (shown as a paragraph) or any JSX. */
  content?: ReactNode;
  variant?: DialogVariant;
}

export interface OpenOptions<T>
  extends Message, Pick<DialogProps, 'closeLabel' | 'role' | 'closedBy'> {
  actions: readonly DialogChoice<T>[];
}

export interface ConfirmOptions extends Message {
  confirm: DialogAction;
  cancel: DialogAction;
}

export interface AlertOptions extends Message {
  actions: readonly [DialogAction, ...DialogAction[]];
}

export interface DialogApi {
  /**
   * Asks a question; resolves to true only when `confirm` was chosen. Unless an
   * action asks for it, the focus starts on `cancel` when `confirm` is a
   * `danger` one, so that a stray Enter loses nothing, and on `confirm` otherwise.
   */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Shows a message; resolves once it closes. */
  alert: (options: AlertOptions) => Promise<void>;
  /** Any other dialog: resolves to the chosen action's value, or undefined if dismissed. */
  open: <T>(options: OpenOptions<T>) => Promise<T | undefined>;
}

const DialogContext = createContext<DialogApi | null>(null);

/** Opens dialogs from any component of an island wrapped in a DialogProvider. */
export function useDialog(): DialogApi {
  const api = useContext(DialogContext);
  if (!api) throw new Error('useDialog needs a DialogProvider above it');
  return api;
}

interface Props {
  /** Localized name of each variant (`m.dialog.variants`). */
  variantLabels: Record<DialogVariant, string>;
  children: ReactNode;
}

/** Holds the dialogs opened with `useDialog`. Each island that needs them has its own. */
export function DialogProvider({ variantLabels, children }: Props) {
  const [dialogs, setDialogs] = useState<readonly (DialogProps & { id: number })[]>([]);
  const lastId = useRef(0);

  const open = useCallback(<T,>({ content, actions, ...frame }: OpenOptions<T>) => {
    return new Promise<T | undefined>((resolve) => {
      const id = ++lastId.current;
      let answer: T | undefined;
      const dialog = {
        ...frame,
        id,
        children: content,
        actions: actions.map(({ value, ...action }) => ({
          ...action,
          onClick: () => {
            if (!action.keepOpen) answer = value;
            action.onClick?.();
          },
        })),
        onClose: () => {
          setDialogs((all) => all.filter((d) => d.id !== id));
          resolve(answer);
        },
      };
      setDialogs((all) => [...all, dialog]);
    });
  }, []);

  const api = useMemo<DialogApi>(() => {
    // A message that needs an answer: an accidental click outside does not close it.
    const modal = { role: 'alertdialog', closedBy: 'closerequest' } as const;
    return {
      open,
      confirm: async ({ confirm, cancel, ...message }) => {
        const chosen = confirm.initialFocus || cancel.initialFocus;
        const safe = confirm.appearance === 'danger';
        const answer = await open({
          ...message,
          ...modal,
          actions: [
            { initialFocus: !chosen && !safe, ...confirm, value: true },
            { appearance: 'secondary', initialFocus: !chosen && safe, ...cancel, value: false },
          ],
        });
        return answer === true;
      },
      alert: async ({ actions, ...message }) => {
        const chosen = actions.some((a) => a.initialFocus);
        await open({
          ...message,
          ...modal,
          actions: actions.map((a, i) => ({
            initialFocus: !chosen && i === 0,
            ...a,
            value: undefined,
          })),
        });
      },
    };
  }, [open]);

  return (
    <VariantLabels value={variantLabels}>
      <DialogContext value={api}>
        {children}
        {dialogs.map(({ id, ...props }) => (
          <Dialog key={id} {...props} />
        ))}
      </DialogContext>
    </VariantLabels>
  );
}
