<script lang="ts">
  import { onMount } from 'svelte';

  interface Props {
    dirtyCount: number;
    errorMessage?: string;
    oncancel: () => void;
    ondiscard: () => Promise<void>;
    onsaveall: () => Promise<void>;
  }

  let {
    dirtyCount,
    errorMessage = '',
    oncancel,
    ondiscard,
    onsaveall,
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
  class="close-window-dialog"
  aria-labelledby="close-window-dialog-title"
  oncancel={(event) => {
    event.preventDefault();
    if (!busy) oncancel();
  }}
>
  <h2 id="close-window-dialog-title">Unsaved changes</h2>
  <p>
    {#if dirtyCount === 1}
      1 document has unsaved changes.
    {:else if dirtyCount > 1}
      {dirtyCount} documents have unsaved changes.
    {:else}
      All documents are saved.
    {/if}
    Save all before closing HANJI?
  </p>
  {#if errorMessage}
    <p class="error" role="alert">{errorMessage}</p>
  {/if}
  <div class="actions">
    <button
      type="button"
      class="save"
      disabled={busy}
      onclick={() => run(onsaveall)}
    >
      {busy ? 'Saving…' : 'Save all'}
    </button>
    <button
      type="button"
      class="discard"
      disabled={busy}
      onclick={() => run(ondiscard)}
    >
      Discard and close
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
  .close-window-dialog {
    width: min(30rem, calc(100vw - 2rem));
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

  .close-window-dialog::backdrop {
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
    transition:
      background 120ms ease,
      border-color 120ms ease;
  }

  .actions button:hover:not(:disabled) {
    background: var(--state-hover);
    border-color: var(--border-strong);
  }

  .actions .save {
    color: var(--text-primary);
    border-color: var(--border-strong);
  }

  .actions .discard {
    color: var(--error);
  }

  .actions button:disabled {
    cursor: wait;
    opacity: 0.6;
  }
</style>
