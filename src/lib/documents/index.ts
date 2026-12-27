export {
  DocumentManager,
  fileNameFromPath,
  type CloseDocumentResult,
  type DocumentId,
  type DocumentManagerOptions,
  type DocumentManagerSnapshot,
  type DocumentSelection,
  type DocumentSelectionRange,
  type DocumentSnapshot,
  type ExternalFileStatus,
  type RestoreDocumentInput,
} from './DocumentManager';
export {
  DocumentFileService,
  ExternalChangeConflictError,
  MARKDOWN_FILE_FILTER,
  suggestedFileName,
  type ConflictResolution,
  type ExternalConflictKind,
  type ExternalFileVersion,
  type SaveResult,
} from './DocumentFileService';
