// Locator map of the details page (src/components/CountryMap.astro): loading, controls, keys,
// views and theme. It works through the engine port (./engine.ts) and never touches the map
// library, which ./engines/index.ts picks and loads on demand. Plain DOM: the page is static Astro.
import type {
  EntityView,
  MapColors,
  MapEngine,
  MapEngineProvider,
  MapSources,
  MapTarget,
  MapTexts,
  ViewState,
} from './engine';
import type { Feature, MultiPolygon, Polygon } from 'geojson';

/** Zoom factor of the buttons and keys. */
const STEP = 1.6;
/** Share of the frame an arrow key pans. */
const PAN = 0.15;
const HINT_MS = 1600;

interface Variant {
  url: string;
  note: string;
}

/** What the component passes in `data-config`. */
export interface MapConfig {
  /** Entity code in the map data (`c`). */
  code: string;
  /** `default` always; `claim` for entities with a claim view. */
  variants: Record<string, Variant>;
  sources: MapSources;
  texts: MapTexts & { loading: string; unavailable: string; viewUnavailable: string };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return (await res.json()) as T;
}

/** The theme's map colors, from the design tokens on <html>. */
function readColors(): MapColors {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    sea: v('--map-sea'),
    land: v('--map-land'),
    border: v('--map-border'),
    target: v('--color-ocean'),
    targetBorder: v('--color-ocean-soft'),
    ink: v('--color-ink'),
  };
}

