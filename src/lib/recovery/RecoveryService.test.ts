import { describe, expect, it, vi } from 'vitest';
import { DocumentManager } from '../documents';
import { MemoryPlatform } from '../platform';
import { RECOVERY_STORAGE_KEY, RecoveryService } from './RecoveryService';

function newManager(prefix: string) {
  let id = 0;
  return new DocumentManager({ idFactory: () => `${prefix}-${++id}` });
}

describe('RecoveryService', () => {
  it('restores tabs, unsaved content, scroll, and active document', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    const source = newManager('source');
    const untitled = source.createUntitled();
    const saved = source.openDocument({
      path: '/notes/a.md',
      content: 'saved',
      hasBom: false,
      lineEnding: 'LF',
    });
    const edited = source
      .getEditorState(saved.id)
      .update({ changes: { from: 0, to: 5, insert: 'draft' } }).state;
    source.updateEditorState(saved.id, edited);
    source.setScroll(saved.id, 140, 3);
    source.activate(untitled.id);

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    await recovery.flush();

    const restored = newManager('restored');
    const restoredRecovery = new RecoveryService(platform);
    await expect(restoredRecovery.restore(restored)).resolves.toBe(true);

    const snapshot = restored.getSnapshot();
    expect(snapshot.documents).toHaveLength(2);
    expect(snapshot.activeId).toBe(untitled.id);
    expect(restored.getEditorState(saved.id).sliceDoc(0)).toBe('draft');
    expect(restored.getSavedContent(saved.id)).toBe('saved');
    expect(restored.getDocument(saved.id)).toMatchObject({
      dirty: true,
      scrollTop: 140,
      scrollLeft: 3,
      externalStatus: 'present',
    });
    expect(restored.getDocument(untitled.id)).toMatchObject({
      name: 'Untitled-1',
      path: null,
    });
  });

  it('restores the cursor and selection with the recovered content', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    const source = newManager('source');
    const document = source.openDocument({
      path: '/notes/a.md',
      content: 'saved',
      hasBom: false,
      lineEnding: 'LF',
    });
    const selected = source.getEditorState(document.id).update({
      changes: { from: 0, to: 5, insert: 'draft' },
      selection: { anchor: 1, head: 4 },
    }).state;
    source.updateEditorState(document.id, selected);

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    await recovery.flush();

    const restored = newManager('restored');
    await new RecoveryService(platform).restore(restored);

    const restoredSelection = restored.getEditorState(document.id).selection;
    expect(restoredSelection.main.anchor).toBe(1);
    expect(restoredSelection.main.head).toBe(4);
  });

  it('clamps restored selection positions to recovered content', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    const source = newManager('source');
    const document = source.openDocument({
      path: '/notes/a.md',
      content: 'saved',
      hasBom: false,
      lineEnding: 'LF',
    });
    const edited = source
      .getEditorState(document.id)
      .update({ changes: { from: 0, insert: 'draft' } }).state;
    source.updateEditorState(document.id, edited);

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    await recovery.flush();

    const stored = await platform.readJson<{
      documents: Array<Record<string, unknown>>;
    }>(RECOVERY_STORAGE_KEY);
    expect(stored).toBeDefined();
    const withoutSelection = {
      ...stored,
      documents: stored?.documents.map((entry) => ({
        ...entry,
        selection: {
          ranges: [{ anchor: 999, head: 1000 }],
          main: 0,
        },
      })),
    };
    await platform.writeJson(RECOVERY_STORAGE_KEY, withoutSelection);

    const restored = newManager('restored');
    await new RecoveryService(platform).restore(restored);

    const state = restored.getEditorState(document.id);
    expect(state.doc.toString()).toBe('draftsaved');
    expect(state.selection.main.anchor).toBe(state.doc.length);
    expect(state.selection.main.head).toBe(state.doc.length);
  });

  it('restores legacy snapshots that have no selection field', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    await platform.writeJson(RECOVERY_STORAGE_KEY, {
      version: 1,
      savedAt: '2026-01-01T00:00:00.000Z',
      activeId: 'legacy',
      documents: [
        {
          id: 'legacy',
          name: 'a.md',
          path: '/notes/a.md',
          content: 'legacy draft',
          savedContent: 'saved',
          hasBom: false,
          lineEnding: 'LF',
          scrollTop: 0,
          scrollLeft: 0,
          externalStatus: 'present',
        },
      ],
    });
    const restored = newManager('restored');

    await new RecoveryService(platform).restore(restored);

    const state = restored.getEditorState('legacy');
    expect(state.doc.toString()).toBe('legacy draft');
    expect(state.selection.main.anchor).toBe(0);
  });

  it('marks externally changed files and preserves the recovered draft', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    const source = newManager('source');
    const document = source.openDocument({
      path: '/notes/a.md',
      content: 'saved',
      hasBom: false,
      lineEnding: 'LF',
    });
    const edited = source
      .getEditorState(document.id)
      .update({ changes: { from: 0, to: 5, insert: 'draft' } }).state;
    source.updateEditorState(document.id, edited);

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    await recovery.flush();

    await platform.writeTextFile('/notes/a.md', 'external edit');

    const restored = newManager('restored');
    await new RecoveryService(platform).restore(restored);

    expect(restored.getEditorState(document.id).sliceDoc(0)).toBe('draft');
    expect(restored.getDocument(document.id)).toMatchObject({
      dirty: true,
      externalStatus: 'changed',
    });
  });

  it('reloads a clean recovered document from an externally changed file', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    const source = newManager('source');
    const document = source.openDocument({
      path: '/notes/a.md',
      content: 'saved',
      hasBom: false,
      lineEnding: 'LF',
    });

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    await recovery.flush();

    await platform.writeTextFile('/notes/a.md', 'external edit');

    const restored = newManager('restored');
    await new RecoveryService(platform).restore(restored);

    expect(restored.getEditorState(document.id).sliceDoc(0)).toBe(
      'external edit',
    );
    expect(restored.getSavedContent(document.id)).toBe('external edit');
    expect(restored.getDocument(document.id)).toMatchObject({
      dirty: false,
      externalStatus: 'present',
    });
  });

  it('invalidates discarded recovery snapshots while retaining other documents', async () => {
    const platform = new MemoryPlatform();
    const source = newManager('source');
    const discarded = source.createUntitled();
    const kept = source.createUntitled();
    const edited = source
      .getEditorState(discarded.id)
      .update({ changes: { from: 0, insert: 'draft' } }).state;
    source.updateEditorState(discarded.id, edited);

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    await recovery.flush();

    await recovery.discardDocuments(source, [discarded.id]);

    const stored = await platform.readJson<{
      documents: Array<{ id: string }>;
    }>(RECOVERY_STORAGE_KEY);
    expect(stored?.documents.map((document) => document.id)).toEqual([kept.id]);
  });

  it('serializes writes so a delayed flush cannot restore a discarded snapshot', async () => {
    const platform = new MemoryPlatform();
    const source = newManager('source');
    const discarded = source.createUntitled();
    const kept = source.createUntitled();
    const edited = source
      .getEditorState(discarded.id)
      .update({ changes: { from: 0, insert: 'draft' } }).state;
    source.updateEditorState(discarded.id, edited);

    const originalWriteJson = platform.writeJson.bind(platform);
    let releaseFirstWrite: () => void = () => undefined;
    let markFirstWriteStarted: () => void = () => undefined;
    const firstWriteStarted = new Promise<void>((resolve) => {
      markFirstWriteStarted = resolve;
    });
    let writes = 0;
    const writeSpy = vi
      .spyOn(platform, 'writeJson')
      .mockImplementation(async (key, value) => {
        writes += 1;
        if (writes === 1) {
          markFirstWriteStarted();
          await new Promise<void>((resolve) => {
            releaseFirstWrite = resolve;
          });
        }
        await originalWriteJson(key, value);
      });

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    const pendingFlush = recovery.flush();
    await firstWriteStarted;
    const pendingDiscard = recovery.discardDocuments(source, [discarded.id]);
    releaseFirstWrite();
    await Promise.all([pendingFlush, pendingDiscard]);

    const stored = await platform.readJson<{
      documents: Array<{ id: string }>;
    }>(RECOVERY_STORAGE_KEY);
    expect(stored?.documents.map((document) => document.id)).toEqual([kept.id]);
    writeSpy.mockRestore();
  });

  it('keeps a failed snapshot pending for a later flush', async () => {
    const platform = new MemoryPlatform();
    const source = newManager('source');
    const document = source.createUntitled();
    const edited = source
      .getEditorState(document.id)
      .update({ changes: { from: 0, insert: 'draft' } }).state;
    source.updateEditorState(document.id, edited);

    const originalWriteJson = platform.writeJson.bind(platform);
    let fail = true;
    vi.spyOn(platform, 'writeJson').mockImplementation(async (key, value) => {
      if (fail) throw new Error('recovery storage failed');
      await originalWriteJson(key, value);
    });

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    await expect(recovery.flush()).rejects.toThrow('recovery storage failed');

    fail = false;
    await expect(recovery.flush()).resolves.toBeUndefined();

    const stored = await platform.readJson<{
      documents: Array<{ content: string }>;
    }>(RECOVERY_STORAGE_KEY);
    expect(stored?.documents.map((entry) => entry.content)).toEqual(['draft']);
  });

  it('restores missing files as missing without discarding content', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    const source = newManager('source');
    const document = source.openDocument({
      path: '/notes/a.md',
      content: 'saved',
      hasBom: false,
      lineEnding: 'LF',
    });
    const edited = source
      .getEditorState(document.id)
      .update({ changes: { from: 0, insert: 'draft ' } }).state;
    source.updateEditorState(document.id, edited);

    const recovery = new RecoveryService(platform);
    recovery.schedule(source);
    await recovery.flush();
    await platform.moveToTrash('/notes/a.md');

    const restored = newManager('restored');
    await new RecoveryService(platform).restore(restored);

    expect(restored.getEditorState(document.id).sliceDoc(0)).toBe(
      'draft saved',
    );
    expect(restored.getDocument(document.id)).toMatchObject({
      dirty: true,
      externalStatus: 'missing',
    });
  });

  it('returns false for missing or malformed snapshots', async () => {
    const platform = new MemoryPlatform();
    const manager = newManager('restored');
    const recovery = new RecoveryService(platform);

    await expect(recovery.restore(manager)).resolves.toBe(false);

    await platform.writeJson(RECOVERY_STORAGE_KEY, {
      version: 999,
      documents: [],
    });
    await expect(recovery.restore(manager)).resolves.toBe(false);
  });

  it('clears recovery data', async () => {
    const platform = new MemoryPlatform();
    const recovery = new RecoveryService(platform);

    await recovery.clear();

    expect(await platform.readJson(RECOVERY_STORAGE_KEY)).toBeNull();
  });
});
