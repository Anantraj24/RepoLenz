import path from 'node:path';
import { parse } from '@babel/parser';

const TYPESCRIPT_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts']);
const JSX_EXTENSIONS = new Set(['.jsx', '.tsx', '.js']);

export function countPhysicalLines(content) {
  if (typeof content !== 'string' || content.length === 0) {
    return 0;
  }
  const normalized = content.replace(/\r\n?/g, '\n');
  const trimmedTrailing = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized;
  if (trimmedTrailing.length === 0) {
    return 1;
  }
  return trimmedTrailing.split('\n').length;
}

export function getParserPlugins(filePath) {
  const ext = path.posix.extname(filePath).toLowerCase();
  const plugins = [];

  if (TYPESCRIPT_EXTENSIONS.has(ext)) {
    plugins.push('typescript');
  }
  if (ext === '.tsx' || JSX_EXTENSIONS.has(ext)) {
    plugins.push('jsx');
  }

  return plugins;
}

export function parseSourceFile(filePath, content) {
  const physicalLines = countPhysicalLines(content);
  const ext = path.posix.extname(filePath).toLowerCase();
  const isTypeScript = TYPESCRIPT_EXTENSIONS.has(ext);
  const plugins = getParserPlugins(filePath);

  try {
    const ast = parse(content, {
      sourceType: 'unambiguous',
      errorRecovery: false,
      plugins,
    });

    return {
      ok: true,
      path: filePath,
      ast,
      physicalLines,
      isTypeScript,
    };
  } catch (err) {
    return {
      ok: false,
      path: filePath,
      physicalLines,
      isTypeScript,
      error: {
        line: typeof err?.loc?.line === 'number' ? err.loc.line : null,
        column: typeof err?.loc?.column === 'number' ? err.loc.column : null,
        reason: typeof err?.reasonCode === 'string' ? err.reasonCode : 'SYNTAX_ERROR',
      },
    };
  }
}
