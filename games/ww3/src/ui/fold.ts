// A panel that folds away to its title (the world feed, the stat bars, the quest box, the $DUN readout): its title becomes a button that
// hides and shows the rest, so the picture can be cleared. Opened, a panel folds itself away again after it has been seen for fifteen
// seconds (one that is out of sight waits, or it would fold just as a slow machine's run began). On a small
// screen (a phone, or a short window) the bigger panels start folded.

export const foldAfter = 15_000;

export const smallScreen = (page: Document): boolean =>
  page.defaultView?.matchMedia?.("(max-width: 760px), (max-height: 520px)")
    .matches === true;

export function foldable(
  panel: HTMLElement,
  title: string,
  folded = false,
): HTMLButtonElement {
  const toggle = panel.ownerDocument.createElement("button");
  toggle.type = "button";
  toggle.className = "fold";
  toggle.textContent = title;
  const view = panel.ownerDocument.defaultView;
  let timer = 0;
  const later = (): void => {
    if (panel.hidden || panel.closest(".quiet") !== null) wait();
    else show(true);
  };
  const wait = (): void => {
    timer = view?.setTimeout(later, foldAfter) ?? 0;
  };
  const show = (shut: boolean): void => {
    panel.classList.toggle("folded", shut);
    toggle.setAttribute("aria-expanded", String(!shut));
    view?.clearTimeout(timer);
    if (!shut) wait();
  };
  show(folded);
  toggle.addEventListener("click", () => {
    show(!panel.classList.contains("folded"));
  });
  return toggle;
}
