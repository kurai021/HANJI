import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SplitView from './SplitView.svelte';

afterEach(() => cleanup());

function pane(className: string) {
  return createRawSnippet(() => ({
    render: () => `<div class="${className}">${className}</div>`,
  }));
}

function renderSplit(syncScroll = true) {
  const result = render(SplitView, {
    props: {
      ratio: 0.5,
      showPreview: true,
      syncScroll,
      onRatioChange: vi.fn(),
      editor: pane('cm-scroller'),
      preview: pane('preview'),
    },
  });
  const editor = result.container.querySelector<HTMLElement>('.cm-scroller');
  const preview = result.container.querySelector<HTMLElement>('.preview');
  if (!editor || !preview) throw new Error('Split panes were not rendered');
  Object.defineProperties(editor, {
    scrollHeight: { configurable: true, value: 500 },
    clientHeight: { configurable: true, value: 100 },
  });
  Object.defineProperties(preview, {
    scrollHeight: { configurable: true, value: 1000 },
    clientHeight: { configurable: true, value: 100 },
  });
  return { editor, preview };
}

describe('SplitView scroll synchronization', () => {
  it('maps editor scrolling to the preview proportionally', async () => {
    const { editor, preview } = renderSplit();
    editor.scrollTop = 250;
    await fireEvent.scroll(editor);

    expect(preview.scrollTop).toBeCloseTo(562.5);
  });

  it('can be disabled', async () => {
    const { editor, preview } = renderSplit(false);
    editor.scrollTop = 250;
    await fireEvent.scroll(editor);

    expect(preview.scrollTop).toBe(0);
  });
});
