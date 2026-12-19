// `pnpm install` runs this through the `prepare` script. Installs the lefthook
// git hooks for local development; skipped in CI and outside a git checkout so
// installing dependencies never fails because of hooks.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';

if (process.env.CI || process.env.LEFTHOOK === '0' || !fs.existsSync('.git')) process.exit(0);

const require = createRequire(import.meta.url);
const bin = require.resolve('lefthook/bin/index.js');
const result = spawnSync(process.execPath, [bin, 'install'], { stdio: 'inherit' });
process.exit(result.status ?? 1);
