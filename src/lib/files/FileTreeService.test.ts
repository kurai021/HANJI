import { describe, expect, it, vi } from 'vitest';
import { MemoryPlatform } from '../platform';
import { FileTreeService } from './FileTreeService';

function setup(initialFiles: Record<string, string> = {}) {
  const platform = new MemoryPlatform(initialFiles);
  const service = new FileTreeService(platform);
  return { platform, service };
}

describe('FileTreeService', () => {
  it('opens a folder and lazy-loads directories', async () => {
    const { service } = setup({
      '/notes/a.md': 'A',
      '/notes/sub/b.md': 'B',
      '/notes/.git/config': 'ignored',
      '/notes/node_modules/pkg/index.js': 'ignored',
    });

    await service.openPath('/notes');
    expect(service.getSnapshot().root).toBe('/notes');
    expect(
      service.getSnapshot().entries['/notes'].map((entry) => entry.name),
    ).toEqual(['sub', 'a.md']);

    await service.toggle('/notes/sub');
    expect(service.getSnapshot().expanded).toContain('/notes/sub');
    expect(
      service.getSnapshot().entries['/notes/sub'].map((entry) => entry.name),
    ).toEqual(['b.md']);
  });

  it('opens a folder through the native picker', async () => {
    const { platform, service } = setup({ '/notes/a.md': 'A' });
    platform.openFolderQueue.push('/notes');

    await expect(service.openFolder()).resolves.toBe('/notes');
    expect(service.getSnapshot().root).toBe('/notes');
  });

  it('creates Markdown files and validates new names', async () => {
    const { platform, service } = setup({ '/notes/a.md': 'A' });
    await service.openPath('/notes');

    const path = await service.createFile('/notes', 'new-note');
    expect(path).toBe('/notes/new-note.md');
    await expect(platform.exists(path)).resolves.toBe(true);

    await expect(service.createFile('/notes', '../escape')).rejects.toThrow(
      'Name contains invalid characters',
    );
  });

  it('creates and renames directories', async () => {
    const { platform, service } = setup({ '/notes/a.md': 'A' });
    await service.openPath('/notes');

    const directory = await service.createDirectory('/notes', 'drafts');
    expect(directory).toBe('/notes/drafts');
    await expect(platform.exists('/notes/drafts')).resolves.toBe(true);

    const renamed = await service.rename('/notes/drafts', 'archive');
    expect(renamed).toBe('/notes/archive');
    await expect(platform.exists('/notes/archive')).resolves.toBe(true);
    await expect(platform.exists('/notes/drafts')).resolves.toBe(false);
  });

  it('moves entries to trash and refreshes the parent', async () => {
    const { platform, service } = setup({ '/notes/a.md': 'A' });
    await service.openPath('/notes');

    await service.moveToTrash('/notes/a.md');

    expect(platform.trashed).toContain('/notes/a.md');
    expect(service.getSnapshot().entries['/notes']).toEqual([]);
  });

  it('collects files recursively while excluding system directories', async () => {
    const { service } = setup({
      '/notes/a.md': 'A',
      '/notes/sub/b.md': 'B',
      '/notes/.git/config': 'ignored',
      '/notes/node_modules/pkg/index.js': 'ignored',
    });
    await service.openPath('/notes');

    const files = await service.collectFiles();
    expect(files.map((entry) => entry.path).sort()).toEqual([
      '/notes/a.md',
      '/notes/sub/b.md',
    ]);
  });

  it('does not follow symlinks, cycles, or paths outside the root', async () => {
    const { service, platform } = setup();
    const entries = {
      '/notes': [
        { name: 'a.md', path: '/notes/a.md', kind: 'file' as const },
        {
          name: 'linked',
          path: '/notes/linked',
          kind: 'symlink' as const,
        },
        {
          name: 'loop',
          path: '/notes/loop',
          kind: 'directory' as const,
        },
        {
          name: 'outside',
          path: '/outside',
          kind: 'directory' as const,
        },
      ],
      '/notes/loop': [
        {
          name: 'again',
          path: '/notes/loop/again',
          kind: 'directory' as const,
        },
        {
          name: 'back',
          path: '/notes',
          kind: 'directory' as const,
        },
      ],
      '/notes/loop/again': [
        { name: 'b.md', path: '/notes/loop/again/b.md', kind: 'file' as const },
      ],
      '/outside': [
        {
          name: 'secret.md',
          path: '/outside/secret.md',
          kind: 'file' as const,
        },
      ],
    };
    vi.spyOn(platform, 'readDirectory').mockImplementation(
      async (path) => entries[path as keyof typeof entries] ?? [],
    );

    await service.openPath('/notes');
    const files = await service.collectFiles();

    expect(files.map((entry) => entry.path)).toEqual([
      '/notes/a.md',
      '/notes/loop/again/b.md',
    ]);
  });

  it('stops collecting at the requested file limit', async () => {
    const { service } = setup({
      '/notes/a.md': 'A',
      '/notes/b.md': 'B',
    });
    await service.openPath('/notes');

    const files = await service.collectFiles(1);
    expect(files).toHaveLength(1);
  });
});
