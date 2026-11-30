import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// O compose usa ${STUDIO_DEV_PORT:-3000}. O padrão daqui tem de ser o mesmo.
export const DEFAULT_STUDIO_DEV_PORT = '3000';

export const MIGRATION_HINT =
  'O banco ainda não tem as migrações. Rode pnpm db:migrate';

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

export function repoPath(...parts) {
  return path.join(repoRoot, ...parts);
}

/** Não sobrescreve variável que já veio do ambiente. */
export function loadRootEnv() {
  const envFile = repoPath('.env');
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
}

export function studioDevPort(env) {
  const raw = env.STUDIO_DEV_PORT;
  if (raw === undefined || raw.trim() === '') {
    return DEFAULT_STUDIO_DEV_PORT;
  }
  if (!/^[0-9]+$/.test(raw.trim())) {
    throw new Error('STUDIO_DEV_PORT precisa ser um número de porta.');
  }
  const port = Number(raw.trim());
  if (port < 1 || port > 65535) {
    throw new Error('STUDIO_DEV_PORT está fora do intervalo 1–65535.');
  }
  return String(port);
}

/**
 * Compara a porta de BETTER_AUTH_URL com a porta em que o next local escuta.
 * O server.js de produção não passa por aqui: atrás do proxy a URL pública
 * e a porta do processo não são a mesma.
 */
export function assertAuthUrlPort(authUrl, port) {
  if (authUrl === undefined || authUrl.trim() === '') {
    return;
  }
  let url;
  try {
    url = new URL(authUrl);
  } catch {
    throw new Error('BETTER_AUTH_URL não é uma URL válida.');
  }
  const urlPort =
    url.port !== '' ? url.port : url.protocol === 'https:' ? '443' : '80';
  if (urlPort !== port) {
    throw new Error(
      `BETTER_AUTH_URL usa a porta ${urlPort} e o Studio escuta na ${port}. As duas têm de ser a mesma. Ajuste BETTER_AUTH_URL ou STUDIO_DEV_PORT no .env.`,
    );
  }
}

/** Saída de `psql -tAc "SELECT to_regclass('drizzle.__drizzle_migrations')"`. */
export function migrationTableExists(output) {
  const value = output.replaceAll('\r', '').trim();
  return value !== '' && value !== 'null';
}
