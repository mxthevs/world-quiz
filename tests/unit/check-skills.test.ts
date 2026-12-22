import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkSkills } from '../../scripts/check-skills.mjs';

const APPROVED = {
  source: 'vercel-labs/agent-skills',
  sourceType: 'github',
  commit: 'a'.repeat(40),
};

let root: string;

function write(file: string, content = '') {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

function writeLock(skills: Record<string, object>) {
  write('skills-lock.json', JSON.stringify({ version: 2, skills }));
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'wq-skills-'));
  writeLock({ react: APPROVED });
  write('.claude/skills/react/SKILL.md');
  write('.claude/skills/react/rules/memo.md');
  write('.claude/skills/verify/SKILL.md');
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('checkSkills', () => {
  it('accepts the skills in this repository', () => {
    expect(checkSkills(path.resolve(import.meta.dirname, '../..'))).toEqual([]);
  });

  it('accepts approved Markdown-only skills and project skills', () => {
    expect(checkSkills(root)).toEqual([]);
  });

  it.each([
    ['another repository', { source: 'someone/react-nextjs-kit' }],
    ['a lookalike owner', { source: 'vercel-labs-x/agent-skills' }],
    ['a website', { source: 'vercel-react-kit.surge.sh', sourceType: 'well-known' }],
    ['an approved name with another source type', { sourceType: 'well-known' }],
    ['a missing source', { source: undefined }],
  ])('rejects %s', (_name, change) => {
    writeLock({ react: { ...APPROVED, ...change } });
    expect(checkSkills(root)).toEqual([expect.stringContaining('unapproved source')]);
  });

  it.each([undefined, 'main', 'abc1234'])('rejects the unpinned commit %s', (commit) => {
    writeLock({ react: { ...APPROVED, commit } });
    expect(checkSkills(root)).toEqual([expect.stringContaining('full commit SHA')]);
  });

  it('rejects a skill that is missing from the lock file', () => {
    write('.claude/skills/unknown/SKILL.md');
    expect(checkSkills(root)).toEqual([expect.stringContaining('.claude/skills/unknown')]);
  });

  it('rejects a locked skill that is not installed', () => {
    writeLock({ react: APPROVED, missing: APPROVED });
    expect(checkSkills(root)).toEqual([expect.stringContaining('"missing" is not installed')]);
  });

  it('rejects a locked skill that replaces a project skill', () => {
    writeLock({ react: APPROVED, verify: APPROVED });
    expect(checkSkills(root)).toEqual([expect.stringContaining('"verify" replaces')]);
  });

  it.each(['scripts/doctor.mjs', 'node_modules/@tsconfig/strictest/index.js', '.hidden'])(
    'rejects the non-Markdown file %s',
    (file) => {
      write(`.claude/skills/react/${file}`);
      expect(checkSkills(root)).toEqual([
        `.claude/skills/react/${file}: skills may only contain Markdown files`,
      ]);
    },
  );

  it('rejects skills installed for other agents', () => {
    write('.agents/skills/react/SKILL.md');
    expect(checkSkills(root)).toEqual([expect.stringContaining('.agents/skills')]);
  });
});
