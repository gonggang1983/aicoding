import { lstat, realpath, readFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { executionVersions, npmMatches } from '../../dist/toolchain.js';

/** Test-only input. Never search PATH, projects, Homebrew or personal directories. */
export async function testNpmCli(value = process.env.DSH_PROJECT_CHECK_TEST_NPM_CLI, platform = process.platform) {
  if (value === undefined) {
    if (platform !== 'win32') return undefined;
    value = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  }
  if (!isAbsolute(value)) throw new Error('TEST_NPM_CLI_MUST_BE_ABSOLUTE');
  const canonical = await realpath(value);
  if (!(await lstat(canonical)).isFile()) throw new Error('TEST_NPM_CLI_NOT_FILE');
  const metadata = join(dirname(canonical), '..', 'package.json');
  const info = await lstat(metadata);
  if (!info.isFile() || info.size > 1024 * 1024) throw new Error('TEST_NPM_METADATA_NOT_FILE_OR_TOO_LARGE');
  const bytes = await readFile(metadata);
  const pkg = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (!npmMatches(pkg)) throw new Error(`TEST_NPM_METADATA_REQUIRES_${executionVersions.npm}`);
  return value; // preserve the input alias; expectations independently canonicalize it
}
