import * as localFs from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const metadataBytes = 1024 * 1024;
const manifestPath = fileURLToPath(new URL('../package.json', import.meta.url));
const messages = Object.freeze({
  ENVIRONMENT_OK: 'Node/npm metadata match. Still verify provenance, host services, approval and full enforcement.',
  ENV_ARGUMENTS: 'Supply exactly --npm-cli and one trusted absolute path to npm bin/npm-cli.js.',
  ENV_MANIFEST: 'Verify the plugin package manifest and its exact engines requirements.',
  ENV_NODE_VERSION: 'Use the exact Node version declared in the plugin engines; no automatic switching is performed.',
  ENV_NPM_METADATA: 'Verify the trusted npm package name/version against the plugin engines.',
  ENV_NOT_FILE: 'Use regular CLI and metadata files; metadata itself must not be a symbolic link.',
  ENV_TOO_LARGE: 'Verify CLI and package metadata are at most 1 MiB each.',
  ENV_UNSTABLE: 'Stop concurrent changes to the trusted files, then check again.',
  ENV_INVALID_JSON: 'Verify npm metadata is valid UTF-8 JSON.',
  ENV_READ_FAILED: 'Verify the explicitly supplied trusted CLI and its canonical package are readable.',
});
class EnvironmentError extends Error {}
function fail(code) { throw new EnvironmentError(code); }
function sameFile(a, b) {
  return a.isFile() && b.isFile() && ['dev', 'ino', 'size', 'mtimeNs', 'ctimeNs'].every(key => a[key] === b[key]);
}

/** Bounded, best-effort identity/stability check. Does not claim to eliminate TOCTOU. */
async function readStable(path, io) {
  const before = await io.lstat(path, { bigint: true });
  if (!before.isFile()) fail('ENV_NOT_FILE');
  if (before.size > BigInt(metadataBytes)) fail('ENV_TOO_LARGE');
  const file = await io.open(path, 'r');
  try {
    if (!sameFile(before, await file.stat({ bigint: true }))) fail('ENV_UNSTABLE');
    const buffer = Buffer.alloc(metadataBytes + 1);
    let size = 0;
    while (size < buffer.length) {
      const { bytesRead } = await file.read(buffer, size, buffer.length - size, size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > metadataBytes) fail('ENV_TOO_LARGE');
    if (BigInt(size) !== before.size || !sameFile(before, await file.stat({ bigint: true }))
      || !sameFile(before, await io.lstat(path, { bigint: true }))) fail('ENV_UNSTABLE');
    return buffer.subarray(0, size);
  } finally { await file.close(); }
}
function json(bytes) {
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { fail('ENV_INVALID_JSON'); }
}

/** io/nodeVersion are unit-test seams, never CLI/environment version overrides. No spawn or writes. */
export async function checkEnvironment(argv, { io = localFs, nodeVersion = process.version } = {}) {
  let code = 'ENVIRONMENT_OK';
  try {
    const manifest = json(await readStable(manifestPath, io));
    const engines = manifest?.engines;
    if (!engines || !/^\d+\.\d+\.\d+$/.test(engines.node) || !/^\d+\.\d+\.\d+$/.test(engines.npm)) fail('ENV_MANIFEST');
    // No npm-path lookup, including realpath, happens when Node is mismatched.
    if (nodeVersion !== `v${engines.node}`) fail('ENV_NODE_VERSION');
    if (argv.length !== 2 || argv[0] !== '--npm-cli' || typeof argv[1] !== 'string' || !isAbsolute(argv[1])) fail('ENV_ARGUMENTS');
    const cli = await io.realpath(argv[1]);
    await readStable(cli, io);
    // Deliberately derive metadata AFTER canonicalizing the CLI. Do not realpath metadata.
    const metadata = json(await readStable(join(dirname(cli), '..', 'package.json'), io));
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)
      || Object.getOwnPropertyDescriptor(metadata, 'name')?.value !== 'npm'
      || Object.getOwnPropertyDescriptor(metadata, 'version')?.value !== engines.npm) fail('ENV_NPM_METADATA');
  } catch (error) {
    code = error instanceof EnvironmentError && Object.hasOwn(messages, error.message) ? error.message : 'ENV_READ_FAILED';
  }
  return Object.freeze({ ok: code === 'ENVIRONMENT_OK', code, advice: messages[code] });
}

// argv[1] may retain a directory alias while ESM resolves import.meta.url.
// Prefer Node's entry identity; retain a realpath fallback for older Node versions.
const isMain = import.meta.main ?? (process.argv[1]
  ? await Promise.all([localFs.realpath(process.argv[1]), localFs.realpath(fileURLToPath(import.meta.url))])
    .then(([entry, module]) => entry === module, () => false)
  : false);
if (isMain) {
  const result = await checkEnvironment(process.argv.slice(2));
  // Fixed diagnostics only: no path, contents, provider exception or cause.
  console.log(`${result.code}: ${result.advice}`);
  process.exitCode = result.ok ? 0 : 1;
}
