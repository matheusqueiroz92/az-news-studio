import path from 'node:path';
import config from '@az-news/config/eslint.config.mjs';

const repoRoot = path.resolve(import.meta.dirname, '../..');

export default [
  {
    // O Next reescreve este arquivo e ele importa .next/types, fora das fronteiras.
    basePath: repoRoot,
    ignores: ['apps/web/next-env.d.ts'],
  },
  ...config,
];
