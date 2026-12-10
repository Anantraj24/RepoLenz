import { describe, expect, it } from 'vitest';
import { countPhysicalLines, parseSourceFile } from '../../src/analysis/parser.js';
import { extractImportsFromAst } from '../../src/analysis/extractImports.js';

describe('parser and import extraction', () => {
  it('counts physical lines accurately including empty files', () => {
    expect(countPhysicalLines('')).toBe(0);
    expect(countPhysicalLines('\n')).toBe(1);
    expect(countPhysicalLines('const a = 1;\n')).toBe(1);
    expect(countPhysicalLines('const a = 1;\r\nconst b = 2;\r\n')).toBe(2);
  });

  it('parses ESM, CJS, TypeScript, and JSX and catches syntax errors cleanly', () => {
    const tsx = parseSourceFile(
      'src/App.tsx',
      `import type { Props } from './types';
import { useState } from 'react';
export function App({ title }: Props) {
  const [n] = useState(0);
  return <main>{title}: {n}</main>;
}
`,
    );
    expect(tsx.ok).toBe(true);
    expect(tsx.isTypeScript).toBe(true);
    expect(tsx.physicalLines).toBe(6);

    const extractedTsx = extractImportsFromAst(tsx.ast);
    expect(extractedTsx.imports).toHaveLength(2);
    expect(extractedTsx.imports[0].importKind).toBe('type');
    expect(extractedTsx.imports[1].importKind).toBe('value');

    const cjs = parseSourceFile(
      'src/legacy.cjs',
      `const path = require('node:path');
const dyn = import('./lazy.js');
const badDyn = import(variablePath);
const badReq = require(dynamicMod);
export { foo } from './reexport';
export * from './all';
`,
    );
    expect(cjs.ok).toBe(true);
    const extractedCjs = extractImportsFromAst(cjs.ast);
    expect(extractedCjs.imports.map((i) => [i.kind, i.source])).toEqual([
      ['require', 'node:path'],
      ['dynamic_import', './lazy.js'],
      ['reexport', './reexport'],
      ['reexport', './all'],
    ]);
    expect(extractedCjs.unsupportedImports).toHaveLength(2);

    const broken = parseSourceFile('src/broken.ts', 'export const x = (;\n');
    expect(broken.ok).toBe(false);
    expect(broken.error.line).toBe(1);
    expect(broken.physicalLines).toBe(1);
  });
});
