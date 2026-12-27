import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CloseWindowDialog from './CloseWindowDialog.svelte';

afterEach(() => cleanup());

describe('CloseWindowDialog', () => {
  it('offers save all, discard and close, and cancel actions', async () => {
    const onsaveall = vi.fn().mockResolvedValue(undefined);
    const ondiscard = vi.fn().mockResolvedValue(undefined);
    const oncancel = vi.fn();

    render(CloseWindowDialog, {
      props: { dirtyCount: 2, onsaveall, ondiscard, oncancel },
    });

    expect(screen.getByText(/2 documents have unsaved changes/)).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Save all' }));
    await waitFor(() => expect(onsaveall).toHaveBeenCalledOnce());

    await fireEvent.click(
      screen.getByRole('button', { name: 'Discard and close' }),
    );
    await waitFor(() => expect(ondiscard).toHaveBeenCalledOnce());

    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(oncancel).toHaveBeenCalledOnce();
  });

  it('does not report unsaved documents when every document is saved', () => {
    render(CloseWindowDialog, {
      props: {
        dirtyCount: 0,
        onsaveall: vi.fn(),
        ondiscard: vi.fn(),
        oncancel: vi.fn(),
      },
    });

    expect(screen.getByText(/All documents are saved/)).toBeTruthy();
    expect(screen.queryByText(/have unsaved changes/)).toBeNull();
  });

  it('shows save errors without closing', () => {
    render(CloseWindowDialog, {
      props: {
        dirtyCount: 1,
        errorMessage: 'Disk full',
        onsaveall: vi.fn(),
        ondiscard: vi.fn(),
        oncancel: vi.fn(),
      },
    });

    expect(screen.getByRole('alert').textContent).toContain('Disk full');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
