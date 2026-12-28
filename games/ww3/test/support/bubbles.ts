// Speech bubbles are painted on a canvas, which the test's page has none of: a stand-in that only writes down the words it is asked for.

export function bubbleTexts(): {
  readonly said: string[];
  restore(): void;
} {
  const said: string[] = [];
  const ink = new Proxy(
    {},
    {
      get: (_, name) =>
        name === "measureText"
          ? (text: string) => ({ width: text.length * 17 })
          : name === "fillText"
            ? (text: string) => said.push(text)
            : () => undefined,
      set: () => true,
    },
  );
  const was = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({ getContext: () => ink, height: 0, width: 0 }),
      createElementNS: () => ({ style: {} }),
    },
  });
  return {
    restore() {
      if (was === undefined) Reflect.deleteProperty(globalThis, "document");
      else Object.defineProperty(globalThis, "document", was);
    },
    said,
  };
}
