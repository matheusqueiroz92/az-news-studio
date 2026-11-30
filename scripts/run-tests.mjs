import { spawnSync } from 'node:child_process';

import { repoPath } from './studio-dev.mjs';

function run(args) {
  const result = spawnSync(process.execPath, args, {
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

run([repoPath('node_modules/turbo/bin/turbo'), 'run', 'test']);
run(['--test', repoPath('scripts/studio-dev.test.mjs')]);
