export const FIXTURE_SOURCE_FILES = [
  {
    path: 'src/index.tsx',
    content: `import React from 'react';
import './polyfill';
import { z } from 'zod/v4';
import { helperA } from './a';
import { formatItem, type ItemShape } from './types';
import { unusedHelper } from './b';
import '@/aliases/theme';

export function AppView({ item }: { item: ItemShape }) {
  const parsed = z.string().safeParse(item.name);
  if (!parsed.success) {
    return <span>{formatItem(item)}</span>;
  }
  return <div>{helperA(parsed.data)}</div>;
}
`,
  },
  {
    path: 'src/a.js',
    content: `import { helperB } from './b';
import fs from 'node:fs';
import { helperC } from '@scope/toolkit/subpath';

export function helperA(input) {
  return helperB(input) + helperC(fs.constants.F_OK);
}
`,
  },
  {
    path: 'src/b.js',
    content: `const { helperA } = require('./a');

export function helperB(val) {
  return val ? String(val) : '';
}

export function unusedHelper() {
  return helperA('x');
}
`,
  },
  {
    path: 'src/types/index.ts',
    content: `export interface ItemShape {
  name: string;
}

export function formatItem(item: ItemShape): string {
  return item.name;
}
`,
  },
  {
    path: 'src/polyfill.js',
    content: '',
  },
  {
    path: 'src/complex.js',
    content: `export function evaluateRules(input) {
  let score = 0;
  if (input.a) score += 1;
  else if (input.b) score += 2;
  for (let i = 0; i < 3; i += 1) score += i;
  for (const k in input.map) { if (k) score += 1; }
  for (const v of input.list) score += v;
  while (score < 10) score += 1;
  do { score -= 1; } while (score > 20);
  try {
    score = input.flag ? score + 1 : score - 1;
  } catch {
    score = 0;
  }
  switch (input.mode) {
    case 'fast':
      score += 1;
      break;
    case 'safe':
      score += 2;
      break;
    default:
      break;
  }
  const combined = ((input.x && input.y) || input.z) ?? 1;
  const nested = () => {
    if (input.nestedA && input.nestedB) return 1;
    return 0;
  };
  return score + combined + nested();
}
`,
  },
];
