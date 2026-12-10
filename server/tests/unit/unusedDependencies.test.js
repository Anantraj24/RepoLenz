import { describe, expect, it } from 'vitest';
import { detectUnusedDependencies } from '../../src/analysis/detectUnusedDependencies.js';

describe('detectUnusedDependencies', () => {
  const manifest = {
    name: 'demo',
    dependencies: {
      '@scope/sdk': '^1.0.0',
      chalk: '^5.0.0',
      zod: '^4.0.0',
    },
    devDependencies: {
      vitest: '^5.0.0',
      eslint: '^10.0.0',
    },
  };

  it('flags runtime dependency candidates only when manifest is valid and coverage is complete, excluding devDependencies', () => {
    const result = detectUnusedDependencies({
      manifest,
      manifestStatus: 'ok',
      coverageComplete: true,
      observedExternalPackages: new Set(['@scope/sdk', 'zod']),
    });

    expect(result).toEqual({
      available: true,
      unavailableReason: null,
      candidates: ['chalk'],
    });
  });

  it('marks rule unavailable when manifest is missing/invalid or coverage is incomplete', () => {
    expect(
      detectUnusedDependencies({
        manifest: null,
        manifestStatus: 'missing',
        coverageComplete: true,
        observedExternalPackages: new Set(),
      }),
    ).toEqual({
      available: false,
      unavailableReason: 'manifest_missing',
      candidates: [],
    });

    expect(
      detectUnusedDependencies({
        manifest,
        manifestStatus: 'ok',
        coverageComplete: false,
        observedExternalPackages: new Set(['zod']),
      }),
    ).toEqual({
      available: false,
      unavailableReason: 'incomplete_coverage',
      candidates: [],
    });
  });
});
