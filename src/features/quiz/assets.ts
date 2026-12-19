// Question asset preloading, so each flag or silhouette appears in the same
// frame in which the question changes.
//
// - Flags: the <img> is created here, decoded (img.decode()) and kept.
//   The question shows that same element, already ready to paint.
// - Silhouettes: the SVG (text) is fetched here and inserted inline. There is
//   no new request or image decoding at display time. (The CSS mask used
//   before made a second CORS-mode request that did not reuse the preload.)

import { flagUrl, silhouetteUrl } from '@/data/dataset';
import type { EntityId } from '@/data/types';
import type { QuizMode } from '@/domain/config';

/** How many questions ahead are kept ready. */
export const LOOKAHEAD = 6;

const flags = new Map<EntityId, Promise<HTMLImageElement>>();
const readyFlags = new Map<EntityId, HTMLImageElement>();
const silhouettes = new Map<EntityId, Promise<string>>();
const readySilhouettes = new Map<EntityId, string>();

function loadFlag(id: EntityId): Promise<HTMLImageElement> {
  let p = flags.get(id);
  if (!p) {
    const img = new Image();
    img.decoding = 'sync';
    img.draggable = false;
    img.src = flagUrl(id);
    p = img
      .decode()
      .catch(() => undefined) // the element is usable even without decode()
      .then(() => {
        readyFlags.set(id, img);
        return img;
      });
    flags.set(id, p);
  }
  return p;
}

function loadSilhouette(id: EntityId): Promise<string> {
  let p = silhouettes.get(id);
  if (!p) {
    p = fetch(silhouetteUrl(id))
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.text();
      })
      .then((svg) => {
        readySilhouettes.set(id, svg);
        return svg;
      })
      .catch((e) => {
        silhouettes.delete(id); // allow retrying
        throw e;
      });
    silhouettes.set(id, p);
  }
  return p;
}

/** Starts loading (without waiting). */
export function prefetch(mode: QuizMode, ids: EntityId[]): void {
  if (typeof window === 'undefined' || mode === 'capital') return;
  for (const id of ids) {
    if (mode === 'flag') void loadFlag(id);
    else void loadSilhouette(id).catch(() => {});
  }
}

/** Waits for a question's asset to be ready (with a timeout). */
export async function ensureReady(
  mode: QuizMode,
  id: EntityId | undefined,
  timeoutMs = 2000,
): Promise<void> {
  if (!id || mode === 'capital') return;
  const load = mode === 'flag' ? loadFlag(id) : loadSilhouette(id);
  await Promise.race([load.catch(() => {}), new Promise((r) => setTimeout(r, timeoutMs))]);
}

/** Releases the assets of already answered questions. */
export function release(ids: EntityId[]): void {
  for (const id of ids) {
    flags.delete(id);
    readyFlags.delete(id);
    silhouettes.delete(id);
    readySilhouettes.delete(id);
  }
}

export const readyFlag = (id: EntityId) => readyFlags.get(id) ?? null;
export const readySilhouette = (id: EntityId) => readySilhouettes.get(id) ?? null;
export { loadFlag, loadSilhouette };
