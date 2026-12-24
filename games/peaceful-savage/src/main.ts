import { setUpSound } from "@frostbite/game-sdk/audio/setup";
import {
  finishRun,
  freshProgress,
  restore,
  withSound,
  type Progress,
} from "@frostbite/game-sdk/best-progress";
import { createGameClient } from "@frostbite/game-sdk/client";
import { createPause, pauseCopy } from "@frostbite/game-sdk/pause";
import { type PlatformPlay, sendRun } from "@frostbite/game-sdk/play";
import { createRunLoop } from "@frostbite/game-sdk/run-loop";
import { byInput } from "@frostbite/game-sdk/touch";
import { restartDelayMs } from "@frostbite/game-sdk/touch-start";

import { type EffectName, effects, track } from "./audio.ts";
import { soundOf } from "./feedback.ts";
import { guide } from "./guide.ts";
import { attachButtons, noteFor, type Phase } from "./page/buttons.ts";
import { createCardPanel } from "./page/card-panel.ts";
import { createCardMaker } from "./page/cards.ts";
import { joinPlatform } from "./page/connect.ts";
import { createEnding } from "./page/ending.ts";
import { playOut } from "./page/finishing.ts";
import { attachLooking } from "./page/looking.ts";
import { createStageHands } from "./page/stage-hands.ts";
import { createAside } from "./page/aside/aside.ts";
import { attachKeyboard, attachTouch } from "./page/controls.ts";
import { handsOn, tapping } from "./page/hands.ts";
import { element } from "./page/elements.ts";
import { attachBadges } from "./page/badges.ts";
import { createHud, showEarned } from "./page/hud.ts";
import { createMomentPanel } from "./page/moment.ts";
import { createOverlay } from "./page/overlay.ts";
import { type Play, startPlay } from "./page/run.ts";
import { createScreen } from "./page/screen.ts";
import { createSelect } from "./page/select.ts";
import { ticksPerSecond } from "./rules/constants.ts";
import { startRun } from "./rules/state.ts";
import type { News, PlayState } from "./rules/types.ts";
import { resultOf } from "./screen/result.ts";

// The page of the game: the family's home in three dimensions (or, with no WebGL 2, a flat map), who leads, the run, the share cards, and
// what the platform is asked to remember. It saves nothing itself and asks nothing of the network. This only joins the modules.
const client = createGameClient();
const main = element("main", "main");
const status = element("status", "p");
const note = element("note", "p");
const earnedList = element("earned", "ul");
const badges = attachBadges(client);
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
// Shown before a first run: the family on the lawn, waiting to be chosen. It is never played.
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

const sfx = (cue: EffectName): void => void sound.sfx(cue);
const running = (): boolean => phase === "running" && current !== null;
const shownState = (): PlayState => current?.state() ?? waiting;

const select = createSelect();
const overlay = createOverlay(() => byInput("E", "Tap"));
const cards = createCardMaker();
const cardPanel = createCardPanel();
const screen = createScreen({
  cards,
  hud: createHud((skill) => current?.practise(skill)),
  moment: createMomentPanel((option) => current?.choose(option)),
  onCard: () => {
    buttons.offerCards(true);
  },
  overlay,
  select,
  sfx,
});

const looking = attachLooking(element("screen", "canvas"), running);

// What is looked at while the run stands still: films, things held up close, the backpack.
const aside = createAside({
  card: (index) => void cardPanel.open(cards.cards(), index),
  deep: screen.deep,
  sfx,
});

function hear(news: News): void {
  const state = shownState();
  const effect = soundOf(news);
  if (effect !== null) sound.sfx(effect);
  const best = aside.hear(news, state);
  if (best === null) overlay.hear(news, now());
  if (news.kind !== "lit") cards.hear(news, state, now() + (best ?? 0));
}

function setPhase(next: Phase): void {
  phase = next;
  buttons.show(next);
  badges.show(next);
  select.show(next === "choosing");
  if (next !== "running") offeredSince = now();
  note.textContent = noteFor(next);
}

