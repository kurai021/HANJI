import { describe, expect, it } from 'vitest';
import {
  applyKeymapOverrides,
  formatKeybinding,
  eventMatchesKeybinding,
  parseKeybinding,
  resolveKeybinding,
  resolveKeymapOverrides,
  type KeyBinding,
} from './keymap';

describe('keybinding overrides', () => {
  it('replaces a command binding in the same context', () => {
    const result = applyKeymapOverrides(
      bindings,
      [{ command: 'editor.bold', key: 'Mod+Shift+B' }],
      (command) => command === 'editor.bold',
    );

    expect(
      result.find((binding) => binding.command === 'editor.bold'),
    ).toMatchObject({
      key: 'Mod+Shift+B',
      context: 'editor',
    });
    expect(result.some((binding) => binding.command === 'sidebar.toggle')).toBe(
      true,
    );
  });

  it('ignores unknown commands and malformed keys', () => {
    const result = applyKeymapOverrides(bindings, [
      { command: 'missing', key: 'Mod+M' },
      { command: 'palette.show', key: 'Not+A+Key' },
    ]);

    expect(result).toEqual(bindings);
  });

  it('reports invalid overrides without applying them', () => {
    const result = resolveKeymapOverrides(
      bindings,
      [
        { command: 'missing', key: 'Mod+M' },
        { command: 'palette.show', key: 'Not+A+Key' },
        {
          command: 'palette.show',
          key: 'Mod+Shift+P',
          context: 'invalid' as never,
        },
      ],
      (command) => command === 'palette.show',
      'linux',
    );

    expect(result.bindings).toEqual(bindings);
    expect(result.issues.map((issue) => issue.reason)).toEqual([
      'unknown-command',
      'invalid-key',
      'invalid-context',
    ]);
  });

  it('reports invalid platforms without applying the override', () => {
    const result = resolveKeymapOverrides(
      bindings,
      [
        {
          command: 'palette.show',
          key: 'Mod+Shift+P',
          context: 'window',
          platform: 'freebsd',
        },
      ],
      (command) => command === 'palette.show',
      'linux',
    );

    expect(result.bindings).toEqual(bindings);
    expect(result.issues).toMatchObject([
      {
        reason: 'invalid-platform',
        command: 'palette.show',
        message: 'Invalid platform for palette.show: freebsd',
      },
    ]);
  });

  it('rejects an override that conflicts with another command', () => {
    const result = resolveKeymapOverrides(
      bindings,
      [{ command: 'palette.show', key: 'Mod+B', context: 'window' }],
      (command) => command === 'palette.show' || command === 'sidebar.toggle',
      'linux',
    );

    expect(result.bindings).toEqual(bindings);
    expect(result.issues).toMatchObject([
      { reason: 'conflict', command: 'palette.show' },
    ]);
  });

  it('allows a non-conflicting override and reports no issue', () => {
    const result = resolveKeymapOverrides(
      bindings,
      [{ command: 'palette.show', key: 'Mod+Shift+O', context: 'window' }],
      (command) => command === 'palette.show',
      'linux',
    );

    expect(result.issues).toEqual([]);
    expect(
      result.bindings.find((binding) => binding.command === 'palette.show'),
    ).toMatchObject({ key: 'Mod+Shift+O', context: 'window' });
  });

  it('resolves Save All without colliding with editor strikethrough', () => {
    const appBindings: KeyBinding[] = [
      {
        command: 'file.saveAll',
        key: 'Mod+Alt+Shift+S',
        context: 'window',
      },
      {
        command: 'markdown.strikethrough',
        key: 'Mod+Alt+S',
        context: 'editor',
      },
    ];
    const saveAll = keydown({
      key: 's',
      ctrlKey: true,
      altKey: true,
      shiftKey: true,
    });
    const strike = keydown({ key: 's', ctrlKey: true, altKey: true });

    expect(resolveKeybinding(saveAll, appBindings, 'editor', 'linux')).toBe(
      'file.saveAll',
    );
    expect(resolveKeybinding(strike, appBindings, 'editor', 'linux')).toBe(
      'markdown.strikethrough',
    );
  });
});

