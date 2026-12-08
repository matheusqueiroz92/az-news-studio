import { createRequire } from 'node:module';
import path from 'node:path';
import { defineConfig, mergeConfig } from 'vitest/config';
import { sharedVitestConfig } from '@az-news/config/vitest.shared';

const require = createRequire(import.meta.url);

export default mergeConfig(
  sharedVitestConfig,
  defineConfig({
    resolve: {
      alias: {
        '@': path.join(import.meta.dirname, 'src'),
        // O pacote estoura fora do runtime do Next. O entry vazio é o do condition react-server.
        'server-only': path.join(
          path.dirname(require.resolve('server-only')),
          'empty.js',
        ),
      },
    },
  }),
);
