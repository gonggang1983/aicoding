/** Execution baseline, not a deployment override or a claim of artifact provenance. */
export const executionVersions = Object.freeze({ node: '24.18.0', npm: '11.16.0' });

export function nodeMatches(version: string): boolean {
  return version === `v${executionVersions.node}`;
}

export function npmMatches(value: unknown): boolean {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.getOwnPropertyDescriptor(value, 'name')?.value === 'npm'
    && Object.getOwnPropertyDescriptor(value, 'version')?.value === executionVersions.npm;
}
