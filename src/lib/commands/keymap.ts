import { COMMAND_CONTEXTS, type CommandContext } from './CommandRegistry';

export type TargetOS = 'linux' | 'macos' | 'windows' | 'unknown';

export interface KeyBinding {
  command: string;
  key: string;
  context: CommandContext;
  platform?: Exclude<TargetOS, 'unknown'>;
  excludePlatforms?: readonly Exclude<TargetOS, 'unknown'>[];
}

export interface KeymapOverride {
  command: string;
  key: string;
  context?: CommandContext;
  platform?: string;
}

export type KeymapOverrideIssueReason =
  | 'unknown-command'
  | 'invalid-key'
  | 'invalid-context'
  | 'invalid-platform'
  | 'conflict';

const KEYMAP_PLATFORMS = ['linux', 'macos', 'windows'] as const;

function isKeymapPlatform(
  value: string,
): value is Exclude<TargetOS, 'unknown'> {
  return (KEYMAP_PLATFORMS as readonly string[]).includes(value);
}

export interface KeymapOverrideIssue {
  index: number;
  command: string;
  key: string;
  reason: KeymapOverrideIssueReason;
  message: string;
}

export interface KeymapResolution {
  bindings: KeyBinding[];
  issues: KeymapOverrideIssue[];
}

interface ParsedKeybinding {
  key: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
}

const MODIFIER_ALIASES: Record<string, 'ctrl' | 'meta' | 'alt' | 'shift'> = {
  ctrl: 'ctrl',
  control: 'ctrl',
  cmd: 'meta',
  command: 'meta',
  meta: 'meta',
  alt: 'alt',
  option: 'alt',
  shift: 'shift',
};

export function detectTargetOS(): TargetOS {
  if (typeof navigator === 'undefined') return 'unknown';
  const platform = navigator.userAgent.toLowerCase();
  if (platform.includes('mac')) return 'macos';
  if (platform.includes('win')) return 'windows';
  if (platform.includes('linux')) return 'linux';
  return 'unknown';
}

export function normalizeKeyName(key: string): string {
  if (key === ' ') return 'space';
  if (key === 'Esc') return 'escape';
  return key.toLowerCase();
}

export function parseKeybinding(
  binding: string,
  targetOS: TargetOS,
): ParsedKeybinding | null {
  const parts = binding.split('+').filter(Boolean);
  if (parts.length === 0) return null;

  const mainKey = parts.pop();
  if (!mainKey) return null;

  const parsed: ParsedKeybinding = {
    key: normalizeKeyName(mainKey),
    ctrl: false,
    meta: false,
    alt: false,
    shift: false,
  };

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === 'mod') {
      if (targetOS === 'macos') parsed.meta = true;
      else parsed.ctrl = true;
      continue;
    }

    const modifier = MODIFIER_ALIASES[lower];
    if (!modifier) return null;
    parsed[modifier] = true;
  }

  return parsed;
}

export function eventMatchesKeybinding(
  event: KeyboardEvent,
  binding: string,
  targetOS: TargetOS,
): boolean {
  if (event.isComposing) return false;

  const parsed = parseKeybinding(binding, targetOS);
  if (!parsed) return false;

  return (
    normalizeKeyName(event.key) === parsed.key &&
    event.ctrlKey === parsed.ctrl &&
    event.metaKey === parsed.meta &&
    event.altKey === parsed.alt &&
    event.shiftKey === parsed.shift
  );
}

export function isBindingAvailableOn(
  binding: KeyBinding,
  targetOS: TargetOS,
): boolean {
  if (binding.platform && binding.platform !== targetOS) return false;
  if (targetOS === 'unknown') return true;
  return !binding.excludePlatforms?.includes(targetOS);
}

export function resolveKeybinding(
  event: KeyboardEvent,
  bindings: readonly KeyBinding[],
  context: CommandContext,
  targetOS: TargetOS = detectTargetOS(),
): string | null {
  if (event.isComposing || event.defaultPrevented) return null;

  const candidates = bindings.filter(
    (binding) =>
      isBindingAvailableOn(binding, targetOS) &&
      eventMatchesKeybinding(event, binding.key, targetOS),
  );

  const contextual = candidates.find((binding) => binding.context === context);
  if (contextual) return contextual.command;

  if (context !== 'window' && context !== 'dialog') {
    const windowBinding = candidates.find(
      (binding) => binding.context === 'window',
    );
    if (windowBinding) return windowBinding.command;
  }

  return null;
}

