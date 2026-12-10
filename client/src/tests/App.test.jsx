import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mockApiFetch(overrides = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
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
      if (overrides.user) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ data: overrides.user }),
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

describe('P0/P1 client routing, health, and auth protection', () => {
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

  it('renders protected /dashboard when authenticated', async () => {
    mockApiFetch({
      user: {
        id: 'user-1',
        githubLogin: 'octocat',
        avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4',
      },
    });
    renderAt('/dashboard');

    expect(await screen.findByRole('heading', { name: /signed in as @octocat/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /sign out/i })).toBeTruthy();
  });

  it('renders NotFoundPage for unknown client routes', async () => {
    mockApiFetch();
    renderAt('/does-not-exist');
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeTruthy();
  });
});
