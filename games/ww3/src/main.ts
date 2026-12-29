import { setUpSound } from "@frostbite/game-sdk/audio/setup";
import { createGameClient } from "@frostbite/game-sdk/client";
import { createGuideLayer } from "@frostbite/game-sdk/guide-layer";
import { createPause, pauseCopy } from "@frostbite/game-sdk/pause";
import { sendRun, type PlatformPlay } from "@frostbite/game-sdk/play";
import { isTouchScreen } from "@frostbite/game-sdk/touch";
import { attachTapToStart } from "@frostbite/game-sdk/touch-start";

import { createApp } from "./app.ts";
import { effects, themeTrack, track } from "./audio.ts";
import { connect } from "./connect.ts";
import { createHands } from "./controls.ts";
import { guide } from "./guide.ts";
import { createPicture } from "./picture.ts";
import { freshSave, plain, savedWith, type Saved } from "./progress.ts";
import { roster } from "./roster/index.ts";
import { milestoneIds } from "./rules/road/flags.ts";
import { createStats } from "./ui/stats.ts";
import { createBadges } from "./ui/badges.ts";
import { createHud } from "./ui/hud.ts";
import { createReceipts, txWords } from "./ui/receipts.ts";
import { foldable, smallScreen } from "./ui/fold.ts";
import { createWorldFeed } from "./ui/world.ts";
import { blingOn } from "./ui/road.ts";
import { words } from "./ui/words.ts";
import { frameSeconds } from "./pace.ts";

// The page of the game: it draws, it plays, and it asks the platform to remember. It saves nothing itself and asks nothing of the
// network. The rules, the session, the screens and the 3D show are in their own modules; this only joins them to the page and the
// platform.
function element<Tag extends keyof HTMLElementTagNameMap>(
  id: string,
  tag: Tag,
): HTMLElementTagNameMap[Tag] {
  const found = document.getElementById(id);
  if (found === null || found.tagName.toLowerCase() !== tag)
    throw new Error(`Missing #${id}`);
  return found as HTMLElementTagNameMap[Tag];
}

const client = createGameClient();
const status = element("status", "p");
const note = element("note", "p");
const canvas = element("screen", "canvas");
const ui = element("ui", "div");
const pad = element("moves", "div");
const startButton = element("start", "button");
const pauseButton = element("pause", "button");
const earnedList = element("earned", "ul");
const arena = element("arena", "div");
const money = element("money", "p");
// The $DUN readout folds to its name.
const amount = document.createElement("span");
amount.className = "money-amount";
// The transactions button opens the history of every $DUN payment (`ui/receipts.ts`).
const txButton = document.createElement("button");
txButton.type = "button";
txButton.className = "tx-open";
txButton.textContent = txWords.open;
let txOpen = false;
txButton.addEventListener("click", () => {
  txOpen = !txOpen;
  txButton.setAttribute("aria-expanded", String(txOpen));
});
money.replaceChildren(
  foldable(money, "$DUN", smallScreen(document)),
  amount,
  txButton,
);
const receipt = element("receipt", "aside");
const history = element("history", "ol");
const world = createWorldFeed(element("world", "aside"), Math.random);
const badges = createBadges(arena, milestoneIds.length);

let play: PlatformPlay | null = null;
let saved: Saved = freshSave;
let titles: ReadonlyMap<string, string> = new Map();
const pause = createPause();
const saveProgress = (): void => void client.progress.save(savedWith(saved));
const sound = setUpSound({
  container: element("sound", "div"),
  effects,
  pause,
  save: (settings) => {
    saved = { ...saved, sound: plain(settings) };
    saveProgress();
  },
  track,
});

// (Made before the platform is joined, so that once the page says it is connected it answers at once.)
const picture = createPicture(canvas, element("crack", "div"), isTouchScreen());
if (picture.flat) note.textContent = words.flat;
const layer = createGuideLayer(canvas);
const hud = createHud();
ui.after(hud.root);

function listEarned(ids: readonly string[]): void {
  earnedList.replaceChildren(
    ...ids.map((id) => {
      const item = document.createElement("li");
      item.dataset["milestone"] = id;
      item.textContent = titles.get(id) ?? id;
      return item;
    }),
  );
}

