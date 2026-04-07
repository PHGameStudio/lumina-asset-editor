import { spawn } from 'node:child_process';
import path from 'node:path';

// Usage:
//   npm run dev -- 1.1.kdl
//   npm run dev -- res://levels/1.1.kdl
//   npm run dev -- /absolute/path/to/level.kdl
//
// Behavior:
// - Starts Vite dev server
// - If a level arg is provided, passes it to the app as a query param: ?level=...
//   so the browser can auto-load it (either via HTTP fetch or via user-select file)

const args = process.argv.slice(2);
const levelArg = args[0];

const port = process.env.PORT || '3000';

let openUrl;
if (levelArg) {
  // Keep the original string if it's a res:// path.
  // For convenience, treat a bare filename like "1.1.kdl" as a logical level name
  // and let the Vite middleware map it to the configured levels directory.
  // Only resolve relative paths that include directories (./levels/1.1.kdl etc).
  const normalized = levelArg.startsWith('res://')
    ? levelArg
    : path.isAbsolute(levelArg)
      ? levelArg
      : (levelArg.includes('/') || levelArg.includes('\\') || levelArg.startsWith('.'))
        ? path.resolve(process.cwd(), levelArg)
        : levelArg;

  openUrl = `http://localhost:${port}/?level=${encodeURIComponent(normalized)}`;
}

const viteArgs = ['vite', '--configLoader', 'runner', '--port', port, '--host', '0.0.0.0'];

if (openUrl) {
  viteArgs.push('--open', openUrl);
}

const child = spawn('npx', viteArgs, {
  stdio: 'inherit',
  shell: false,
  env: process.env,
});

child.on('exit', (code) => process.exit(code ?? 0));
