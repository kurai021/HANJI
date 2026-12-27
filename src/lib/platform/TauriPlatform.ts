import { open, save } from '@tauri-apps/plugin-dialog';
import {
  exists,
  mkdir,
  readFile,
  readDir,
  rename,
  stat,
  watch,
  writeFile,
  type FileInfo,
} from '@tauri-apps/plugin-fs';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
import { openUrl } from '@tauri-apps/plugin-opener';
import { LazyStore } from '@tauri-apps/plugin-store';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { join } from '@tauri-apps/api/path';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type {
  DirectoryEntry,
  FileDialogFilter,
  FileWatchEvent,
  NotificationOptions,
  Platform,
  SaveTextOptions,
  TextFileContent,
  WindowController,
} from './Platform';
import {
  assertAllowedExternalUrl,
  decodeTextFile,
  encodeTextFile,
} from './textFile';

class TauriWindowController implements WindowController {
  private readonly currentWindow = getCurrentWindow();
  private closeRequested = false;

  minimize(): Promise<void> {
    return this.currentWindow.minimize();
  }

  async toggleMaximize(): Promise<void> {
    await this.currentWindow.toggleMaximize();
  }

  isMaximized(): Promise<boolean> {
    return this.currentWindow.isMaximized();
  }

  close(): Promise<void> {
    return this.currentWindow.close();
  }

  exit(): Promise<void> {
    return invoke('exit_app');
  }

  onCloseRequested(
    handler: () => boolean | void | Promise<boolean | void>,
  ): Promise<() => void> {
    return this.currentWindow.onCloseRequested(async (event) => {
      event.preventDefault();
      if (this.closeRequested) return;

      this.closeRequested = true;

      try {
        const allowed = await handler();
        if (allowed === false) {
          this.closeRequested = false;
          return;
        }
        await invoke('exit_app');
      } catch (error) {
        this.closeRequested = false;
        console.error('Failed to close HANJI cleanly:', error);
      }
    });
  }
}

export class TauriPlatform implements Platform {
  readonly kind = 'tauri' as const;
  readonly window: WindowController = new TauriWindowController();
  private readonly store = new LazyStore('settings.json', { autoSave: false });
  private storeWriteChain: Promise<void> = Promise.resolve();

  async openFileDialog(
    filters: FileDialogFilter[] = [],
  ): Promise<string | null> {
    const selected = await open({
      multiple: false,
      directory: false,
      filters,
    });

    if (typeof selected !== 'string') return null;
    await this.grantDocumentPath(selected);
    return selected;
  }

  async saveFileDialog(
    defaultPath?: string,
    filters: FileDialogFilter[] = [],
  ): Promise<string | null> {
    const selected = await save({ defaultPath, filters });
    if (selected) await this.allowDocumentDirectory(selected);
    return selected;
  }

  async openFolderDialog(): Promise<string | null> {
    const selected = await open({
      multiple: false,
      directory: true,
      recursive: true,
    });

    return typeof selected === 'string' ? selected : null;
  }

  async readTextFile(path: string): Promise<TextFileContent> {
    const bytes = await readFile(path);
    const info = await stat(path).catch(() => null);
    return {
      ...decodeTextFile(path, bytes),
      ...(info ? { version: fileVersion(info) } : {}),
    };
  }

  async readFile(path: string): Promise<Uint8Array> {
    return readFile(path);
  }

  async grantDocumentPath(path: string): Promise<void> {
    await invoke('allow_opened_document', { path });
  }

  async onOpenFiles(handler: (paths: string[]) => void): Promise<() => void> {
    // The native window handler emits this event for CLI/single-instance and
    // drag-and-drop paths. Do not also subscribe to Tauri's drag-drop event:
    // both arrive for the same drop and would open the same file twice.
    return listen<string[]>('mdwriter://open-files', (event) =>
      handler(event.payload),
    );
  }

  takeInitialFiles(): Promise<string[]> {
    return invoke<string[]>('take_initial_files');
  }

  async readAsset(path: string, documentPath: string): Promise<Uint8Array> {
    await invoke('allow_document_asset', { path, documentPath });
    return readFile(path);
  }

  async writeTextFile(
    path: string,
    content: string,
    options: SaveTextOptions = {},
  ): Promise<void> {
    await writeFile(path, encodeTextFile(content, options));
  }

  async readDirectory(path: string): Promise<DirectoryEntry[]> {
    const entries = await readDir(path);
    const result: DirectoryEntry[] = await Promise.all(
      entries.map(async (entry): Promise<DirectoryEntry> => ({
        name: entry.name,
        path: await join(path, entry.name),
        kind: entry.isDirectory
          ? 'directory'
          : entry.isSymlink
            ? 'symlink'
            : 'file',
      })),
    );

    return result.sort(compareEntries);
  }

  async createDirectory(path: string): Promise<void> {
    await mkdir(path);
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    await rename(oldPath, newPath);
  }

  async exists(path: string): Promise<boolean> {
    return exists(path);
  }

  async moveToTrash(path: string): Promise<void> {
    await invoke('move_to_trash', { path });
  }

  checkSpellWords(
    words: readonly string[],
    language: 'en' | 'es',
  ): Promise<boolean[]> {
    return invoke<boolean[]>('spellcheck_words', { words, language });
  }

  async notify(options: NotificationOptions): Promise<void> {
    let granted = await isPermissionGranted();
    if (!granted) {
      granted = (await requestPermission()) === 'granted';
    }
    if (granted) {
      sendNotification(options);
    }
  }

  async openExternal(rawUrl: string): Promise<void> {
    const url = assertAllowedExternalUrl(rawUrl);
    await openUrl(url.toString());
  }

  async readJson<T>(key: string): Promise<T | undefined> {
    return this.store.get<T>(key);
  }

  async writeJson<T>(key: string, value: T): Promise<void> {
    await this.store.set(key, value);
    const write = this.storeWriteChain.then(
      () => this.persistStore(),
      () => this.persistStore(),
    );
    this.storeWriteChain = write.catch(() => undefined);
    await write;
  }

  private async persistStore(): Promise<void> {
    const entries = await this.store.entries();
    await invoke('save_store_atomic', {
      fileName: 'settings.json',
      contents: JSON.stringify(Object.fromEntries(entries), null, 2),
    });
  }

  async watch(
    paths: string | string[],
    onChange: (event: FileWatchEvent) => void,
  ): Promise<() => void> {
    return watch(paths, (event) => onChange({ paths: event.paths }), {
      delayMs: 250,
      recursive: false,
    });
  }

  private async allowDocumentDirectory(path: string): Promise<void> {
    await invoke('allow_document_directory', { path });
  }
}

function fileVersion(info: FileInfo): string {
  return [
    info.dev ?? 'dev',
    info.ino ?? 'ino',
    info.size,
    info.mtime?.getTime() ?? 'mtime',
    info.birthtime?.getTime() ?? 'birthtime',
  ].join(':');
}

function compareEntries(left: DirectoryEntry, right: DirectoryEntry): number {
  if (left.kind === 'directory' && right.kind !== 'directory') return -1;
  if (left.kind !== 'directory' && right.kind === 'directory') return 1;
  return left.name.localeCompare(right.name);
}