/** One map on the page: a stage, its controls and, for some entities, a view switch. */
class LocatorMap {
  private readonly stage: HTMLElement;
  private readonly status: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly note: HTMLElement | null;
  private readonly config: MapConfig;
  private engine: MapEngine | null = null;
  private view: EntityView | null = null;
  private variant = 'default';
  private readonly outlines = new Map<string, MapTarget>();
  private loadToken = 0;
  private hintTimer = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly provider: MapEngineProvider,
  ) {
    this.stage = root.querySelector<HTMLElement>('[data-map-stage]')!;
    this.status = root.querySelector<HTMLElement>('[data-map-status]')!;
    this.hint = root.querySelector<HTMLElement>('[data-map-hint]')!;
    this.note = root.querySelector<HTMLElement>('[data-map-note]');
    this.config = JSON.parse(root.dataset.config ?? '{}') as MapConfig;
    this.bindControls();
    // Load once the map comes near the viewport.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          void this.start();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(root);
  }

  private async start() {
    const token = ++this.loadToken;
    const variant = this.variant;
    this.setStatus(this.config.texts.loading);
    try {
      const view = await fetchJson<EntityView>(this.config.variants.default!.url);
      const target = await this.targetFor(variant, view);
      if (token !== this.loadToken) return;
      const engine = await this.provider.create({
        container: this.stage,
        sources: this.config.sources,
        view,
        target,
        colors: readColors(),
        texts: this.config.texts,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
      if (token !== this.loadToken) {
        engine.destroy();
        return;
      }
      this.view = view;
      this.engine = engine;
      engine.onViewChange((s) => this.onViewChange(s));
      // The theme may have changed while the map loaded.
      engine.setColors(readColors());
      this.watchTheme();
      this.setStatus('');
      // A view picked while the map loaded is applied now.
      const picked = this.variant;
      this.variant = variant;
      this.root.dataset.view = variant;
      this.root.dataset.state = 'ready';
      if (picked !== variant) void this.switchTo(picked);
    } catch {
      if (token !== this.loadToken) return;
      this.stage.replaceChildren();
      this.root.dataset.state = 'failed';
      this.setStatus(this.config.texts.unavailable);
    }
  }

  private async targetFor(variant: string, view: EntityView): Promise<MapTarget> {
    if (variant === 'default') return { kind: 'entity', code: this.config.code, osm: view.osm };
    const cached = this.outlines.get(variant);
    if (cached) return cached;
    const feature = await fetchJson<Feature<Polygon | MultiPolygon>>(
      this.config.variants[variant]!.url,
    );
    const target: MapTarget = { kind: 'outline', feature };
    this.outlines.set(variant, target);
    return target;
  }

  /** Switches between the default view and the entity's claim; the camera stays. */
  private async switchTo(variant: string) {
    if (!this.engine || !this.view) {
      // No map yet (still loading, or it failed): start over with this view.
      this.variant = variant;
      this.syncVariantControls();
      if (this.root.dataset.state === 'failed') void this.start();
      return;
    }
    const token = ++this.loadToken;
    // Cleared first, so a repeated failure is announced again.
    this.setStatus('');
    try {
      const target = await this.targetFor(variant, this.view);
      if (token !== this.loadToken) return;
      this.engine.setTarget(target);
      this.variant = variant;
      this.root.dataset.view = variant;
      this.syncVariantControls();
    } catch {
      if (token !== this.loadToken) return;
      // The current view stays, and so do its controls.
      this.syncVariantControls();
      this.setStatus(this.config.texts.viewUnavailable);
      this.showHint(this.config.texts.viewUnavailable);
    }
  }

  private onViewChange(s: ViewState) {
    // aria-disabled, not disabled: a disabled button would drop keyboard focus to the page.
    this.button('in').setAttribute('aria-disabled', String(!s.canZoomIn));
    this.button('out').setAttribute('aria-disabled', String(!s.canZoomOut));
    this.root.dataset.zoom = s.zoom.toFixed(2);
  }

  private watchTheme() {
    const apply = () => this.engine?.setColors(readColors());
    new MutationObserver(apply).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
  }

  /** Checks the radio of the shown view and shows its note. */
  private syncVariantControls() {
    for (const input of this.root.querySelectorAll<HTMLInputElement>('input[data-map-variant]')) {
      input.checked = input.value === this.variant;
    }
    if (this.note) this.note.textContent = this.config.variants[this.variant]?.note ?? '';
  }

  private setStatus(text: string) {
    this.status.textContent = text;
    this.status.hidden = text === '';
  }

  private showHint(text: string) {
    this.hint.textContent = text;
    this.hint.style.opacity = '1';
    window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => {
      this.hint.style.opacity = '0';
    }, HINT_MS);
  }

  private button(kind: 'in' | 'out' | 'reset') {
    return this.root.querySelector<HTMLButtonElement>(`[data-map-zoom="${kind}"]`)!;
  }

  private bindControls() {
    for (const kind of ['in', 'out', 'reset'] as const) {
      const b = this.button(kind);
      b.addEventListener('click', () => {
        if (!this.engine || b.getAttribute('aria-disabled') === 'true') return;
        if (kind === 'in') this.engine.zoomBy(STEP);
        else if (kind === 'out') this.engine.zoomBy(1 / STEP);
        else this.engine.reset();
      });
    }
    for (const input of this.root.querySelectorAll<HTMLInputElement>('input[data-map-variant]')) {
      input.addEventListener('change', () => {
        if (!input.checked) return;
        if (this.note) this.note.textContent = this.config.variants[input.value]?.note ?? '';
        void this.switchTo(input.value);
      });
    }
    this.stage.addEventListener('keydown', (e) => {
      // Leave browser shortcuts alone (page zoom, history): only plain keys move the map.
      const engine = this.engine;
      if (!engine || e.altKey || e.ctrlKey || e.metaKey) return;
      const { clientWidth: w, clientHeight: h } = this.stage;
      const actions: Record<string, () => void> = {
        ArrowLeft: () => engine.panBy(-w * PAN, 0),
        ArrowRight: () => engine.panBy(w * PAN, 0),
        ArrowUp: () => engine.panBy(0, -h * PAN),
        ArrowDown: () => engine.panBy(0, h * PAN),
        '+': () => engine.zoomBy(STEP),
        '=': () => engine.zoomBy(STEP),
        '-': () => engine.zoomBy(1 / STEP),
        _: () => engine.zoomBy(1 / STEP),
        '0': () => engine.reset(),
      };
      const action = actions[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    });
  }
}

/**
 * Starts every map on the page (`[data-map]`). Where the engine cannot run (no WebGL), the map's
 * section is removed from view and nothing is downloaded.
 */
export function initMaps(provider: MapEngineProvider) {
  const roots = [...document.querySelectorAll<HTMLElement>('[data-map]')].filter((el) => {
    return el.dataset.mapReady === undefined;
  });
  if (roots.length === 0) return;
  const supported = provider.isSupported();
  for (const el of roots) {
    el.dataset.mapReady = '';
    if (!supported) {
      el.hidden = true;
      continue;
    }
    new LocatorMap(el, provider);
  }
}
