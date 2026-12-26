import { createGameClient } from "@frostbite/game-sdk/client";
import { createPause } from "@frostbite/game-sdk/pause";
import { type PlatformPlay, sendRun } from "@frostbite/game-sdk/play";
import { createRunLoop } from "@frostbite/game-sdk/run-loop";
import { byInput } from "@frostbite/game-sdk/touch";
import { restartDelayMs } from "@frostbite/game-sdk/touch-start";

import type { EffectName } from "./audio.ts";
import { soundOf } from "./feedback.ts";
import { guide } from "./guide.ts";
import { attachButtons, noteFor, type Phase } from "./page/buttons.ts";
import { createCardPanel } from "./page/card-panel.ts";
import { createCardMaker } from "./page/cards.ts";
import { joinPlatform } from "./page/connect.ts";
import { createDealing } from "./page/dealing.ts";
import { createEnding } from "./page/ending.ts";
import { playOut } from "./page/finishing.ts";
import { createKeeping } from "./page/keeping.ts";
import { attachLooking } from "./page/looking.ts";
import { createStageHands } from "./page/stage-hands.ts";
import { createAside } from "./page/aside/aside.ts";
import { attachKeyboard } from "./page/controls.ts";
import { attachTouch } from "./page/thumb.ts";
import { handsOn, tapping } from "./page/hands.ts";
import { element } from "./page/elements.ts";
import { attachBadges } from "./page/badges.ts";
import { createEarning } from "./page/earning.ts";
import { createHud } from "./page/hud.ts";
import { createMomentPanel } from "./page/moment.ts";
import { createOverlay } from "./page/overlay.ts";
import { followPause } from "./page/pause-note.ts";
import { type Play, startPlay } from "./page/run.ts";
import { createScreen } from "./page/screen.ts";
import { createSelect } from "./page/select.ts";
import { ticksPerSecond } from "./rules/constants.ts";
import { startRun } from "./rules/state.ts";
import type { News, PlayState } from "./rules/types.ts";
import { resultOf } from "./screen/result.ts";

// The page of the game: the family's home in three dimensions (or, with no graphics card, a flat map), who leads, the run, the share cards, and
// what the platform is asked to remember. It saves nothing itself and asks nothing of the network. This only joins the modules.
const client = createGameClient();
const main = element("main", "main");
const status = element("status", "p");
const note = element("note", "p");
const badges = attachBadges(client);
const now = (): number => performance.now();

let play: PlatformPlay | null = null;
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
const keeping = createKeeping(client, pause);
const { sound } = keeping;

const sfx = (cue: EffectName): void => void sound.sfx(cue);
const running = (): boolean => phase === "running" && current !== null;
const shownState = (): PlayState => current?.state() ?? waiting;

const select = createSelect();
const overlay = createOverlay(() => byInput("E", "Tap"));
const cards = createCardMaker();
const cardPanel = createCardPanel({
  showCards: keeping.showCards,
  up: keeping.cardsUp,
});
const screen = createScreen({
  cards,
  hud: createHud((skill) => current?.practise(skill)),
  moment: createMomentPanel((option) => current?.choose(option)),
  onCard: (card) => {
    buttons.offerCards(true);
    dealing.give(card);
  },
  overlay,
  select,
  sfx,
});

const looking = attachLooking(element("screen", "canvas"), running);

// What is looked at while the run stands still: films, things held up close, the backpack.
const aside = createAside({ cardPanel, deep: screen.deep, sfx });
// The run stands still for any of that, and for a card.
const still = (): boolean => aside.still() || cardPanel.isOpen();
const dealing = createDealing({
  bump: aside.pack.bump,
  cards,
  panel: cardPanel,
  sfx,
  up: keeping.cardsUp,
});
const earning = createEarning({ badges, sfx, still, titles: () => titles });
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
  note.textContent = noteFor(next, screen.flat());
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
  // A card just won comes up when nobody is in the middle of anything: a film, a coin in the air, a moment, or the family's farewell.
  dealing.frame(
    !aside.still() &&
      !earning.flying(time) &&
      (running()
        ? !pause.paused() && state.moment === null
        : phase !== "ending"),
    running(),
  );
  earning.frame(time);
  screen.draw({
    apart,
    still: still(),
    alpha: running()
      ? Math.min(1, ((time - tickedAt) * ticksPerSecond) / 1000)
      : 1,
    best: keeping.best(),
    card:
      phase === "ready"
        ? guide
        : phase === "over"
          ? resultOf(state, keeping.best(), newBest)
          : null,
    previous: current?.previous() ?? state,
    running: running(),
    stage: show.frame(time),
    state,
    time,
    turned: looking.frame(time, state.moving >= 0),
  });
};

followPause(pause, element("pause", "button"), note, () => noteFor(phase));
pause.subscribe((paused) => void (main.dataset.paused = String(paused)));

const loop = createRunLoop({
  frame(ticks) {
    const run = current;
    if (run === null) return false;
    if (still()) return true;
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
  newBest = keeping.finish(state.score);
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
    cards.clear();
    dealing.clear();
    aside.clear();
    buttons.offerCards(false);
    current = startPlay({
      hero: select.chosen(),
      onEarned: (id) => {
        play?.report(id);
        earning.earn(id);
      },
      onNews: hear,
      seed: ready?.seed ?? Math.floor(Math.random() * 0x1_0000_0000),
    });
    newBest = false;
    tickedAt = now();
    earning.clear();
    setPhase("running");
    sound.sfx("start");
    sound.music(true);
  });

function start(): void {
  if (cardPanel.isOpen()) return;
  if (phase === "ending") {
    cards.hurry();
    return ending.skip();
  }
  // A card won as the last run ended comes up before another begins.
  if (phase !== "running" && dealing.owed()) return;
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
  main,
  show.wrap(
    tapping(hands, () => now() - offeredSince >= restartDelayMs),
    true,
  ),
  now,
  looking.grabs,
);

async function connect(): Promise<void> {
  // The house and the family first: the page is not to say it is connected and then answer no key while it makes them.
  await new Promise((settle) => setTimeout(settle, 0));
  await screen.build();
  const joined = await joinPlatform(client, keeping.adopt);
  play = joined.play;
  if (play !== null) titles = await badges.learn();
  status.textContent = joined.line;
  buttons.start.disabled = false;
  setPhase(phase);
}

setPhase("ready");
buttons.start.disabled = true;
animate();
void connect();
