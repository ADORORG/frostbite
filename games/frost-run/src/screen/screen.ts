import { Vector3 } from "three";

import { perRound } from "../rules/constants.ts";
import { leads } from "../rules/leads.ts";
import { levelAt } from "../rules/levels.ts";
import type { RunState } from "../rules/types.ts";
import { createCameraRig, type CameraRig, type Frame } from "./camera.ts";
import { Effects } from "./fx.ts";
import { answersOf, throwSpark } from "./answers.ts";
import { fadeFlash, type Moment, showHappening } from "./happen.ts";
import { HazardsView } from "./hazards.ts";
import { HeroView } from "./hero.ts";
import { World } from "./world.ts";
import { footfalls, heroFrame, placeBetween, wasOf } from "./lead.ts";
import { settle } from "./move/springs.ts";
import { paintPortrait } from "./portrait.ts";
import { PropsView } from "./props.ts";
import { shaderTime, visionDepth, wake } from "./shaders.ts";
import { Snowfall } from "./snow.ts";
import { headingOfWay } from "./space.ts";
import type { Stage } from "./stage.ts";
import { Prints } from "./things/prints.ts";
import { Rubble } from "./things/rubble.ts";
import { Turntable } from "./turntable.ts";

// The whole screen: the stage, the place of the round, what is in it, the hero, the effects and the camera, all drawn from the rules'
// state. `show` is called every animation frame with the state now and the state a tick before, and how far between them the moment is.
export interface Shown {
  readonly before: RunState;
  readonly now: RunState;
  readonly share: number;
  // How plainly the treasure that is left should show itself, 0 to 1 (`ui/lost.ts` says).
  readonly bright?: number;
}

export class GameScreen {
  private readonly camera: CameraRig;
  private readonly world: World;
  private readonly props: PropsView;
  private readonly hazards: HazardsView;
  private readonly fx: Effects;
  private readonly snow: Snowfall;
  private readonly prints: Prints;
  private readonly rubble: Rubble;
  private readonly turntable: Turntable;
  private hero: HeroView | null = null;
  private shownRound = -1;
  private lastSeq = -1;
  private runs = 0;
  private shooting = 0;
  private slow = 1;
  private film = "";
  private readonly focus = new Vector3();
  private readonly velocity = new Vector3();
  private readonly place = new Vector3();
  private readonly point = new Vector3();

  constructor(
    private readonly stage: Stage,
    private readonly moment: Moment,
    stillness: () => boolean,
  ) {
    const { scene } = stage;
    this.camera = createCameraRig(stage.camera, stillness);
    this.fx = new Effects(scene);
    this.world = new World(stage, this.fx, moment.sfx);
    this.props = new PropsView(scene);
    this.prints = new Prints(scene);
    this.hazards = new HazardsView(scene, (x, z, heading, wide) => {
      if (this.world.ashore(x, z))
        this.prints.mark(x, z, heading, wide * 1.1, wide * 1.5, 0.3);
    });
    this.rubble = new Rubble(scene, (x, z) => this.world.splash(x, z, 0.4));
    this.snow = new Snowfall(scene, 1500);
    this.turntable = new Turntable(scene);
    stage.onQuality((quality) => this.snow.setCount(quality.snow));
    this.world.show(0);
  }

  // The hero select, looking at hero `index`.
  select(index: number): void {
    this.turntable.shown = true;
    this.turntable.choose(index);
    this.hero?.dispose();
    this.hero = null;
    this.clear();
    this.props.layOut(-1, [], [], []);
    this.shownRound = -1;
    this.world.show(0);
    this.camera.select(this.turntable.front());
  }

  private clear(): void {
    this.hazards.clear();
    this.prints.clear();
    this.rubble.clear();
  }

  // Where on the screen the hero select's hero is to stand: the room its card leaves.
  frame(room: Frame): void {
    this.camera.frame(room);
  }

  // A run begins: the turntable goes, and the chosen hero comes on at the start of the floe.
  begin(lead: number): void {
    const chosen = leads[lead] ?? leads[0];
    if (chosen === undefined) return;
    this.runs += 1;
    this.turntable.shown = false;
    this.hero?.dispose();
    this.hero = new HeroView(chosen);
    this.hero.land(Math.PI);
    this.stage.scene.add(this.hero.root, this.hero.blob);
    this.lastSeq = -1;
    this.shownRound = -1;
    this.film = "";
    this.camera.intro();
  }

  show(dt: number, shown: Shown | null): void {
    shaderTime.value += dt * this.slow;
    if (shown === null || this.hero === null) this.idle(dt);
    else this.play(dt, shown, this.hero);
    this.fx.update(dt * this.slow);
    fadeFlash(this.stage, dt);
    this.stage.render();
  }

  private idle(dt: number): void {
    this.slow = 1;
    visionDepth.value += (0 - visionDepth.value) * settle(4, dt);
    wake.value += (0.55 - wake.value) * settle(2, dt);
    this.turntable.update(dt, this.stage.camera.position);
    this.focus.copy(this.turntable.front());
    const eye = this.stage.camera.position;
    this.world.update(dt, eye, this.focus, [1, 1, 1], false);
    this.camera.update(dt, this.focus, this.velocity.set(0, 0, 0), 0);
    this.stage.aim(this.focus);
    this.snow.update(dt, this.focus, 1);
  }

