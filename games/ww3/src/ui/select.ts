import { homeNames, roster, type Wrestler } from "../roster/index.ts";
import { homes } from "../rules/fighter-types.ts";
import { bar, button, el } from "./dom.ts";
import { heightWords, statureOf } from "../view/body/stature.ts";
import { gateWords } from "./feed-words.ts";
import { words } from "./words.ts";

// The select screen: all 259 wrestlers, home by home. Tabs pick a home, the arrows walk its wrestlers, and the card shows who is under
// the cursor: ring name and nickname, weight class and style, five stats, their three moves, a bio and the line they open with. The
// wrestler turns in the ring behind it. Legends stay locked until a Road has called them up; the two enforcers never step out.

export interface Picker {
  readonly root: HTMLElement;
  // A key from the page: left and right walk the home, up and down change home, Enter chooses.
  key(name: string): void;
  current(): number;
}

export interface PickerOptions {
  readonly title: string;
  readonly unlocked: (wrestler: Wrestler) => boolean;
  readonly bling: (index: number) => number;
  readonly onBrowse: (index: number) => void;
  readonly onPick: (index: number) => void;
  readonly onBack: () => void;
  // Off to the Fate Gate instead.
  readonly onFate: () => void;
  readonly start?: number;
}

const pickable = (wrestler: Wrestler): boolean =>
  wrestler.fighter.tier !== "npc";

export function createPicker(options: PickerOptions): Picker {
  const root = el("section", "picker");
  const byHome = homes.map((home) =>
    roster.filter((w) => w.fighter.home === home && pickable(w)),
  );
  let home = 0;
  let at = 0;
  const startAt = roster[options.start ?? 0];
  if (startAt !== undefined) {
    home = Math.max(0, homes.indexOf(startAt.fighter.home));
    at = Math.max(0, (byHome[home] ?? []).indexOf(startAt));
  }
  const chosen = (): Wrestler | undefined => byHome[home]?.[at];
  const render = (): void => {
    const wrestler = chosen();
    root.replaceChildren();
    root.append(el("h2", "", options.title));
    const tabs = el("div", "tabs");
    homes.forEach((name, index) => {
      const tab = button(
        homeNames[name] ?? name,
        () => {
          home = index;
          at = 0;
          render();
        },
        index === home ? "tab on" : "tab",
      );
      tabs.append(tab);
    });
    root.append(tabs);
    const list = el("div", "names");
    (byHome[home] ?? []).forEach((w, index) => {
      const open = options.unlocked(w);
      list.append(
        button(
          open ? w.name : "? ? ?",
          () => {
            at = index;
            render();
          },
          index === at ? "name on" : open ? "name" : "name locked",
        ),
      );
    });
    root.append(list);
    if (wrestler === undefined) return;
    options.onBrowse(wrestler.fighter.index);
    const open = options.unlocked(wrestler);
    const detail = el("div", "detail");
    detail.append(
      el("h3", "", open ? wrestler.name : "? ? ?"),
      el("p", "nick", open ? `“${wrestler.nick}”` : ""),
    );
    const { fighter } = wrestler;
    const tall = heightWords(
      statureOf(wrestler.look, fighter.weight, fighter.index).feet,
    );
    detail.append(
      el(
        "p",
        "meta",
        `${homeNames[fighter.home] ?? ""} · ${tall} · ${words.weights[fighter.weight] ?? ""} · ${words.styles[fighter.style]}`,
      ),
    );
    const stats = el("div", "stats");
    fighter.stats.forEach((value, index) => {
      const row = el("div", "stat");
      row.append(
        el("span", "", words.stats[index] ?? ""),
        bar("gold", value / 10),
      );
      stats.append(row);
    });
    detail.append(stats);
    if (open) {
      detail.append(
        el(
          "p",
          "moves",
          `Finisher: ${wrestler.moves[0]} · ${wrestler.moves[1]} · ${wrestler.moves[2]}`,
        ),
      );
      detail.append(
        el("p", "bio", wrestler.bio),
        el("p", "promo", `“${wrestler.promo}”`),
      );
      detail.append(
        el(
          "p",
          "bling",
          `Bling: ${words.bling[options.bling(fighter.index)] ?? ""}`,
        ),
      );
    } else detail.append(el("p", "bio", words.locked));
    const actions = el("div", "choices");
    const pick = button(
      words.choose,
      () => options.onPick(fighter.index),
      "primary",
    );
    pick.disabled = !open;
    actions.append(
      button(words.back, options.onBack),
      button(gateWords.open, options.onFate, "fate"),
      pick,
    );
    detail.append(actions);
    root.append(detail);
  };
  render();
  return {
    current: () => chosen()?.fighter.index ?? 0,
    key(name) {
      const count = byHome[home]?.length ?? 1;
      if (name === "left") at = (at + count - 1) % count;
      else if (name === "right") at = (at + 1) % count;
      else if (name === "up" || name === "down") {
        home = (home + (name === "up" ? homes.length - 1 : 1)) % homes.length;
        at = 0;
      } else if (name === "enter") {
        const wrestler = chosen();
        if (wrestler !== undefined && options.unlocked(wrestler))
          options.onPick(wrestler.fighter.index);
        return;
      } else if (name === "back") return options.onBack();
      render();
    },
    root,
  };
}
