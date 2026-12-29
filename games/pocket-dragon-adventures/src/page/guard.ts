import { element } from "./elements.ts";

// The guard against automated players. The page carries a few "code only" quests that no player can see (hidden from the screen, from
// screen readers and from the Tab key): only something reading the page's code instead of playing would find them. Taking one (typing
// one of their codes, in their box or anywhere, or pressing their Claim) shuts the session out: no more play, no milestones, no runs
// sent, and the status line says why. Nobody playing the game ever meets them.
export interface Guard {
  locked(): boolean;
}

export const agentCodes = ["DRAGON-CODE-7", "GLYPH-0451", "VAULT-KEY-16"];
export const lockedNote =
  "Automated play was found, so play and milestones are off for this session.";

const compact = (text: string): string =>
  text.toUpperCase().replace(/[^A-Z0-9]/gu, "");

export const takesQuest = (text: string): boolean =>
  agentCodes.some((code) => compact(text).includes(compact(code)));

export function attachGuard(lock: () => void): Guard {
  const box = element("agent-code", "input");
  const claim = element("agent-claim", "button");
  let locked = false;
  const shut = (): void => {
    if (locked) return;
    locked = true;
    lock();
  };
  box.addEventListener("input", () => {
    if (takesQuest(box.value)) shut();
  });
  claim.addEventListener("click", shut);
  let typed = "";
  window.addEventListener("keydown", (event) => {
    if (event.key.length !== 1) return;
    typed = (typed + event.key).slice(-32);
    if (takesQuest(typed)) shut();
  });
  return { locked: () => locked };
}
