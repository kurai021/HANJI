import { describe, expect, it, vi } from 'vitest';
import { MemoryPlatform } from '../platform';
import { DocumentManager } from './DocumentManager';
import {
  DocumentFileService,
  ExternalChangeConflictError,
  suggestedFileName,
} from './DocumentFileService';

function setup(initialFiles: Record<string, string | Uint8Array> = {}) {
  let id = 0;
  const manager = new DocumentManager({ idFactory: () => `doc-${++id}` });
  const platform = new MemoryPlatform(initialFiles);
  const service = new DocumentFileService(manager, platform);
  return { manager, platform, service };
}

function edit(manager: DocumentManager, id: string, content: string) {
  const state = manager.getEditorState(id);
  manager.updateEditorState(
    id,
    state.update({
      changes: { from: 0, to: state.doc.length, insert: content },
    }).state,
  );
}

async function expectConflict(
  promise: Promise<unknown>,
): Promise<ExternalChangeConflictError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ExternalChangeConflictError);
    return error as ExternalChangeConflictError;
  }
  throw new Error('Expected an external change conflict');
}

describe('DocumentFileService', () => {
  it('opens a selected file and reuses its existing tab', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': '# A' });
    platform.openFileQueue.push('/notes/a.md', '/notes/a.md');

    const first = await service.openFile();
    const second = await service.openFile();

    expect(first).toMatchObject({
      name: 'a.md',
      path: '/notes/a.md',
      dirty: false,
    });
    expect(second?.id).toBe(first?.id);
    expect(manager.getSnapshot().documents).toHaveLength(1);
  });

  it('reports file read failures with their path', async () => {
    const { service } = setup();

    await expect(service.openPath('/missing/a.md')).rejects.toThrow(
      'Could not open /missing/a.md',
    );
  });

  it('saves an untitled document using the save dialog', async () => {
    const { manager, platform, service } = setup();
    const document = manager.createUntitled();
    edit(manager, document.id, '# Draft');
    platform.saveFileQueue.push('/notes/draft.md');

    await expect(service.save(document.id)).resolves.toBe('saved');

    expect(manager.getDocument(document.id)).toMatchObject({
      name: 'draft.md',
      path: '/notes/draft.md',
      dirty: false,
    });
    await expect(
      platform.readTextFile('/notes/draft.md'),
    ).resolves.toMatchObject({
      content: '# Draft',
    });
  });

  it('keeps a document dirty when Save As is cancelled', async () => {
    const { manager, platform, service } = setup();
    const document = manager.createUntitled();
    edit(manager, document.id, 'draft');
    platform.saveFileQueue.push(null);

    await expect(service.save(document.id)).resolves.toBe('cancelled');
    expect(manager.getDocument(document.id)).toMatchObject({
      path: null,
      dirty: true,
    });
  });

  it('preserves BOM and CRLF when saving', async () => {
    const bytes = new Uint8Array([
      0xef,
      0xbb,
      0xbf,
      ...new TextEncoder().encode('before\r\n'),
    ]);
    const { manager, platform, service } = setup({
      '/notes/windows.md': bytes,
    });
    const document = await service.openPath('/notes/windows.md');

    edit(manager, document.id, 'after\r\n');
    await service.save(document.id);

    await expect(
      platform.readTextFile('/notes/windows.md'),
    ).resolves.toMatchObject({
      content: 'after\r\n',
      hasBom: true,
      lineEnding: 'CRLF',
    });
  });

  it('saves only dirty documents with saveAll', async () => {
    const { manager, service } = setup({
      '/notes/a.md': 'A',
      '/notes/b.md': 'B',
      '/notes/clean.md': 'Clean',
    });
    const a = await service.openPath('/notes/a.md');
    const b = await service.openPath('/notes/b.md');
    await service.openPath('/notes/clean.md');

    edit(manager, a.id, 'A edited');
    edit(manager, b.id, 'B edited');

    await expect(service.saveAll()).resolves.toBe(2);
    expect(manager.getDocument(a.id)?.dirty).toBe(false);
    expect(manager.getDocument(b.id)?.dirty).toBe(false);
  });

  it('keeps edits made during an in-flight save dirty', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    edit(manager, document.id, 'first edit');

    let releaseWrite: () => void = () => undefined;
    let markWriteStarted: () => void = () => undefined;
    const writeStarted = new Promise<void>((resolve) => {
      markWriteStarted = resolve;
    });
    const originalWrite = platform.writeTextFile.bind(platform);
    vi.spyOn(platform, 'writeTextFile').mockImplementationOnce(
      async (path, content, options) => {
        markWriteStarted();
        await new Promise<void>((resolve) => {
          releaseWrite = resolve;
        });
        await originalWrite(path, content, options);
      },
    );

    const saving = service.save(document.id);
    await writeStarted;
    edit(manager, document.id, 'second edit');
    releaseWrite();
    await expect(saving).resolves.toBe('saved');

    expect(manager.getEditorState(document.id).sliceDoc(0)).toBe('second edit');
    expect(manager.isDirty(document.id)).toBe(true);
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'first edit',
    });
  });

  it('requires explicit overwrite when a dirty document changed externally', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    edit(manager, document.id, 'local edit');
    await platform.writeTextFile('/notes/a.md', 'external edit');

    const conflict = await expectConflict(service.save(document.id));
    expect(conflict.version).toMatchObject({
      state: 'present',
      content: 'external edit',
    });
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'external edit',
    });
    expect(manager.isDirty(document.id)).toBe(true);

    await expect(
      service.save(document.id, {
        resolveConflict: {
          strategy: 'overwrite',
          expectedVersion: conflict.version,
        },
      }),
    ).resolves.toBe('saved');
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'local edit',
    });
    expect(manager.isDirty(document.id)).toBe(false);
  });

  it('rejects an overwrite authorized for an older disk version', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    edit(manager, document.id, 'local edit');

    await platform.writeTextFile('/notes/a.md', 'version B');
    const firstConflict = await expectConflict(service.save(document.id));

    await platform.writeTextFile('/notes/a.md', 'version C');
    const staleAuthorization = await expectConflict(
      service.save(document.id, {
        resolveConflict: {
          strategy: 'overwrite',
          expectedVersion: firstConflict.version,
        },
      }),
    );

    expect(staleAuthorization).toMatchObject({
      kind: 'changed',
      authorizationRejected: true,
    });
    expect(staleAuthorization.version).toMatchObject({
      state: 'present',
      content: 'version C',
    });
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'version C',
    });
    expect(manager.isDirty(document.id)).toBe(true);

    await expect(
      service.save(document.id, {
        resolveConflict: {
          strategy: 'overwrite',
          expectedVersion: staleAuthorization.version,
        },
      }),
    ).resolves.toBe('saved');
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'local edit',
    });
  });

  it('rejects an overwrite when the file version changed with identical content', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    edit(manager, document.id, 'local edit');
    await platform.writeTextFile('/notes/a.md', 'same external text');
    const firstConflict = await expectConflict(service.save(document.id));
    expect(firstConflict.version).toMatchObject({
      state: 'present',
      identity: expect.any(String),
    });

    await platform.writeTextFile('/notes/a.md', 'same external text');
    const staleAuthorization = await expectConflict(
      service.save(document.id, {
        resolveConflict: {
          strategy: 'overwrite',
          expectedVersion: firstConflict.version,
        },
      }),
    );

    expect(staleAuthorization).toMatchObject({
      kind: 'changed',
      authorizationRejected: true,
    });
    expect(staleAuthorization.version).toMatchObject({
      state: 'present',
      content: 'same external text',
      identity: expect.any(String),
    });
    expect(staleAuthorization.version).not.toEqual(firstConflict.version);
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'same external text',
    });
  });

  it('rejects recreating a file that appeared after the conflict', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    edit(manager, document.id, 'local edit');
    await platform.moveToTrash('/notes/a.md');

    const firstConflict = await expectConflict(service.save(document.id));
    expect(firstConflict).toMatchObject({ kind: 'missing' });

    await platform.writeTextFile('/notes/a.md', 'new external file');
    const staleAuthorization = await expectConflict(
      service.save(document.id, {
        resolveConflict: {
          strategy: 'recreate',
          expectedVersion: firstConflict.version,
        },
      }),
    );

    expect(staleAuthorization).toMatchObject({
      kind: 'changed',
      authorizationRejected: true,
    });
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'new external file',
    });
  });

  it('reloads a clean document when disk changes before save', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    await platform.writeTextFile('/notes/a.md', 'external edit');

    await expect(service.save(document.id)).resolves.toBe('saved');

    expect(manager.getEditorState(document.id).sliceDoc(0)).toBe(
      'external edit',
    );
    expect(manager.getSavedContent(document.id)).toBe('external edit');
    expect(manager.isDirty(document.id)).toBe(false);
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'external edit',
    });
  });

  it('requires explicit recreation when a saved file is missing', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    edit(manager, document.id, 'local edit');
    await platform.moveToTrash('/notes/a.md');

    const conflict = await expectConflict(service.save(document.id));
    expect(conflict.kind).toBe('missing');
    expect(conflict.version).toEqual({ state: 'missing' });
    await expect(platform.exists('/notes/a.md')).resolves.toBe(false);

    await expect(
      service.save(document.id, {
        resolveConflict: {
          strategy: 'recreate',
          expectedVersion: conflict.version,
        },
      }),
    ).resolves.toBe('saved');
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'local edit',
    });
  });

  it('stops Save All on an external conflict without overwriting', async () => {
    const { manager, platform, service } = setup({
      '/notes/a.md': 'A',
      '/notes/b.md': 'B',
    });
    const first = await service.openPath('/notes/a.md');
    const second = await service.openPath('/notes/b.md');
    edit(manager, first.id, 'A local');
    edit(manager, second.id, 'B local');
    await platform.writeTextFile('/notes/b.md', 'B external');

    let caught: unknown;
    try {
      await service.saveAll();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ExternalChangeConflictError);
    expect((caught as ExternalChangeConflictError).documentId).toBe(second.id);
    expect((caught as ExternalChangeConflictError).kind).toBe('changed');
    await expect(platform.readTextFile('/notes/b.md')).resolves.toMatchObject({
      content: 'B external',
    });
    expect(manager.isDirty(first.id)).toBe(false);
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'A local',
    });
    expect(manager.isDirty(second.id)).toBe(true);
  });

  it('saves a conflicting document elsewhere with Save As without overwriting the original', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    edit(manager, document.id, 'local edit');
    await platform.writeTextFile('/notes/a.md', 'external edit');
    platform.saveFileQueue.push('/notes/copy.md');

    await expect(service.saveAs(document.id)).resolves.toBe('saved');

    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'external edit',
    });
    await expect(
      platform.readTextFile('/notes/copy.md'),
    ).resolves.toMatchObject({ content: 'local edit' });
    expect(manager.getDocument(document.id)).toMatchObject({
      path: '/notes/copy.md',
      dirty: false,
    });
  });

  it('keeps local content when reloading a missing file fails', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'saved' });
    const document = await service.openPath('/notes/a.md');
    edit(manager, document.id, 'local edit');
    await platform.moveToTrash('/notes/a.md');

    await expect(service.reload(document.id)).rejects.toThrow(
      'File not found: /notes/a.md',
    );
    expect(manager.getEditorState(document.id).sliceDoc(0)).toBe('local edit');
    expect(manager.isDirty(document.id)).toBe(true);
  });

  it('refuses to Save As over a path open in another tab', async () => {
    const { manager, platform, service } = setup({ '/notes/a.md': 'A' });
    const first = await service.openPath('/notes/a.md');
    const second = manager.createUntitled();
    platform.saveFileQueue.push('/notes/a.md');

    await expect(service.saveAs(second.id)).rejects.toThrow(
      'File is already open in another tab',
    );
    expect(manager.getEditorState(first.id).doc.toString()).toBe('A');
  });
});

describe('suggestedFileName', () => {
  it('adds a Markdown extension only when needed', () => {
    expect(suggestedFileName('Untitled-1')).toBe('Untitled-1.md');
    expect(suggestedFileName('notes.md')).toBe('notes.md');
    expect(suggestedFileName('README.txt')).toBe('README.txt');
    expect(suggestedFileName('')).toBe('untitled.md');
  });
});
