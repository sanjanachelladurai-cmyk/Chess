import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const npmCli = process.env.npm_execpath;

const children = [];
let shuttingDown = false;

function run(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
    ...options,
  });
  children.push(child);
  child.on('exit', (code) => {
    if (shuttingDown) return;
    if (code && code !== 0) {
      console.error(`[chessverse] process exited with code ${code}`);
      shutdown(code);
    }
  });
  return child;
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      try {
        child.kill();
      } catch {
        /* ignore */
      }
    }
  }
  setTimeout(() => process.exit(code), 250);
}

console.log('[chessverse] starting backend and Vite dev server…');
run(process.execPath, [path.join(root, 'server', 'index.js')]);

if (npmCli) {
  run(process.execPath, [npmCli, 'run', 'dev:client']);
} else {
  run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev:client'], {
    shell: process.platform === 'win32',
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
