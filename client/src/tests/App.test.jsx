import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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

describe('P0 client routing and shell', () => {
  it('renders the landing overview and displays live /api/health state', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { status: 'ok' } }),
    });

    renderAt('/');

    expect(
      screen.getByRole('heading', {
        name: /explainable static analysis for public javascript and typescript repositories/i,
      }),
    ).toBeTruthy();

    expect(await screen.findByText(/API ready \(ok\)/i)).toBeTruthy();
  });

  it('renders NotFoundPage for unknown client routes', () => {
    renderAt('/does-not-exist');
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeTruthy();
  });
});