export function formatKeybinding(binding: string, targetOS: TargetOS): string {
  const labels: Record<string, string> = {
    mod: targetOS === 'macos' ? '⌘' : 'Ctrl',
    ctrl: targetOS === 'macos' ? '⌃' : 'Ctrl',
    cmd: targetOS === 'macos' ? '⌘' : 'Super',
    meta: targetOS === 'macos' ? '⌘' : 'Super',
    alt: targetOS === 'macos' ? '⌥' : 'Alt',
    option: targetOS === 'macos' ? '⌥' : 'Alt',
    shift: targetOS === 'macos' ? '⇧' : 'Shift',
    escape: 'Esc',
    left: '←',
    right: '→',
    up: '↑',
    down: '↓',
    arrowleft: '←',
    arrowright: '→',
    arrowup: '↑',
    arrowdown: '↓',
    ' ': 'Space',
  };
  const macModifierOrder: Record<string, number> = {
    ctrl: 0,
    control: 0,
    alt: 1,
    option: 1,
    shift: 2,
    mod: 3,
    cmd: 3,
    meta: 3,
  };

  const formatPart = (part: string) => {
    const lower = part.toLowerCase();
    if (labels[lower]) return labels[lower];
    return part.length === 1 ? part.toUpperCase() : part;
  };

  const parts = binding.split('+').filter(Boolean);
  const mainKey = parts.pop();
  if (!mainKey) return '';

  if (targetOS === 'macos') {
    const modifiers = parts.sort(
      (left, right) =>
        (macModifierOrder[left.toLowerCase()] ?? 99) -
        (macModifierOrder[right.toLowerCase()] ?? 99),
    );
    return [...modifiers.map(formatPart), formatPart(mainKey)].join('');
  }

  return [...parts.map(formatPart), formatPart(mainKey)].join('+');
}

export function resolveKeymapOverrides(
  bindings: readonly KeyBinding[],
  overrides: readonly KeymapOverride[],
  isKnownCommand: (command: string) => boolean = () => false,
  targetOS: TargetOS = detectTargetOS(),
): KeymapResolution {
  let result = [...bindings];
  const issues: KeymapOverrideIssue[] = [];

  const sameKey = (
    left: KeyBinding,
    right: KeyBinding,
    platform: TargetOS,
  ): boolean => {
    const leftParsed = parseKeybinding(left.key, platform);
    const rightParsed = parseKeybinding(right.key, platform);
    if (!leftParsed || !rightParsed) return false;
    return (
      leftParsed.key === rightParsed.key &&
      leftParsed.ctrl === rightParsed.ctrl &&
      leftParsed.meta === rightParsed.meta &&
      leftParsed.alt === rightParsed.alt &&
      leftParsed.shift === rightParsed.shift
    );
  };
  const report = (
    index: number,
    override: KeymapOverride,
    reason: KeymapOverrideIssueReason,
    message: string,
  ): void => {
    issues.push({
      index,
      command: override.command,
      key: override.key,
      reason,
      message,
    });
  };

  for (const [index, override] of overrides.entries()) {
    if (!isKnownCommand(override.command)) {
      report(
        index,
        override,
        'unknown-command',
        `Unknown command: ${override.command}`,
      );
      continue;
    }

    const requestedPlatform = override.platform;
    if (
      requestedPlatform !== undefined &&
      !isKeymapPlatform(requestedPlatform)
    ) {
      report(
        index,
        override,
        'invalid-platform',
        `Invalid platform for ${override.command}: ${requestedPlatform}`,
      );
      continue;
    }

    const parsed = parseKeybinding(override.key, targetOS);
    if (!parsed) {
      report(
        index,
        override,
        'invalid-key',
        `Invalid keybinding: ${override.key}`,
      );
      continue;
    }

    const existing = result.find(
      (binding) => binding.command === override.command,
    );
    const context = override.context ?? existing?.context ?? 'window';
    if (!COMMAND_CONTEXTS.includes(context)) {
      report(
        index,
        override,
        'invalid-context',
        `Invalid context for ${override.command}: ${String(context)}`,
      );
      continue;
    }

    const platformsToCheck: TargetOS[] = requestedPlatform
      ? [requestedPlatform]
      : ['linux', 'macos', 'windows', 'unknown'];
    const conflict = platformsToCheck
      .map((platform) =>
        result.find(
          (binding) =>
            binding.command !== override.command &&
            binding.context === context &&
            isBindingAvailableOn(binding, platform) &&
            sameKey(
              binding,
              {
                command: override.command,
                key: override.key,
                context,
                platform: requestedPlatform,
              },
              platform,
            ),
        ),
      )
      .find((binding) => binding !== undefined);

    if (conflict) {
      report(
        index,
        override,
        'conflict',
        `${override.key} is already assigned to ${conflict.command} in ${context} context`,
      );
      continue;
    }

    if (requestedPlatform) {
      const platform = requestedPlatform;
      result = result
        .filter(
          (binding) =>
            !(
              binding.command === override.command &&
              binding.context === context &&
              binding.platform === platform
            ),
        )
        .map((binding) => {
          if (
            binding.command !== override.command ||
            binding.context !== context ||
            binding.platform
          ) {
            return binding;
          }
          const excluded = new Set(binding.excludePlatforms ?? []);
          excluded.add(platform);
          return { ...binding, excludePlatforms: [...excluded] };
        });
    } else {
      result = result.filter(
        (binding) =>
          !(
            binding.command === override.command && binding.context === context
          ),
      );
    }

    result.push({
      command: override.command,
      key: override.key,
      context,
      platform: requestedPlatform,
    });
  }

  return { bindings: result, issues };
}

export function applyKeymapOverrides(
  bindings: readonly KeyBinding[],
  overrides: readonly KeymapOverride[],
  isKnownCommand: (command: string) => boolean = () => false,
): KeyBinding[] {
  return resolveKeymapOverrides(bindings, overrides, isKnownCommand).bindings;
}
