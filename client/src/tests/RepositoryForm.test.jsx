import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RepositoryForm } from '../components/analysis/RepositoryForm.jsx';

afterEach(() => {
  cleanup();
});

describe('RepositoryForm', () => {
  it('validates GitHub URLs and rejects invalid hosts or query strings', async () => {
    const user = userEvent.setup();
    const onInspect = vi.fn();
    const onSubmitAnalysis = vi.fn();

    render(<RepositoryForm onInspect={onInspect} onSubmitAnalysis={onSubmitAnalysis} />);

    const input = screen.getByLabelText(/public github repository url/i);
    await user.type(input, 'http://evil.example/acme/demo');
    await user.click(screen.getByRole('button', { name: /analyze repository/i }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(onSubmitAnalysis).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, 'https://github.com/acme/demo.git/');
    await user.click(screen.getByRole('button', { name: /preview metadata/i }));
    expect(onInspect).toHaveBeenCalledWith('https://github.com/acme/demo');

    await user.click(screen.getByRole('button', { name: /analyze repository/i }));
    expect(onSubmitAnalysis).toHaveBeenCalledWith('https://github.com/acme/demo');
  });

  it('renders indeterminate loading, metadata preview, and rate-limit error states', () => {
    const { rerender } = render(
      <RepositoryForm
        isSubmitting
        inspectResult={{
          fullName: 'acme/demo',
          defaultBranch: 'main',
          commitSha: '1234567abcdef',
          stars: 12,
          forks: 4,
          primaryLanguage: 'TypeScript',
        }}
      />,
    );

    expect(screen.getByRole('status').textContent).toContain('Running bounded static analysis');

    rerender(
      <RepositoryForm
        submitError={{ message: 'GitHub API rate limit exceeded.', retryAfter: 45 }}
        inspectResult={{
          fullName: 'acme/demo',
          defaultBranch: 'main',
          commitSha: '1234567abcdef',
          stars: 12,
          forks: 4,
          primaryLanguage: 'TypeScript',
        }}
      />,
    );

    expect(screen.getByRole('alert').textContent).toContain('Retry after approximately 45 second');
    expect(screen.getByText('acme/demo')).toBeTruthy();
    expect(screen.getByText('1234567')).toBeTruthy();
  });
});
