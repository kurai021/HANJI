import { afterEach, describe, expect, it, vi } from 'vitest';
import { DocumentManager } from '../documents';
import { MemoryPlatform, type Platform } from '../platform';
import { ExternalChangeService } from './ExternalChangeService';

const services: ExternalChangeService[] = [];

afterEach(async () => {
  await Promise.all(services.splice(0).map((service) => service.stop()));
});

async function setup() {
  const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
  const documents = new DocumentManager({ idFactory: () => 'doc-a' });
  const document = documents.openDocument({
    path: '/notes/a.md',
    content: 'saved',
    hasBom: false,
    lineEnding: 'LF',
  });
  const service = new ExternalChangeService(documents, platform);
  services.push(service);
  await service.start();
  return { platform, documents, document, service };
}

describe('ExternalChangeService', () => {
  it('marks a dirty file as changed when disk content differs from the saved revision', async () => {
    const { platform, documents, document } = await setup();
    const state = documents.getEditorState(document.id);
    documents.updateEditorState(
      document.id,
      state.update({
        changes: { from: 0, to: state.doc.length, insert: 'local edit' },
      }).state,
    );

    await platform.writeTextFile('/notes/a.md', 'external edit');
    platform.emitWatch(['/notes/a.md']);

    await vi.waitFor(() =>
      expect(documents.getDocument(document.id)?.externalStatus).toBe(
        'changed',
      ),
    );
    expect(documents.getEditorState(document.id).sliceDoc(0)).toBe(
      'local edit',
    );
  });

  it('reloads a clean document when disk content changes', async () => {
    const { platform, documents, document } = await setup();

    await platform.writeTextFile('/notes/a.md', 'external edit');
    platform.emitWatch(['/notes/a.md']);

    await vi.waitFor(() =>
      expect(documents.getEditorState(document.id).sliceDoc(0)).toBe(
        'external edit',
      ),
    );
    expect(documents.getDocument(document.id)).toMatchObject({
      dirty: false,
      externalStatus: 'present',
    });
  });

  it('returns to present when disk matches the saved revision again', async () => {
    const { platform, documents, document } = await setup();
    documents.setExternalStatus(document.id, 'changed');

    platform.emitWatch(['/notes/a.md']);

    await vi.waitFor(() =>
      expect(documents.getDocument(document.id)?.externalStatus).toBe(
        'present',
      ),
    );
  });

  it('marks a deleted file as missing', async () => {
    const { platform, documents, document } = await setup();

    await platform.moveToTrash('/notes/a.md');
    platform.emitWatch(['/notes/a.md']);

    await vi.waitFor(() =>
      expect(documents.getDocument(document.id)?.externalStatus).toBe(
        'missing',
      ),
    );
  });

  it('ignores watcher results for a document closed while reading', async () => {
    const { platform, documents, document } = await setup();
    let releaseRead: () => void = () => undefined;
    let markReadStarted: () => void = () => undefined;
    const readStarted = new Promise<void>((resolve) => {
      markReadStarted = resolve;
    });
    const originalRead = platform.readTextFile.bind(platform);
    vi.spyOn(platform, 'readTextFile').mockImplementationOnce(async (path) => {
      markReadStarted();
      await new Promise<void>((resolve) => {
        releaseRead = resolve;
      });
      return originalRead(path);
    });

    await platform.writeTextFile('/notes/a.md', 'external edit');
    platform.emitWatch(['/notes/a.md']);
    await readStarted;
    documents.forceClose(document.id);
    releaseRead();

    await vi.waitFor(() => expect(platform.watcherCount).toBe(0));
    expect(documents.getSnapshot().documents).toEqual([]);
  });

  it('ignores an older read that completes after a newer watcher event', async () => {
    const { platform, documents, document } = await setup();
    const originalRead = platform.readTextFile.bind(platform);
    let resolveFirstRead:
      | ((file: Awaited<ReturnType<Platform['readTextFile']>>) => void)
      | undefined;
    let markFirstReadStarted: () => void = () => undefined;
    const firstReadStarted = new Promise<void>((resolve) => {
      markFirstReadStarted = resolve;
    });
    let readCount = 0;

    vi.spyOn(platform, 'readTextFile').mockImplementation(async (path) => {
      readCount += 1;
      if (readCount === 1) {
        const firstVersion = await originalRead(path);
        markFirstReadStarted();
        return new Promise((resolve) => {
          resolveFirstRead = resolve;
        }).then(() => firstVersion);
      }
      return originalRead(path);
    });

    await platform.writeTextFile('/notes/a.md', 'first external version');
    platform.emitWatch(['/notes/a.md']);
    await firstReadStarted;

    await platform.writeTextFile('/notes/a.md', 'latest external version');
    platform.emitWatch(['/notes/a.md']);

    await vi.waitFor(() =>
      expect(documents.getEditorState(document.id).sliceDoc(0)).toBe(
        'latest external version',
      ),
    );
    expect(resolveFirstRead).toBeDefined();
    resolveFirstRead?.({
      path: '/notes/a.md',
      content: 'first external version',
      hasBom: false,
      lineEnding: 'LF',
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(documents.getEditorState(document.id).sliceDoc(0)).toBe(
      'latest external version',
    );
    expect(documents.getSavedContent(document.id)).toBe(
      'latest external version',
    );
  });

  it('shares one watcher per directory and removes it on stop', async () => {
    const platform = new MemoryPlatform({
      '/notes/a.md': 'A',
      '/notes/b.md': 'B',
    });
    const documents = new DocumentManager({ idFactory: () => 'doc' });
    documents.openDocument({
      path: '/notes/a.md',
      content: 'A',
      hasBom: false,
      lineEnding: 'LF',
    });
    documents.openDocument({
      path: '/notes/b.md',
      content: 'B',
      hasBom: false,
      lineEnding: 'LF',
    });
    const service = new ExternalChangeService(documents, platform);
    services.push(service);

    await service.start();
    expect(platform.watcherCount).toBe(1);

    await service.stop();
    expect(platform.watcherCount).toBe(0);
  });
});
