import { spawn, spawnSync } from 'node:child_process';

import {
  MIGRATION_HINT,
  assertAuthUrlPort,
  loadRootEnv,
  migrationTableExists,
  repoPath,
  studioDevPort,
} from './studio-dev.mjs';

loadRootEnv();

try {
  const port = studioDevPort(process.env);
  assertAuthUrlPort(process.env.BETTER_AUTH_URL, port);
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Falha ao ler a porta do Studio.',
  );
  process.exit(1);
}

function run(args) {
  const result = spawnSync('docker', args, {
    cwd: repoPath(),
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log('Subindo Postgres, Redis e Mailpit...');
run([
  'compose',
  '--env-file',
  '.env',
  '-f',
  'infra/docker-compose.dev.yml',
  'up',
  '-d',
  '--wait',
]);

console.log('Subindo WordPress...');
run([
  'compose',
  '--env-file',
  '.env',
  '-f',
  'infra/docker-compose.wordpress.yml',
  'up',
  '-d',
  '--wait',
  'mariadb',
  'wordpress',
]);

const user = process.env.POSTGRES_USER ?? 'studio';
const database = process.env.POSTGRES_DB ?? 'studio';
const query = spawnSync(
  'docker',
  [
    'compose',
    '--env-file',
    '.env',
    '-f',
    'infra/docker-compose.dev.yml',
    'exec',
    '-T',
    'postgres',
    'psql',
    '-U',
    user,
    '-d',
    database,
    '-tAc',
    "SELECT to_regclass('drizzle.__drizzle_migrations')",
  ],
  { cwd: repoPath(), encoding: 'utf8' },
);

if (query.error) {
  console.error(query.error.message);
  process.exit(1);
}
if (query.status !== 0) {
  const detail = (query.stderr ?? '').trim();
  if (detail !== '') {
    console.error(detail);
  }
  process.exit(query.status ?? 1);
}
if (!migrationTableExists(query.stdout ?? '')) {
  console.error(MIGRATION_HINT);
  process.exit(1);
}

console.log('Subindo web e worker...');
const child = spawn(
  process.execPath,
  [
    repoPath('node_modules/turbo/bin/turbo'),
    'run',
    'dev',
    '--filter=@az-news/web',
    '--filter=@az-news/worker',
  ],
  { cwd: repoPath(), stdio: 'inherit' },
);

// Ctrl+C para o Turbo. Não há compose down: os containers ficam de pé.
let stopping = false;
function stopChild() {
  if (stopping || child.pid === undefined || child.exitCode !== null) {
    return;
  }
  stopping = true;
  if (process.platform === 'win32') {
    // No Windows o Ctrl+C não derruba os netos do Turbo.
    spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
      stdio: 'ignore',
    });
    return;
  }
  child.kill('SIGTERM');
}

process.on('SIGINT', stopChild);
process.on('SIGTERM', stopChild);

child.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
