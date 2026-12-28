import { pauseCopy } from "@frostbite/game-sdk/pause";

import { words } from "./words.ts";

// The page's parts, found once by id and checked to be what the page says they are.
function element<Tag extends keyof HTMLElementTagNameMap>(
  id: string,
  tag: Tag,
): HTMLElementTagNameMap[Tag] {
  const found = document.getElementById(id);
  if (found === null || found.tagName.toLowerCase() !== tag)
    throw new Error(`Missing #${id}`);
  return found as HTMLElementTagNameMap[Tag];
}

export const page = {
  best: element("best", "strong"),
  deal: element("deal", "section"),
  earned: element("earned", "ul"),
  flash: element("flash", "div"),
  main: element("main", "main"),
  note: element("note", "p"),
  pause: element("pause", "button"),
  readouts: element("readouts", "p"),
  result: element("result", "section"),
  screen: element("screen", "canvas"),
  select: element("select", "section"),
  share: element("share", "section"),
  signs: element("signs", "div"),
  sound: element("sound", "div"),
  speech: element("speech", "div"),
  spot: element("badge-spot", "div"),
  stage: element("stage", "div"),
  start: element("start", "button"),
  status: element("status", "p"),
} as const;

// A tap on the screen starts a run on a touch screen. A tap on a panel's button is the button's own and goes no further; a tap anywhere
// else on the hero select or the card after a run is a tap on the screen. Every tap on the share card stays on it, so a press to save the
// picture never starts a run.
const stop = (event: Event): void => event.stopPropagation();
const stopAtButton = (event: Event): void => {
  if (
    event.target instanceof Element &&
    event.target.closest("button") !== null
  )
    stop(event);
};

export function stopAtButtons(...panels: readonly HTMLElement[]): void {
  for (const panel of panels)
    for (const type of ["pointerdown", "click"])
      panel.addEventListener(type, stopAtButton);
}

export function keepTaps(...panels: readonly HTMLElement[]): void {
  for (const panel of panels)
    for (const type of ["pointerdown", "click"])
      panel.addEventListener(type, stop);
}

// The panel that is up over the stage, if one is: what a controller's highlight goes about on.
export const panelUp = (): HTMLElement | null =>
  [page.deal, page.share, page.result].find((panel) => !panel.hidden) ?? null;

// What kind of thing the page is on, as a card's fine print says it: nothing nearer than that.
export const deviceOf = (touch: boolean): "computer" | "phone" | "tablet" =>
  !touch
    ? "computer"
    : Math.min(window.screen.width, window.screen.height) < 600
      ? "phone"
      : "tablet";

// What the page shows of where it is: a run going or not, a run paused or not, or a hero to be chosen.
export function showRunning(running: boolean): void {
  page.start.hidden = running;
  page.pause.disabled = !running;
  page.main.classList.toggle("running", running);
}
export function showPaused(paused: boolean): void {
  page.pause.textContent = paused ? pauseCopy.resume : pauseCopy.pause;
  page.note.textContent = paused ? pauseCopy.paused : "";
  page.stage.classList.toggle("paused", paused);
}
export function showSelect(): void {
  page.start.hidden = false;
  page.start.textContent = words.startRun;
  page.stage.classList.remove("frosted");
  page.main.classList.add("choosing");
}
