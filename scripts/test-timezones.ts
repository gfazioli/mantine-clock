import signale from 'signale';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.join(process.cwd(), 'package.json'));
const jest = require.resolve('jest/bin/jest');

// Jest gives every test file its own copy of process.env, so TZ has to be set
// before Jest starts; run the suite once per reader timezone.
const timezones = ['UTC', 'America/New_York', 'America/Nuuk'];

for (const timezone of timezones) {
  signale.info(`Running Jest with TZ=${timezone}`);
  const result = spawnSync(process.execPath, [jest, ...process.argv.slice(2)], {
    env: { ...process.env, TZ: timezone },
    stdio: 'inherit',
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
