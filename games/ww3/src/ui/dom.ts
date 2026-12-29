// Small helpers for the page's cards and HUD: elements with a class and text, buttons, and bars whose fill is set through the CSS
// object model (the frame's style policy refuses inline style attributes, not this).

export function el<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className = "",
  text = "",
): HTMLElementTagNameMap[Tag] {
  const made = document.createElement(tag);
  if (className !== "") made.className = className;
  if (text !== "") made.textContent = text;
  return made;
}

export function button(
  label: string,
  onClick: () => void,
  className = "",
): HTMLButtonElement {
  const made = el("button", className, label);
  made.type = "button";
  made.addEventListener("click", onClick);
  return made;
}

// A bar filled to `value` (0 to 1).
export function bar(className: string, value: number): HTMLElement {
  const outer = el("div", `gauge ${className}`);
  const fill = el("div", "fill");
  fill.style.width = `${String(Math.round(Math.max(0, Math.min(1, value)) * 100))}%`;
  outer.append(fill);
  return outer;
}

export function setBar(outer: Element | null, value: number): void {
  const fill = outer?.firstElementChild;
  if (fill instanceof HTMLElement)
    fill.style.width = `${String(Math.round(Math.max(0, Math.min(1, value)) * 100))}%`;
}

export function card(
  title: string,
  lines: readonly string[],
  actions: readonly HTMLElement[],
  className = "",
): HTMLElement {
  const made = el("section", `card ${className}`);
  made.append(el("h2", "", title));
  for (const line of lines) made.append(el("p", "", line));
  if (actions.length > 0) {
    const row = el("div", "choices");
    row.append(...actions);
    made.append(row);
  }
  return made;
}
