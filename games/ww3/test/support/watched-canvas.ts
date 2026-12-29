// A 2D context for jsdom that writes down what it is asked to draw: every call with what it was given, and every colour set. (The other
// one, `fake-canvas.ts`, forgets it all.)

export interface Ink {
  readonly calls: { readonly name: string; readonly args: unknown[] }[];
  readonly styles: string[];
}

const inks = new WeakMap<HTMLCanvasElement, Ink>();
export function inkOf(canvas: HTMLCanvasElement): Ink {
  const known = inks.get(canvas) ?? { calls: [], styles: [] };
  inks.set(canvas, known);
  return known;
}

function watched(canvas: HTMLCanvasElement): object {
  const { calls, styles } = inkOf(canvas);
  const answer = (name: string, args: unknown[]): unknown => {
    if (name === "createImageData")
      return {
        data: new Uint8ClampedArray(Number(args[0]) * Number(args[1]) * 4),
      };
    return /Gradient$/.test(name)
      ? {
          addColorStop: (...stop: unknown[]) =>
            calls.push({ args: stop, name: "addColorStop" }),
        }
      : undefined;
  };
  return new Proxy(
    {},
    {
      get:
        (_target, name) =>
        (...args: unknown[]) => {
          // (A picture laid on another is written down by its size, not itself.)
          calls.push({
            args: args.map((one) =>
              one instanceof HTMLCanvasElement ? `picture ${one.width}` : one,
            ),
            name: String(name),
          });
          return answer(String(name), args);
        },
      set: (_target, name, value) => {
        if (typeof value === "string") styles.push(value);
        calls.push({
          args: [typeof value === "object" ? "a wash" : value],
          name: String(name),
        });
        return true;
      },
    },
  );
}

// Puts it on every canvas in the window (2D only: WebGL is still refused), and returns a way to take it off.
export function watchInk(window: Window & typeof globalThis): () => void {
  const prototype = window.HTMLCanvasElement.prototype;
  const original = Object.getOwnPropertyDescriptor(prototype, "getContext");
  const contexts = new WeakMap<HTMLCanvasElement, object>();
  Object.defineProperty(prototype, "getContext", {
    configurable: true,
    value(this: HTMLCanvasElement, kind: string) {
      if (kind !== "2d") return null;
      const known = contexts.get(this) ?? watched(this);
      contexts.set(this, known);
      return known;
    },
  });
  return () => {
    if (original !== undefined)
      Object.defineProperty(prototype, "getContext", original);
  };
}
