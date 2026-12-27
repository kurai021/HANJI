import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getVersion: vi.fn(),
}));

vi.mock('@tauri-apps/api/app', () => ({
  getVersion: mocks.getVersion,
}));

import AboutDialog from './AboutDialog.svelte';

afterEach(() => {
  cleanup();
  mocks.getVersion.mockReset();
});

describe('AboutDialog', () => {
  it('shows the runtime application version', async () => {
    mocks.getVersion.mockResolvedValue('26.12.2');
    render(AboutDialog, { props: { onclose: vi.fn() } });

    await waitFor(() =>
      expect(screen.getByText('Version 26.12.2')).toBeTruthy(),
    );
  });

  it('uses a neutral fallback when the runtime version is unavailable', async () => {
    mocks.getVersion.mockRejectedValue(new Error('unavailable'));
    render(AboutDialog, { props: { onclose: vi.fn() } });

    await waitFor(() =>
      expect(screen.getByText('Version unknown')).toBeTruthy(),
    );
    expect(screen.queryByText('Version 26.12.2')).toBeNull();
  });
});