  private play(dt: number, shown: Shown, hero: HeroView): void {
    const { now } = shown;
    if (now.round !== this.shownRound) {
      this.shownRound = now.round;
      this.world.show(now.round);
      this.clear();
      hero.land(Math.PI);
    }
    const { cages, crates, items, player: p, tick } = now;
    const laid = this.runs * 100_000 + now.phaseTick;
    this.props.layOut(laid, items, crates, cages);
    const sees = tick < p.visionUntil;
    visionDepth.value += ((sees ? 1 : 0) - visionDepth.value) * settle(5, dt);
    this.slow = 1 - 0.62 * visionDepth.value;
    const tally = now.tallies[now.round];
    const shares = [
      (tally?.crystal ?? 0) / perRound.crystal,
      (tally?.egg ?? 0) / perRound.egg,
      (tally?.key ?? 0) / perRound.key,
    ];
    const taken = shares.reduce((sum, share) => sum + share, 0) / 3;
    wake.value += (taken - wake.value) * settle(1.6, dt);

    this.happen(now, hero);
    this.shooting = Math.max(0, this.shooting - dt);
    this.move(dt, shown, hero);
    this.tread(dt, now, hero);

    const over = now.phase === "over";
    const bright = shown.bright ?? 0;
    const quick = dt * this.slow;
    this.props.update(quick, items, crates, cages, sees, bright);
    const hazardsBefore = shown.before.round === now.round ? shown.before : now;
    this.hazards.update(dt, this.slow, shown.share, now, hazardsBefore);

    this.shoot(now);
    this.focus.copy(this.place);
    const grown = tick < p.growUntil && !over ? 1 : 0;
    this.camera.update(dt, this.focus, this.velocity, grown);
    const eye = this.stage.camera.position;
    this.world.update(dt * this.slow, eye, this.focus, shares, over && now.won);
    this.stage.aim(this.focus);
    this.snow.update(dt, this.focus, this.slow);
  }

  // The camera's films: one between rounds, with the whale in it if the round was won clean, and one at the end.
  private shoot(now: RunState): void {
    const film = now.phase === "play" ? "" : `${now.phase}${String(now.round)}`;
    if (film === this.film) return;
    this.film = film;
    if (now.phase === "over") this.camera.finale();
    if (now.phase !== "interlude") return;
    this.camera.film(this.world.stageLeft(this.point));
    this.world.breach(now.tallies[now.round]?.cleared === true ? 1.75 : 2.2);
  }

  private happen(now: RunState, hero: HeroView): void {
    const { player } = now;
    const answer = answersOf(this.world, this.rubble, this.place);
    for (const happening of now.happenings) {
      if (happening.seq <= this.lastSeq) continue;
      this.lastSeq = happening.seq;
      showHappening(
        happening,
        player.z / 1000,
        this.fx,
        this.camera,
        this.stage,
        {
          ...this.moment,
          shot: () => {
            this.shooting = 0.32;
            throwSpark(this.fx, hero.spot("head", this.point));
          },
        },
        answer,
      );
    }
  }

  private move(dt: number, shown: Shown, hero: HeroView): void {
    const { jumped, was } = wasOf(shown);
    if (jumped) hero.land(headingOfWay(shown.now.player.facing));
    placeBetween(shown, was, this.place, this.velocity);
    hero.update(
      dt,
      heroFrame(shown.now, {
        eye: this.stage.camera.position,
        eyesOn: this.point,
        place: this.place,
        shooting: this.shooting > 0,
        velocity: this.velocity,
      }),
    );
  }

  // The marks and the dust it leaves, and the broken ice it runs through.
  private tread(dt: number, now: RunState, hero: HeroView): void {
    footfalls(hero, this.velocity, {
      ashore: (x, z) => this.world.ashore(x, z),
      fx: this.fx,
      prints: this.prints,
      sfx: this.moment.sfx,
      shake: (amount) => this.camera.shake(amount),
    });
    this.prints.update(dt);
    const knock = this.rubble.update(dt * this.slow, levelAt(now.round), {
      height: this.place.y,
      reach: (hero.lead.radius / 1000) * hero.grown,
      vx: this.velocity.x,
      vz: this.velocity.z,
      x: this.place.x,
      z: this.place.z,
    });
    if (knock > 0.25) this.moment.sfx("clink");
  }

  // A portrait of a hero on its stone, looking out of the picture with the night behind it: for its card, and its face for the speaking box.
  portrait(lead: number): HTMLCanvasElement | null {
    const { stage, turntable } = this;
    const was = turntable.shown;
    turntable.shown = true;
    const drawn = paintPortrait(stage, turntable, lead);
    turntable.shown = was;
    return drawn;
  }

  // Draws everything there is once, so that nothing hitches the first time it is seen.
  warm(): void {
    this.world.all(true);
    this.stage.warm();
    this.world.all(false);
    this.world.show(0);
  }

  // Where a point of the scene is on the picture, as shares of it, and whether it is in front of the camera at all.
  onPicture(
    x: number,
    y: number,
    z: number,
  ): { x: number; y: number; ahead: boolean } {
    const at = this.point.set(x, y, z).project(this.stage.camera);
    return { ahead: at.z < 1, x: at.x / 2 + 0.5, y: 0.5 - at.y / 2 };
  }

  // A picture of the hero for the share card: the scene as it is now, drawn once into the canvas and read back.
  snapshot(): string {
    this.stage.render();
    return this.stage.renderer.domElement.toDataURL("image/png");
  }
}