const animate = (): void => {
  // Asked for first: whatever goes wrong in one frame, there is a next one.
  if ("requestAnimationFrame" in globalThis) requestAnimationFrame(animate);
  const time = now();
  const state = shownState();
  const apart = aside.frame({
    cards: cards.cards(),
    free:
      (running() ? !pause.paused() : phase === "ending") && !cardPanel.isOpen(),
    picture: screen.picture,
    running: running(),
    state,
    time,
  });
  screen.draw({
    apart,
    still: aside.still(),
    alpha: running()
      ? Math.min(1, ((time - tickedAt) * ticksPerSecond) / 1000)
      : 1,
    best: progress.best,
    card:
      phase === "ready"
        ? guide
        : phase === "over"
          ? resultOf(state, progress.best, newBest)
          : null,
    previous: current?.previous() ?? state,
    running: running(),
    stage: show.frame(time),
    state,
    time,
    turned: looking.frame(time, state.moving >= 0),
  });
};

pause.subscribe((paused) => {
  element("pause", "button").textContent = paused
    ? pauseCopy.resume
    : pauseCopy.pause;
  main.dataset.paused = String(paused);
  note.textContent = paused ? pauseCopy.paused : noteFor(phase);
});

const loop = createRunLoop({
  frame(ticks) {
    const run = current;
    if (run === null) return false;
    if (aside.still()) return true;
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

// The card after a run, once its end has played out (at once, for a run the player ended); in the show, the player moves the family.
const ending = createEnding(() => void setPhase("over"), sfx);
const show = createStageHands(() => phase === "ending", now);

async function finish(run: Play): Promise<void> {
  if (pause.paused()) pause.set(false);
  sound.music(false);
  const state = run.state();
  const done = finishRun(progress, state.score);
  progress = done.progress;
  newBest = done.newBest;
  saveProgress();
  element("start", "button").textContent = "Go again";
  const sent = sendRun(play, runId, run.record());
  await playOut(state, {
    aside,
    cards,
    deep: screen.deep,
    ending,
    lead: select.chosen,
    now,
    phase: setPhase,
    show,
  });
  await sent;
}

const begin = (): Promise<void> =>
  loop.launch(async () => {
    const started = await play?.runs.start().catch(() => null);
    const ready = started?.status === "started" ? started : null;
    runId = ready?.runId ?? null;
    const earned: string[] = [];
    cards.clear();
    aside.clear();
    buttons.offerCards(false);
    current = startPlay({
      hero: select.chosen(),
      onEarned: (id) => {
        sound.sfx("milestone");
        play?.report(id);
        earned.push(id);
        showEarned(earnedList, titles, earned);
        // Not over a film, or over what is being looked at.
        void aside.settled().then(() => {
          badges.earn(id, titles.get(id) ?? id);
        });
      },
      onNews: hear,
      seed: ready?.seed ?? Math.floor(Math.random() * 0x1_0000_0000),
    });
    newBest = false;
    tickedAt = now();
    showEarned(earnedList, titles, []);
    setPhase("running");
    sound.sfx("start");
    sound.music(true);
  });

function start(): void {
  if (cardPanel.isOpen()) return;
  if (phase === "ending") return ending.skip();
  if (phase === "running" || element("start", "button").disabled) return;
  void begin();
}

function turn(by: number): void {
  if (phase === "running" || phase === "ending" || cardPanel.isOpen()) return;
  if (phase === "choosing") select.turn(by);
  else setPhase("choosing");
}

const hands = handsOn({
  aside,
  cardPanel,
  cards,
  current: () => current,
  finish: (run) => void finish(run),
  loop,
  pause,
  running,
  screen,
  sfx,
  start,
  state: shownState,
  turn,
});

attachKeyboard(show.wrap(hands, false));
const buttons = attachButtons(hands);
attachTouch(
  element("screen", "canvas"),
  main,
  show.wrap(
    tapping(hands, () => now() - offeredSince >= restartDelayMs),
    true,
  ),
  now,
  looking.grabs,
);

async function connect(): Promise<void> {
  const joined = await joinPlatform(client, (loaded) => {
    progress = restore(loaded);
    sound.apply(progress.sound);
  });
  play = joined.play;
  if (play !== null) titles = await badges.learn();
  status.textContent = joined.line;
  buttons.start.disabled = false;
  setPhase(phase);
  await new Promise((settle) => setTimeout(settle, 0));
  if (!screen.build())
    status.textContent = `${joined.line} This device has no WebGL 2, so you play on a map.`;
}

setPhase("ready");
buttons.start.disabled = true;
animate();
void connect();
