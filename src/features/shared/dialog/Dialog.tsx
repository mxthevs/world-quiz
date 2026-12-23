import { type ReactNode, createContext, useContext, useEffect, useId, useRef } from 'react';

/** What a dialog is about: sets its icon, its color and the word read before the title. */
export type DialogVariant = 'info' | 'warning' | 'error' | 'success';

export interface DialogAction {
  label: string;
  /** `danger` is for actions that lose something. Default: `primary`. */
  appearance?: 'primary' | 'secondary' | 'danger';
  onClick?: () => void;
  /** Runs `onClick` without closing the dialog, e.g. to copy something. */
  keepOpen?: boolean;
  /** Gets the focus when the dialog opens. Without one, the first control does. */
  initialFocus?: boolean;
}

export interface DialogProps {
  title: string;
  /** Text (shown as a paragraph) or any JSX. */
  children?: ReactNode;
  variant?: DialogVariant;
  /** Buttons, in order. Each one closes the dialog unless it says `keepOpen`. */
  actions?: readonly DialogAction[];
  /** Shows a close button in the corner, with this accessible name. */
  closeLabel?: string;
  /** `alertdialog` is for a message that needs an answer: its content is read on opening. */
  role?: 'dialog' | 'alertdialog';
  /** Escape always closes; `any` adds a click outside, where the browser supports it. */
  closedBy?: 'any' | 'closerequest';
  /** After the dialog closes, however it did. */
  onClose: () => void;
}

/** Localized words for the variants, for screen readers. Set by DialogProvider. */
export const VariantLabels = createContext<Record<DialogVariant, string> | null>(null);

const BUTTONS = { primary: 'btn-primary', secondary: 'btn-secondary', danger: 'btn-danger' };

/** For shortcuts on the whole window, which must do nothing behind a dialog. */
export const isDialogOpen = () => document.querySelector('dialog[open]') !== null;

/**
 * The frame of every dialog. It opens when mounted, and unmounting it is up to
 * `onClose`. The native modal <dialog> does the hard parts: it makes the page
 * behind inert, closes on Escape and gives the focus back to where it was.
 *
 * For a question or a message, use `useDialog` instead (DialogProvider.tsx).
 */
export function Dialog({
  title,
  children,
  variant,
  actions = [],
  closeLabel,
  role = 'dialog',
  closedBy = 'any',
  onClose,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const focusRef = useRef<HTMLButtonElement>(null);
  const variantLabels = useContext(VariantLabels);
  const id = useId();
  const isText = typeof children === 'string';
  const close = () => ref.current?.close();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    focusRef.current?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      // On a <dialog>, its implicit role needs no attribute.
      role={role === 'alertdialog' ? role : undefined}
      closedby={closedBy}
      onClose={onClose}
      aria-labelledby={`${id}-title`}
      // Long content with controls is not read at once: only text, or what needs an answer.
      aria-describedby={
        children && (isText || role === 'alertdialog') ? `${id}-content` : undefined
      }
      className="enter m-auto w-[min(32rem,calc(100vw-2rem))] overscroll-contain rounded-2xl border border-line bg-paper text-ink backdrop:bg-black/60"
    >
      <div className="grid grid-cols-1 gap-5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          {variant && <VariantIcon variant={variant} />}
          <h2 id={`${id}-title`} className="min-w-0 flex-1 text-2xl font-extrabold break-words">
            {variant && variantLabels && (
              <span className="sr-only">{`${variantLabels[variant]}: `}</span>
            )}
            {title}
          </h2>
          {closeLabel && (
            <button
              type="button"
              onClick={close}
              aria-label={closeLabel}
              className="btn-ghost -mt-1 -mr-2 grid size-10 shrink-0 place-items-center"
            >
              <Icon className="size-5">
                <path d="M6 6l12 12M18 6L6 18" />
              </Icon>
            </button>
          )}
        </div>
        {children && (
          <div id={`${id}-content`} className="grid grid-cols-1 gap-5">
            {isText ? <p className="text-muted">{children}</p> : children}
          </div>
        )}
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {actions.map((a) => (
              <button
                key={a.label}
                ref={a.initialFocus ? focusRef : undefined}
                type="button"
                onClick={() => {
                  a.onClick?.();
                  if (!a.keepOpen) close();
                }}
                className={`${BUTTONS[a.appearance ?? 'primary']} px-5 py-3`}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}

function Icon({ className, children }: { className: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** Each variant has its own shape too, so it never depends on the color alone. */
const VARIANTS: Record<DialogVariant, { color: string; shape: ReactNode }> = {
  info: {
    color: 'text-ocean',
    shape: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 11.5V17M12 7.5v.01" />
      </>
    ),
  },
  warning: {
    color: 'text-skip',
    shape: <path d="M12 3 1.5 21h21zM12 10v5M12 18v.01" />,
  },
  error: {
    color: 'text-danger',
    shape: <path d="M8 2h8l6 6v8l-6 6H8l-6-6V8zM9 9l6 6M15 9l-6 6" />,
  },
  success: {
    color: 'text-ok',
    shape: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="m7.5 12.5 3 3 6-6.5" />
      </>
    ),
  },
};

function VariantIcon({ variant }: { variant: DialogVariant }) {
  const { color, shape } = VARIANTS[variant];
  return <Icon className={`size-8 shrink-0 ${color}`}>{shape}</Icon>;
}
