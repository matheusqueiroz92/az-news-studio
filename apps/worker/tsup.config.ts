import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    migrate: '../../packages/db/src/migrate.ts',
    'seed-admin': '../../packages/db/src/seed-admin.ts',
  },
  format: ['esm'],
  platform: 'node',
  target: 'node24',
  outDir: 'dist',
  clean: true,
  splitting: false,
  skipNodeModulesBundle: true,
  noExternal: [
    '@az-news/adapters',
    '@az-news/contracts',
    '@az-news/core',
    '@az-news/db',
  ],
  // Os pacotes importam `./arquivo.js` e o arquivo é `.ts`. O esbuild não faz esse salto.
  esbuildPlugins: [
    {
      name: 'resolve-js-to-ts',
      setup(build) {
        build.onResolve({ filter: /\.js$/ }, (args) => {
          if (!args.path.startsWith('.')) return undefined;
          const tsFile = path.resolve(
            args.resolveDir,
            args.path.replace(/\.js$/, '.ts'),
          );
          if (!existsSync(tsFile)) return undefined;
          return { path: tsFile };
        });
      },
    },
  ],
});
