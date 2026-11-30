import { spawn } from 'node:child_process';

import {
  assertAuthUrlPort,
  loadRootEnv,
  repoPath,
  studioDevPort,
} from './studio-dev.mjs';

// O Next escolhe a porta antes de ler o .env. --port sai daqui, um só lugar.
const mode = process.argv[2];
if (mode !== 'dev' && mode !== 'start') {
  console.error('Uso: node scripts/next.mjs dev|start');
  process.exit(1);
}

loadRootEnv();

let port;
try {
  port = studioDevPort(process.env);
  assertAuthUrlPort(process.env.BETTER_AUTH_URL, port);
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Falha ao ler a porta do Studio.',
  );
  process.exit(1);
}

const nextArgs =
  mode === 'dev'
    ? ['dev', '--webpack', '--port', port]
    : ['start', '--port', port];

const child = spawn(
  process.execPath,
  [repoPath('apps/web/node_modules/next/dist/bin/next'), ...nextArgs],
  {
    cwd: repoPath('apps', 'web'),
    stdio: 'inherit',
  },
);

child.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});

child.on('exit', (code) => {
  process.exit(code ?? 1);
});
