import { vi } from "vitest";

// jsdom cannot draw: a 2D context here is a stand-in that takes any call, measures text at 20 dots a letter, and notes every word written.
export function drawing(): { calls: string[]; written: string[] } {
  const calls: string[] = [];
  const written: string[] = [];
  const gradient = { addColorStop: () => undefined };
  const context = new Proxy(
    {},
    {
      get(_, name) {
        if (name === "canvas") return document.createElement("canvas");
        return (...given: unknown[]) => {
          calls.push(String(name));
          if (String(name).endsWith("Gradient")) return gradient;
          if (name === "measureText")
            return { width: String(given[0]).length * 20 };
          if (name === "fillText") written.push(String(given[0]));
          if (name === "createImageData")
            return { data: new Uint8ClampedArray(Number(given[0]) ** 2 * 4) };
          return undefined;
        };
      },
      set: () => true,
    },
  );
  vi.stubGlobal("Path2D", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => context as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(
    () => "data:image/png;base64,AAAA",
  );
  return { calls, written };
}

export function noDrawing(): void {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => null,
  );
}
