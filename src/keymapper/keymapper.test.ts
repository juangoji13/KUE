import { describe, expect, it } from 'vitest';
import { assignKeyBinding, formatKeyEventCombo, getDefaultKeyBindings } from './defaultBindings';

describe('Key-Mapper bindings & learning mode', () => {
  it('provides factory presets for standard keyboard', () => {
    const defaults = getDefaultKeyBindings();
    expect(defaults.length).toBeGreaterThanOrEqual(10);
    expect(defaults.find((b) => b.actionId === 'deck1.play')?.keyCombo).toBe('KeyQ');
  });

  it('formats modifier + key combos and updates binding cleanly', () => {
    const combo = formatKeyEventCombo({
      ctrlKey: true,
      shiftKey: false,
      altKey: false,
      code: 'KeyK',
    });
    expect(combo).toBe('Ctrl+KeyK');

    const updated = assignKeyBinding(getDefaultKeyBindings(), 'deck1.play', combo);
    expect(updated.find((b) => b.actionId === 'deck1.play')?.keyCombo).toBe('Ctrl+KeyK');
  });
});
