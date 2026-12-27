import { readFileSync } from "node:fs";
import { join } from "node:path";

// The page's own body (from `index.html`), laid into the test's document, so the page's parts find their elements as they would on the
// real page.
const html = readFileSync(
  join(import.meta.dirname, "../../index.html"),
  "utf8",
);

export function loadPage(): void {
  const start = html.indexOf("<main");
  const end = html.indexOf("</main>") + "</main>".length;
  document.body.innerHTML = html.slice(start, end);
}

export const byId = <Tag extends HTMLElement = HTMLElement>(
  id: string,
): Tag => {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`no #${id}`);
  // The test names the kind of element it expects; a wrong one fails the test where it is used.
  return found as Tag;
};

// A pointer event as a finger (or a mouse) makes it.
export function pointer(
  target: EventTarget,
  type: string,
  fields: {
    first?: boolean;
    id?: number;
    kind?: string;
    x?: number;
    y?: number;
  } = {},
): void {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: fields.x ?? 0,
    clientY: fields.y ?? 0,
  });
  Object.defineProperties(event, {
    isPrimary: { value: fields.first ?? false },
    pointerId: { value: fields.id ?? 1 },
    pointerType: { value: fields.kind ?? "touch" },
  });
  target.dispatchEvent(event);
}

// A stand-in for a 2D canvas context: it notes each shape filled or stroked and the colour it was drawn in, measures text roughly, and
// does nothing else (any other call is taken and ignored). What is written is kept too.
export function recorder(): {
  readonly context: CanvasRenderingContext2D;
  readonly fills: { colour: string; kind: string }[];
  readonly texts: string[];
} {
  const texts: string[] = [];
  const fills: { colour: string; kind: string }[] = [];
  const style = { fillStyle: "", strokeStyle: "" };
  const known: Record<string, unknown> = {
    fill: () => fills.push({ colour: style.fillStyle, kind: "shape" }),
    fillRect: () => fills.push({ colour: style.fillStyle, kind: "box" }),
    fillText: (text: string) => {
      texts.push(text);
      fills.push({ colour: style.fillStyle, kind: "text" });
    },
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    measureText: (text: string) => ({ width: text.length * 6 }),
    stroke: () => fills.push({ colour: style.strokeStyle, kind: "line" }),
  };
  const context = new Proxy(style, {
    get: (target, name) =>
      typeof name === "string" && name in known
        ? known[name]
        : name in target
          ? target[name as keyof typeof target]
          : () => undefined,
    set: (target, name, value) => {
      if (name === "fillStyle" || name === "strokeStyle")
        target[name] = String(value);
      return true;
    },
  });
  // A partial context is all the maps and the card layer use; the test names what it stands in for.
  return {
    context: context as unknown as CanvasRenderingContext2D,
    fills,
    texts,
  };
}
