import { setUpSound } from "@frostbite/game-sdk/audio/setup";
import {
  finishRun,
  freshProgress,
  withSound,
  type Progress,
} from "@frostbite/game-sdk/best-progress";
import { createGameClient } from "@frostbite/game-sdk/client";
import { createPause, pauseCopy } from "@frostbite/game-sdk/pause";
import { type PlatformPlay, sendRun } from "@frostbite/game-sdk/play";
import { createRunLoop } from "@frostbite/game-sdk/run-loop";
import { restartDelayMs } from "@frostbite/game-sdk/touch-start";

import { effects, track } from "./audio.ts";
import { heard } from "./heard.ts";
import { guide } from "./guide.ts";
import { attachBadges, holdBadges, listEarned } from "./page/badges.ts";
import { attachButtons, noteFor, type Phase } from "./page/buttons.ts";
import { attachKeyboard, attachTouch, type Hands } from "./page/controls.ts";
import { element } from "./page/elements.ts";
import { attachChooser } from "./page/chooser.ts";
import { joinPlatform } from "./page/connect.ts";
import { createExaminer } from "./page/examine.ts";
import { attachGuard, lockedNote } from "./page/guard.ts";
import { joinHands } from "./page/hands.ts";
import { createHearing } from "./page/hear.ts";
import { createHud } from "./page/hud.ts";
import { createOpeningShow, skipOnTouch } from "./page/opening.ts";
import { attachLiquid } from "./page/liquid.ts";
import { type Play, startPlay } from "./page/run.ts";
import { createPack } from "./page/pack.ts";
import { createScreen } from "./page/screen.ts";
import { createSounding } from "./page/sounding.ts";
import { createSpeech } from "./page/speech.ts";
import { ticksPerSecond } from "./rules/constants.ts";
import { scoreOf } from "./rules/score.ts";
import { startRun } from "./rules/state.ts";
import type { PlayState } from "./rules/types.ts";
import { resultOf } from "./screen/result.ts";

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

const sounding = createSounding((effect) => sound.sfx(effect));
const running = (): boolean => phase === "running" && current !== null;
const shownState = (): PlayState => current?.state() ?? waiting;
const hud = createHud();
const hear = createHearing((effect) => sound.sfx(effect), sounding, hud, now);
const medals = holdBadges((id) => {
  sound.sfx("milestone");
  badges.earn(id, titles.get(id) ?? id);
});
const examiner = createExaminer((effect) => sound.sfx(effect));
const screen = createScreen(
  hud,
  createPack((find) => {
    if (screen.deep() && active()) examiner.open(find);
  }),
  createSpeech((effect) => sound.sfx(effect)),
);
// Anything that takes one of the hidden code-only quests is shut out: the run stops, nothing more is earned or sent.
const guard = attachGuard(() => {
  current = null;
  loop.stop();
  setPhase("ready");
  buttons.start.disabled = true;
  status.textContent = lockedNote;
});
// The carousel before a run; after one, the Dragons button goes back to it.
const chooser = attachChooser(
  () => start(),
  (choice) => screen.choose(choice),
  () => {
    if (phase === "over") setPhase("ready");
  },
);
const opening = createOpeningShow();
// When the three-dimensional view was made: the first-screen card waits a moment for the opening to begin.
let builtAt = Number.NaN;
const openingWaitMs = 9_000;

function setPhase(next: Phase): void {
  phase = next;
  main.dataset.phase = next;
  buttons.show(next);
  chooser.phase(next);
  if (next !== "running") offeredSince = now();
  note.textContent = noteFor(next);
}

const animate = (): void => {
  const time = now();
  for (const effect of heard()) sound.sfx(effect);
  const state = shownState();
  if (playing()) sounding.update(state, time);
  medals.show(state, examiner.opened());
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
  const choosing = chooser.frame(time, phase, !waiting && screen.lobbyReady());
  if (choosing.begin) void begin();
  const close = screen.deep() ? examiner.frame(state, time, active()) : null;
  screen.draw({
    ...(close === null ? {} : { close }),
    alpha: running()
      ? Math.min(1, ((time - tickedAt) * ticksPerSecond) / 1000)
      : 1,
    best: progress.best,
    card:
      phase === "ready"
        ? waiting || choosing.lobby !== null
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
    ...(choosing.lobby === null ? {} : { lobby: choosing.lobby }),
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
    // While a find is held up close, the run waits.
    if (examiner.opened()) return true;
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
  if (!guard.locked()) await sendRun(play, runId, run.record());
}

const begin = (): Promise<void> =>
  loop.launch(async () => {
    const started = await play?.runs.start().catch(() => null);
    const ready = started?.status === "started" ? started : null;
    runId = ready?.runId ?? null;
    const earned: string[] = [];
    current = startPlay({
      onEarned: (id) => {
        if (guard.locked()) return;
        play?.report(id);
        earned.push(id);
        listEarned(earnedList, earned, titles);
        medals.earn(id);
      },
      onNews: hear,
      quest: chooser.quest(),
      seed: ready?.seed ?? Math.floor(Math.random() * 0x1_0000_0000),
    });
    newBest = false;
    tickedAt = now();
    listEarned(earnedList, [], titles);
    setPhase("running");
    chooser.started();
    sound.sfx("start");
    sound.music(true);
  });

function start(): void {
  if (opening.skip(now())) return;
  if (phase === "ending") {
    endingUntil = 0;
    return;
  }
  if (phase === "running" || buttons.start.disabled || guard.locked()) return;
  // In the carousel, choosing sends the dragon into the portal first; the run begins once it is through.
  if (chooser.press(now(), phase)) return;
  void begin();
}

const active = (): boolean => running() && loop.active() && !pause.paused();
const playing = (): boolean => active() && !examiner.opened();
const hands: Hands = joinHands({
  current: () => current,
  end: () => {
    const run = current;
    if (!running() || run === null) return;
    run.end();
    loop.stop();
    void finish(run);
  },
  forward: () => screen.forward(),
  pause: () => void (loop.running() && pause.toggle()),
  playing,
  running,
  sfx: (effect) => sound.sfx(effect),
  start,
});

attachLiquid(document);
attachKeyboard(hands);
skipOnTouch(opening, now);
const buttons = attachButtons(hands);
// A tap starts a run only once Start has been on offer for a moment, so the tap that ends a run does not begin the next.
const touched: Hands = {
  ...hands,
  start: (across = 0.5) => {
    // In the carousel, a tap to either side brings that side's dragon round; a tap on the one in front chooses it.
    if (chooser.turn(across)) return;
    if (now() - offeredSince >= restartDelayMs) start();
  },
};
attachTouch(element("screen", "canvas"), main, touched);

async function connect(): Promise<void> {
  const joined = await joinPlatform(client, badges);
  ({ play, progress, titles } = joined);
  sound.apply(progress.sound);
  status.textContent = joined.message;
  buttons.start.disabled = guard.locked();
  setPhase(phase);
  await new Promise((settle) => setTimeout(settle, 0));
  if (screen.build()) builtAt = now();
  else
    status.textContent = `${joined.message} This device has no WebGL 2, so you play on a map.`;
}

setPhase("ready");
buttons.start.disabled = true;
animate();
void connect();
