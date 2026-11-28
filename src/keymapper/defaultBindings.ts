import type { KeyBindingRecord } from '../storage/persistence';

export interface KeyActionDefinition {
  actionId: string;
  label: string;
  deckIndex: number; // 0 = global, 1=A, 2=B, 3=C, 4=D
  defaultKey: string;
}

export const KEY_ACTION_DEFINITIONS: KeyActionDefinition[] = [
  { actionId: 'deck1.play', label: 'Deck A Play / Pausa', deckIndex: 1, defaultKey: 'KeyQ' },
  { actionId: 'deck1.sync', label: 'Deck A Sync', deckIndex: 1, defaultKey: 'KeyW' },
  { actionId: 'deck1.killLow', label: 'Deck A Kill Low', deckIndex: 1, defaultKey: 'KeyA' },
  { actionId: 'deck1.stems', label: 'Deck A Stems', deckIndex: 1, defaultKey: 'KeyZ' },
  { actionId: 'deck1.cue1', label: 'Deck A Hot Cue 1', deckIndex: 1, defaultKey: 'Digit1' },
  { actionId: 'deck1.cue2', label: 'Deck A Hot Cue 2', deckIndex: 1, defaultKey: 'Digit2' },
  { actionId: 'deck1.cue3', label: 'Deck A Hot Cue 3', deckIndex: 1, defaultKey: 'Digit3' },
  { actionId: 'deck1.cue4', label: 'Deck A Hot Cue 4', deckIndex: 1, defaultKey: 'Digit4' },

  { actionId: 'deck2.play', label: 'Deck B Play / Pausa', deckIndex: 2, defaultKey: 'KeyP' },
  { actionId: 'deck2.sync', label: 'Deck B Sync', deckIndex: 2, defaultKey: 'KeyO' },
  { actionId: 'deck2.killLow', label: 'Deck B Kill Low', deckIndex: 2, defaultKey: 'KeyL' },
  { actionId: 'deck2.stems', label: 'Deck B Stems', deckIndex: 2, defaultKey: 'KeyM' },
  { actionId: 'deck2.cue1', label: 'Deck B Hot Cue 1', deckIndex: 2, defaultKey: 'Digit7' },
  { actionId: 'deck2.cue2', label: 'Deck B Hot Cue 2', deckIndex: 2, defaultKey: 'Digit8' },
  { actionId: 'deck2.cue3', label: 'Deck B Hot Cue 3', deckIndex: 2, defaultKey: 'Digit9' },
  { actionId: 'deck2.cue4', label: 'Deck B Hot Cue 4', deckIndex: 2, defaultKey: 'Digit0' },

  { actionId: 'crossfader.left', label: 'Crossfader Izquierda', deckIndex: 0, defaultKey: 'ArrowLeft' },
  { actionId: 'crossfader.center', label: 'Crossfader Centro', deckIndex: 0, defaultKey: 'Space' },
  { actionId: 'crossfader.right', label: 'Crossfader Derecha', deckIndex: 0, defaultKey: 'ArrowRight' },
  { actionId: 'global.toggleDecks', label: 'Alternar 2 ↔ 4 Decks', deckIndex: 0, defaultKey: 'Tab' },
];

export function getDefaultKeyBindings(): KeyBindingRecord[] {
  const now = new Date().toISOString();
  return KEY_ACTION_DEFINITIONS.map((def) => ({
    actionId: def.actionId,
    keyCombo: def.defaultKey,
    deckIndex: def.deckIndex,
    updatedAt: now,
  }));
}

export function formatKeyEventCombo(e: Pick<KeyboardEvent, 'ctrlKey' | 'shiftKey' | 'altKey' | 'code'>): string {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.shiftKey) parts.push('Shift');
  if (e.altKey) parts.push('Alt');
  parts.push(e.code);
  return parts.join('+');
}

export function assignKeyBinding(
  bindings: KeyBindingRecord[],
  actionId: string,
  keyCombo: string
): KeyBindingRecord[] {
  const now = new Date().toISOString();
  return bindings.map((b) => {
    if (b.actionId === actionId) {
      return { ...b, keyCombo, updatedAt: now };
    }
    return b;
  });
}