describe('platform-specific keybinding overrides', () => {
  const genericBindings: KeyBinding[] = [
    { command: 'palette.show', key: 'Mod+P', context: 'window' },
  ];
  const modKey = (
    platform: 'linux' | 'macos' | 'windows',
    key: string,
    modifiers: { shift?: boolean; alt?: boolean } = {},
  ) =>
    keydown({
      key,
      ctrlKey: platform !== 'macos',
      metaKey: platform === 'macos',
      shiftKey: modifiers.shift ?? false,
      altKey: modifiers.alt ?? false,
    });

  it('replaces a generic binding only on the overridden platform', () => {
    const result = resolveKeymapOverrides(
      genericBindings,
      [
        {
          command: 'palette.show',
          key: 'Mod+Shift+P',
          context: 'window',
          platform: 'linux',
        },
      ],
      (command) => command === 'palette.show',
      'linux',
    );

    expect(result.issues).toEqual([]);
    expect(
      resolveKeybinding(
        modKey('linux', 'p'),
        result.bindings,
        'window',
        'linux',
      ),
    ).toBeNull();
    expect(
      resolveKeybinding(
        modKey('linux', 'P', { shift: true }),
        result.bindings,
        'window',
        'linux',
      ),
    ).toBe('palette.show');
    expect(
      resolveKeybinding(
        modKey('macos', 'p'),
        result.bindings,
        'window',
        'macos',
      ),
    ).toBe('palette.show');
    expect(
      resolveKeybinding(
        modKey('windows', 'p'),
        result.bindings,
        'window',
        'windows',
      ),
    ).toBe('palette.show');
  });

  it('accumulates platform overrides while preserving the generic binding elsewhere', () => {
    const result = resolveKeymapOverrides(
      genericBindings,
      [
        {
          command: 'palette.show',
          key: 'Mod+Shift+P',
          context: 'window',
          platform: 'linux',
        },
        {
          command: 'palette.show',
          key: 'Mod+Alt+P',
          context: 'window',
          platform: 'macos',
        },
      ],
      (command) => command === 'palette.show',
      'windows',
    );

    expect(result.issues).toEqual([]);
    expect(
      resolveKeybinding(
        modKey('linux', 'P', { shift: true }),
        result.bindings,
        'window',
        'linux',
      ),
    ).toBe('palette.show');
    expect(
      resolveKeybinding(
        modKey('macos', 'P', { alt: true }),
        result.bindings,
        'window',
        'macos',
      ),
    ).toBe('palette.show');
    expect(
      resolveKeybinding(
        modKey('windows', 'p'),
        result.bindings,
        'window',
        'windows',
      ),
    ).toBe('palette.show');
    expect(
      resolveKeybinding(
        modKey('macos', 'p'),
        result.bindings,
        'window',
        'macos',
      ),
    ).toBeNull();
  });

  it('detects conflicts on the overridden platform from any host OS', () => {
    const platformBindings: KeyBinding[] = [
      ...genericBindings,
      {
        command: 'other.command',
        key: 'Mod+Shift+P',
        context: 'window',
        platform: 'macos',
      },
    ];
    const result = resolveKeymapOverrides(
      platformBindings,
      [
        {
          command: 'palette.show',
          key: 'Mod+Shift+P',
          context: 'window',
          platform: 'macos',
        },
      ],
      () => true,
      'linux',
    );

    expect(result.bindings).toEqual(platformBindings);
    expect(result.issues).toMatchObject([
      { reason: 'conflict', command: 'palette.show' },
    ]);
    expect(
      resolveKeybinding(
        modKey('macos', 'P', { shift: true }),
        result.bindings,
        'window',
        'macos',
      ),
    ).toBe('other.command');
  });

  it('rejects a generic override that conflicts on any platform', () => {
    const platformBindings: KeyBinding[] = [
      ...genericBindings,
      {
        command: 'other.command',
        key: 'Mod+B',
        context: 'window',
        platform: 'windows',
      },
    ];
    const result = resolveKeymapOverrides(
      platformBindings,
      [
        {
          command: 'palette.show',
          key: 'Mod+B',
          context: 'window',
        },
      ],
      () => true,
      'linux',
    );

    expect(result.bindings).toEqual(platformBindings);
    expect(result.issues).toMatchObject([
      { reason: 'conflict', command: 'palette.show' },
    ]);
  });

  it('keeps other platform-specific bindings when overriding one platform', () => {
    const platformBindings: KeyBinding[] = [
      ...genericBindings,
      {
        command: 'palette.show',
        key: 'Mod+Shift+P',
        context: 'window',
        platform: 'macos',
      },
    ];
    const result = resolveKeymapOverrides(
      platformBindings,
      [
        {
          command: 'palette.show',
          key: 'Mod+Alt+P',
          context: 'window',
          platform: 'linux',
        },
      ],
      (command) => command === 'palette.show',
      'linux',
    );

    expect(result.issues).toEqual([]);
    expect(
      resolveKeybinding(
        modKey('linux', 'P', { alt: true }),
        result.bindings,
        'window',
        'linux',
      ),
    ).toBe('palette.show');
    expect(
      resolveKeybinding(
        modKey('macos', 'P', { shift: true }),
        result.bindings,
        'window',
        'macos',
      ),
    ).toBe('palette.show');
    expect(
      resolveKeybinding(
        modKey('macos', 'p'),
        result.bindings,
        'window',
        'macos',
      ),
    ).toBe('palette.show');
  });
});

