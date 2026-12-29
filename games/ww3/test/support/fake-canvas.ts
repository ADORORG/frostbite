// A 2D context for jsdom, which has none: every drawing call is taken and forgotten, text is measured at half a pixel a letter per
// pixel of font size, and pixels read back are blank. With it the view's painted textures (emblems, the mat, the screens, the VHS
// tapes) are drawn in tests the way they are in a browser, minus the picture.

const gradient = { addColorStop: (): void => undefined };

function fakeContext(canvas: HTMLCanvasElement): object {
  const stored = new Map<PropertyKey, unknown>([
    ["canvas", canvas],
    ["font", "10px sans-serif"],
  ]);
  const pixels = (width: number, height: number) => ({
    data: new Uint8ClampedArray(Math.max(1, width * height * 4)),
    height,
    width,
  });
  const special: Record<string, (...args: number[]) => unknown> = {
    createConicGradient: () => gradient,
    createImageData: (width = 1, height = 1) => pixels(width, height),
    createLinearGradient: () => gradient,
    createPattern: () => ({ setTransform: () => undefined }),
    createRadialGradient: () => gradient,
    getImageData: (...[, , width = 1, height = 1]: number[]) =>
      pixels(width, height),
    getLineDash: () => [],
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    isPointInPath: () => false,
    measureText: () => {
      const size = Number(
        /(\d+(?:\.\d+)?)px/.exec(String(stored.get("font")))?.[1] ?? 10,
      );
      return {
        actualBoundingBoxAscent: size * 0.8,
        actualBoundingBoxDescent: size * 0.2,
        width: size * 0.5,
      };
    },
  };
  return new Proxy(
    {},
    {
      get: (_target, key) => {
        if (stored.has(key)) return stored.get(key);
        if (typeof key === "string" && key in special) return special[key];
        return (): void => undefined;
      },
      set: (_target, key, value) => {
        stored.set(key, value);
        return true;
      },
    },
  );
}

// Puts the fake context on every canvas in the window (2D only: WebGL is still refused, as in jsdom), and returns a way to take it off.
export function installFakeCanvas(
  window: Window & typeof globalThis,
): () => void {
  const prototype = window.HTMLCanvasElement.prototype;
  const original = Object.getOwnPropertyDescriptor(prototype, "getContext");
  const contexts = new WeakMap<HTMLCanvasElement, object>();
  Object.defineProperty(prototype, "getContext", {
    configurable: true,
    value(this: HTMLCanvasElement, kind: string) {
      if (kind !== "2d") return null;
      const known = contexts.get(this) ?? fakeContext(this);
      contexts.set(this, known);
      return known;
    },
  });
  return () => {
    if (original !== undefined)
      Object.defineProperty(prototype, "getContext", original);
  };
}