const earnedNow: string[] = [];
// The stats at the side of the picture, with a sound as one rises.
const stats = createStats(() => sound.sfx("power"));
arena.append(stats.root);
const receipts = createReceipts(
  money,
  receipt,
  (gain) => sound.sfx(gain ? "coinIn" : "coinOut"),
  history,
);
const hands = createHands(window, {
  menu: (key) => {
    if (key !== "pause") app.key(key);
    else if (app.standing().running) pause.toggle();
  },
  press: (button) => app.press(button),
});
hands.pad(pad);
hands.lookOn(arena);
// A click or tap on the picture gives the game the keyboard, so the keys work in a framed page too.
arena.addEventListener("pointerdown", () => window.focus());
const app = createApp({
  bling: (fighter) => saved.bling[fighter] ?? 0,
  controls(mode, presses) {
    if (presses !== null) hands.says(presses);
    pad.classList.toggle("fight", mode === "fight");
    pad.classList.toggle("walk", mode === "walk");
  },
  earned(id) {
    earnedNow.push(id);
    listEarned(earnedNow);
    sound.sfx("milestone");
    badges.earn(id, titles.get(id) ?? id);
    play?.report(id);
  },
  face: picture.face,
  async finishRun(session, runId) {
    const road = session.road();
    if (road !== null) {
      const step = blingOn(road);
      saved = {
        ...saved,
        best: Math.max(saved.best, road.score),
        bling: {
          ...saved.bling,
          [road.fighter]: Math.max(saved.bling[road.fighter] ?? 0, step),
        },
        legends: saved.legends || road.week >= 5,
      };
      saveProgress();
    }
    await sendRun(play, runId, session.finish());
  },
  hands,
  hud,
  legends: () => saved.legends,
  money(road, time, live) {
    world.update(time, !live && !app.standing().quiet);
    money.hidden = road === null;
    history.hidden = road === null || !txOpen;
    amount.textContent = road === null ? "" : road.dun.toLocaleString("en-US");
    receipts.show(road, time);
    stats.update(road, !live);
  },
  music(fighter) {
    const wrestler = fighter === null ? undefined : roster[fighter];
    if (wrestler === undefined) sound.music(false);
    else sound.sound.playMusic(themeTrack(wrestler.fighter.id, wrestler.theme));
  },
  paused: () => pause.paused(),
  random: Math.random,
  sfx: (name) => sound.sfx(name),
  show: picture.show,
  async startRun() {
    earnedNow.length = 0;
    listEarned([]);
    const started = await play?.runs.start().catch(() => null);
    if (started?.status === "started")
      return { runId: started.runId, seed: started.seed };
    return { runId: null, seed: Math.floor(Math.random() * 0x1_0000_0000) };
  },
  ui,
});

pause.subscribe((paused) => {
  pauseButton.textContent = paused ? pauseCopy.resume : pauseCopy.pause;
  note.textContent = paused ? pauseCopy.paused : "";
});
pauseButton.addEventListener("click", () => pause.toggle());
startButton.addEventListener("click", () => app.key("enter"));
attachTapToStart(canvas, startButton);

// What is round the picture, kept to where the game stands: the card that says how to begin, Start while a run can begin and Pause exactly
// while one is on, and the panels out of the way until the opening is over (so nothing a thumb is on moves as it starts).
let joined = false;
let stood = "";
function stand(): void {
  const now = app.standing();
  const next = `${JSON.stringify(now)}${String(joined)}`;
  if (next === stood) return;
  stood = next;
  layer.show(now.waiting ? guide : null);
  arena.classList.toggle("quiet", now.quiet);
  // (Said while there is nothing else to read, and out of the way of the controls after.)
  if (!now.quiet && note.textContent === words.flat) note.textContent = "";
  startButton.disabled = !joined || !now.startable;
  pauseButton.disabled = !now.running;
  if (!now.running) pause.set(false);
}

function fit(): void {
  picture.resize(
    Math.max(320, canvas.clientWidth),
    Math.max(180, canvas.clientHeight),
  );
}
window.addEventListener("resize", fit);
fit();

let last = performance.now();
let slipped = false;
// Each frame asks for the next before it does anything, and a frame that goes wrong is let go, so the game never stops dead.
function frame(now: number): void {
  requestAnimationFrame(frame);
  try {
    draw(now);
  } catch {
    if (!slipped) note.textContent = words.slipped;
    slipped = true;
  }
}

function draw(now: number): void {
  const dt = frameSeconds(now, last);
  last = now;
  const time = now / 1_000;
  hands.poll();
  app.frame(dt, time);
  picture.finish(dt, time);
  stand();
}

stand();
requestAnimationFrame(frame);
void connect(client, {
  adopt: (next) => {
    saved = next;
    sound.apply(next.sound);
  },
  learned: (named, has) => {
    titles = named;
    badges.collect(has);
  },
  play: (joined) => {
    play = joined;
  },
}).then((said) => {
  status.textContent = said;
  joined = true;
  stand();
});
