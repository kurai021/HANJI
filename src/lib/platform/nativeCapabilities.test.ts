import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface Capability {
  permissions?: string[];
}

interface TauriConfig {
  app?: {
    security?: {
      csp?: string;
      devCsp?: string;
    };
  };
}

describe('native capability set', () => {
  it('includes the filesystem commands required by the platform adapter', () => {
    const capability = JSON.parse(
      readFileSync(
        join(process.cwd(), 'src-tauri', 'capabilities', 'default.json'),
        'utf8',
      ),
    ) as Capability;

    expect(capability.permissions).toEqual(
      expect.arrayContaining([
        'fs:allow-exists',
        'fs:allow-mkdir',
        'fs:allow-read-dir',
        'fs:allow-read-file',
        'fs:allow-rename',
        'fs:allow-stat',
        'fs:allow-watch',
        'fs:allow-unwatch',
        'fs:allow-write-file',
        'opener:allow-open-url',
        'opener:allow-default-urls',
        'dialog:allow-open',
        'dialog:allow-save',
        'notification:allow-is-permission-granted',
        'notification:allow-request-permission',
        'notification:allow-notify',
        'store:allow-load',
        'store:allow-get',
        'store:allow-set',
        'store:allow-entries',
      ]),
    );
  });

  it('does not grant broad plugin defaults beyond what the adapter uses', () => {
    const capability = JSON.parse(
      readFileSync(
        join(process.cwd(), 'src-tauri', 'capabilities', 'default.json'),
        'utf8',
      ),
    ) as Capability;

    expect(capability.permissions).not.toEqual(
      expect.arrayContaining([
        'opener:default',
        'dialog:default',
        'notification:default',
        'store:default',
      ]),
    );
    expect(capability.permissions).not.toEqual(
      expect.arrayContaining([
        'opener:allow-reveal-item-in-dir',
        'dialog:allow-message',
        'store:allow-save',
      ]),
    );
  });

  it('keeps development websocket origins out of the production CSP', () => {
    const config = JSON.parse(
      readFileSync(join(process.cwd(), 'src-tauri', 'tauri.conf.json'), 'utf8'),
    ) as TauriConfig;
    const productionCsp = config.app?.security?.csp ?? '';
    const developmentCsp = config.app?.security?.devCsp ?? '';

    expect(productionCsp).toContain("connect-src 'self'");
    expect(productionCsp).not.toContain('ws://');
    expect(productionCsp).not.toContain('localhost:1420');
    expect(developmentCsp).toContain('ws://127.0.0.1:1420');
    expect(developmentCsp).toContain('ws://localhost:1420');
    expect(productionCsp).toContain("object-src 'none'");
    expect(productionCsp).toContain("frame-src 'none'");
  });
});
