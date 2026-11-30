import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, realpath, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Context } from '@deepseek-ai/cordis';
import LocalFileSystem from '@deepseek-ai/dsh-fs-local';
import { MetadataReader } from '../dist/host.js';
import { RuntimeHost } from '../dist/host-runtime.js';
import { nodeMatches } from '../dist/toolchain.js';

// Real local fs and production snapshot; policy seam only. Synthetic CLI is NEVER executed.
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-toolchain-runtime-'));
  const ctx = new Context(); const fiber = ctx.plugin(LocalFileSystem, { cwd: root });
  t.after(async () => { try { await fiber.dispose(); } finally { await rm(root, { recursive: true, force: true }); } });
  await fiber;
  const project = join(root, 'project'); const npm = join(root, 'npm'); const bin = join(npm, 'bin');
  await mkdir(project); await mkdir(bin, { recursive: true });
  await writeFile(join(project, 'package.json'), '{"scripts":{"test":"MUST_NOT_EXECUTE"}}');
  await writeFile(join(project, '.dsh-project-check.json'), '{"version":1,"tasks":[{"id":"test","name":"Test","script":"test","args":[]}]}');
  const cli = join(bin, 'npm-cli.js'); const metadata = join(npm, 'package.json');
  await writeFile(cli, 'MUST_NOT_EXECUTE');
  await writeFile(metadata, '{"name":"npm","version":"11.16.0"}');
  const reader = new MetadataReader(ctx.fs, await ctx.fs.resolve(project));
  const capabilities = { fs: ctx.fs, sandboxPolicy: { resolve: () => ({ mode: 'read-only', workspaceRoot: project }) },
    subprocess: { spawn() { assert.fail('snapshot must not spawn'); } } };
  return { root, project, cli, bin, metadata, host: config => new RuntimeHost(capabilities, reader, { npmCliPath: cli, ...config }),
    exec: { signal: new AbortController().signal } };
}

test('runtime toolchain: real snapshot exact metadata gate and CLI fingerprint without execution', async t => {
  const f = await fixture(t); const host = f.host();
  if (!nodeMatches(process.version)) {
    await assert.rejects(host.snapshot(f.project, f.exec), /NODE_VERSION_OR_WORLD_MISMATCH/);
    t.diagnostic('Node mismatch refusal verified; matching snapshot requires the exact Node.'); return;
  }
  const first = await host.snapshot(f.project, f.exec);
  assert.equal(first.path, await realpath(f.project));
  assert.equal(first.nodeExecutable, await realpath(process.execPath));
  assert.equal(first.npmCliPath, await realpath(f.cli));
  await writeFile(f.cli, 'CHANGED_BUT_NEVER_EXECUTED');
  assert.notEqual((await host.snapshot(f.project, f.exec)).fingerprint, first.fingerprint);
  for (const metadata of ['{"name":"other","version":"11.16.0"}', '{"name":"npm","version":"11.16.1"}']) {
    await writeFile(f.metadata, metadata);
    await assert.rejects(host.snapshot(f.project, f.exec), /NPM_VERSION_MISMATCH/);
  }
  await assert.rejects(f.host({ nodeExecutable: f.cli }).snapshot(f.project, f.exec), /NODE_VERSION_OR_WORLD_MISMATCH/);
});

test('runtime toolchain: canonical CLI alias reads real package, not fake alias metadata', async t => {
  if (!nodeMatches(process.version)) { t.skip('Exact Node unavailable; matching alias snapshot remains unverified.'); return; }
  const f = await fixture(t); const alias = join(f.root, 'alias'); await mkdir(alias);
  try { await symlink(f.bin, join(alias, 'bin'), process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) { if (['EPERM', 'EACCES'].includes(error.code)) { t.skip('Cannot create alias; runtime alias unverified.'); return; } throw error; }
  await writeFile(join(alias, 'package.json'), '{"name":"fake","version":"0"}');
  const snapshot = await f.host({ npmCliPath: join(alias, 'bin', 'npm-cli.js') }).snapshot(f.project, f.exec);
  assert.equal(snapshot.npmCliPath, await realpath(f.cli));
  assert.equal(snapshot.path, await realpath(f.project));
});
