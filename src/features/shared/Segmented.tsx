import { useId, type ReactNode } from 'react';

interface Option<T extends string> {
  value: T;
  label: ReactNode;
  hint?: string;
  disabled?: boolean;
}

interface Props<T extends string> {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  /** Wraps the options onto several lines on narrow screens. */
  wrap?: boolean;
}

/** Group of exclusive options (accessible radio group, arrow-key navigable). */
export function Segmented<T extends string>({ label, value, options, onChange, wrap }: Props<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm text-muted">{label}</legend>
      <div className={`flex gap-1.5 ${wrap ? 'flex-wrap' : ''}`}>
        {options.map((o) => (
          <label
            key={o.value}
            title={o.hint}
            className={[
              'relative cursor-pointer rounded-lg border px-3 py-2 text-sm transition-colors select-none',
              'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ocean',
              o.value === value
                ? 'border-ocean bg-ocean-soft font-bold text-ink'
                : 'border-line text-muted hover:border-muted hover:text-ink',
              o.disabled ? 'cursor-not-allowed opacity-40' : '',
              wrap ? '' : 'flex-1 text-center',
            ].join(' ')}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={o.value === value}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
