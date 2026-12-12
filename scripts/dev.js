import { spawn } from 'node:child_process';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const isWindows = process.platform === 'win32';

function startProcess(name, args) {
  const child = spawn(npmCmd, args, {
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: isWindows,
  });

  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) console.log(`[${name}] ${line}`);
    }
  });

  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) console.error(`[${name}] ${line}`);
    }
  });

  return child;
}

const serverProc = startProcess('server', ['--prefix', 'server', 'run', 'dev']);
const clientProc = startProcess('client', ['--prefix', 'client', 'run', 'dev']);

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const proc of [serverProc, clientProc]) {
    if (proc && !proc.killed) {
      if (isWindows && proc.pid) {
        spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        proc.kill('SIGTERM');
      }
    }
  }
  setTimeout(() => process.exit(exitCode), 250);
}

serverProc.on('exit', (code) => {
  if (!shuttingDown && code && code !== 0) shutdown(code);
});

clientProc.on('exit', (code) => {
  if (!shuttingDown && code && code !== 0) shutdown(code);
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
