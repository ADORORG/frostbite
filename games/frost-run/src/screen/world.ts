import type { Vector3 } from "three";

import type { EffectName } from "../audio.ts";
import { levelAt } from "../rules/levels.ts";
import type { Effects } from "./fx.ts";
import { LandView } from "./land/land.ts";
import { kindLight, kinds, Lanterns } from "./land/lanterns.ts";
import { placeAt } from "./land/places.ts";
import { createSea, type Sea } from "./land/sea.ts";
import { createSky, type Sky } from "./land/sky.ts";
import { Whale } from "./land/whale.ts";
import type { Stage } from "./stage.ts";
import { Motes } from "./things/motes.ts";

// Everything round the hero that is not in the rules, and that answers to them: the sky and the sea, the ice and the penguins on it, the
// lanterns that fill as the treasure goes home to them, and the whale.
export class World {
  private readonly sky: Sky;
  private readonly sea: Sea;
  private readonly lands: readonly LandView[];
  private readonly lanterns: Lanterns;
  private readonly whale: Whale;
  private readonly motes: Motes;
  private round = 0;
  private waiting = -1;

  constructor(
    private readonly stage: Stage,
    private readonly fx: Effects,
    private readonly sfx: (name: EffectName) => void,
  ) {
    const { scene } = stage;
    this.sky = createSky(stage.quality().level > 1 ? 5 : 3);
    this.sea = createSea();
    scene.add(this.sky.mesh, this.sea.mesh);
    this.lands = [0, 1, 2].map((round) => {
      const land = new LandView(round);
      scene.add(land.group);
      return land;
    });
    this.lanterns = new Lanterns(scene);
    this.whale = new Whale((x, z, hard) => {
      this.splash(x, z, hard * 2.2);
      this.sfx("whale");
    });
    scene.add(this.whale.body);
    this.motes = new Motes(scene, (at, colour) =>
      this.fx.burst({
        at,
        colour,
        count: 1,
        glow: true,
        gravity: 1.5,
        life: 0.5,
        lift: 0.4,
        size: 0.07,
        speed: 0.4,
      }),
    );
  }

  private get land(): LandView | undefined {
    return this.lands[this.round];
  }

  show(round: number): void {
    this.round = round;
    this.lands.forEach((land, k) => (land.group.visible = k === round));
    const place = placeAt(round);
    this.stage.show(place);
    this.sky.show(place);
    this.sea.show(levelAt(round), place);
    const [x, z] = this.land?.shrine ?? [0, -13];
    this.lanterns.stand(x, z);
    this.waiting = -1;
  }

  all(on: boolean): void {
    for (const land of this.lands) land.group.visible = on;
  }

  ashore(x: number, z: number): boolean {
    return levelAt(this.round).land.some(
      ([lx, ly, r]) => Math.hypot(x - lx / 1000, z - ly / 1000) < r / 1000,
    );
  }

  splash(x: number, z: number, hard: number): void {
    this.sea.ring(x, z, Math.min(1.4, hard));
    const cloud = levelAt(this.round).drop === "plunge";
    if (cloud) return;
    this.fx.burst({
      at: this.stage.flash.position.clone().set(x, -0.45, z),
      colour: "#d9f2ff",
      count: Math.round(14 * hard) + 6,
      lift: 3 + hard * 2.2,
      size: 0.07 + 0.04 * hard,
      speed: 1.4 + hard,
    });
  }

  cheer(x: number, z: number, hard: number): void {
    this.land?.crowd.cheer(x, z, hard);
    if (hard >= 1) this.sfx("cheer");
  }
  wince(): void {
    this.land?.crowd.wince();
  }

  // The light of something taken, home to its lantern.
  send(kind: number, from: Vector3): void {
    const [x, z] = this.lanterns.at(kind);
    this.motes.send(
      from,
      [x, this.lanterns.height, z],
      kindLight[kinds[kind] ?? "crystal"],
    );
  }

  // Where the film between rounds looks: over the lanterns, out to sea.
  stageLeft(into: Vector3): Vector3 {
    const [x, z] = this.land?.shrine ?? [0, -13];
    return into.set(x, 0, z);
  }

  // The whale comes up, this many seconds from now.
  breach(after: number): void {
    this.waiting = after;
  }

  update(
    dt: number,
    eye: Vector3,
    hero: Vector3,
    shares: readonly number[],
    dancing: boolean,
  ): void {
    this.sky.follow(eye);
    const { land } = this;
    land?.update(dt, hero, dancing);
    land?.clearView(dt, eye, hero);
    this.lanterns.update(dt, shares);
    this.motes.update(dt);
    if (this.waiting > 0) {
      this.waiting -= dt;
      if (this.waiting <= 0) {
        const [x, z] = land?.shrine ?? [0, -13];
        this.whale.leap(x, z - 7, this.round % 2 === 0 ? 1 : -1);
      }
    }
    const water = levelAt(this.round).drop === "splash";
    this.whale.update(dt, this.round === 1 ? 24 : 21, water);
  }
}
