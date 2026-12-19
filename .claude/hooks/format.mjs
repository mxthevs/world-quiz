// PostToolUse hook: runs ESLint (with autofix) and Prettier on the file Claude
// just edited. Remaining ESLint errors are reported back (exit code 2) so they
// get fixed right away instead of failing in CI.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { editedFile } from './read-input.mjs';

const LINTABLE = /\.(js|mjs|ts|tsx|astro)$/;
const FORMATTABLE = /\.(js|mjs|ts|tsx|astro|json|md|ya?ml|css)$/;

const file = await editedFile();
if (!file || file.rel.startsWith('..') || !fs.existsSync(file.abs)) process.exit(0);

const bin = (rel) => path.join(file.root, 'node_modules', rel);
const run = (script, args) => {
  return spawnSync(process.execPath, [bin(script), ...args], { cwd: file.root, encoding: 'utf8' });
};

let lintErrors = '';
if (LINTABLE.test(file.rel)) {
  const r = run('eslint/bin/eslint.js', ['--fix', '--no-warn-ignored', file.abs]);
  if (r.status === 1) lintErrors = r.stdout;
}
if (FORMATTABLE.test(file.rel)) {
  run('prettier/bin/prettier.cjs', [
    '--write',
    '--ignore-unknown',
    '--log-level',
    'silent',
    file.abs,
  ]);
}

if (lintErrors) {
  console.error(`ESLint errors remain in ${file.rel}:\n${lintErrors}`);
  process.exit(2);
}
