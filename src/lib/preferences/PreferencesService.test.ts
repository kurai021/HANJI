import { describe, expect, it, vi } from 'vitest';
import { MemoryPlatform } from '../platform';
import { DEFAULT_PREFERENCES } from './Preferences';
import { parsePreferences, PreferencesService } from './PreferencesService';

describe('PreferencesService', () => {
  it('loads defaults and persists updates', async () => {
    const platform = new MemoryPlatform();
    const service = new PreferencesService(platform);
    await service.ready;

    expect(service.getSnapshot()).toEqual(DEFAULT_PREFERENCES);
    await service.update({
      focusMode: true,
      splitRatio: 0.7,
      fontSize: 20,
      syntaxColors: false,
    });
    await service.flush();

    const reloaded = new PreferencesService(platform);
    await reloaded.ready;
    expect(reloaded.getSnapshot()).toMatchObject({
      focusMode: true,
      splitRatio: 0.7,
      fontSize: 20,
      syntaxColors: false,
    });
  });

  it('keeps a failed update pending for a later flush', async () => {
    const platform = new MemoryPlatform();
    const service = new PreferencesService(platform);
    await service.ready;
    await service.update({ theme: 'dark' });

    const originalWriteJson = platform.writeJson.bind(platform);
    let fail = true;
    vi.spyOn(platform, 'writeJson').mockImplementation(async (key, value) => {
      if (fail) throw new Error('preferences storage failed');
      await originalWriteJson(key, value);
    });

    await expect(service.flush()).rejects.toThrow('preferences storage failed');
    fail = false;
    await expect(service.flush()).resolves.toBeUndefined();

    const stored = await platform.readJson<{ theme?: string }>('preferences');
    expect(stored?.theme).toBe('dark');
  });

  it('validates and clamps malformed stored values', () => {
    expect(
      parsePreferences({
        layout: 'invalid',
        splitRatio: 5,
        fontSize: -2,
        theme: 'sepia',
        syntaxColors: 'enabled',
        keymapOverrides: [{ command: 'x' }, { command: 'y', key: 'Mod+Y' }],
      }),
    ).toMatchObject({
      layout: 'split',
      splitRatio: 0.8,
      fontSize: 10,
      theme: 'system',
      syntaxColors: true,
      keymapOverrides: [{ command: 'y', key: 'Mod+Y' }],
    });
  });

  it('preserves invalid platform strings for resolver diagnostics', () => {
    const override = {
      command: 'palette.show',
      key: 'Mod+Shift+P',
      platform: 'freebsd',
    };
    expect(
      parsePreferences({ keymapOverrides: [override] }).keymapOverrides,
    ).toEqual([override]);
  });

  it('ignores keymap overrides with non-string platform values', () => {
    expect(
      parsePreferences({
        keymapOverrides: [
          { command: 'palette.show', key: 'Mod+Shift+P', platform: 42 },
        ],
      }).keymapOverrides,
    ).toEqual([]);
  });

  it('uses the canonical 14px editor font fallback', () => {
    expect(parsePreferences({}).fontSize).toBe(14);
    expect(parsePreferences({ fontSize: Number.NaN }).fontSize).toBe(14);
  });

  it('enables scroll synchronization by default and accepts an override', () => {
    expect(parsePreferences({}).scrollSyncEnabled).toBe(true);
    expect(
      parsePreferences({ scrollSyncEnabled: false }).scrollSyncEnabled,
    ).toBe(false);
  });

  it('keeps experimental spellchecking disabled unless explicitly enabled', () => {
    expect(DEFAULT_PREFERENCES.spellcheckEnabled).toBe(false);
    expect(parsePreferences({}).spellcheckEnabled).toBe(false);
    expect(
      parsePreferences({ spellcheckEnabled: true, spellcheckLanguage: 'es' }),
    ).toMatchObject({
      spellcheckEnabled: true,
      spellcheckLanguage: 'es',
    });
    expect(
      parsePreferences({ spellcheckEnabled: true, spellcheckLanguage: 'fr' }),
    ).toMatchObject({
      spellcheckEnabled: true,
      spellcheckLanguage: 'es',
    });
  });

  it('validates and persists theme transition preferences', async () => {
    expect(parsePreferences({}).themeTransition).toBe('simple');
    expect(
      parsePreferences({ themeTransition: 'invalid' }).themeTransition,
    ).toBe('simple');
    expect(
      parsePreferences({ themeTransition: 'circular' }).themeTransition,
    ).toBe('circular');
    expect(
      parsePreferences({ themeTransition: 'circular-top-right' })
        .themeTransition,
    ).toBe('circular-top-right');
    expect(
      parsePreferences({ themeTransition: 'crossfade' }).themeTransition,
    ).toBe('crossfade');

    const platform = new MemoryPlatform();
    const service = new PreferencesService(platform);
    await service.ready;
    await service.update({ themeTransition: 'layered' });
    await service.flush();

    const reloaded = new PreferencesService(platform);
    await reloaded.ready;
    expect(reloaded.getSnapshot().themeTransition).toBe('layered');
  });

  it('accepts explicit syntax color preferences', () => {
    expect(parsePreferences({ syntaxColors: false }).syntaxColors).toBe(false);
    expect(parsePreferences({ syntaxColors: true }).syntaxColors).toBe(true);
  });

  it('persists status bar visibility preferences', async () => {
    const platform = new MemoryPlatform();
    const service = new PreferencesService(platform);
    await service.ready;

    await service.update({ showWordCount: false, showCharacterCount: true });
    await service.flush();

    const reloaded = new PreferencesService(platform);
    await reloaded.ready;
    expect(reloaded.getSnapshot()).toMatchObject({
      showWordCount: false,
      showCharacterCount: true,
      showReadingTime: true,
      showSelectionCount: true,
    });
  });

  it('keeps only one writing mode active', async () => {
    const platform = new MemoryPlatform();
    const service = new PreferencesService(platform);
    await service.ready;

    await service.update({ zenMode: true });
    await service.update({ focusMode: true });
    expect(service.getSnapshot()).toMatchObject({
      zenMode: false,
      focusMode: true,
      typewriterMode: false,
    });

    await service.update({ typewriterMode: true });
    await service.flush();
    const reloaded = new PreferencesService(platform);
    await reloaded.ready;
    expect(reloaded.getSnapshot()).toMatchObject({
      zenMode: false,
      focusMode: false,
      typewriterMode: true,
    });

    expect(
      parsePreferences({
        zenMode: true,
        focusMode: true,
        typewriterMode: true,
      }),
    ).toMatchObject({
      zenMode: true,
      focusMode: false,
      typewriterMode: false,
    });
  });
});

