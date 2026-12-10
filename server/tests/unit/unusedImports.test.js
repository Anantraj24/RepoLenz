import { describe, expect, it } from 'vitest';
import { parseSourceFile } from '../../src/analysis/parser.js';
import { detectUnusedImportsFromAst } from '../../src/analysis/detectUnusedImports.js';

describe('detectUnusedImportsFromAst', () => {
  it('flags genuinely unused value imports while skipping side-effect, type-only, TS type refs, and React JSX', () => {
    const parsed = parseSourceFile(
      'src/Component.tsx',
      `import './side-effect.css';
import React from 'react';
import type { Config } from './types';
import { type HelperType, UsedTypeOnly, usedFn, unusedFn } from './helpers';
import * as TypesNS from './ns';
import { UsedInJsx, UnusedDefault } from './ui';

export function Widget(cfg: Config, extra: UsedTypeOnly, ns: TypesNS.Item): HelperType | null {
  if (!cfg) return null;
  usedFn(extra, ns);
  return <UsedInJsx />;
}
`,
    );

    expect(parsed.ok).toBe(true);
    const unused = detectUnusedImportsFromAst(parsed.ast);
    expect(unused).toEqual([
      { localName: 'unusedFn', source: './helpers', line: 4 },
      { localName: 'UnusedDefault', source: './ui', line: 6 },
    ]);
  });

  it('skips files with ambiguous dynamic scope (eval or with)', () => {
    const parsed = parseSourceFile(
      'src/ambiguous.js',
      `import { maybeUsed } from './helper';
export function run(code) {
  return eval(code);
}
`,
    );
    expect(parsed.ok).toBe(true);
    expect(detectUnusedImportsFromAst(parsed.ast)).toEqual([]);
  });
});
