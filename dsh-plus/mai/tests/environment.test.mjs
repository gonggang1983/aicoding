import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { checkEnvironment, metadataBytes } from '../scripts/check-environment.mjs';
import { testNpmCli } from './helpers/npm-cli.mjs';

const nodeVersion = 'v24.18.0';
async function fixture(t) {
  const root = await fs.mkdtemp(join(tmpdir(), 'dsh-preflight-中文 '));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const pkg = join(root, 'npm'); const bin = join(pkg, 'bin');
  await fs.mkdir(bin, { recursive: true });
  const cli = join(bin, 'npm-cli.js'); const metadata = join(pkg, 'package.json');
  await fs.writeFile(cli, 'throw new Error("MUST_NOT_EXECUTE_SYNTHETIC_CLI");');
  await fs.writeFile(metadata, JSON.stringify({ name: 'npm', version: '11.16.0' }));
  return { root, pkg, bin, cli, metadata };
}
async function code(cli, options = {}) {
  return (await checkEnvironment(['--npm-cli', cli], { nodeVersion, ...options })).code;
}
async function linkOrSkip(t, target, path, type) {
  try { await fs.symlink(target, path, type); return true; }
  catch (error) {
    if (['EPERM', 'EACCES'].includes(error.code)) { t.skip('Fixture link unavailable; alias/link subitem remains unverified.'); return false; }
    throw error;
  }
}

test('preflight: reads only; no spawn/write capability used and CLI body is never executed', async t => {
  const f = await fixture(t); const calls = [];
  const io = Object.fromEntries(['lstat', 'realpath', 'open'].map(key => [key, async (...args) => {
    calls.push(key);
    assert.ok(key !== 'open' || args[1] === 'r');
    const value = await fs[key](...args);
    if (key !== 'open') return value;
    return { stat: value.stat.bind(value), read: value.read.bind(value), close: value.close.bind(value) };
  }]));
  const before = await fs.readdir(f.pkg);
  assert.equal(await code(f.cli, { io }), 'ENVIRONMENT_OK');
  assert.deepEqual(await fs.readdir(f.pkg), before);
  assert.ok(calls.includes('open'));
});

test('preflight: mismatched Node fails before any npm-path lookup', async t => {
  const f = await fixture(t);
  const io = { ...fs, realpath() { assert.fail('must not resolve npm'); } };
  assert.equal(await code(f.cli, { io, nodeVersion: 'v24.18.1' }), 'ENV_NODE_VERSION');
});

test('preflight: strict CLI arguments and safe diagnostics, not raw input/errors', async t => {
  const f = await fixture(t);
  for (const argv of [[], ['--npm-cli'], ['--npm-cli', 'relative/secret'], ['--npm-cli', f.cli, '--npm-cli', f.cli],
    ['--unknown-secret', f.cli], ['--npm-cli', f.cli, 'extra-secret']]) {
    const value = await checkEnvironment(argv, { nodeVersion });
    assert.equal(value.code, 'ENV_ARGUMENTS'); assert.equal(value.ok, false);
    assert.ok(!JSON.stringify(value).includes('secret'));
  }
  const result = await checkEnvironment(['--npm-cli', join(f.root, 'missing-secret')], { nodeVersion });
  assert.equal(result.code, 'ENV_READ_FAILED'); assert.ok(!JSON.stringify(result).includes('missing-secret'));
});

test('preflight: canonical CLI alias ignores fake package in alias directory', async t => {
  const f = await fixture(t); const alias = join(f.root, 'alias');
  await fs.mkdir(alias);
  if (!await linkOrSkip(t, f.bin, join(alias, 'bin'), process.platform === 'win32' ? 'junction' : 'dir')) return;
  await fs.writeFile(join(alias, 'package.json'), '{"name":"fake","version":"0"}');
  assert.equal(await code(f.cli), 'ENVIRONMENT_OK');
  assert.equal(await code(join(alias, 'bin', 'npm-cli.js')), 'ENVIRONMENT_OK');
});

test('preflight: metadata link is rejected rather than canonicalized', async t => {
  const f = await fixture(t); const original = join(f.root, 'original.json');
  await fs.rename(f.metadata, original);
  if (!await linkOrSkip(t, original, f.metadata, 'file')) return;
  assert.equal(await code(f.cli), 'ENV_NOT_FILE');
});

test('preflight: dangling CLI link is a safe read failure', async t => {
  const f = await fixture(t); const link = join(f.bin, 'dangling.js');
  if (!await linkOrSkip(t, join(f.root, 'missing.js'), link, 'file')) return;
  assert.equal(await code(link), 'ENV_READ_FAILED');
});

test('preflight: directories, wrong name/version, malformed UTF-8/JSON and 1 MiB boundary', async t => {
  const f = await fixture(t);
  assert.equal(await code(f.bin), 'ENV_NOT_FILE');
  for (const value of [{ name: 'other', version: '11.16.0' }, { name: 'npm', version: '11.16.1' }, [], null]) {
    await fs.writeFile(f.metadata, JSON.stringify(value)); assert.equal(await code(f.cli), 'ENV_NPM_METADATA');
  }
  for (const value of ['not-json-synthetic-secret', Buffer.from([0xff])]) {
    await fs.writeFile(f.metadata, value); assert.equal(await code(f.cli), 'ENV_INVALID_JSON');
  }
  const valid = JSON.stringify({ name: 'npm', version: '11.16.0' });
  await fs.writeFile(f.metadata, valid.padEnd(metadataBytes, ' ')); assert.equal(await code(f.cli), 'ENVIRONMENT_OK');
  await fs.appendFile(f.metadata, ' '); assert.equal(await code(f.cli), 'ENV_TOO_LARGE');
  await fs.rm(f.metadata); await fs.mkdir(f.metadata); assert.equal(await code(f.cli), 'ENV_NOT_FILE');
  await fs.rm(f.metadata, { recursive: true }); assert.equal(await code(f.cli), 'ENV_READ_FAILED');
});

