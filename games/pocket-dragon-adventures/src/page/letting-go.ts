// The keys the game is not told have come up. A key let go of while another window has the keyboard (a screenshot being taken, another tab,
// the address bar), or while Cmd, Ctrl or Alt is down, is never reported to it, and without this the dragon would go on running, walking
// or breathing fire by itself. So when the window loses the keyboard, or one of those keys comes up, everything held is let go of; and
// Shift, which every key event says the truth about, is let go of as soon as one says it is up.
export interface Held {
  // Whether Shift is thought to be down.
  readonly shift: () => boolean;
  readonly dropShift: () => void;
  readonly dropAll: () => void;
}

const beside = new Set([
  "AltLeft",
  "AltRight",
  "ControlLeft",
  "ControlRight",
  "MetaLeft",
  "MetaRight",
]);

// A key the platform passes on to the game's frame does not say which others are down, so only the player's own are asked (`real`).
export function attachLettingGo(
  held: Held,
  real: (event: KeyboardEvent) => boolean = (event) => event.isTrusted,
): () => void {
  const heard = (event: KeyboardEvent): void => {
    if (!real(event)) return;
    if (event.type === "keyup" && beside.has(event.code)) held.dropAll();
    else if (held.shift() && !event.shiftKey) held.dropShift();
  };
  const away = (): void => held.dropAll();
  const hidden = (): void => {
    if (document.hidden) held.dropAll();
  };
  window.addEventListener("keydown", heard);
  window.addEventListener("keyup", heard);
  window.addEventListener("blur", away);
  document.addEventListener("visibilitychange", hidden);
  return () => {
    window.removeEventListener("keydown", heard);
    window.removeEventListener("keyup", heard);
    window.removeEventListener("blur", away);
    document.removeEventListener("visibilitychange", hidden);
  };
}
