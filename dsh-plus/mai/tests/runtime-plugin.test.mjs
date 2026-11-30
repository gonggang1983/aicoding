import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, readdir, realpath, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nodeMatches } from '../dist/toolchain.js';
import { testNpmCli } from './helpers/npm-cli.mjs';
import { Context } from '@deepseek-ai/cordis';
import LocalFileSystem from '@deepseek-ai/dsh-fs-local';
import SystemPrompt from '@deepseek-ai/dsh-system-prompt';
import Tools from '@deepseek-ai/dsh-tools';
import Projections from '@deepseek-ai/dsh-session-projection';
import Sessions from '@deepseek-ai/dsh-session';
import Approval from '@deepseek-ai/dsh-user-approval';
import Policy from '@deepseek-ai/dsh-sandbox-policy';
import LocalSubprocess from '@deepseek-ai/dsh-subprocess-local';
import LocalSandbox from '@deepseek-ai/dsh-sandbox-local';
import * as plugin from '../dist/index.js';

// Actual services and tool bodies; synthetic agent facade, no model-loop/UI approval claim.
test('runtime plugin: four tools, real frozen metadata, real never-policy rejection, no writes, unload', { timeout: 30000 }, async t => {
  // Validate explicit CLI input before environmental skips, so bad inputs cannot be hidden.
  const npmCliPath = await testNpmCli();
  if (!npmCliPath) { t.skip('Explicit trusted npm CLI required on non-Windows; runtime/AC-16 remains unverified.'); return; }
  if (!nodeMatches(process.version)) { t.skip('Exact Node unavailable; runtime/AC-16 remains unverified.'); return; }
  const canonicalNode = await realpath(process.execPath);
  const canonicalNpmCli = await realpath(npmCliPath);
  const root = await mkdtemp(join(tmpdir(), 'dsh-runtime-中文 ')); const ctx = new Context(); const fibers = [];
  const canonicalRoot = await realpath(root);
  const aliasParent = await mkdtemp(join(tmpdir(), 'dsh-runtime-alias-'));
  t.after(async () => {
    try { for (const fiber of fibers.reverse()) await fiber.dispose(); }
    finally { await rm(aliasParent, { recursive: true, force: true }); await rm(root, { recursive: true, force: true }); }
  });
  for (const [entry, config] of [[LocalFileSystem, { cwd: root }], [SystemPrompt, {}], [Tools, {}], [Projections, undefined], [Sessions, undefined],
    [Approval, { policy: 'never' }], [Policy, { mode: 'read-only', workspaceRoot: root }], [LocalSubprocess, undefined], [LocalSandbox, {}]]) {
    const fiber = config === undefined ? ctx.plugin(entry) : ctx.plugin(entry, config); fibers.push(fiber); await fiber;
  }
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'synthetic', scripts: { test: 'node must-not-run.js' } }));
  await writeFile(join(root, '.dsh-project-check.json'), JSON.stringify({ version: 1, tasks: [{ id: 'test', name: 'Test', script: 'test', args: [] }] }));
  const fiber = ctx.plugin(plugin, { readRoot: root, npmCliPath }); fibers.push(fiber); await fiber;
  // Child injection is lifecycle-owned; let its activation finish.
  for (let i = 0; i < 20 && !ctx.tools.get('project_check_run'); i++) await new Promise(resolve => setTimeout(resolve, 10));
  for (const name of ['discover', 'preview', 'run', 'report']) assert.ok(ctx.tools.get(`project_check_${name}`));
  assert.equal(ctx.tools.get('project_check_export'), undefined);
  const session = ctx.sessions.create(undefined, { meta: { cwd: root } }); session.append('turn/start', { turn: 1 });
  const agent = { session }; const signal = new AbortController().signal;
  const exec = args => ({ agent, signal, arguments: args });
  const preview = ctx.tools.get('project_check_preview'); const run = ctx.tools.get('project_check_run'); const report = ctx.tools.get('project_check_report');
  const args = { taskIds: ['test'] }; const plan = await preview.execute(args, exec(args));
  assert.equal(plan.projectPath, canonicalRoot);
  assert.deepEqual(plan.tasks[0].argv, [canonicalNode, canonicalNpmCli, 'run-script', 'test', '--']);
  assert.equal(plan.tasks[0].timeoutSeconds, 120);
  await t.test('real directory alias preserves canonical root and complete argv', async sub => {
    const alias = join(aliasParent, 'project');
    try { await symlink(root, alias, process.platform === 'win32' ? 'junction' : 'dir'); }
    catch (error) {
      if (['EPERM', 'EACCES'].includes(error.code)) { sub.skip('Cannot create alias; runtime alias subitem remains unverified.'); return; }
      throw error;
    }
    assert.equal(await realpath(alias), canonicalRoot);
    const aliasArgs = { projectPath: alias, taskIds: ['test'] };
    const aliasPlan = await preview.execute(aliasArgs, exec(aliasArgs));
    assert.equal(aliasPlan.projectPath, canonicalRoot);
    assert.deepEqual(aliasPlan.tasks[0].argv, [canonicalNode, canonicalNpmCli, 'run-script', 'test', '--']);
  });
  await t.test('macOS native alias preserves canonical root and complete argv', async sub => {
    if (process.platform !== 'darwin') { sub.skip('macOS unavailable; AC-16 runtime remains pending.'); return; }
    const alternate = root.startsWith('/private/var/') ? root.slice('/private'.length) : root.startsWith('/var/') ? `/private${root}` : undefined;
    if (!alternate) { sub.skip('Temporary root has no native /var alias; AC-16 runtime remains pending.'); return; }
    try { assert.equal(await realpath(alternate), canonicalRoot); }
    catch (error) { if (error.code === 'ENOENT') { sub.skip('Native alias unavailable; AC-16 runtime remains pending.'); return; } throw error; }
    for (const projectPath of [root, alternate]) {
      const aliasArgs = { projectPath, taskIds: ['test'] };
      const aliasPlan = await preview.execute(aliasArgs, exec(aliasArgs));
      assert.equal(aliasPlan.projectPath, canonicalRoot);
      assert.deepEqual(aliasPlan.tasks[0].argv, [canonicalNode, canonicalNpmCli, 'run-script', 'test', '--']);
    }
  });
  const result = await run.execute({ plan }, exec({ plan }));
  assert.equal(result.approval, 'rejected'); assert.equal(result.tasks[0].status, 'not_run'); assert.equal(result.tasks[0].startedAt, null);
  assert.equal(result.overall, 'inconclusive');
  assert.deepEqual(await report.execute({ runId: plan.planId }, exec({ runId: plan.planId })), result);
  await assert.rejects(run.execute({ plan, approved: true }, exec({ plan, approved: true })));
  await assert.rejects(preview.execute({ taskIds: [], outputPath: 'secret-report.json' }, exec({ taskIds: [] })));
  assert.deepEqual((await readdir(root)).sort(), ['.dsh-project-check.json', 'package.json']);
  await fiber.dispose();
  for (const name of ['discover', 'preview', 'run', 'report']) assert.equal(ctx.tools.get(`project_check_${name}`), undefined);
});
