import { setUpSound } from "@frostbite/game-sdk/audio/setup";
import { createGameClient, GameHostError } from "@frostbite/game-sdk/client";
import { createPause, pauseCopy } from "@frostbite/game-sdk/pause";
import {
  connectToPlatform,
  sendRun,
  type PlatformPlay,
} from "@frostbite/game-sdk/play";

import { createApp } from "./app.ts";
import { effects, themeTrack, track } from "./audio.ts";
import { createHands } from "./controls.ts";
import {
  freshSave,
  plain,
  restoreSave,
  savedWith,
  type Saved,
} from "./progress.ts";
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
import {
  createLadder,
  isSoftware,
  qualityAt,
  startingQuality,
} from "./view/quality.ts";
import { createShow, type Show } from "./view/show.ts";
import { createStage } from "./view/stage.ts";
import { sparkleTime } from "./view/clay.ts";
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
const crack = element("crack", "div");
const world = createWorldFeed(element("world", "aside"), Math.random);
const badges = createBadges(arena, milestoneIds.length);

let play: PlatformPlay | null = null;
let saved: Saved = freshSave;
let titles = new Map<string, string>();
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

const touch =
  typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const ladder = createLadder(startingQuality(touch, false));
const stage = createStage(canvas, qualityAt(ladder.step()));
if (stage !== null && isSoftware(stage.renderer.getContext()))
  stage.apply(qualityAt(0));
const show: Show | null =
  stage === null
    ? null
    : createShow(
        stage.scene,
        stage.camera,
        qualityAt(stage === null ? 0 : ladder.step()),
      );
if (stage === null) note.textContent = words.noWebgl;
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
    if (key === "pause") pause.toggle();
    else app.key(key);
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
  face(fighter, into) {
    if (stage !== null && show !== null)
      show.face(stage.renderer, fighter, into);
  },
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
    world.update(time, !live);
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
  show,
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

function fit(): void {
  const width = Math.max(320, canvas.clientWidth);
  const height = Math.max(180, canvas.clientHeight);
  stage?.resize(width, height);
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
  if (stage !== null) {
    const step = ladder.frame(dt * 1_000);
    if (step !== ladder.step()) stage.apply(qualityAt(step));
  }
  hands.poll();
  app.frame(dt, time);
  sparkleTime.value = time;
  if (stage !== null && show !== null) {
    const [flash, colour] = show.flash();
    show.warm(stage.renderer);
    show.prerender(stage.renderer);
    stage.render(time, flash, colour);
    // The fourth wall, cracked by a wrestler who grabbed the camera.
    const cracked = show.crack();
    crack.hidden = cracked <= 0;
    crack.style.opacity = cracked.toFixed(2);
  }
}

async function connect(): Promise<void> {
  try {
    await client.ready();
    saved = restoreSave(await client.progress.load());
    sound.apply(saved.sound);
    play = await connectToPlatform(client);
    const listed = await client.milestones.list().catch(() => []);
    titles = new Map(listed.map(({ id, title }) => [id, title]));
    badges.collect(
      listed.filter(({ status }) => status === "unlocked").map(({ id }) => id),
    );
    status.textContent = "Connected.";
  } catch (error) {
    status.textContent =
      error instanceof GameHostError
        ? `The platform said: ${error.code}`
        : "Could not connect to the platform. You can still play.";
  }
  startButton.disabled = false;
}

requestAnimationFrame(frame);
void connect();
