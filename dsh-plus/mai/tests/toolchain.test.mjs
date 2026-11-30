import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { executionVersions, nodeMatches, npmMatches } from '../dist/toolchain.js';
import { toolchainBlockers } from '../dist/config.js';
import { limits } from '../dist/limits.js';
import { metadataBytes } from '../scripts/check-environment.mjs';

test('toolchain: package/lock/production baseline and preflight limit agree exactly', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
  assert.deepEqual(executionVersions, { node: '24.18.0', npm: '11.16.0' });
  assert.deepEqual(pkg.engines, executionVersions);
  assert.deepEqual(lock.packages[''].engines, pkg.engines);
  assert.equal(pkg.scripts['check:environment'], 'node scripts/check-environment.mjs');
  assert.equal(metadataBytes, limits.metadataBytes);
  assert.ok(Object.isFrozen(executionVersions));
});

test('toolchain: exact versions, no inherited/accessor metadata or array acceptance', () => {
  for (const version of ['v24.18.0']) assert.equal(nodeMatches(version), true);
  for (const version of ['24.18.0', 'v24.18.1', 'v24.9.0', 'v24.18.0-extra']) assert.equal(nodeMatches(version), false);
  assert.equal(npmMatches({ name: 'npm', version: '11.16.0' }), true);
  for (const value of [null, [], { name: 'other', version: '11.16.0' }, { name: 'npm', version: '11.16.1' },
    Object.create({ name: 'npm', version: '11.16.0' }), { get name() { throw new Error('must not call'); }, version: '11.16.0' }]) {
    assert.equal(npmMatches(value), false);
  }
});

test('toolchain: declaration grammar retains full version/integrity checks', () => {
  for (const suffix of ['', '+sha224.abcdef', '+sha256.ABCDEF', '+sha384.123456', '+sha512.abcdef']) {
    assert.deepEqual(toolchainBlockers({ packageManager: `npm@11.16.0${suffix}` }, false), []);
  }
  for (const declaration of ['npm@11.16.01', 'npm@11.16.0-extra', 'npm@11.16.0+sha512.', 'npm@11.16.0+sha512.xyz',
    'npm@11.16.0+sha1.abcdef', 'npm@11.16.0+sha512.abcdef-extra', 'npm@11.16.0x']) {
    assert.deepEqual(toolchainBlockers({ packageManager: declaration }, false), ['NPM_VERSION_MISMATCH']);
  }
});