test('preflight: CLI oversize and identity changes fail closed (fault injection)', async t => {
  const f = await fixture(t);
  await fs.writeFile(f.cli, 'x'.repeat(metadataBytes + 1)); assert.equal(await code(f.cli), 'ENV_TOO_LARGE');
  await fs.writeFile(f.cli, 'safe');
  const canonical = await fs.realpath(f.cli); let count = 0;
  const io = { ...fs, async lstat(path, options) {
    const info = await fs.lstat(path, options);
    if (path === canonical && ++count === 2) return new Proxy(info, { get(target, key) {
      if (key === 'mtimeNs') return target.mtimeNs + 1n;
      const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
    } });
    return info;
  } };
  assert.equal(await code(f.cli, { io }), 'ENV_UNSTABLE');
});

test('preflight CLI: clean source without dist/peers, real exit codes and no raw diagnostics', async t => {
  const f = await fixture(t); const source = join(f.root, 'source');
  await fs.mkdir(join(source, 'scripts'), { recursive: true });
  await fs.copyFile(new URL('../scripts/check-environment.mjs', import.meta.url), join(source, 'scripts/check-environment.mjs'));
  await fs.writeFile(join(source, 'package.json'), JSON.stringify({ engines: { node: process.versions.node, npm: '11.16.0' } }));
  const script = join(source, 'scripts/check-environment.mjs');
  // Executes only this fixed, read-only deployment checker, NOT the synthetic npm CLI.
  const good = spawnSync(process.execPath, [script, '--npm-cli', f.cli], { encoding: 'utf8', cwd: source });
  assert.equal(good.status, 0); assert.match(good.stdout, /^ENVIRONMENT_OK:/); assert.equal(good.stderr, '');
  const bad = spawnSync(process.execPath, [script, '--npm-cli', join(f.root, 'private-secret')], { encoding: 'utf8', cwd: source });
  assert.equal(bad.status, 1); assert.match(bad.stdout, /^ENV_READ_FAILED:/); assert.equal(bad.stderr, '');
  assert.ok(!bad.stdout.includes('private-secret'));
  assert.deepEqual((await fs.readdir(source)).sort(), ['package.json', 'scripts']);
});

test('preflight CLI: source directory alias runs checks; import alone remains inert', async t => {
  const f = await fixture(t); const source = join(f.root, 'source'); const alias = join(f.root, 'source-alias');
  await fs.mkdir(join(source, 'scripts'), { recursive: true });
  await fs.copyFile(new URL('../scripts/check-environment.mjs', import.meta.url), join(source, 'scripts/check-environment.mjs'));
  const manifest = join(source, 'package.json');
  await fs.writeFile(manifest, JSON.stringify({ engines: { node: process.versions.node, npm: '11.16.0' } }));
  if (!await linkOrSkip(t, source, alias, process.platform === 'win32' ? 'junction' : 'dir')) return;
  const entries = [source, alias].map(dir => join(dir, 'scripts/check-environment.mjs'));
  const run = (script, argv) => spawnSync(process.execPath, [script, ...argv], { encoding: 'utf8', timeout: 5000 });
  const expect = (result, status, code) => {
    assert.ifError(result.error); assert.equal(result.status, status);
    assert.match(result.stdout, new RegExp(`^${code}: [^\\r\\n]+\\r?\\n$`)); assert.equal(result.stderr, '');
    assert.ok(!result.stdout.includes(f.root)); assert.ok(!result.stdout.includes('private-secret'));
  };
  for (const script of entries) {
    expect(run(script, ['--npm-cli', f.cli]), 0, 'ENVIRONMENT_OK');
    expect(run(script, ['--unknown-private-secret']), 1, 'ENV_ARGUMENTS');
    expect(run(script, ['--npm-cli', 'relative-private-secret']), 1, 'ENV_ARGUMENTS');
    expect(run(script, ['--npm-cli', join(f.root, 'missing-private-secret')]), 1, 'ENV_READ_FAILED');
  }
  await fs.rm(manifest);
  for (const script of entries) {
    expect(run(script, ['--npm-cli', f.cli]), 1, 'ENV_READ_FAILED');
    // No manifest is present: import must not execute the checker or print diagnostics.
    const imported = spawnSync(process.execPath, ['--input-type=module', '-e', 'await import(process.argv[1]);', pathToFileURL(script).href],
      { encoding: 'utf8', timeout: 5000 });
    assert.ifError(imported.error); assert.equal(imported.status, 0);
    assert.equal(imported.stdout, ''); assert.equal(imported.stderr, '');
  }
});

test('runtime test CLI input: explicit invalid input fails, missing non-Windows input is separate', async t => {
  const f = await fixture(t);
  assert.equal(await testNpmCli(f.cli), f.cli);
  for (const value of ['relative.js', join(f.root, 'missing'), f.bin]) await assert.rejects(testNpmCli(value));
  await fs.writeFile(f.metadata, '{"name":"npm","version":"0"}');
  await assert.rejects(testNpmCli(f.cli), /TEST_NPM_METADATA_REQUIRES/);
  // Explicitly test the missing-input branch without inheriting a user-provided value.
  if (process.env.DSH_PROJECT_CHECK_TEST_NPM_CLI === undefined) assert.equal(await testNpmCli(undefined, 'darwin'), undefined);
});
