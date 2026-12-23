import { keepsStill } from "../still.ts";
import { dragons } from "./dragons/catalog.ts";
import { loadDragon } from "./dragons/load.ts";
import { createLobby, type Lobby, type LobbyChoice } from "./lobby/lobby.ts";
import { type Burnt, loadBurnt } from "./opening/burnt.ts";
import {
  type CastModel,
  castFor,
  createOpening,
  type Opening,
  openingSeconds,
} from "./opening/opening.ts";
import {
  glade,
  leaveScene,
  type OpeningParts,
  playScene,
  smoky,
} from "./opening/play.ts";

// The two scenes played instead of the Depths: the opening (once) and the carousel (before a run, and whenever the player goes back to
// choose). Every dragon's model is read first, which takes a moment; until then neither is ready and the page waits or skips them.
export interface SceneAsk {
  // Seconds into the opening, while it plays.
  readonly opening?: number;
  // The carousel, with the choice at its front and seconds since the player chose (null before).
  readonly lobby?: {
    readonly choice: LobbyChoice;
    readonly chosen: number | null;
  };
  readonly running: boolean;
  readonly covered: boolean;
  readonly draw: boolean;
}

export interface Scenes {
  // Plays a scene if one is asked for; true if it did, or if nothing need be (so the Depths are not drawn this frame).
  show(ask: SceneAsk, dt: number, seconds: number): boolean;
  openingReady(): boolean;
  lobbyReady(): boolean;
  dispose(): void;
}

export function createScenes(
  parts: OpeningParts,
  detail: number,
  still = keepsStill(),
): Scenes {
  let opening: Opening | null = null;
  let lobby: Lobby | null = null;
  let played = false;
  let shown: "opening" | "lobby" | null = null;
  const leave = (): void => {
    if (shown === "lobby" && lobby !== null) leaveScene(parts, lobby.group);
    if (shown === "opening" && opening !== null) {
      leaveScene(parts, opening.group);
      parts.stage.scene.remove(opening.group);
      opening.dispose();
      opening = null;
    }
    shown = null;
  };
  void Promise.all([
    loadBurnt(),
    ...dragons.map(async (dragon) => ({
      dragon,
      model: await loadDragon(dragon.id),
    })),
  ]).then(([burnt, ...models]: [Burnt, ...CastModel[]]) => {
    const cast = new Set(castFor(detail).map((dragon) => dragon.id));
    if (!still) {
      opening = createOpening(
        models.filter((entry) => cast.has(entry.dragon.id)),
        burnt,
        detail,
      );
      opening.group.visible = false;
      parts.stage.scene.add(opening.group);
    }
    lobby = createLobby(models, burnt, detail);
    lobby.group.visible = false;
    parts.stage.scene.add(lobby.group);
  });
  return {
    dispose() {
      opening?.dispose();
      lobby?.dispose();
    },
    lobbyReady: () => lobby !== null,
    openingReady: () => opening !== null && !played,
    show(ask, dt, seconds) {
      const t = ask.opening;
      if (opening !== null && t !== undefined && t < openingSeconds) {
        if (shown === "lobby") leave();
        played = true;
        shown = "opening";
        parts.lamps.length = 0;
        const frame = opening.frame(
          t,
          dt,
          parts.stage.camera,
          parts.glows,
          parts.fire,
          parts.dust,
          parts.lamps,
        );
        playScene(parts, opening, frame, smoky, dt, seconds, ask.draw);
        return true;
      }
      if (shown === "opening" && (played || ask.running)) leave();
      if (lobby !== null && ask.lobby !== undefined && !ask.running) {
        shown = "lobby";
        parts.lamps.length = 0;
        const frame = lobby.frame(
          seconds,
          dt,
          parts.stage.camera,
          ask.lobby.choice,
          ask.lobby.chosen,
          parts.glows,
          parts.lamps,
        );
        playScene(parts, lobby, frame, glade, dt, seconds, ask.draw);
        return true;
      }
      if (shown !== null) leave();
      return ask.covered && parts.stage.software;
    },
  };
}
