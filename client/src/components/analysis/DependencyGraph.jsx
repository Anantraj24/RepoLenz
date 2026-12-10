import { useMemo, useState } from 'react';
import { Background, Controls, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Card } from '../common/Card.jsx';
import { Button } from '../common/Button.jsx';
import { Badge } from '../common/Badge.jsx';
import { EmptyState } from '../common/EmptyState.jsx';
import { DependencyNode } from './DependencyNode.jsx';
import { CycleGroups } from './CycleGroups.jsx';
import { buildReactFlowGraph } from '../../utils/graphLayout.js';

const NODE_TYPES = {
  dependencyNode: DependencyNode,
};

export function DependencyGraph({ graph }) {
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [activeCycleIndex, setActiveCycleIndex] = useState(null);
  const [showCyclesOnly, setShowCyclesOnly] = useState(false);

  const cycleGroups = useMemo(() => graph?.cycleGroups || [], [graph]);
  const highlightedCycle =
    activeCycleIndex !== null && cycleGroups[activeCycleIndex]
      ? cycleGroups[activeCycleIndex]
      : null;

  const { nodes, edges } = useMemo(
    () =>
      buildReactFlowGraph({
        graph,
        highlightedCycle,
        selectedNodeId,
        showCyclesOnly,
      }),
    [graph, highlightedCycle, selectedNodeId, showCyclesOnly],
  );

  const selectedNodeInfo = useMemo(() => {
    if (!selectedNodeId || !graph) return null;
    const node = (graph.nodes || []).find((n) => n.id === selectedNodeId);
    if (!node) return null;
    const outgoing = (graph.edges || [])
      .filter((e) => e.source === selectedNodeId)
      .map((e) => e.target);
    const incoming = (graph.edges || [])
      .filter((e) => e.target === selectedNodeId)
      .map((e) => e.source);
    return { node, outgoing, incoming };
  }, [selectedNodeId, graph]);

  if (!graph || !Array.isArray(graph.nodes) || graph.nodes.length === 0) {
    return (
      <EmptyState
        title="No internal module graph"
        description="No analyzed JavaScript or TypeScript files are available to render an import graph."
      />
    );
  }

  return (
    <div className="space-y-5">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Directed module import graph</h2>
            <p className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
              Arrows point from importer to imported file across parsed repository modules. Zoom,
              pan, or select a node to inspect edges.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cycleGroups.length > 0 && (
              <Button
                variant={showCyclesOnly ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setShowCyclesOnly((prev) => !prev)}
              >
                {showCyclesOnly ? 'Show all files' : 'Show cycle files only'}
              </Button>
            )}
            {(selectedNodeId !== null || activeCycleIndex !== null) && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelectedNodeId(null);
                  setActiveCycleIndex(null);
                }}
              >
                Clear selection
              </Button>
            )}
          </div>
        </div>

        <div
          className="h-[460px] w-full overflow-hidden rounded-md border"
          style={{
            backgroundColor: 'var(--rl-bg-canvas)',
            borderColor: 'var(--rl-border-subtle)',
          }}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            nodesDraggable={false}
            fitView
            onNodeClick={(_event, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
          >
            <Background gap={20} size={1} />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>

        {selectedNodeInfo && (
          <div
            className="rounded-md border p-4 text-xs"
            style={{
              backgroundColor: 'var(--rl-bg-elevated)',
              borderColor: 'var(--rl-border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all font-mono text-sm font-semibold">
                {selectedNodeInfo.node.path}
              </span>
              <span className="tabular-nums" style={{ color: 'var(--rl-text-secondary)' }}>
                {selectedNodeInfo.node.lines} lines · max complexity{' '}
                {selectedNodeInfo.node.complexity ?? 'N/A'}
              </span>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <h4 className="font-semibold">Imports ({selectedNodeInfo.outgoing.length})</h4>
                {selectedNodeInfo.outgoing.length === 0 ? (
                  <p className="mt-1" style={{ color: 'var(--rl-text-secondary)' }}>
                    None
                  </p>
                ) : (
                  <ul className="mt-1 space-y-1 font-mono">
                    {selectedNodeInfo.outgoing.map((target) => (
                      <li key={target} className="break-all">
                        {target}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h4 className="font-semibold">Imported by ({selectedNodeInfo.incoming.length})</h4>
                {selectedNodeInfo.incoming.length === 0 ? (
                  <p className="mt-1" style={{ color: 'var(--rl-text-secondary)' }}>
                    None
                  </p>
                ) : (
                  <ul className="mt-1 space-y-1 font-mono">
                    {selectedNodeInfo.incoming.map((source) => (
                      <li key={source} className="break-all">
                        {source}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <CycleGroups
          cycleGroups={cycleGroups}
          activeIndex={activeCycleIndex}
          onSelectCycle={setActiveCycleIndex}
        />

        <Card className="space-y-4">
          <h3 className="text-sm font-semibold">External, built-in & unknown imports</h3>

          <div>
            <h4 className="text-xs font-medium" style={{ color: 'var(--rl-text-secondary)' }}>
              External npm packages ({graph.externalPackages?.length ?? 0})
            </h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(graph.externalPackages || []).length === 0 ? (
                <span className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
                  None observed
                </span>
              ) : (
                graph.externalPackages.map((pkg) => (
                  <Badge key={pkg} tone="neutral">
                    <span className="font-mono">{pkg}</span>
                  </Badge>
                ))
              )}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-medium" style={{ color: 'var(--rl-text-secondary)' }}>
              Node built-in modules ({graph.builtinModules?.length ?? 0})
            </h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(graph.builtinModules || []).length === 0 ? (
                <span className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
                  None observed
                </span>
              ) : (
                graph.builtinModules.map((mod) => (
                  <Badge key={mod} tone="neutral">
                    <span className="font-mono">{mod}</span>
                  </Badge>
                ))
              )}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-medium" style={{ color: 'var(--rl-text-secondary)' }}>
              Unknown / unsupported imports ({graph.unknownImports?.length ?? 0})
            </h4>
            {(graph.unknownImports || []).length === 0 ? (
              <p className="mt-1 text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
                None observed
              </p>
            ) : (
              <ul className="mt-2 max-h-44 space-y-1.5 overflow-y-auto text-xs">
                {graph.unknownImports.map((item, idx) => (
                  <li
                    key={`${item.path}-${item.line}-${idx}`}
                    className="rounded border px-2.5 py-1.5"
                    style={{
                      backgroundColor: 'var(--rl-bg-elevated)',
                      borderColor: 'var(--rl-border-subtle)',
                    }}
                  >
                    <div className="break-all font-mono">
                      {item.path}
                      {item.line ? `:${item.line}` : ''} —{' '}
                      {item.specifier || '(dynamic expression)'}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--rl-text-secondary)' }}>
                      Reason: {item.reason}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
