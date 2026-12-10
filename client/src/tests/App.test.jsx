import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App.jsx';

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SAMPLE_REPORT = {
  id: 'report-123',
  analyzerVersion: 'v1',
  status: 'complete',
  repository: {
    githubId: '1',
    owner: 'acme',
    name: 'demo',
    fullName: 'acme/demo',
    url: 'https://github.com/acme/demo',
    defaultBranch: 'main',
    commitSha: '1234567890abcdef',
    description: 'Sample repo',
    stars: 10,
    forks: 2,
    primaryLanguage: 'JavaScript',
  },
  coverage: {
    treeTruncated: false,
    eligibleFiles: 2,
    attemptedFiles: 2,
    analyzedFiles: 2,
    skippedFiles: 0,
    parseFailures: 0,
    skippedReasons: {},
    limitations: [],
    status: 'complete',
  },
  metrics: {
    physicalLines: 30,
    functions: 2,
    imports: 1,
    maxComplexity: 12,
    averageComplexity: 7,
    analyzedFiles: 2,
    cycleGroups: 0,
  },
  graph: {
    nodes: [
      { id: 'src/index.js', path: 'src/index.js', complexity: 12, lines: 20 },
      { id: 'src/helper.js', path: 'src/helper.js', complexity: 2, lines: 10 },
    ],
    edges: [{ source: 'src/index.js', target: 'src/helper.js' }],
    cycleGroups: [],
    externalPackages: ['zod'],
    builtinModules: [],
    unknownImports: [],
  },
  files: [
    { path: 'src/helper.js', status: 'analyzed', lines: 10, complexity: 2 },
    { path: 'src/index.js', status: 'analyzed', lines: 20, complexity: 12 },
  ],
  issues: [
    {
      id: 'i1',
      ruleId: 'HIGH_COMPLEXITY',
      severity: 'medium',
      confidence: 'confirmed-pattern',
      title: 'High estimated function complexity',
      message: 'Function "run" has complexity 12.',
      path: 'src/index.js',
      line: 3,
      evidence: 'complexity 12 (> 10)',
      recommendation: 'Split function.',
    },
    {
      id: 'i2',
      ruleId: 'UNUSED_IMPORT',
      severity: 'low',
      confidence: 'confirmed-pattern',
      title: 'Unused import binding',
      message: 'Binding "x" unused.',
      path: 'src/helper.js',
      line: 1,
      evidence: 'Unused binding "x"',
      recommendation: 'Remove unused import.',
    },
  ],
  issuesOmitted: 0,
  totalIssuesCount: 2,
  score: {
    value: 95,
    provisional: false,
    version: 'v1',
    deductions: [
      { ruleId: 'HIGH_COMPLEXITY', count: 1, points: 3, maxPoints: 30, available: true },
      { ruleId: 'UNUSED_IMPORT', count: 1, points: 2, maxPoints: 20, available: true },
    ],
    unavailableRules: [],
  },
  recommendations: [],
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

function mockApiFetch(options = {}) {
  const reports = options.reports ?? [SAMPLE_REPORT];
  const onDelete = options.onDelete;

  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;

    if (url.endsWith('/api/health')) {
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ data: { status: 'ok' } }),
      };
    }

    if (url.endsWith('/api/auth/me')) {
      if (options.user) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ data: options.user }),
        };
      }
      return {
        ok: false,
        status: 401,
        headers: new Headers(),
        json: async () => ({
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Authentication is required.',
            requestId: '1',
          },
        }),
      };
    }

    if (url.includes('/api/analyses/report-123')) {
      if ((init.method || 'GET').toUpperCase() === 'DELETE') {
        onDelete?.('report-123');
        return { ok: true, status: 204, headers: new Headers() };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ data: SAMPLE_REPORT }),
      };
    }

    if (url.includes('/api/analyses')) {
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          data: {
            items: reports,
            page: 1,
            limit: 10,
            total: reports.length,
          },
        }),
      };
    }

    return {
      ok: false,
      status: 404,
      headers: new Headers(),
      json: async () => ({ error: { code: 'NOT_FOUND', message: 'Not found', requestId: '1' } }),
    };
  });
}

function renderAt(pathname) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[pathname]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('P0/P1/P5 client application flows', () => {
  it('renders the landing overview and displays live /api/health state', async () => {
    mockApiFetch();
    renderAt('/');

    expect(
      screen.getByRole('heading', {
        name: /explainable static analysis for public javascript and typescript repositories/i,
      }),
    ).toBeTruthy();

    expect(await screen.findByText(/API ready \(ok\)/i)).toBeTruthy();
  });

  it('redirects unauthenticated users from /dashboard to /login', async () => {
    mockApiFetch();
    renderAt('/dashboard');

    expect(await screen.findByRole('heading', { name: /sign in to repolenz/i })).toBeTruthy();
    const githubLink = screen.getByRole('link', { name: /continue with github/i });
    expect(githubLink.getAttribute('href')).toBe('/api/auth/github');
  });

  it('renders authenticated /dashboard with real saved reports aggregate metrics', async () => {
    mockApiFetch({
      user: {
        id: 'user-1',
        githubLogin: 'octocat',
        avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4',
      },
    });
    renderAt('/dashboard');

    expect(await screen.findByRole('heading', { name: /workspace for @octocat/i })).toBeTruthy();
    expect(await screen.findByText('acme/demo')).toBeTruthy();
    expect(screen.getByText('95 / 100')).toBeTruthy();
  });

  it('filters issues and navigates report tabs on /analyses/:id', async () => {
    const user = userEvent.setup();
    mockApiFetch({
      user: { id: 'user-1', githubLogin: 'octocat', avatarUrl: '' },
    });
    renderAt('/analyses/report-123');

    expect(await screen.findByRole('heading', { name: 'acme/demo' })).toBeTruthy();
    expect(screen.getByText('95 / 100')).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /issues/i }));
    expect(screen.getByText('High estimated function complexity')).toBeTruthy();
    expect(screen.getByText('Unused import binding')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/severity/i), 'low');
    expect(screen.queryByText('High estimated function complexity')).toBeNull();
    expect(screen.getByText('Unused import binding')).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /files/i }));
    expect(screen.getByText('helper.js')).toBeTruthy();
    expect(screen.getByText('index.js')).toBeTruthy();
  });

  it('confirms deletion before deleting a report on /history', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    mockApiFetch({
      user: { id: 'user-1', githubLogin: 'octocat', avatarUrl: '' },
      onDelete,
    });
    renderAt('/history');

    const deleteButton = await screen.findByRole('button', {
      name: /delete report for acme\/demo/i,
    });
    await user.click(deleteButton);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/delete saved report\?/i)).toBeTruthy();
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: /^delete report$/i }));
    expect(onDelete).toHaveBeenCalledWith('report-123');
  });

  it('renders NotFoundPage for unknown client routes', () => {
    mockApiFetch();
    renderAt('/does-not-exist');
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeTruthy();
  });
});
