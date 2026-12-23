import { createGameClient } from "@frostbite/game-sdk/client";
import { createPause } from "@frostbite/game-sdk/pause";
import { type PlatformPlay, sendRun } from "@frostbite/game-sdk/play";
import { createRunLoop } from "@frostbite/game-sdk/run-loop";

import { heard } from "./heard.ts";
import { createAfter } from "./page/after.ts";
import { attachBadges, listEarned } from "./page/badges.ts";
import { attachButtons, type Phase, sayPaused } from "./page/buttons.ts";
import { attachKeyboard, attachTouch, type Hands } from "./page/controls.ts";
import { element } from "./page/elements.ts";
import { attachChooser } from "./page/chooser.ts";
import { flatNote, joinPlatform, settled } from "./page/connect.ts";
import { createFirstScreen } from "./page/first-screen.ts";
import { attachGuard, lockedNote } from "./page/guard.ts";
import { joinHands, tappedHands } from "./page/hands.ts";
import { createHearing } from "./page/hear.ts";
import { createHud } from "./page/hud.ts";
import { createKeeping } from "./page/keeping.ts";
import { createOpeningShow, skipOnTouch } from "./page/opening.ts";
import { attachLiquid } from "./page/liquid.ts";
import { type Play, startEncore, startPlay } from "./page/run.ts";
import { createPack } from "./page/pack.ts";
import { createScreen } from "./page/screen.ts";
import { createSounding } from "./page/sounding.ts";
import { createSpeech } from "./page/speech.ts";
import { createWinnings } from "./page/winnings.ts";
import { ticksPerSecond } from "./rules/constants.ts";
import { scoreOf } from "./rules/score.ts";
import { startRun } from "./rules/state.ts";
import type { PlayState } from "./rules/types.ts";
import { resultOf } from "./screen/result.ts";

// The page of the game, which only joins its parts: the rules and the session, the view in three dimensions (or, where there is no WebGL 2,
// a flat map), the readouts, the player's hands, and the platform asked to remember. It asks nothing of the network.
const client = createGameClient();
const main = element("main", "main");
const status = element("status", "p");
const earnedList = element("earned", "ul");
const badges = attachBadges();
const now = (): number => performance.now();

let play: PlatformPlay | null = null;
let current: Play | null = null;
let phase: Phase = "ready";
let newBest = false;
let runId: string | null = null;
let titles = new Map<string, string>();
let offeredSince = Number.POSITIVE_INFINITY;
let tickedAt = now();
let endingUntil = 0;
// (What is shown before a first run, and never played.)
const waiting = startRun(1);
const pause = createPause();
const keeping = createKeeping(client, pause);
const { sound } = keeping;

const sounding = createSounding((effect) => sound.sfx(effect));
const running = (): boolean =>
  (phase === "running" || phase === "after") && current !== null;
const shownState = (): PlayState => current?.state() ?? waiting;
const hud = createHud();
const hear = createHearing((effect) => sound.sfx(effect), sounding, hud, now);
const { cards, examiner, finished, medals } = createWinnings({
  badges,
  choice: () => chooser.choice(),
  figure: (choice) => screen.figure(choice),
  keeping,
  pause,
  running: () => loop.running(),
  sfx: (effect) => sound.sfx(effect),
  state: shownState,
  titles: () => titles,
});
const screen = createScreen(
  hud,
  createPack((find) => {
    if (screen.deep() && active()) examiner.open(find);
  }),
  createSpeech((effect) => sound.sfx(effect)),
);
// Anything that takes a hidden code-only quest is shut out: the run stops, nothing more is earned or sent.
const guard = attachGuard(() => {
  current = null;
  loop.stop();
  setPhase("ready");
  buttons.start.disabled = true;
  status.textContent = lockedNote;
});
// The carousel before a run; after one, the Dragons button goes back to it, and so does the last title.
const chooser = attachChooser(
  () => start(),
  (choice) => screen.choose(choice),
  () => {
    if (phase === "after") leave();
    else if (phase === "over") setPhase("ready");
  },
);
const leave = (): void => {
  loop.stop();
  sound.music(false);
  current = null;
  setPhase("ready");
};
const after = createAfter(
  (effect) => sound.sfx(effect),
  leave,
  () => {
    loop.stop();
    void begin();
  },
  () => current?.act(),
);
const opening = createOpeningShow();
const front = createFirstScreen(opening);

