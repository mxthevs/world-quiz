// Page of dialogs.spec.ts: every kind of dialog, including those that no
// screen of the site uses yet. Bundled by the test, never part of the site.

import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import en from '../../../src/i18n/messages/en';
import type { DialogVariant } from '../../../src/features/shared/dialog/Dialog';
import { DialogProvider, useDialog } from '../../../src/features/shared/dialog/DialogProvider';
import '../../../src/styles/global.css';

function Page() {
  const dialog = useDialog();
  const [log, setLog] = useState<string[]>([]);
  const add = (entry: unknown) => setLog((all) => [...all, String(entry)]);

  const ask = async (appearance: 'primary' | 'danger') => {
    add(
      await dialog.confirm({
        title: 'Continue?',
        content: 'Plain text.',
        confirm: { label: 'Yes', appearance, onClick: () => add('clicked') },
        cancel: { label: 'No' },
      }),
    );
  };
  const tell = async (variant: DialogVariant) => {
    await dialog.alert({
      title: `About ${variant}`,
      variant,
      content: (
        <ul>
          <li>
            Some <strong>JSX</strong>
          </li>
        </ul>
      ),
      actions: [
        { label: 'Got it' },
        { label: 'Log', appearance: 'secondary', keepOpen: true, onClick: () => add('logged') },
      ],
    });
    add('closed');
  };
  const choose = async () => {
    const size = await dialog.open<number>({
      title: 'Pick a size',
      closeLabel: 'Close',
      content: (
        <button type="button" className="btn-secondary p-3" onClick={() => void ask('primary')}>
          Ask on top
        </button>
      ),
      actions: [
        { label: 'Small', value: 1 },
        { label: 'Large', value: 2, appearance: 'secondary' },
      ],
    });
    add(size);
  };

  return (
    <main className="grid gap-4 p-4">
      <h1>Dialogs</h1>
      <button type="button" onClick={() => void ask('primary')}>
        Confirm
      </button>
      <button type="button" onClick={() => void ask('danger')}>
        Confirm danger
      </button>
      {(['info', 'warning', 'error', 'success'] as const).map((v) => (
        <button key={v} type="button" onClick={() => void tell(v)}>
          {`Alert ${v}`}
        </button>
      ))}
      <button type="button" onClick={() => void choose()}>
        Choose
      </button>
      <output>{log.join(' ')}</output>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <DialogProvider variantLabels={en.dialog.variants}>
    <Page />
  </DialogProvider>,
);
