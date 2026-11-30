import assert from 'node:assert/strict';

// Explicit release surface: do not derive expected files from dist or pack output.
const modules = [
  'config', 'coordinator', 'git', 'host-runtime', 'host', 'index', 'limits', 'plan',
  'project', 'redact', 'report', 'runner', 'schemas', 'toolchain', 'tools', 'types',
];
export const expectedPackageFiles = Object.freeze([
  'README.md', 'cordis.patch.example.yml', 'package.json',
  ...modules.flatMap(name => [`dist/${name}.js`, `dist/${name}.d.ts`]),
].sort());

export function assertPackageManifest(packed) {
  assert.equal(packed.entryCount, expectedPackageFiles.length);
  assert.deepEqual(packed.files.map(file => file.path).sort(), expectedPackageFiles);
}
