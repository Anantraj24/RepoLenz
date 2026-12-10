import { describe, expect, it } from 'vitest';
import { buildDependencyGraph } from '../../src/analysis/buildGraph.js';
import { detectCycleGroups } from '../../src/analysis/detectCycles.js';

describe('buildDependencyGraph and detectCycleGroups (Tarjan SCC)', () => {
  it('returns no cycles for a DAG and deduplicates edges', () => {
    const graph = buildDependencyGraph([
      {
        path: 'src/index.js',
        physicalLines: 5,
        maxComplexity: 1,
        resolvedImports: [
          { resolution: { category: 'internal', resolvedPath: 'src/a.js' } },
          { resolution: { category: 'internal', resolvedPath: 'src/a.js' } },
          { resolution: { category: 'external', packageName: 'zod' } },
        ],
      },
      { path: 'src/a.js', physicalLines: 4, maxComplexity: 1, resolvedImports: [] },
    ]);

    expect(graph.edges).toEqual([{ source: 'src/index.js', target: 'src/a.js' }]);
    expect(detectCycleGroups(graph.nodes, graph.edges)).toEqual([]);
  });

  it('detects two-file cycles, three-file SCCs, and self-loops deterministically', () => {
    const nodes = [
      { id: 'a.js' },
      { id: 'b.js' },
      { id: 'c.js' },
      { id: 'd.js' },
      { id: 'e.js' },
      { id: 'self.js' },
      { id: 'leaf.js' },
    ];
    const edges = [
      { source: 'a.js', target: 'b.js' },
      { source: 'b.js', target: 'a.js' },
      { source: 'c.js', target: 'd.js' },
      { source: 'd.js', target: 'e.js' },
      { source: 'e.js', target: 'c.js' },
      { source: 'self.js', target: 'self.js' },
      { source: 'a.js', target: 'leaf.js' },
    ];

    expect(detectCycleGroups(nodes, edges)).toEqual([
      ['a.js', 'b.js'],
      ['c.js', 'd.js', 'e.js'],
      ['self.js'],
    ]);
  });
});