describe('keybinding formatting', () => {
  it('formats conventional shortcuts for Linux', () => {
    expect(formatKeybinding('Mod+Shift+P', 'linux')).toBe('Ctrl+Shift+P');
    expect(formatKeybinding('Mod+Alt+Left', 'linux')).toBe('Ctrl+Alt+←');
  });

  it('uses compact macOS symbols', () => {
    expect(formatKeybinding('Mod+Shift+P', 'macos')).toBe('⇧⌘P');
  });
});

function keydown(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', { cancelable: true, ...init });
}

const bindings: KeyBinding[] = [
  { command: 'palette.show', key: 'Mod+Shift+P', context: 'window' },
  { command: 'editor.bold', key: 'Mod+B', context: 'editor' },
  { command: 'sidebar.toggle', key: 'Mod+B', context: 'window' },
  { command: 'tree.rename', key: 'F2', context: 'fileTree' },
  {
    command: 'tabs.next',
    key: 'Ctrl+Tab',
    context: 'window',
    platform: 'linux',
  },
];

describe('keymap parsing', () => {
  it('maps Mod to Ctrl on Linux and Meta on macOS', () => {
    expect(parseKeybinding('Mod+Shift+P', 'linux')).toMatchObject({
      key: 'p',
      ctrl: true,
      meta: false,
      shift: true,
    });
    expect(parseKeybinding('Mod+Shift+P', 'macos')).toMatchObject({
      key: 'p',
      ctrl: false,
      meta: true,
      shift: true,
    });
  });

  it('rejects unknown modifiers and empty bindings', () => {
    expect(parseKeybinding('', 'linux')).toBeNull();
    expect(parseKeybinding('Hyper+P', 'linux')).toBeNull();
  });

  it('matches keyboard events without accepting extra modifiers', () => {
    expect(
      eventMatchesKeybinding(
        keydown({ key: 'p', ctrlKey: true, shiftKey: true }),
        'Mod+Shift+P',
        'linux',
      ),
    ).toBe(true);
    expect(
      eventMatchesKeybinding(
        keydown({ key: 'p', ctrlKey: true, altKey: true }),
        'Mod+P',
        'linux',
      ),
    ).toBe(false);
  });
});

describe('keybinding resolution', () => {
  it('prefers an editor binding over a window binding', () => {
    const event = keydown({ key: 'b', ctrlKey: true });

    expect(resolveKeybinding(event, bindings, 'editor', 'linux')).toBe(
      'editor.bold',
    );
    expect(resolveKeybinding(event, bindings, 'fileTree', 'linux')).toBe(
      'sidebar.toggle',
    );
  });

  it('keeps reserved window bindings available from the editor', () => {
    const event = keydown({ key: 'P', ctrlKey: true, shiftKey: true });

    expect(resolveKeybinding(event, bindings, 'editor', 'linux')).toBe(
      'palette.show',
    );
  });

  it('respects platform-specific bindings', () => {
    const event = keydown({ key: 'Tab', ctrlKey: true });

    expect(resolveKeybinding(event, bindings, 'window', 'linux')).toBe(
      'tabs.next',
    );
    expect(resolveKeybinding(event, bindings, 'window', 'macos')).toBeNull();
  });

  it('does not fall back to window bindings inside modal dialogs', () => {
    const event = keydown({ key: 'P', ctrlKey: true, shiftKey: true });

    expect(resolveKeybinding(event, bindings, 'dialog', 'linux')).toBeNull();
  });

  it('ignores already-prevented and composing events', () => {
    const prevented = keydown({ key: 'P', ctrlKey: true, shiftKey: true });
    prevented.preventDefault();
    const composing = keydown({
      key: 'P',
      ctrlKey: true,
      shiftKey: true,
      isComposing: true,
    });

    expect(
      resolveKeybinding(prevented, bindings, 'editor', 'linux'),
    ).toBeNull();
    expect(
      resolveKeybinding(composing, bindings, 'editor', 'linux'),
    ).toBeNull();
  });
});
