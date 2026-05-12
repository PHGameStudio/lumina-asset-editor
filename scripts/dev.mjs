import { spawn } from 'node:child_process';

const port = process.env.PORT || '3001';
const viteArgs = ['vite', '--configLoader', 'runner', '--port', port, '--host', '0.0.0.0', '--open'];

const child = spawn('npx', viteArgs, {
  stdio: 'inherit',
  shell: false,
  env: process.env,
});

child.on('exit', (code) => process.exit(code ?? 0));
