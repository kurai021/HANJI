import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FileTree from './FileTree.svelte';
import { FileTreeService } from './FileTreeService';
import { MemoryPlatform } from '../platform';

afterEach(() => cleanup());

function setup() {
  const platform = new MemoryPlatform({ '/notes/a.md': 'A' });
  const service = new FileTreeService(platform);
  return { service };
}

function renderTree(service: FileTreeService) {
  return render(FileTree, {
    props: {
      service,
      onopenfile: vi.fn(),
      onopenfolder: vi.fn(),
      onerror: vi.fn(),
      ondelete: vi.fn(),
      onrenamed: vi.fn(),
    },
  });
}

describe('FileTree keyboard actions', () => {
  it('creates a file or folder from the tree with Mod+N shortcuts', async () => {
    const { service } = setup();
    await service.openPath('/notes');
    renderTree(service);
    const tree = screen.getByRole('tree');

    await fireEvent.keyDown(tree, { key: 'n', ctrlKey: true });
    expect(screen.getByText('New Markdown file')).toBeTruthy();

    await fireEvent.keyDown(tree, { key: 'N', ctrlKey: true, shiftKey: true });
    expect(screen.getByText('New folder', { selector: 'label' })).toBeTruthy();
  });

  it('applies tree shortcuts from controls inside the file tree', async () => {
    const { service } = setup();
    await service.openPath('/notes');
    renderTree(service);
    const newFileButton = screen.getByRole('button', { name: 'New file' });
    newFileButton.focus();

    await fireEvent.keyDown(newFileButton, { key: 'n', ctrlKey: true });

    expect(screen.getByText('New Markdown file')).toBeTruthy();
  });

  it('keeps rename and delete available on the tree', async () => {
    const { service } = setup();
    await service.openPath('/notes');
    renderTree(service);
    const entry = await screen.findByRole('treeitem', { name: /a\.md/ });

    await fireEvent.click(entry);
    await fireEvent.keyDown(screen.getByRole('tree'), { key: 'F2' });
    expect(screen.getByText('Rename', { selector: 'label' })).toBeTruthy();

    await fireEvent.keyDown(screen.getByRole('tree'), { key: 'Delete' });
    expect(screen.getByRole('alert').textContent).toContain(
      'Move a.md to trash?',
    );
  });
});
