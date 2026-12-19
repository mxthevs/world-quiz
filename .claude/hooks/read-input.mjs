// Shared helper for Claude Code hooks: reads the hook payload from stdin and
// returns the edited file path relative to the project root (or null).
import path from 'node:path';

export async function editedFile() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw || '{}');
  const file = input.tool_input?.file_path;
  if (typeof file !== 'string') return null;
  const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
  const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join('/');
  return { root, abs: path.resolve(root, file), rel };
}
