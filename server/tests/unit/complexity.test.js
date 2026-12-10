import { describe, expect, it } from 'vitest';
import { parseSourceFile } from '../../src/analysis/parser.js';
import { calculateComplexityFromAst } from '../../src/analysis/calculateComplexity.js';

describe('calculateComplexityFromAst', () => {
  it('returns null complexity metrics when a file defines no functions', () => {
    const parsed = parseSourceFile('src/constants.js', 'export const X = true ? 1 : 2;\n');
    expect(parsed.ok).toBe(true);
    const result = calculateComplexityFromAst(parsed.ast);
    expect(result).toEqual({
      functions: [],
      functionCount: 0,
      maxComplexity: null,
      averageComplexity: null,
      highComplexityFunctions: [],
    });
  });

  it('calculates per-function complexity without counting nested functions in parent totals', () => {
    const parsed = parseSourceFile(
      'src/calc.js',
      `export function outer(x) {
  if (x > 0) {
    return 1;
  }
  const inner = (y) => {
    if (y && y.a && y.b) {
      return y.c ? 1 : 2;
    }
    return 0;
  };
  return inner(x);
}
`,
    );
    expect(parsed.ok).toBe(true);
    const result = calculateComplexityFromAst(parsed.ast);

    // outer: base 1 + 1 if = 2
    // inner: base 1 + 1 if + 2 && + 1 ternary = 5
    expect(result.functions).toEqual([
      { name: 'outer', line: 1, complexity: 2 },
      { name: 'inner', line: 5, complexity: 5 },
    ]);
    expect(result.maxComplexity).toBe(5);
    expect(result.averageComplexity).toBe(3.5);
    expect(result.highComplexityFunctions).toEqual([]);
  });

  it('flags functions exceeding complexity 10 and excludes default switch cases', () => {
    const parsed = parseSourceFile(
      'src/high.js',
      `export function branchHeavy(v) {
  let n = 0;
  if (v.a) n += 1;
  else if (v.b) n += 2;
  for (let i = 0; i < 2; i += 1) n += i;
  for (const k in v.o) n += k.length;
  for (const item of v.arr) n += item;
  while (n < 2) n += 1;
  do { n -= 1; } while (n > 5);
  try {
    n = v.flag ? n + 1 : n - 1;
  } catch {
    n = 0;
  }
  switch (v.kind) {
    case 'a': n += 1; break;
    case 'b': n += 2; break;
    default: break;
  }
  return ((v.x && v.y) || v.z) ?? n;
}
`,
    );
    expect(parsed.ok).toBe(true);
    const result = calculateComplexityFromAst(parsed.ast);
    // base 1 + if(1) + else-if(1) + for(1) + for-in(1) + for-of(1) + while(1) + do-while(1)
    // + ternary(1) + catch(1) + 2 non-default switch cases(2) + &&(1) + ||(1) + ??(1) = 15
    expect(result.functions).toEqual([{ name: 'branchHeavy', line: 1, complexity: 15 }]);
    expect(result.highComplexityFunctions).toHaveLength(1);
  });
});
