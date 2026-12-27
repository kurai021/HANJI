import type { DocumentManager } from '../documents';
import type { Platform } from '../platform';
import { parentPath } from './paths';

export interface ExternalChangeServiceOptions {
  onError?: (error: unknown) => void;
}

/**
 * Watches the parent directories of open files and refreshes their external
 * status. Clean documents are reloaded from disk; dirty documents keep local
 * content and are flagged for an explicit conflict decision before saving.
 */
export class ExternalChangeService {
  private readonly watched = new Map<string, () => void>();
  private readonly refreshGenerations = new Map<string, number>();
  private nextGeneration = 0;
  private unsubscribe: (() => void) | null = null;
  private started = false;
  private reconcilePromise: Promise<void> = Promise.resolve();

  constructor(
    private readonly documents: DocumentManager,
    private readonly platform: Platform,
    private readonly options: ExternalChangeServiceOptions = {},
  ) {}

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    this.unsubscribe = this.documents.subscribe(() => this.scheduleReconcile());
    await this.reconcilePromise;
  }

  async stop(): Promise<void> {
    this.started = false;
    this.refreshGenerations.clear();
    this.unsubscribe?.();
    this.unsubscribe = null;
    await this.reconcilePromise;

    for (const unwatch of this.watched.values()) {
      unwatch();
    }
    this.watched.clear();
  }

  private scheduleReconcile(): void {
    this.reconcilePromise = this.reconcilePromise
      .then(() => this.reconcile())
      .catch((error) => this.options.onError?.(error));
  }

  private async reconcile(): Promise<void> {
    if (!this.started) return;

    const desired = new Set<string>();
    for (const document of this.documents.getSnapshot().documents) {
      if (document.path) desired.add(parentPath(document.path));
    }

    for (const [path, unwatch] of this.watched) {
      if (desired.has(path)) continue;
      unwatch();
      this.watched.delete(path);
    }

    for (const path of desired) {
      if (this.watched.has(path)) continue;
      try {
        const unwatch = await this.platform.watch(path, (event) => {
          void this.handleWatchEvent(event.paths);
        });
        if (!this.started) {
          unwatch();
          continue;
        }
        this.watched.set(path, unwatch);
      } catch (error) {
        this.options.onError?.(error);
      }
    }
  }

  private async handleWatchEvent(paths: readonly string[]): Promise<void> {
    for (const document of this.documents.getSnapshot().documents) {
      if (!document.path) continue;
      const parent = parentPath(document.path);
      if (!paths.includes(document.path) && !paths.includes(parent)) continue;
      const generation = ++this.nextGeneration;
      this.refreshGenerations.set(document.id, generation);
      await this.refresh(document.id, document.path, generation);
    }
  }

  private async refresh(
    id: string,
    path: string,
    generation: number,
  ): Promise<void> {
    if (!this.isCurrent(id, generation)) return;
    try {
      const disk = await this.platform.readTextFile(path);
      if (!this.isCurrent(id, generation)) return;
      const savedContent = this.documents.getSavedContent(id);
      if (disk.content === savedContent) {
        this.documents.setExternalStatus(id, 'present');
      } else if (!this.documents.isDirty(id)) {
        this.documents.replaceFromDisk(id, disk);
      } else {
        this.documents.setExternalStatus(id, 'changed');
      }
    } catch {
      if (this.isCurrent(id, generation)) {
        this.documents.setExternalStatus(id, 'missing');
      }
    }
  }

  private isCurrent(id: string, generation: number): boolean {
    return (
      this.documents.getDocument(id) !== undefined &&
      this.refreshGenerations.get(id) === generation
    );
  }
}
