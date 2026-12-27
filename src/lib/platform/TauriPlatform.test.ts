import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listen: vi.fn(),
  onDragDropEvent: vi.fn(),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: mocks.listen,
}));

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    onDragDropEvent: mocks.onDragDropEvent,
  }),
}));

import { TauriPlatform } from './TauriPlatform';

beforeEach(() => {
  mocks.listen.mockReset();
  mocks.onDragDropEvent.mockReset();
});

describe('TauriPlatform file events', () => {
  it('uses the native open-files event without duplicating drag-drop delivery', async () => {
    const unlisten = vi.fn();
    mocks.listen.mockResolvedValue(unlisten);
    const platform = new TauriPlatform();
    const handler = vi.fn();

    const detach = await platform.onOpenFiles(handler);
    const listener = mocks.listen.mock.calls[0]?.[1] as (event: {
      payload: string[];
    }) => void;
    listener({ payload: ['/notes/a.md'] });

    expect(handler).toHaveBeenCalledWith(['/notes/a.md']);
    expect(mocks.listen).toHaveBeenCalledWith(
      'mdwriter://open-files',
      expect.any(Function),
    );
    expect(mocks.onDragDropEvent).not.toHaveBeenCalled();
    expect(detach).toBe(unlisten);
  });
});
