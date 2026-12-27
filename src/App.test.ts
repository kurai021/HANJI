import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditorView } from '@codemirror/view';
import App from './App.svelte';
import { MemoryPlatform } from './lib/platform';
import { RecoveryService } from './lib/recovery';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('HANJI application shell', () => {
  it('starts with one editable Markdown document', () => {
    render(App);

    expect(document.querySelector('.topbar .brand-logo')).not.toBeNull();
    expect(screen.getByRole('tab', { name: /Untitled-1/ })).toBeTruthy();
    expect(
      screen.getByRole('textbox', { name: 'Markdown editor' }),
    ).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Saved');
  });

  it('shows transient Shift and persistent Caps Lock indicators', async () => {
    vi.spyOn(EditorView.prototype, 'coordsAtPos').mockReturnValue({
      left: 100,
      right: 100,
      top: 20,
      bottom: 40,
    });
    render(App);

    await fireEvent.keyDown(window, { key: 'A', shiftKey: true });
    await waitFor(() => {
      expect(
        document.querySelector('.keyboard-case-indicator')?.textContent,
      ).toContain('SHIFT');
    });

    await fireEvent.keyUp(window, { key: 'A', shiftKey: false });
    await waitFor(() => {
      expect(document.querySelector('.keyboard-case-indicator')).toBeNull();
    });

    const capsLockEvent = new KeyboardEvent('keydown', {
      key: 'a',
      bubbles: true,
    });
    Object.defineProperty(capsLockEvent, 'getModifierState', {
      value: (modifier: string) => modifier === 'CapsLock',
    });
    document.body.dispatchEvent(capsLockEvent);

    await waitFor(() => {
      expect(
        document.querySelector('.keyboard-case-indicator')?.textContent,
      ).toContain('CAPS');
    });
  });

  it('formats toolbar shortcut hints for the detected platform', () => {
    render(App);

    expect(
      screen.getByRole('button', { name: 'Open file' }).getAttribute('title'),
    ).toContain('Ctrl+O');
    expect(
      screen.getByRole('button', { name: 'Save file' }).getAttribute('title'),
    ).toContain('Ctrl+S');
  });

  it('starts with the document outline visible and can hide the sidebar', async () => {
    render(App);

    expect(
      screen.getByRole('navigation', { name: 'Document outline' }),
    ).toBeTruthy();

    await fireEvent.keyDown(window, {
      key: 'B',
      ctrlKey: true,
      shiftKey: true,
    });
    await waitFor(() =>
      expect(
        screen.queryByRole('navigation', { name: 'Document outline' }),
      ).toBeNull(),
    );
  });

  it('creates and closes tabs', async () => {
    render(App);

    await fireEvent.click(screen.getByRole('button', { name: 'New document' }));
    expect(screen.getByRole('tab', { name: /Untitled-2/ })).toBeTruthy();

    await fireEvent.click(
      screen.getByRole('button', { name: 'Close Untitled-2' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('tab', { name: /Untitled-2/ })).toBeNull(),
    );
  });

  it('opens and closes the command palette from the UI', async () => {
    render(App);

    await fireEvent.click(
      screen.getByRole('button', { name: 'Open command palette' }),
    );
    expect(await screen.findByRole('dialog')).toBeTruthy();

    await fireEvent.keyDown(
      screen.getByRole('combobox', { name: 'Search commands' }),
      {
        key: 'Escape',
      },
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('opens the document outline from the command palette', async () => {
    render(App);

    await fireEvent.click(
      screen.getByRole('button', { name: 'Open command palette' }),
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    await fireEvent.input(input, { target: { value: 'document outline' } });
    await fireEvent.keyDown(input, { key: 'Enter' });

    expect(
      await screen.findByRole('navigation', { name: 'Document outline' }),
    ).toBeTruthy();
    expect(screen.getByText('No headings yet')).toBeTruthy();
  });

  it('navigates to a heading when its outline entry is clicked', async () => {
    const markdown = '# Introduction\n\n## Target section\n\nSome body text.';
    const platform = new MemoryPlatform({ '/notes/outline.md': markdown });
    platform.openFileQueue.push('/notes/outline.md');
    render(App, { props: { platform } });

    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /outline\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();

    await fireEvent.click(
      screen.getByRole('button', { name: 'Target section' }),
    );

    expect(view?.state.selection.main.head).toBe(
      markdown.indexOf('## Target section'),
    );
    expect(document.activeElement).toBe(view?.contentDOM);
  });

  it('opens a file through the native service path', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': '# A' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });

    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    expect(await screen.findByRole('tab', { name: /a.md/ })).toBeTruthy();
  });

  it('shows file errors in the application shell', async () => {
    const platform = new MemoryPlatform();
    platform.openFileQueue.push('/missing/a.md');
    render(App, { props: { platform } });

    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Could not open /missing/a.md',
      ),
    );
  });

  it('does not apply Markdown shortcuts while typing in the search panel', async () => {
    render(App);
    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    editor.focus();

    await fireEvent.keyDown(editor, { key: 'f', ctrlKey: true });
    const findField = await waitFor(() => {
      const field = document.querySelector<HTMLInputElement>(
        '.cm-search input[name="search"]',
      );
      expect(field).not.toBeNull();
      return field as HTMLInputElement;
    });

    findField.focus();
    expect(document.activeElement).toBe(findField);
    await fireEvent.input(findField, { target: { value: 'alpha' } });
    await fireEvent.keyDown(findField, { key: 'b', ctrlKey: true });

    expect(editor.textContent).toBe('');
  });

  it('opens files from persisted recents', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': '# A' });
    await platform.writeJson('recents', [
      {
        path: '/notes/a.md',
        name: 'a.md',
        kind: 'file',
        lastOpenedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    render(App, { props: { platform } });

    await fireEvent.click(screen.getByRole('tab', { name: 'Recents' }));
    await fireEvent.click(
      await screen.findByRole('button', { name: /^a\.md/ }),
    );

    expect(await screen.findByRole('tab', { name: /a.md/ })).toBeTruthy();
  });

  it('opens a recent document from Quick Open', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': '# A' });
    await platform.writeJson('recents', [
      {
        path: '/notes/a.md',
        name: 'a.md',
        kind: 'file',
        lastOpenedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    render(App, { props: { platform } });

    await fireEvent.keyDown(window, { key: 'p', ctrlKey: true });
    expect(
      await screen.findByRole('dialog', { name: 'Quick Open' }),
    ).toBeTruthy();

    const input = screen.getByRole('combobox', { name: 'Quick open files' });
    await fireEvent.input(input, { target: { value: 'a.md' } });
    await screen.findByRole('button', { name: /^a\.md/ });
    await fireEvent.keyDown(input, { key: 'Enter' });

    expect(await screen.findByRole('tab', { name: /a.md/ })).toBeTruthy();
  });

  it('toggles preview and Zen mode without recreating the editor', async () => {
    render(App);

    expect(
      screen.getByRole('document', { name: 'Markdown preview' }),
    ).toBeTruthy();

    await fireEvent.keyDown(window, {
      key: 'V',
      ctrlKey: true,
      shiftKey: true,
    });
    await waitFor(() =>
      expect(
        screen.queryByRole('document', { name: 'Markdown preview' }),
      ).toBeNull(),
    );

    await fireEvent.keyDown(window, { key: 'z', ctrlKey: true, altKey: true });
    await waitFor(() =>
      expect(document.querySelector('.topbar .brand-logo')).toBeNull(),
    );
    expect(
      screen.getByRole('textbox', { name: 'Markdown editor' }),
    ).toBeTruthy();

    await fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() =>
      expect(document.querySelector('.topbar .brand-logo')).not.toBeNull(),
    );
  });

  it('restores the previous session on startup', async () => {
    const platform = new MemoryPlatform();
    await platform.writeJson('recovery', {
      version: 1,
      savedAt: '2026-01-01T00:00:00.000Z',
      activeId: 'recovered-doc',
      documents: [
        {
          id: 'recovered-doc',
          name: 'Recovered.md',
          path: null,
          content: 'recovered draft',
          savedContent: '',
          hasBom: false,
          lineEnding: 'LF',
          scrollTop: 0,
          scrollLeft: 0,
          externalStatus: 'present',
        },
      ],
    });
    render(App, { props: { platform } });

    expect(
      await screen.findByRole('tab', { name: /Recovered.md/ }),
    ).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /Untitled-1/ })).toBeNull();
    await waitFor(() =>
      expect(
        screen.getByRole('textbox', { name: 'Markdown editor' }).textContent,
      ).toContain('recovered draft'),
    );
  });

  it('switches themes explicitly from the selector and the shortcut', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('light'),
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Preferences' }));
    const selector = screen.getByRole('button', { name: 'Theme: System' });
    await fireEvent.click(selector);
    await fireEvent.click(
      await screen.findByRole('menuitemradio', { name: /Dark/ }),
    );
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('dark'),
    );
    expect(document.documentElement.style.colorScheme).toBe('dark');

    await fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await fireEvent.keyDown(window, {
      key: 'L',
      ctrlKey: true,
      shiftKey: true,
    });
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('light'),
    );

    await waitFor(async () => {
      const stored = await platform.readJson<{ theme?: string }>('preferences');
      expect(stored?.theme).toBe('light');
    });

    await fireEvent.click(screen.getByRole('button', { name: 'Preferences' }));
    expect(screen.getByRole('button', { name: 'Theme: Light' })).toBeTruthy();
  });

  it('toggles from System using the currently applied theme', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });

    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('light'),
    );

    await fireEvent.keyDown(window, {
      key: 'L',
      ctrlKey: true,
      shiftKey: true,
    });

    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('dark'),
    );
    await waitFor(async () => {
      const stored = await platform.readJson<{ theme?: string }>('preferences');
      expect(stored?.theme).toBe('dark');
    });
  });

  it('keeps writing modes exclusive and shows the Zen indicator', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });

    await fireEvent.keyDown(window, {
      key: 't',
      ctrlKey: true,
      altKey: true,
    });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('TYPEWRITER'),
    );
    expect(screen.getByRole('status').textContent).toContain('Ctrl+Alt+T');

    await fireEvent.keyDown(window, {
      key: 'f',
      ctrlKey: true,
      altKey: true,
    });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('FOCUS'),
    );
    expect(screen.getByRole('status').textContent).toContain('Ctrl+Alt+F');
    expect(screen.getByRole('status').textContent).not.toContain('TYPEWRITER');

    await fireEvent.keyDown(window, {
      key: 'z',
      ctrlKey: true,
      altKey: true,
    });
    await waitFor(() => expect(screen.queryByText('MDWriter')).toBeNull());

    const zenIndicator = screen.getByRole('status');
    expect(zenIndicator.className).toContain('zen-mode-indicator');
    expect(zenIndicator.textContent).toContain('ZEN');
    expect(zenIndicator.textContent).toContain('Esc');

    await waitFor(async () => {
      const stored = await platform.readJson<{
        zenMode?: boolean;
        focusMode?: boolean;
        typewriterMode?: boolean;
      }>('preferences');
      expect(stored).toMatchObject({
        zenMode: true,
        focusMode: false,
        typewriterMode: false,
      });
    });
  });

  it('requires confirmation before overwriting an externally changed file', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'local edit' },
    });
    await platform.writeTextFile('/notes/a.md', 'external edit');

    await fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    const conflict = await screen.findByRole('dialog', {
      name: 'File changed on disk',
    });
    expect(conflict.textContent).toContain('a.md');

    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(view?.state.doc.toString()).toBe('local edit');
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'external edit',
    });

    await fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await screen.findByRole('dialog', { name: 'File changed on disk' });
    await fireEvent.click(
      screen.getByRole('button', { name: 'Overwrite with my version' }),
    );
    await waitFor(async () => {
      await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject(
        { content: 'local edit' },
      );
    });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );
  });

  it('keeps a dirty tab open when edits occur during Save and Close', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'first edit' },
    });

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

    await fireEvent.click(screen.getByRole('button', { name: 'Close a.md' }));
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await writeStarted;
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'second edit' },
    });
    releaseWrite();

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'changed while saving',
      ),
    );
    expect(screen.queryByRole('tab', { name: /a\.md/ })).not.toBeNull();
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'first edit',
    });
  });

  it('confirms window close with unsaved changes and discards snapshots', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({ changes: { from: 0, insert: 'discarded draft' } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        'Unsaved changes',
      ),
    );

    const firstClose = platform.window.requestClose();
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    expect(screen.getByText(/1 document has unsaved changes/)).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await firstClose;
    expect(platform.window.closed).toBe(false);

    const secondClose = platform.window.requestClose();
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(
      screen.getByRole('button', { name: 'Discard and close' }),
    );
    await waitFor(() => expect(platform.window.closed).toBe(true));
    await secondClose;

    const stored = await platform.readJson<{
      documents: Array<{ content: string }>;
    }>('recovery');
    expect(stored?.documents ?? []).toEqual([]);
  });

  it('restores recovery tracking when Discard and close fails', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({ changes: { from: 0, insert: 'kept draft' } });

    vi.spyOn(platform.window, 'exit').mockRejectedValueOnce(
      new Error('exit failed'),
    );
    const closeRequest = platform.window.requestClose();
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(
      screen.getByRole('button', { name: 'Discard and close' }),
    );
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('exit failed'),
    );
    expect(platform.window.closed).toBe(false);
    await waitFor(
      async () => {
        const stored = await platform.readJson<{
          documents: Array<{ content: string }>;
        }>('recovery');
        expect(stored?.documents.map((document) => document.content)).toEqual([
          'kept draft',
        ]);
      },
      { timeout: 2000 },
    );
    await closeRequest;
  });

  it('saves all documents and closes the window', async () => {
    const platform = new MemoryPlatform();
    platform.saveFileQueue.push('/notes/draft.md');
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({ changes: { from: 0, insert: 'final draft' } });

    const closeRequest = platform.window.requestClose();
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(screen.getByRole('button', { name: 'Save all' }));
    await waitFor(() => expect(platform.window.closed).toBe(true));
    await closeRequest;
    await expect(
      platform.readTextFile('/notes/draft.md'),
    ).resolves.toMatchObject({ content: 'final draft' });
  });

  it('blocks closing a clean session when a recovery flush fails', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({ changes: { from: 0, insert: 'temporary' } });
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: '' },
    });

    const originalWriteJson = platform.writeJson.bind(platform);
    vi.spyOn(platform, 'writeJson').mockImplementation(async (key, value) => {
      if (key === 'recovery') throw new Error('recovery storage failed');
      await originalWriteJson(key, value);
    });

    const closeRequest = platform.window.requestClose();
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'recovery storage failed',
      ),
    );
    expect(platform.window.closed).toBe(false);
    expect(screen.getByRole('status').textContent).toContain('Saved');
    await closeRequest;
  });

  it('blocks closing a clean session when a preferences flush fails', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );

    const originalWriteJson = platform.writeJson.bind(platform);
    vi.spyOn(platform, 'writeJson').mockImplementation(async (key, value) => {
      if (key === 'preferences') {
        throw new Error('preferences storage failed');
      }
      await originalWriteJson(key, value);
    });

    await fireEvent.keyDown(window, {
      key: 'L',
      ctrlKey: true,
      shiftKey: true,
    });
    const closeRequest = platform.window.requestClose();
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'preferences storage failed',
      ),
    );
    expect(platform.window.closed).toBe(false);
    expect(screen.getByRole('status').textContent).toContain('Saved');
    await closeRequest;
  });

  it('shows recovery flush errors when closing with unsaved changes', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({ changes: { from: 0, insert: 'draft' } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        'Unsaved changes',
      ),
    );
    const originalWriteJson = platform.writeJson.bind(platform);
    vi.spyOn(platform, 'writeJson').mockImplementation(async (key, value) => {
      if (key === 'recovery') throw new Error('recovery storage failed');
      await originalWriteJson(key, value);
    });

    const closeRequest = platform.window.requestClose();
    const dialog = await screen.findByRole('dialog', {
      name: 'Unsaved changes',
    });
    await waitFor(() =>
      expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
        'recovery storage failed',
      ),
    );
    expect(platform.window.closed).toBe(false);
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await closeRequest;
    expect(platform.window.closed).toBe(false);
  });

  it('requires a fresh overwrite confirmation when the file changes again', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'local edit' },
    });
    await platform.writeTextFile('/notes/a.md', 'version B');

    await fireEvent.click(screen.getByRole('button', { name: 'Save file' }));
    await screen.findByRole('dialog', { name: 'File changed on disk' });

    await platform.writeTextFile('/notes/a.md', 'version C');
    await fireEvent.click(
      screen.getByRole('button', { name: 'Overwrite with my version' }),
    );
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'changed before saving',
      ),
    );
    expect(
      screen.getByRole('dialog', { name: 'File changed on disk' }),
    ).toBeTruthy();
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'version C',
    });

    await fireEvent.click(
      screen.getByRole('button', { name: 'Overwrite with my version' }),
    );
    await waitFor(async () => {
      await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject(
        { content: 'local edit' },
      );
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes the window after overwriting a conflicting document', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'local edit' },
    });
    await platform.writeTextFile('/notes/a.md', 'external edit');

    const closeRequest = platform.window.requestClose();
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(screen.getByRole('button', { name: 'Save all' }));
    await screen.findByRole('dialog', { name: 'File changed on disk' });
    await fireEvent.click(
      screen.getByRole('button', { name: 'Overwrite with my version' }),
    );
    await waitFor(() => expect(platform.window.closed).toBe(true));
    await closeRequest;
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'local edit',
    });
  });

  it('keeps the window open when Save all is cancelled', async () => {
    const platform = new MemoryPlatform();
    platform.saveFileQueue.push(null);
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({ changes: { from: 0, insert: 'draft' } });

    const closeRequest = platform.window.requestClose();
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(screen.getByRole('button', { name: 'Save all' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('was not saved'),
    );
    expect(platform.window.closed).toBe(false);
    expect(screen.getByRole('tab', { name: /Untitled-1/ })).toBeTruthy();
    await closeRequest;
  });

  it('reloads a clean document automatically when it changes on disk', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': '# Before' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });
    await waitFor(() => expect(platform.watcherCount).toBeGreaterThan(0));

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view?.state.doc.toString()).toBe('# Before');

    await platform.writeTextFile('/notes/a.md', '# After');
    platform.emitWatch(['/notes/a.md']);

    await waitFor(() => expect(view?.state.doc.toString()).toBe('# After'));
    expect(screen.getByRole('status').textContent).toContain('Saved');
    expect(screen.getByRole('status').textContent).not.toContain(
      'Changed on disk',
    );
  });

  it('handles an external conflict while closing a tab', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'local edit' },
    });
    await platform.writeTextFile('/notes/a.md', 'external edit');

    await fireEvent.click(screen.getByRole('button', { name: /^Close a\.md/ }));
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('dialog', { name: 'File changed on disk' });
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    expect(
      screen.queryByRole('dialog', { name: 'File changed on disk' }),
    ).toBeNull();
    expect(screen.getByRole('tab', { name: /a\.md/ })).toBeTruthy();

    await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('dialog', { name: 'File changed on disk' });
    await fireEvent.click(
      screen.getByRole('button', { name: 'Overwrite with my version' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('tab', { name: /a\.md/ })).toBeNull(),
    );
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'local edit',
    });
  });

  it('keeps the window open when conflict Save As is cancelled or fails', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'local edit' },
    });
    await platform.writeTextFile('/notes/a.md', 'external edit');

    const closeRequest = platform.window.requestClose();
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(screen.getByRole('button', { name: 'Save all' }));
    await screen.findByRole('dialog', { name: 'File changed on disk' });

    platform.saveFileQueue.push(null);
    await fireEvent.click(screen.getByRole('button', { name: 'Save As…' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Save As was cancelled',
      ),
    );
    expect(
      screen.getByRole('dialog', { name: 'File changed on disk' }),
    ).toBeTruthy();
    expect(platform.window.closed).toBe(false);

    platform.saveFileQueue.push('/notes/copy.md');
    vi.spyOn(platform, 'writeTextFile').mockRejectedValueOnce(
      new Error('disk full'),
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Save As…' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Could not save /notes/copy.md',
      ),
    );
    expect(
      screen.getByRole('dialog', { name: 'File changed on disk' }),
    ).toBeTruthy();
    expect(platform.window.closed).toBe(false);

    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(platform.window.closed).toBe(false);
    expect(view?.state.doc.toString()).toBe('local edit');
    await closeRequest;
  });

  it('keeps the window open and retains unsaved documents after a partial Save all failure', async () => {
    const platform = new MemoryPlatform({
      '/notes/a.md': 'A',
      '/notes/b.md': 'B',
    });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });

    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });
    let editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    let view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'A local' },
    });

    platform.openFileQueue.push('/notes/b.md');
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /b\.md/ });
    editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'B local' },
    });

    const originalWrite = platform.writeTextFile.bind(platform);
    vi.spyOn(platform, 'writeTextFile').mockImplementation(
      async (path, content, options) => {
        if (path === '/notes/b.md') throw new Error('disk full');
        await originalWrite(path, content, options);
      },
    );

    const closeRequest = platform.window.requestClose();
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await fireEvent.click(screen.getByRole('button', { name: 'Save all' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Could not save /notes/b.md',
      ),
    );
    expect(platform.window.closed).toBe(false);
    expect(screen.getByRole('tab', { name: /b\.md/ })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Unsaved changes');
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'A local',
    });
    await expect(platform.readTextFile('/notes/b.md')).resolves.toMatchObject({
      content: 'B',
    });
    await closeRequest;
  });

  it('requires an explicit choice when a recovered dirty document changed on disk', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'external edit' });
    await platform.writeJson('recovery', {
      version: 1,
      savedAt: '2026-01-01T00:00:00.000Z',
      activeId: 'recovered-doc',
      documents: [
        {
          id: 'recovered-doc',
          name: 'a.md',
          path: '/notes/a.md',
          content: 'local draft',
          savedContent: 'saved',
          hasBom: false,
          lineEnding: 'LF',
          scrollTop: 0,
          scrollLeft: 0,
          externalStatus: 'present',
        },
      ],
    });
    render(App, { props: { platform } });

    await screen.findByRole('tab', { name: /a\.md/ });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        'Changed on disk',
      ),
    );
    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view?.state.doc.toString()).toBe('local draft');

    await fireEvent.click(screen.getByRole('button', { name: 'Save file' }));
    await screen.findByRole('dialog', { name: 'File changed on disk' });
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(view?.state.doc.toString()).toBe('local draft');
    await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject({
      content: 'external edit',
    });
  });

  it('offers explicit recreation for a recovered document missing on disk', async () => {
    const platform = new MemoryPlatform();
    await platform.writeJson('recovery', {
      version: 1,
      savedAt: '2026-01-01T00:00:00.000Z',
      activeId: 'recovered-doc',
      documents: [
        {
          id: 'recovered-doc',
          name: 'missing.md',
          path: '/notes/missing.md',
          content: 'draft',
          savedContent: 'saved',
          hasBom: false,
          lineEnding: 'LF',
          scrollTop: 0,
          scrollLeft: 0,
          externalStatus: 'present',
        },
      ],
    });
    render(App, { props: { platform } });

    await screen.findByRole('tab', { name: /missing\.md/ });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        'Missing on disk',
      ),
    );

    await fireEvent.click(screen.getByRole('button', { name: 'Save file' }));
    await screen.findByRole('dialog', { name: 'File is missing' });
    expect(
      screen.queryByRole('button', { name: 'Reload from disk' }),
    ).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(platform.exists('/notes/missing.md')).resolves.toBe(false);

    await fireEvent.click(screen.getByRole('button', { name: 'Save file' }));
    await screen.findByRole('dialog', { name: 'File is missing' });
    await fireEvent.click(
      screen.getByRole('button', { name: 'Recreate file' }),
    );
    await waitFor(async () => {
      await expect(
        platform.readTextFile('/notes/missing.md'),
      ).resolves.toMatchObject({ content: 'draft' });
    });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Saved'),
    );
    expect(screen.getByRole('status').textContent).not.toContain(
      'Missing on disk',
    );
  });

  it('keeps the conflict dialog open when reloading from disk fails', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    expect(view).toBeDefined();
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'local edit' },
    });
    await platform.writeTextFile('/notes/a.md', 'external edit');

    await fireEvent.click(screen.getByRole('button', { name: 'Save file' }));
    await screen.findByRole('dialog', { name: 'File changed on disk' });
    await platform.moveToTrash('/notes/a.md');
    await fireEvent.click(
      screen.getByRole('button', { name: 'Reload from disk' }),
    );
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'File not found: /notes/a.md',
      ),
    );
    expect(
      screen.getByRole('dialog', { name: 'File changed on disk' }),
    ).toBeTruthy();
    expect(view?.state.doc.toString()).toBe('local edit');
  });
  it('saves all with Mod+Alt+Shift+S without taking over editor strikethrough', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });

    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    if (!view) throw new Error('Editor view not found');
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'saved all' },
    });
    view.contentDOM.focus();

    await fireEvent.keyDown(view.contentDOM, {
      key: 'S',
      ctrlKey: true,
      altKey: true,
      shiftKey: true,
    });
    await waitFor(async () => {
      await expect(platform.readTextFile('/notes/a.md')).resolves.toMatchObject(
        { content: 'saved all' },
      );
    });
    expect(screen.getByRole('status').textContent).toContain('Saved');

    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'strike' },
      selection: { anchor: 0, head: 6 },
    });
    view.contentDOM.focus();
    await fireEvent.keyDown(view.contentDOM, {
      key: 's',
      ctrlKey: true,
      altKey: true,
    });
    await waitFor(() => expect(view.state.doc.toString()).toBe('~~strike~~'));
  });

  it('reports invalid keymap overrides without blocking startup', async () => {
    const platform = new MemoryPlatform();
    await platform.writeJson('preferences', {
      keymapOverrides: [{ command: 'missing.command', key: 'Mod+M' }],
    });
    render(App, { props: { platform } });

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Unknown command: missing.command',
      ),
    );
    expect(screen.getByRole('tab', { name: /Untitled-1/ })).toBeTruthy();
  });

  it('reports persisted keymap overrides with invalid platforms', async () => {
    const platform = new MemoryPlatform();
    await platform.writeJson('preferences', {
      keymapOverrides: [
        {
          command: 'palette.show',
          key: 'Mod+Shift+P',
          platform: 'freebsd',
        },
      ],
    });
    render(App, { props: { platform } });

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Invalid platform for palette.show: freebsd',
      ),
    );
    expect(screen.getByRole('tab', { name: /Untitled-1/ })).toBeTruthy();
  });

  it('opens platform file events through the shared application service', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': '# A' });
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Untitled-1/ })).toBeTruthy(),
    );

    platform.emitOpenFiles(['/notes/a.md']);

    await screen.findByRole('tab', { name: /a\.md/ });
    await waitFor(async () => {
      const recents =
        await platform.readJson<Array<{ path: string }>>('recents');
      expect(recents?.map((entry) => entry.path)).toContain('/notes/a.md');
    });
  });

  it('opens initial files after recovery without duplicating the same path', async () => {
    const platform = new MemoryPlatform({ '/notes/a.md': 'disk' });
    await platform.writeJson('recovery', {
      version: 1,
      savedAt: '2026-01-01T00:00:00.000Z',
      activeId: 'recovered-doc',
      documents: [
        {
          id: 'recovered-doc',
          name: 'a.md',
          path: '/notes/a.md',
          content: 'recovered draft',
          savedContent: 'disk',
          hasBom: false,
          lineEnding: 'LF',
          scrollTop: 0,
          scrollLeft: 0,
          externalStatus: 'present',
        },
      ],
    });
    platform.initialFileQueue.push('/notes/a.md');

    render(App, { props: { platform } });

    await screen.findByRole('tab', { name: /a\.md/ });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        'Unsaved changes',
      ),
    );
    const fileTabs = screen
      .getAllByRole('tab')
      .filter((tab) => tab.textContent?.includes('a.md'));
    expect(fileTabs).toHaveLength(1);
    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    expect(EditorView.findFromDOM(editor)?.state.doc.toString()).toBe(
      'recovered draft',
    );
  });

  it('surfaces initial file opening errors in the application shell', async () => {
    const platform = new MemoryPlatform();
    platform.initialFileQueue.push('/notes/missing.md');

    render(App, { props: { platform } });

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Could not open /notes/missing.md',
      ),
    );
  });

  it('flushes recovery immediately after saving', async () => {
    const flush = vi.spyOn(RecoveryService.prototype, 'flush');
    const platform = new MemoryPlatform({ '/notes/a.md': 'saved' });
    platform.openFileQueue.push('/notes/a.md');
    render(App, { props: { platform } });
    await fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    await screen.findByRole('tab', { name: /a\.md/ });
    const editor = screen.getByRole('textbox', { name: 'Markdown editor' });
    const view = EditorView.findFromDOM(editor);
    view?.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'save flush' },
    });

    await fireEvent.click(screen.getByRole('button', { name: 'Save file' }));

    await waitFor(() => expect(flush).toHaveBeenCalled());
    const stored = await platform.readJson<{
      documents: Array<{
        path: string;
        content: string;
        savedContent: string;
      }>;
    }>('recovery');
    expect(
      stored?.documents.find((document) => document.path === '/notes/a.md'),
    ).toMatchObject({ content: 'save flush', savedContent: 'save flush' });
  });

  it('toggles preview scroll synchronization from the command palette', async () => {
    const platform = new MemoryPlatform();
    render(App, { props: { platform } });
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Untitled-1/ })).toBeTruthy(),
    );

    await fireEvent.keyDown(window, {
      key: 'P',
      ctrlKey: true,
      shiftKey: true,
    });
    await screen.findByRole('dialog', { name: 'Command palette' });
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    await fireEvent.input(input, {
      target: { value: 'scroll sync' },
    });
    await fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(async () => {
      const stored = await platform.readJson<{ scrollSyncEnabled?: boolean }>(
        'preferences',
      );
      expect(stored?.scrollSyncEnabled).toBe(false);
    });
  });
});
