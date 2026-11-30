import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertPackageManifest, expectedPackageFiles } from './helpers/package-manifest.mjs';
import { executionVersions } from '../dist/toolchain.js';

const source = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('package dry-run: exact release surface and engines, no installation or lifecycle scripts', { timeout: 30000 }, async () => {
  const npm = process.env.npm_execpath ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
  const output = execFileSync(process.execPath, [npm, 'pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: source, encoding: 'utf8', timeout: 20000, maxBuffer: 4 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, npm_config_update_notifier: 'false' },
  });
  const result = JSON.parse(output);
  assert.equal(result.length, 1);
  assertPackageManifest(result[0]);
  const pkg = JSON.parse(await readFile(join(source, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.engines, executionVersions);
});

test('package contract rejects missing toolchain, unreviewed files and same-count substitutions', () => {
  const packed = paths => ({ entryCount: paths.length, files: paths.map(path => ({ path })) });
  assertPackageManifest(packed([...expectedPackageFiles]));
  assert.throws(() => assertPackageManifest(packed(expectedPackageFiles.filter(path => path !== 'dist/toolchain.js'))));
  assert.throws(() => assertPackageManifest(packed([...expectedPackageFiles, 'scripts/check-environment.mjs'])));
  assert.throws(() => assertPackageManifest(packed(expectedPackageFiles.map(path => path === 'dist/toolchain.js' ? '.env' : path))));
});
