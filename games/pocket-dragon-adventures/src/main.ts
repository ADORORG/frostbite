import { setUpSound } from "@frostbite/game-sdk/audio/setup";
import {
  finishRun,
  freshProgress,
  restore,
  withSound,
  type Progress,
} from "@frostbite/game-sdk/best-progress";
import { createGameClient, GameHostError } from "@frostbite/game-sdk/client";
import { createPause, pauseCopy } from "@frostbite/game-sdk/pause";
import {
  connectToPlatform,
  type PlatformPlay,
  sendRun,
} from "@frostbite/game-sdk/play";
import { createRunLoop } from "@frostbite/game-sdk/run-loop";
import { restartDelayMs } from "@frostbite/game-sdk/touch-start";

import { effects, track } from "./audio.ts";
import { soundOf } from "./feedback.ts";
import { guide } from "./guide.ts";
import { attachBadges, learnBadges } from "./page/badges.ts";
import { attachButtons, noteFor, type Phase } from "./page/buttons.ts";
import { attachKeyboard, attachTouch, type Hands } from "./page/controls.ts";
import { element } from "./page/elements.ts";
import { createHud } from "./page/hud.ts";
import { createOpeningShow } from "./page/opening.ts";
import type { News } from "./page/news.ts";
import { type Play, startPlay } from "./page/run.ts";
import { createScreen } from "./page/screen.ts";
import { ticksPerSecond } from "./rules/constants.ts";
import { scoreOf } from "./rules/score.ts";
import { startRun } from "./rules/state.ts";
import type { PlayState } from "./rules/types.ts";
import { resultOf } from "./screen/result.ts";
import { clues, toasts } from "./script/lines.ts";

// The page of the game: the Forgotten Depths in three dimensions (or, where there is no WebGL 2, a flat map), the quest's tracker and bars
// over them, the player's hands, and the platform asked to remember. It saves nothing itself and asks nothing of the network. The rules,
// the session, the view and the page's parts are in their own modules; this only joins them.
const client = createGameClient();
const main = element("main", "main");
const status = element("status", "p");
const note = element("note", "p");
const earnedList = element("earned", "ul");
const badges = attachBadges();
const now = (): number => performance.now();

let play: PlatformPlay | null = null;
let progress: Progress = freshProgress;
let current: Play | null = null;
let phase: Phase = "ready";
let newBest = false;
let runId: string | null = null;
let titles = new Map<string, string>();
let offeredSince = Number.POSITIVE_INFINITY;
let tickedAt = now();
let endingUntil = 0;
// What is shown before a first run: the dragon in its beam of light, waiting. It is never played and never recorded.
const waiting = startRun(1);

const pause = createPause();
const saveProgress = (): void =>
  void client.progress.save({ best: progress.best, sound: progress.sound });
const sound = setUpSound({
  container: element("sound", "div"),
  effects,
  pause,
  save: (settings) => {
    progress = withSound(progress, settings);
    saveProgress();
  },
  track,
});

const running = (): boolean => phase === "running" && current !== null;
const shownState = (): PlayState => current?.state() ?? waiting;
const hud = createHud();
const screen = createScreen(hud);
const opening = createOpeningShow(
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
);
// When the three-dimensional view was made: the first-screen card waits a moment for the opening to begin.
let builtAt = Number.NaN;
const openingWaitMs = 3_000;

function hear(news: News): void {
  const effect = soundOf(news);
  if (effect !== null) sound.sfx(effect);
  if (news.kind === "rune") hud.clue(clues[news.index] ?? "", now());
  else if (news.kind !== "hatched" && news.kind !== "plasma")
    hud.toast(toasts[news.kind], now());
}

function setPhase(next: Phase): void {
  phase = next;
  main.dataset.phase = next;
  buttons.show(next);
  if (next !== "running") offeredSince = now();
  note.textContent = noteFor(next);
}

function showEarned(earned: readonly string[]): void {
  earnedList.replaceChildren(
    ...earned.map((id) => {
      const item = document.createElement("li");
      item.textContent = titles.get(id) ?? id;
      return item;
    }),
  );
}

const animate = (): void => {
  const time = now();
  const state = shownState();
  if (phase === "ending" && time >= endingUntil) setPhase("over");
  if (
    phase === "ready" &&
    screen.openingReady() &&
    time - builtAt < openingWaitMs
  )
    opening.begin(time);
  const intro = opening.at(time);
  const waiting =
    intro !== null || (opening.pending() && time - builtAt < openingWaitMs);
  screen.draw({
    alpha: running()
      ? Math.min(1, ((time - tickedAt) * ticksPerSecond) / 1000)
      : 1,
    best: progress.best,
    card:
      phase === "ready"
        ? waiting
          ? null
          : guide
        : phase === "over"
          ? resultOf(state, progress.best, newBest)
          : null,
    previous: current?.previous() ?? state,
    running: running() || phase === "ending",
    state,
    time,
    ...(intro === null ? {} : { opening: intro }),
  });
  if ("requestAnimationFrame" in globalThis) requestAnimationFrame(animate);
};

