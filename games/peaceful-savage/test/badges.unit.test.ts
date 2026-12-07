// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { milestoneIds } from "../src/rules/milestones.ts";
import { attachBadges, learnBadges, markNames } from "../src/page/badges.ts";
import { byId, loadPage } from "./support/dom.ts";

beforeEach(loadPage);

describe("the badges", () => {
  it("strike every milestone, and only those, as a medallion of its own", () => {
    expect(Object.keys(markNames).sort()).toEqual([...milestoneIds].sort());
  });

  it("count the badges already earned in a gold counter among the readouts, and reveal a new one over the picture", async () => {
    const badges = attachBadges();
    const tray = byId("readouts").querySelector(".badge-tray");
    expect(tray).not.toBeNull();
    expect(tray?.textContent).toBe("0/40");
    const titles = await learnBadges(badges, {
      milestones: {
        list: () =>
          Promise.resolve([
            { id: "sparky", status: "unlocked", title: "Sparky" },
            { id: "first-breath", status: "unlocked", title: "First breath" },
            { id: "jackets", status: "locked", title: "Jackets on" },
          ]),
      },
    });
    expect(titles.get("jackets")).toBe("Jackets on");
    // A platform that cannot say leaves the count as it is.
    const none = await learnBadges(badges, {
      milestones: { list: () => Promise.reject(new Error("no platform")) },
    });
    expect(none.size).toBe(0);
    expect(byId("readouts").querySelector(".badge-count")?.textContent).toBe(
      "2",
    );
    badges.earn("jackets", "Jackets on");
    const reveal = byId("stage").ownerDocument.body.textContent;
    expect(reveal).toContain("Jackets on");
  });
});
