<script lang="ts">
  import { onMount } from 'svelte';
  import type { ExternalConflictKind } from '../documents';

  interface Props {
    documentName: string;
    kind: ExternalConflictKind;
    errorMessage?: string;
    oncancel: () => void;
    onreload: () => Promise<void>;
    onoverwrite: () => Promise<void>;
    onsaveas: () => Promise<void>;
  }

  let {
    documentName,
    kind,
    errorMessage = '',
    oncancel,
    onreload,
    onoverwrite,
    onsaveas,
  }: Props = $props();
  let dialog: HTMLDialogElement;
  let cancelButton: HTMLButtonElement;
  let busy = $state(false);

  onMount(() => {
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    cancelButton.focus();
  });

  async function run(action: () => Promise<void>): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      await action();
    } finally {
      busy = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  class="conflict-dialog"
  aria-labelledby="conflict-dialog-title"
  oncancel={(event) => {
    event.preventDefault();
    if (!busy) oncancel();
  }}
>
  <h2 id="conflict-dialog-title">
    {kind === 'missing' ? 'File is missing' : 'File changed on disk'}
  </h2>
  <p>
    {#if kind === 'missing'}
      <strong>{documentName}</strong> was deleted or is no longer accessible. Recreate
      it, save your version elsewhere, or cancel and keep editing.
    {:else}
      <strong>{documentName}</strong> changed outside HANJI. Overwriting will replace
      the on-disk version with your local content.
    {/if}
  </p>
  {#if errorMessage}
    <p class="error" role="alert">{errorMessage}</p>
  {/if}
  <div class="actions">
    {#if kind === 'changed'}
      <button type="button" disabled={busy} onclick={() => run(onreload)}>
        Reload from disk
      </button>
    {/if}
    <button
      type="button"
      class="primary"
      disabled={busy}
      onclick={() => run(onoverwrite)}
    >
      {kind === 'missing' ? 'Recreate file' : 'Overwrite with my version'}
    </button>
    <button type="button" disabled={busy} onclick={() => run(onsaveas)}>
      Save As…
    </button>
    <button
      type="button"
      bind:this={cancelButton}
      disabled={busy}
      onclick={oncancel}
    >
      Cancel
    </button>
  </div>
</dialog>

<style>
  .conflict-dialog {
    width: min(32rem, calc(100vw - 2rem));
    padding: 1.25rem;
    color: var(--text-primary);
    background: var(--surface-floating);
    background-clip: padding-box;
    border: 1px solid var(--glass-edge);
    border-radius: var(--radius-floating);
    box-shadow: var(--shadow-floating);
    -webkit-backdrop-filter: blur(var(--blur-floating)) saturate(135%);
    backdrop-filter: blur(var(--blur-floating)) saturate(135%);
  }

  .conflict-dialog::backdrop {
    background: var(--scrim);
  }

  h2 {
    margin: 0 0 0.75rem;
    font-size: 1.1rem;
  }

  p {
    margin: 0 0 1rem;
    color: var(--text-secondary);
    line-height: 1.5;
  }

  .error {
    color: var(--error);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .actions button {
    padding: 0.45rem 0.75rem;
    color: var(--text-primary);
    background: transparent;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-control);
    cursor: pointer;
  }

  .actions button:hover:not(:disabled) {
    background: var(--state-hover);
    border-color: var(--border-strong);
  }

  .actions .primary {
    border-color: var(--border-strong);
  }

  .actions button:disabled {
    cursor: wait;
    opacity: 0.6;
  }
</style>