pause.subscribe((paused) => {
  element("pause", "button").textContent = paused
    ? pauseCopy.resume
    : pauseCopy.pause;
  note.textContent = paused ? pauseCopy.paused : noteFor(phase);
});

const loop = createRunLoop({
  frame(ticks) {
    const run = current;
    if (run === null) return false;
    run.tick(ticks);
    if (ticks > 0) tickedAt = now();
    if (!run.state().ended) return true;
    void finish(run);
    return false;
  },
  page: document,
  pause,
  ticksPerSecond,
});

async function finish(run: Play): Promise<void> {
  if (pause.paused()) pause.set(false);
  sound.music(false);
  const state = run.state();
  const done = finishRun(progress, scoreOf(state));
  progress = done.progress;
  newBest = done.newBest;
  // The hatchlings get a moment to look about before the card; a dragon that fainted, a shorter one.
  endingUntil =
    now() +
    (state.cause === "hatched" ? 3_500 : state.cause === "left" ? 0 : 1_500);
  setPhase("ending");
  saveProgress();
  element("start", "button").textContent = "Go again";
  await sendRun(play, runId, run.record());
}

const begin = (): Promise<void> =>
  loop.launch(async () => {
    const started = await play?.runs.start().catch(() => null);
    const ready = started?.status === "started" ? started : null;
    runId = ready?.runId ?? null;
    const earned: string[] = [];
    current = startPlay({
      onEarned: (id) => {
        sound.sfx("milestone");
        play?.report(id);
        earned.push(id);
        showEarned(earned);
        badges.earn(id, titles.get(id) ?? id);
      },
      onNews: hear,
      seed: ready?.seed ?? Math.floor(Math.random() * 0x1_0000_0000),
    });
    newBest = false;
    tickedAt = now();
    showEarned([]);
    setPhase("running");
    sound.sfx("start");
    sound.music(true);
  });

function start(): void {
  if (opening.skip(now())) return;
  if (phase === "ending") {
    endingUntil = 0;
    return;
  }
  if (phase === "running" || element("start", "button").disabled) return;
  void begin();
}

const playing = (): boolean => running() && loop.active() && !pause.paused();
const hands: Hands = {
  act: () => void (playing() && current?.act()),
  drink: () => void (playing() && current?.drink()),
  end: () => {
    const run = current;
    if (!running() || run === null) return;
    run.end();
    loop.stop();
    void finish(run);
  },
  fire: (on) => {
    if (playing() || !on) current?.fire(on);
    if (on && playing()) sound.sfx("fire");
  },
  hop: () => {
    if (!playing()) return;
    current?.hop();
    sound.sfx("hop");
  },
  nova: () => void (playing() && current?.nova()),
  pause: () => void (loop.running() && pause.toggle()),
  roll: () => {
    if (!playing()) return;
    current?.roll();
    sound.sfx("roll");
  },
  running,
  start,
  steer: (push, fast) => {
    if (running()) current?.steer(push, screen.forward(), fast);
  },
};

attachKeyboard(hands);
// Any key, click or tap skips the opening (without also starting a run).
window.addEventListener("keydown", () => void opening.skip(now()));
element("stage", "div").addEventListener(
  "pointerdown",
  () => void opening.skip(now()),
);
const buttons = attachButtons(hands);
// A tap starts a run only once Start has been on offer for a moment, so the tap that ends a run does not begin the next.
const touched: Hands = {
  ...hands,
  start: () => {
    if (now() - offeredSince >= restartDelayMs) start();
  },
};
attachTouch(element("screen", "canvas"), main, touched);

async function connect(): Promise<void> {
  let connected: string;
  try {
    await client.ready();
    progress = restore(await client.progress.load());
    sound.apply(progress.sound);
    play = await connectToPlatform(client);
    titles = await learnBadges(badges, client);
    connected = "Connected.";
  } catch (error) {
    connected =
      error instanceof GameHostError
        ? `The platform said: ${error.code}`
        : "Could not connect to the platform. You can still play.";
  }
  status.textContent = connected;
  buttons.start.disabled = false;
  setPhase(phase);
  await new Promise((settle) => setTimeout(settle, 0));
  if (screen.build()) builtAt = now();
  else
    status.textContent = `${connected} This device has no WebGL 2, so you play on a map.`;
}

setPhase("ready");
buttons.start.disabled = true;
animate();
void connect();
