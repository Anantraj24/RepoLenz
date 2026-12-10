import { describe, expect, it } from 'vitest';
import { selectRepositoryFiles } from '../../src/analysis/selectFiles.js';

describe('selectRepositoryFiles', () => {
  it('excludes non-regular blobs, excluded directories, minified files, declarations, and oversized files', () => {
    const entries = [
      { path: 'src', type: 'tree', mode: '040000', sha: 'tree1' },
      { path: 'symlink.js', type: 'blob', mode: '120000', sha: 's1', size: 20 },
      { path: 'submodule', type: 'commit', mode: '160000', sha: 'sub1', size: 0 },
      { path: 'node_modules/pkg/index.js', type: 'blob', mode: '100644', sha: 'nm1', size: 100 },
      { path: 'dist/bundle.js', type: 'blob', mode: '100644', sha: 'd1', size: 100 },
      { path: 'coverage/lcov.js', type: 'blob', mode: '100644', sha: 'c1', size: 100 },
      { path: '.next/server.js', type: 'blob', mode: '100644', sha: 'n1', size: 100 },
      { path: 'vendor/lib.js', type: 'blob', mode: '100644', sha: 'v1', size: 100 },
      { path: 'src/types.d.ts', type: 'blob', mode: '100644', sha: 'dts1', size: 100 },
      { path: 'src/vendor.min.js', type: 'blob', mode: '100644', sha: 'min1', size: 100 },
      { path: 'src/huge.ts', type: 'blob', mode: '100644', sha: 'big1', size: 120 * 1024 },
      { path: 'README.md', type: 'blob', mode: '100644', sha: 'md1', size: 500 },
      { path: 'package.json', type: 'blob', mode: '100644', sha: 'pkg1', size: 400 },
      { path: 'tests/app.test.js', type: 'blob', mode: '100644', sha: 't1', size: 200 },
      { path: 'src/index.ts', type: 'blob', mode: '100644', sha: 'idx1', size: 300 },
      { path: 'bin/cli.mjs', type: 'blob', mode: '100755', sha: 'cli1', size: 150 },
    ];

    const result = selectRepositoryFiles(entries);

    expect(result.manifestEntry?.path).toBe('package.json');
    expect(result.selectedFiles.map((f) => f.path)).toEqual([
      'src/index.ts',
      'bin/cli.mjs',
      'tests/app.test.js',
    ]);
    expect(result.eligibleFilesCount).toBe(4);
    expect(result.knownSourcePaths.has('src/huge.ts')).toBe(true);
    expect(result.skippedReasons).toEqual({
      non_regular_blob: 2,
      excluded_directory: 5,
      excluded_generated_or_minified: 2,
      file_too_large: 1,
    });
  });

  it('caps selected files at maxFiles and tree entries at maxTreeEntries deterministically', () => {
    const entries = [];
    for (let i = 0; i < 60; i += 1) {
      entries.push({
        path: `src/file-${String(i).padStart(2, '0')}.js`,
        type: 'blob',
        mode: '100644',
        sha: `sha-${i}`,
        size: 100,
      });
    }

    const cappedFiles = selectRepositoryFiles(entries, { maxFiles: 40, maxTreeEntries: 10_000 });
    expect(cappedFiles.selectedFiles).toHaveLength(40);
    expect(cappedFiles.eligibleFilesCount).toBe(60);
    expect(cappedFiles.skippedReasons.file_limit_exceeded).toBe(20);
    expect(cappedFiles.treeEnumerationCapped).toBe(false);

    const cappedTree = selectRepositoryFiles(entries, { maxTreeEntries: 10, maxFiles: 40 });
    expect(cappedTree.treeEnumerationCapped).toBe(true);
    expect(cappedTree.processedEntriesCount).toBe(10);
    expect(cappedTree.selectedFiles).toHaveLength(10);
  });
});
