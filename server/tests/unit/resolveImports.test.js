import { describe, expect, it } from 'vitest';
import { resolveImportSpecifier } from '../../src/analysis/resolveImports.js';

describe('resolveImportSpecifier', () => {
  const analyzedPaths = new Set([
    'src/index.ts',
    'src/utils/format.ts',
    'src/components/index.tsx',
  ]);
  const knownSourcePaths = new Set([...analyzedPaths, 'src/skippedByLimit.js']);
  const knownBlobPaths = new Set([...knownSourcePaths, 'src/styles/app.css']);

  it('resolves exact, extension-probed, index, builtin, and scoped external packages', () => {
    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: './utils/format',
        analyzedPaths,
        knownSourcePaths,
        knownBlobPaths,
      }),
    ).toEqual({
      category: 'internal',
      resolvedPath: 'src/utils/format.ts',
      target: 'src/utils/format.ts',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: './components',
        analyzedPaths,
        knownSourcePaths,
        knownBlobPaths,
      }),
    ).toEqual({
      category: 'internal',
      resolvedPath: 'src/components/index.tsx',
      target: 'src/components/index.tsx',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: 'node:crypto',
        analyzedPaths,
      }),
    ).toEqual({
      category: 'builtin',
      target: 'crypto',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: '@tanstack/react-query/build/lib',
        analyzedPaths,
      }),
    ).toEqual({
      category: 'external',
      packageName: '@tanstack/react-query',
      target: '@tanstack/react-query',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: 'lodash/debounce',
        analyzedPaths,
      }),
    ).toEqual({
      category: 'external',
      packageName: 'lodash',
      target: 'lodash',
    });
  });

  it('distinguishes excluded limit files, non-source assets, aliases, root escapes, and incomplete trees', () => {
    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: './skippedByLimit',
        analyzedPaths,
        knownSourcePaths,
        knownBlobPaths,
      }),
    ).toEqual({
      category: 'excluded_known_file',
      resolvedPath: 'src/skippedByLimit.js',
      target: 'src/skippedByLimit.js',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: './styles/app.css',
        analyzedPaths,
        knownSourcePaths,
        knownBlobPaths,
      }),
    ).toEqual({
      category: 'non_source_asset',
      resolvedPath: 'src/styles/app.css',
      target: 'src/styles/app.css',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: '@/lib/config',
        analyzedPaths,
      }),
    ).toEqual({
      category: 'unknown',
      reason: 'alias_or_unsupported',
      target: '@/lib/config',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: '../../outside',
        analyzedPaths,
      }),
    ).toEqual({
      category: 'unresolved_relative',
      reason: 'escapes_root',
      target: '../../outside',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: './missing',
        analyzedPaths,
        knownSourcePaths,
        knownBlobPaths,
        treeMetadataComplete: false,
      }),
    ).toEqual({
      category: 'unknown_relative',
      reason: 'incomplete_tree_metadata',
      target: './missing',
    });

    expect(
      resolveImportSpecifier({
        importerPath: 'src/index.ts',
        specifier: './missing',
        analyzedPaths,
        knownSourcePaths,
        knownBlobPaths,
        treeMetadataComplete: true,
      }),
    ).toEqual({
      category: 'unresolved_relative',
      reason: 'missing_local_target',
      target: './missing',
    });
  });
});
