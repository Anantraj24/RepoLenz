import { useMemo, useState } from 'react';
import { FileCode2, Folder, FolderOpen } from 'lucide-react';
import { Badge } from '../common/Badge.jsx';
import { Card } from '../common/Card.jsx';
import { EmptyState } from '../common/EmptyState.jsx';

const STATUS_TONE = {
  analyzed: 'ok',
  parse_error: 'warn',
  failed: 'danger',
  skipped: 'neutral',
};

function buildTree(files) {
  const root = { name: '', path: '', folders: new Map(), files: [] };

  for (const file of files) {
    const parts = String(file.path || '').split('/');
    let current = root;

    for (let i = 0; i < parts.length - 1; i += 1) {
      const folderName = parts[i];
      const nextPath = current.path ? `${current.path}/${folderName}` : folderName;
      if (!current.folders.has(folderName)) {
        current.folders.set(folderName, {
          name: folderName,
          path: nextPath,
          folders: new Map(),
          files: [],
        });
      }
      current = current.folders.get(folderName);
    }

    current.files.push({
      ...file,
      name: parts[parts.length - 1] || file.path,
    });
  }

  return root;
}

function FolderNode({ node, depth = 0 }) {
  const [expanded, setExpanded] = useState(true);
  const subfolders = Array.from(node.folders.values()).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  const sortedFiles = [...node.files].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );

  return (
    <div>
      {node.name && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left font-mono text-xs font-medium hover:opacity-85"
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          aria-expanded={expanded}
        >
          {expanded ? (
            <FolderOpen className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--rl-accent)' }} />
          ) : (
            <Folder className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--rl-accent)' }} />
          )}
          <span className="truncate">{node.name}</span>
        </button>
      )}

      {expanded && (
        <div>
          {subfolders.map((folder) => (
            <FolderNode key={folder.path} node={folder} depth={node.name ? depth + 1 : depth} />
          ))}
          {sortedFiles.map((file) => (
            <div
              key={file.path}
              className="flex flex-wrap items-center justify-between gap-2 rounded px-2 py-1.5 text-xs"
              style={{ paddingLeft: `${(node.name ? depth + 1 : depth) * 16 + 8}px` }}
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileCode2
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--rl-text-secondary)' }}
                />
                <span className="truncate font-mono" title={file.path}>
                  {file.name}
                </span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                {file.lines !== null && file.lines !== undefined && (
                  <span style={{ color: 'var(--rl-text-secondary)' }}>{file.lines} lines</span>
                )}
                {file.complexity !== null && file.complexity !== undefined && (
                  <span style={{ color: 'var(--rl-text-secondary)' }}>
                    max cc {file.complexity}
                  </span>
                )}
                <Badge tone={STATUS_TONE[file.status] || 'neutral'}>{file.status}</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function FileTree({ files = [], coverage }) {
  const treeRoot = useMemo(() => buildTree(files), [files]);

  if (files.length === 0) {
    return (
      <EmptyState
        title="No scanned files"
        description="No supported JavaScript or TypeScript files were processed for this commit."
      />
    );
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Scanned repository paths</h2>
          <p className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
            Displays tracked JS/JSX/TS/TSX files in scan scope (not excluded directories such as
            node_modules or dist).
          </p>
        </div>
        {coverage && (
          <Badge tone={coverage.status === 'complete' ? 'ok' : 'warn'}>
            {coverage.analyzedFiles} analyzed / {coverage.eligibleFiles} eligible
          </Badge>
        )}
      </div>

      <div
        className="rounded-md border p-2"
        style={{
          backgroundColor: 'var(--rl-bg-canvas)',
          borderColor: 'var(--rl-border-subtle)',
        }}
      >
        <FolderNode node={treeRoot} />
      </div>
    </Card>
  );
}
