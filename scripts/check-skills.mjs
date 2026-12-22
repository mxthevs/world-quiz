// Checks the agent skills committed to this repository. A skill is code: agents follow its
// instructions, so every skill must come from a reviewed source and contain only Markdown.
// Runs in CI and in `pnpm run verify`. Uses only Node.js built-ins.
import fs from 'node:fs';
import path from 'node:path';

// Adding an entry here is the review step: check who owns the repository and read the skill first.
// Never trust a skill's name or its skills.sh ranking or install count.
const APPROVED_SOURCES = ['addyosmani/web-quality-skills', 'vercel-labs/agent-skills'];

// Skills written in this repository, which are not in skills-lock.json.
const PROJECT_SKILLS = ['update-dataset', 'verify'];

const SKILLS_DIR = '.claude/skills';
const LOCK_FILE = 'skills-lock.json';

/**
 * Lists everything below a directory except regular directories. Does not follow symbolic links.
 * @param {string} dir
 * @returns {fs.Dirent[]}
 */
function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory());
}

/**
 * Returns one message per problem; an empty list means the skills are fine.
 * @param {string} root Repository root.
 * @returns {string[]}
 */
export function checkSkills(root) {
  /** @type {string[]} */
  const problems = [];
  /** @type {{ skills?: Record<string, { source?: string, sourceType?: string, commit?: string }> }} */
  const lock = JSON.parse(fs.readFileSync(path.join(root, LOCK_FILE), 'utf8'));
  const locked = lock.skills ?? {};

  for (const [name, { source, sourceType, commit }] of Object.entries(locked)) {
    if (sourceType !== 'github' || !APPROVED_SOURCES.includes(source ?? '')) {
      problems.push(`${LOCK_FILE}: "${name}" comes from an unapproved source: ${source}`);
    }
    if (!/^[0-9a-f]{40}$/.test(commit ?? '')) {
      problems.push(`${LOCK_FILE}: "${name}" is not pinned to a full commit SHA`);
    }
    if (PROJECT_SKILLS.includes(name)) {
      problems.push(`${LOCK_FILE}: "${name}" replaces a skill written in this repository`);
    }
    if (!fs.existsSync(path.join(root, SKILLS_DIR, name, 'SKILL.md'))) {
      problems.push(`${LOCK_FILE}: "${name}" is not installed in ${SKILLS_DIR}`);
    }
  }

  const skillsDir = path.join(root, SKILLS_DIR);
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!Object.hasOwn(locked, entry.name) && !PROJECT_SKILLS.includes(entry.name)) {
      problems.push(`${SKILLS_DIR}/${entry.name}: not in ${LOCK_FILE} or the project skills`);
    }
  }
  for (const file of listFiles(skillsDir)) {
    if (!file.isFile() || !file.name.endsWith('.md')) {
      const rel = path.relative(root, path.join(file.parentPath, file.name));
      problems.push(`${rel.split(path.sep).join('/')}: skills may only contain Markdown files`);
    }
  }

  // The skills CLI can also install for other agents (.agents/skills, .cursor/skills, ...).
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const dir = `${entry.name}/skills`;
    if (!entry.name.startsWith('.') || dir === SKILLS_DIR) continue;
    if (fs.existsSync(path.join(root, dir))) {
      problems.push(`${dir}: skills may only be installed in ${SKILLS_DIR}`);
    }
  }

  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const problems = checkSkills(path.resolve(import.meta.dirname, '..'));
  if (problems.length > 0) {
    console.error(`Agent skills check failed:\n${problems.map((p) => `- ${p}`).join('\n')}`);
    console.error('See "Agent skills" in CONTRIBUTING.md.');
    process.exit(1);
  }
  console.log('Agent skills check passed.');
}
