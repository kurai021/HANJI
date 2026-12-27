import { cleanup, fireEvent, render, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MarkdownPreview from './MarkdownPreview.svelte';
import { MemoryPlatform } from '../platform';

afterEach(() => cleanup());

describe('MarkdownPreview', () => {
  it('renders sanitized Markdown into the preview', async () => {
    const { container } = render(MarkdownPreview, {
      props: {
        source: '# Hello\n\n**world**',
        documentPath: null,
        platform: new MemoryPlatform(),
      },
    });

    await waitFor(() =>
      expect(container.querySelector('h1')?.textContent).toBe('Hello'),
    );
    expect(container.querySelector('strong')?.textContent).toBe('world');
    expect(
      document.head.querySelector('style[data-mdwriter-highlight]')
        ?.textContent,
    ).toContain('.hljs-keyword');
  });

  it('opens external links through the callback', async () => {
    const onExternalLink = vi.fn();
    const { container } = render(MarkdownPreview, {
      props: {
        source: '[site](https://example.com)',
        documentPath: null,
        platform: new MemoryPlatform(),
        onExternalLink,
      },
    });

    await waitFor(() =>
      expect(container.querySelector('a')?.textContent).toBe('site'),
    );
    const link = container.querySelector('a');
    if (!link) throw new Error('Link not rendered');
    await fireEvent.click(link);

    expect(onExternalLink).toHaveBeenCalledWith('https://example.com');
  });

  it('keeps in-page anchors and blocks navigation for other link targets', async () => {
    const onExternalLink = vi.fn();
    const { container } = render(MarkdownPreview, {
      props: {
        source: [
          '[anchor](#section)',
          '[mail](mailto:hello@example.com)',
          '[relative](notes/other.md)',
          '[absolute](/etc/passwd)',
          '<a href="file:///etc/passwd">file</a>',
          '<a href="custom://host/path">custom</a>',
          '<a href="javascript:alert(1)">script</a>',
        ].join(' '),
        documentPath: null,
        platform: new MemoryPlatform(),
        onExternalLink,
      },
    });

    await waitFor(() =>
      expect(container.querySelectorAll('a')).toHaveLength(7),
    );
    const links = [...container.querySelectorAll<HTMLAnchorElement>('a')];
    const byText = new Map(
      links.map((link) => [link.textContent?.trim(), link]),
    );

    const anchor = byText.get('anchor');
    if (!anchor) throw new Error('Anchor link not rendered');
    const anchorClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    });
    anchor.dispatchEvent(anchorClick);
    expect(anchorClick.defaultPrevented).toBe(false);

    for (const label of ['relative', 'absolute', 'file', 'custom', 'script']) {
      const link = byText.get(label);
      if (!link) throw new Error(`${label} link not rendered`);
      const click = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      });
      link.dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
      expect(onExternalLink).not.toHaveBeenCalled();
    }

    const mail = byText.get('mail');
    if (!mail) throw new Error('Mail link not rendered');
    const mailClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    });
    mail.dispatchEvent(mailClick);
    expect(mailClick.defaultPrevented).toBe(true);
    expect(onExternalLink).toHaveBeenCalledWith('mailto:hello@example.com');
  });
});