function setPhase(next: Phase): void {
  phase = next;
  main.dataset.phase = next;
  buttons.show(next);
  chooser.phase(next, keeping.lair());
  if (next !== "after") after.end();
  if (next !== "running") offeredSince = now();
  sayPaused(false, next);
}

const animate = (): void => {
  const time = now();
  for (const effect of heard()) sound.sfx(effect);
  const state = shownState();
  if (playing()) sounding.update(state, time);
  medals.show(state, examiner.opened());
  if (phase === "ending" && time >= endingUntil) setPhase("over");
  const ready = phase === "ready";
  if (ready && screen.openingReady()) opening.begin(time);
  const intro = opening.at(time);
  const free = intro === null && !opening.pending() && screen.lobbyReady();
  const choosing = chooser.frame(time, phase, free);
  if (choosing.begin) void begin();
  const { lobby } = choosing;
  const bare = ready && intro === null && lobby === null;
  const before = front.card(bare, lobby?.chosen === null, time);
  const close = screen.deep() ? examiner.frame(state, time, active()) : null;
  const scene = current?.scene() ?? null;
  screen.draw({
    ...(close === null ? {} : { close }),
    alpha: running()
      ? Math.min(1, ((time - tickedAt) * ticksPerSecond) / 1000)
      : 1,
    best: keeping.best(),
    card: phase === "over" ? resultOf(state, keeping.best(), newBest) : before,
    previous: current?.previous() ?? state,
    running: running() || phase === "ending",
    saying: scene === null ? null : after.show(scene),
    scene,
    state,
    time,
    ...(intro === null ? {} : { opening: intro }),
    ...(lobby === null ? {} : { lobby }),
  });
  if ("requestAnimationFrame" in globalThis) requestAnimationFrame(animate);
};

pause.subscribe((paused) => sayPaused(paused, phase));

const loop = createRunLoop({
  frame(ticks) {
    const run = current;
    if (run === null) return false;
    // While a find is held up close, the run waits.
    if (examiner.opened()) return true;
    run.tick(ticks);
    // The eggs hatched, the first quest is won, and the second is open from then on.
    if (run.state().bornTick >= 0) keeping.open();
    if (ticks > 0) tickedAt = now();
    if (!run.state().ended) return true;
    void finish(run);
    return running();
  },
  page: document,
  pause,
  ticksPerSecond,
});

async function finish(run: Play): Promise<void> {
  if (pause.paused()) pause.set(false);
  const state = run.state();
  newBest = finished(state);
  // The quest done, the dragon stays with the ancient one while the credits go by; Defu has won, and it is back to the dragons.
  if (state.cause === "hatched" && screen.deep()) {
    screen.rest(state, keeping.best(), now());
    current = startEncore(run, hear);
    after.begin(state, keeping.best(), newBest, chooser.name());
    setPhase("after");
  } else if (state.cause === "launched" && screen.deep()) {
    chooser.lost(scoreOf(state), keeping.best());
    leave();
  } else {
    sound.music(false);
    endingUntil = now() + (state.cause === "left" ? 0 : 1_500);
    setPhase("ending");
  }
  element("start", "button").textContent = "Go again";
  if (!guard.locked()) await sendRun(play, runId, run.record());
}

const begin = (): Promise<void> =>
  loop.launch(async () => {
    opening.drop();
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
  if (phase === "after") {
    if (!after.skip()) leave();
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
    if (phase === "after") leave();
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
attachTouch(
  element("screen", "canvas"),
  main,
  tappedHands(hands, chooser, () => now() - offeredSince),
);

// Everything slow is done before the platform is greeted: once the page says it is connected, a key pressed is answered at once.
async function connect(): Promise<void> {
  await settled(() => true, 0);
  const deep = screen.build();
  front.made(deep, now());
  if (deep) await settled(screen.lobbyReady, 20_000);
  const joined = await joinPlatform(client, badges);
  ({ play, titles } = joined);
  keeping.join(joined.progress, joined.lair, joined.cards, joined.runs);
  cards.join(joined.cards);
  status.textContent = deep ? joined.message : joined.message + flatNote;
  buttons.start.disabled = guard.locked();
  setPhase(phase);
}

setPhase("ready");
buttons.start.disabled = true;
animate();
void connect();
