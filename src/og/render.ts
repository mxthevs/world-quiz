// Open Graph images (1200×630) generated at build time with satori + resvg.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const fontDir = (pkg: string) => {
  return path.join(path.dirname(require.resolve(`${pkg}/package.json`)), 'files');
};

let fonts: { name: string; data: Buffer; weight: 400 | 800; style: 'normal' }[] | null = null;
function loadFonts() {
  fonts ??= [
    {
      name: 'Bricolage',
      data: fs.readFileSync(
        path.join(
          fontDir('@fontsource/bricolage-grotesque'),
          'bricolage-grotesque-latin-800-normal.woff',
        ),
      ),
      weight: 800,
      style: 'normal',
    },
    {
      name: 'Atkinson',
      data: fs.readFileSync(
        path.join(
          fontDir('@fontsource/atkinson-hyperlegible-next'),
          'atkinson-hyperlegible-next-latin-400-normal.woff',
        ),
      ),
      weight: 400,
      style: 'normal',
    },
  ];
  return fonts;
}

type Node = { type: string; props: Record<string, unknown> & { children?: unknown } };
const h = (
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
  extra: Record<string, unknown> = {},
): Node => ({
  type,
  props: { style, children, ...extra },
});

const svgDataUri = (file: string) => {
  return `data:image/svg+xml;base64,${fs.readFileSync(file).toString('base64')}`;
};

const INK = '#18181b';
const OCEAN = '#1d4ed8';
const MUTED = '#52525b';

function globe(size: number) {
  return h('img', { width: size, height: size }, undefined, {
    src: `data:image/svg+xml;base64,${Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke="${OCEAN}" stroke-width="2.2"><circle cx="16" cy="16" r="13"/><ellipse cx="16" cy="16" rx="5.5" ry="13"/><path d="M3 16h26M5.2 9h21.6M5.2 23h21.6"/></svg>`,
    ).toString('base64')}`,
    width: size,
    height: size,
  });
}

function frame(children: Node[]) {
  // satori adds padding to the box size; the content sits in an absolute
  // box with fixed margins.
  return h(
    'div',
    {
      width: '100%',
      height: '100%',
      display: 'flex',
      position: 'relative',
      background: '#ffffff',
      backgroundImage:
        'linear-gradient(to right, #f0f0f2 2px, transparent 2px), linear-gradient(to bottom, #f0f0f2 2px, transparent 2px)',
      backgroundSize: '75px 75px',
      fontFamily: 'Atkinson',
      color: INK,
    },
    [
      h(
        'div',
        {
          position: 'absolute',
          top: 64,
          left: 64,
          right: 64,
          bottom: 64,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        },
        children,
      ),
    ],
  );
}

function wordmark() {
  return h(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      fontFamily: 'Bricolage',
      fontSize: 36,
      fontWeight: 800,
    },
    [globe(48), h('span', {}, 'World Quiz')],
  );
}

async function toPng(node: Node): Promise<Buffer> {
  const svg = await satori(node as never, { width: 1200, height: 630, fonts: loadFonts() });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

export async function renderEntityCard(opts: {
  name: string;
  subtitle: string;
  flagFile: string;
}): Promise<Buffer> {
  const size = opts.name.length > 22 ? 72 : opts.name.length > 14 ? 92 : 112;
  return toPng(
    frame([
      wordmark(),
      h(
        'div',
        { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 48 },
        [
          h('div', { display: 'flex', flexDirection: 'column', gap: 16, flex: 1, minWidth: 0 }, [
            h(
              'div',
              {
                fontFamily: 'Bricolage',
                fontSize: size,
                fontWeight: 800,
                lineHeight: 1.02,
                letterSpacing: -2,
              },
              opts.name,
            ),
            h('div', { fontSize: 32, color: MUTED }, opts.subtitle),
          ]),
          h(
            'img',
            {
              width: 400,
              height: 300,
              flexShrink: 0,
              borderRadius: 12,
              boxShadow: '0 0 0 2px #e4e4e7',
            },
            undefined,
            {
              src: svgDataUri(opts.flagFile),
              width: 400,
              height: 300,
            },
          ),
        ],
      ),
    ]),
  );
}

export async function renderHomeCard(opts: {
  title: string;
  subtitle: string;
  flagFiles: readonly string[];
}): Promise<Buffer> {
  const flag = (file: string) => {
    return h(
      'img',
      { width: 112, height: 84, borderRadius: 8, boxShadow: '0 0 0 2px #e4e4e7' },
      undefined,
      { src: svgDataUri(file), width: 112, height: 84 },
    );
  };
  return toPng(
    frame([
      wordmark(),
      h('div', { display: 'flex', flexDirection: 'column', gap: 16 }, [
        h(
          'div',
          {
            fontFamily: 'Bricolage',
            fontSize: 72,
            fontWeight: 800,
            lineHeight: 1.02,
            letterSpacing: -2,
            maxWidth: 1000,
          },
          opts.title,
        ),
        h('div', { fontSize: 30, color: MUTED, maxWidth: 1000 }, opts.subtitle),
      ]),
      h('div', { display: 'flex', gap: 20 }, opts.flagFiles.map(flag)),
    ]),
  );
}
