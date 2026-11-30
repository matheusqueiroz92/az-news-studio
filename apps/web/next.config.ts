import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

// O Next só lê .env na pasta do app. O do monorepo fica na raiz, como no worker.
// loadEnvFile grava em process.env neste processo. Sem a chave `env` do config,
// esses valores não entram no bundle do browser. Se o arquivo não existe
// (container de produção), a leitura é ignorada.
const envFile = path.join(import.meta.dirname, '../../.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const nextConfig: NextConfig = {
  // O repositório já tem AGENTS.md na raiz. Sem isto o next dev grava outro em apps/web.
  agentRules: false,
  // A imagem de produção leva só o server.js e o que ele traça.
  // A raiz do monorepo entra no traço porque os pacotes ficam fora de apps/web.
  output: 'standalone',
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
  // Next 16 usa Turbopack no build quando o comando não escolhe o empacotador.
  // O Turbopack ignora extensionAlias, e os pacotes importam `.js` com o arquivo em `.ts`.
  // O script de build usa `next build --webpack`, o mesmo empacotador do dev.
  experimental: {
    extensionAlias: {
      '.js': ['.ts', '.tsx', '.js'],
    },
  },
  transpilePackages: [
    '@az-news/core',
    '@az-news/contracts',
    '@az-news/adapters',
    '@az-news/db',
  ],
  // bullmq e ioredis usam API de Node. Sem isto o build tenta empacotá-los.
  serverExternalPackages: ['bullmq', 'ioredis'],
};

export default nextConfig;