describe('typography preferences', () => {
  it('defaults to Commit Mono and Literata', () => {
    expect(DEFAULT_PREFERENCES).toMatchObject({
      editorFont: 'commit-mono',
      readingFont: 'literata',
    });
  });

  it('validates stored font identifiers and falls back safely', () => {
    expect(
      parsePreferences({ editorFont: 'unknown', readingFont: 'unknown' }),
    ).toMatchObject({ editorFont: 'commit-mono', readingFont: 'literata' });
    expect(
      parsePreferences({
        editorFont: 'dm-mono',
        readingFont: 'source-serif-4',
      }),
    ).toMatchObject({ editorFont: 'dm-mono', readingFont: 'source-serif-4' });
    expect(parsePreferences({ readingFont: 'alegreya' }).readingFont).toBe(
      'alegreya',
    );
  });

  it('persists independent editor and reading font choices', async () => {
    const platform = new MemoryPlatform();
    const service = new PreferencesService(platform);
    await service.ready;
    await service.update({
      editorFont: 'ibm-plex-mono',
      readingFont: 'source-serif-4',
    });
    await service.flush();

    const reloaded = new PreferencesService(platform);
    await reloaded.ready;
    expect(reloaded.getSnapshot()).toMatchObject({
      editorFont: 'ibm-plex-mono',
      readingFont: 'source-serif-4',
    });
  });
});
