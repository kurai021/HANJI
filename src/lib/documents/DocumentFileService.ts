import type {
  FileDialogFilter,
  LineEnding,
  Platform,
  TextFileContent,
} from '../platform';
import { editorContent } from '../editor/editorContent';
import {
  DocumentManager,
  type DocumentId,
  type DocumentSnapshot,
} from './DocumentManager';

export const MARKDOWN_FILE_FILTER: FileDialogFilter = {
  name: 'Markdown',
  extensions: ['md', 'markdown', 'txt'],
};

export type SaveResult = 'saved' | 'cancelled';
export type ExternalConflictKind = 'changed' | 'missing';

/**
 * Exact on-disk version observed when a conflict was presented. It combines
 * decoded content, text encoding, and the platform identity/version token when
 * available. The token distinguishes a replacement or rewrite even when the
 * decoded text is identical. Platforms without such metadata fall back to the
 * content comparison only.
 */
export type ExternalFileVersion =
  | {
      readonly state: 'present';
      readonly content: string;
      readonly hasBom: boolean;
      readonly lineEnding: LineEnding;
      readonly identity?: string;
    }
  | { readonly state: 'missing' };

export type ConflictResolution =
  | {
      readonly strategy: 'overwrite';
      readonly expectedVersion: ExternalFileVersion;
    }
  | {
      readonly strategy: 'recreate';
      readonly expectedVersion: ExternalFileVersion;
    };

export class ExternalChangeConflictError extends Error {
  constructor(
    readonly documentId: DocumentId,
    readonly kind: ExternalConflictKind,
    readonly path: string,
    readonly version: ExternalFileVersion,
    readonly authorizationRejected = false,
  ) {
    super(
      authorizationRejected
        ? `The on-disk version changed before saving; review it before continuing: ${path}`
        : kind === 'missing'
          ? `File is missing or inaccessible: ${path}`
          : `File changed on disk: ${path}`,
    );
    this.name = 'ExternalChangeConflictError';
  }
}

function sameVersion(
  left: ExternalFileVersion,
  right: ExternalFileVersion,
): boolean {
  if (left.state !== right.state) return false;
  if (left.state === 'missing' || right.state === 'missing') return true;
  return (
    left.content === right.content &&
    left.hasBom === right.hasBom &&
    left.lineEnding === right.lineEnding &&
    left.identity === right.identity
  );
}

function presentVersion(
  file: Awaited<ReturnType<Platform['readTextFile']>>,
): ExternalFileVersion {
  return {
    state: 'present',
    content: file.content,
    hasBom: file.hasBom,
    lineEnding: file.lineEnding,
    identity: file.version,
  };
}

function conflictFor(
  id: DocumentId,
  path: string,
  version: ExternalFileVersion,
  authorizationRejected = false,
): ExternalChangeConflictError {
  return new ExternalChangeConflictError(
    id,
    version.state === 'missing' ? 'missing' : 'changed',
    path,
    version,
    authorizationRejected,
  );
}

export class DocumentFileService {
  constructor(
    private readonly manager: DocumentManager,
    private readonly platform: Platform,
  ) {}

  newDocument(): DocumentSnapshot {
    return this.manager.createUntitled();
  }

  async openFile(): Promise<DocumentSnapshot | null> {
    const path = await this.platform.openFileDialog([MARKDOWN_FILE_FILTER]);
    if (!path) return null;
    return this.openPath(path);
  }

  async openPath(path: string): Promise<DocumentSnapshot> {
    const existing = this.manager.findByPath(path);
    if (existing) {
      this.manager.activate(existing.id);
      return existing;
    }

    await this.platform.grantDocumentPath(path);
    try {
      const file = await this.platform.readTextFile(path);
      return this.manager.openDocument(file);
    } catch (error) {
      throw new Error(`Could not open ${path}: ${errorMessage(error)}`, {
        cause: error,
      });
    }
  }

  async openFolder(): Promise<string | null> {
    return this.platform.openFolderDialog();
  }

