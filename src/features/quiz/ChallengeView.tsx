import type { Challenge } from '@/domain/challenge';
import { formatDuration, type Messages } from '@/i18n';
import { ModeIcon } from '../shared/ModeIcon';
import { describeConfig } from '../shared/describe';

interface Props {
  m: Messages;
  challenge: Challenge;
  ready: boolean;
  onStart: () => void;
  /** Leaves the challenge for the free play setup. */
  onLeave: () => void;
}

/** What a friend challenge link opens: the game, the result to beat and a button to accept. */
export function ChallengeView({ m, challenge, ready, onStart, onLeave }: Props) {
  const { config, order, target } = challenge;
  return (
    <div className="grid gap-8 pt-6 sm:pt-10">
      <h1 className="max-w-[18ch] font-display text-4xl leading-[1.05] font-extrabold sm:text-6xl">
        {m.challenge.title}
      </h1>
      <div className="flex flex-wrap items-center gap-x-10 gap-y-6 rounded-2xl border border-line p-4 sm:p-5">
        <div className="flex items-center gap-4">
          <span className="text-ocean">
            <ModeIcon mode={config.mode} />
          </span>
          <div>
            <p className="font-display text-xl font-bold">{m.modes[config.mode].name}</p>
            <p className="text-sm text-muted">{describeConfig(m, config)}</p>
            <p className="text-sm text-muted">{m.setup.questions(order.length)}</p>
          </div>
        </div>
        <p>
          <span className="block text-sm text-muted">{m.challenge.target}</span>
          <span className="tabular text-3xl font-extrabold">
            {target.correct}/{order.length}, {formatDuration(target.totalMs)}
          </span>
        </p>
      </div>
      <p className="max-w-prose">{m.challenge.rules}</p>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <button
          type="button"
          disabled={!ready}
          onClick={onStart}
          className="btn-primary px-8 py-3.5 text-xl"
        >
          {ready ? m.challenge.accept : m.game.loading}
        </button>
        <button type="button" onClick={onLeave} className="btn-secondary px-5 py-3">
          {m.daily.freePlay}
        </button>
        <p className="text-sm text-muted sm:ml-auto">{m.setup.keyboardHint}</p>
      </div>
    </div>
  );
}
