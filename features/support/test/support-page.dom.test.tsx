import { ScenesProvider } from "@frostbite/scenes/react";
import { button, click, mount, settle, textOf } from "@frostbite/test-kit/dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { supportPerks, supportWords } from "../src/domain/copy.ts";
import { SupportPage } from "../src/ui/support-page.tsx";

const address = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4";
const clipboard = (writeText: (text: string) => Promise<void>) =>
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
const page = () =>
  mount(
    <ScenesProvider>
      <SupportPage address={address} navigation={[]} />
    </ScenesProvider>,
  );

afterEach(() => vi.useRealTimers());

describe("the support page", () => {
  it("says what the money is for and shows the whole address with the warning", async () => {
    const container = await page();
    expect(textOf(container)).toContain(supportWords.intro);
    expect(container.querySelector("code")?.textContent).toBe(address);
    expect(textOf(container)).toContain(supportWords.warning);
  });

  it("names each thing a coin keeps going, under a coin that is only decoration", async () => {
    const container = await page();
    for (const { title } of supportPerks)
      expect(textOf(container)).toContain(title);
    expect(
      container.querySelector(".support-coin")?.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("copies exactly the address it shows, and says so for a moment", async () => {
    const writeText = vi.fn(async () => undefined);
    clipboard(writeText);
    const container = await page();
    vi.useFakeTimers();
    await click(button(container, supportWords.copy));
    expect(writeText).toHaveBeenCalledWith(address);
    expect(button(container, supportWords.copied)).not.toBeNull();
    const { act } = await import("react");
    await act(async () => vi.advanceTimersByTime(2_000));
    expect(button(container, supportWords.copy)).not.toBeNull();
  });

  it("says when the browser refuses to copy, and never claims it did", async () => {
    clipboard(async () => Promise.reject(new Error("not allowed")));
    const container = await page();
    await click(button(container, supportWords.copy));
    await settle(() =>
      expect(textOf(container)).toContain(supportWords.failed),
    );
    expect(button(container, supportWords.copied)).toBeNull();
  });
});
