import type { GameConfig } from '@/domain/config';
import type { Messages } from '@/i18n';

/** A configuration without its mode: "Countries, World, Quick". */
export function describeConfig(m: Messages, c: GameConfig): string {
  return [m.scopes[c.scope], m.regions[c.region], m.lengths[c.length]].join(', ');
}