  async save(
    id: DocumentId,
    options: { resolveConflict?: ConflictResolution } = {},
  ): Promise<SaveResult> {
    const document = this.manager.getDocument(id);
    if (!document) throw new Error(`Unknown document: ${id}`);
    if (!document.path) return this.saveAs(id);

    await this.writeDocument(id, document.path, {
      checkExternal: true,
      resolveConflict: options.resolveConflict,
    });
    return 'saved';
  }

  async reload(id: DocumentId): Promise<void> {
    const document = this.manager.getDocument(id);
    if (!document) throw new Error(`Unknown document: ${id}`);
    if (!document.path) return;
    const file = await this.platform.readTextFile(document.path);
    this.manager.replaceFromDisk(id, file);
  }

  async saveAs(id: DocumentId): Promise<SaveResult> {
    const document = this.manager.getDocument(id);
    if (!document) throw new Error(`Unknown document: ${id}`);

    const defaultPath = document.path ?? suggestedFileName(document.name);
    const selectedPath = await this.platform.saveFileDialog(defaultPath, [
      MARKDOWN_FILE_FILTER,
    ]);
    if (!selectedPath) return 'cancelled';

    const existing = this.manager.findByPath(selectedPath);
    if (existing && existing.id !== id) {
      throw new Error(`File is already open in another tab: ${selectedPath}`);
    }

    await this.writeDocument(id, selectedPath, { checkExternal: false });
    return 'saved';
  }

  async saveAll(): Promise<number> {
    let saved = 0;
    for (const document of this.manager.getSnapshot().documents) {
      if (!document.dirty) continue;
      const result = await this.save(document.id);
      if (result === 'saved') saved += 1;
    }
    return saved;
  }

  private async writeDocument(
    id: DocumentId,
    path: string,
    options: {
      checkExternal: boolean;
      resolveConflict?: ConflictResolution;
    },
  ): Promise<void> {
    const document = this.manager.getDocument(id);
    if (!document) throw new Error(`Unknown document: ${id}`);

    if (options.checkExternal) {
      let disk: ExternalFileVersion;
      let diskFile: TextFileContent | null = null;
      try {
        diskFile = await this.platform.readTextFile(path);
        disk = presentVersion(diskFile);
      } catch {
        disk = { state: 'missing' };
      }

      const savedContent = this.manager.getSavedContent(id);
      if (
        disk.state === 'present' &&
        diskFile &&
        disk.content !== savedContent &&
        !this.manager.isDirty(id)
      ) {
        this.manager.replaceFromDisk(id, diskFile);
        return;
      }

      const resolution = options.resolveConflict;
      if (resolution) {
        // A confirmation only authorizes the exact version that produced the
        // conflict. Re-read immediately before writing so a newer external
        // version invalidates that authorization.
        const matches =
          sameVersion(resolution.expectedVersion, disk) &&
          (resolution.strategy === 'overwrite'
            ? disk.state === 'present'
            : disk.state === 'missing');
        if (!matches) {
          throw conflictFor(id, path, disk, true);
        }
      } else if (disk.state === 'missing') {
        throw conflictFor(id, path, disk);
      } else if (disk.content !== savedContent) {
        throw conflictFor(id, path, disk);
      }

      // The platform boundary has no atomic compare-and-write operation. The
      // read above narrows, but cannot eliminate, the TOCTOU window between the
      // final comparison and the unconditional write. Identity/version metadata
      // is best-effort; when unavailable, only the decoded content and text
      // encoding can be compared.
    }

    try {
      const content = editorContent(this.manager.getEditorState(id));
      await this.platform.writeTextFile(path, content, {
        hasBom: document.hasBom,
        lineEnding: document.lineEnding,
      });
      this.manager.markSaved(id, { path, content });
    } catch (error) {
      throw new Error(`Could not save ${path}: ${errorMessage(error)}`, {
        cause: error,
      });
    }
  }
}

export function suggestedFileName(name: string): string {
  if (/\.[a-z0-9]+$/i.test(name)) return name;
  return `${name || 'untitled'}.md`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
