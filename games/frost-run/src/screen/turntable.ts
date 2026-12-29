import { Group, Mesh, type Scene, Vector3 } from "three";

import { leads } from "../rules/leads.ts";
import { HeroView } from "./hero.ts";
import { Spring } from "./move/springs.ts";
import { createMatter } from "./things/shapes.ts";
import { slabShape } from "./land/shapes.ts";

// The hero select: the five heroes stand in a ring on the ice, each on a stone of its own, and the ring turns so that the one being looked at
// is at the front, on its lit stone, waving. The others look about, breathe and get up to their own habits.
const radius = 2.9;
const centre = new Vector3(0, 0, -1.4);
const nowhere = new Vector3();
const waiting = {
  airborne: false,
  ducking: false,
  eyesOn: null,
  facing: 0,
  grown: false,
  hovering: false,
  lost: false,
  place: nowhere,
  rolling: false,
  safe: false,
  select: false,
  shooting: false,
  stunned: false,
  velocity: nowhere,
  won: false,
} as const;

// Somebody on four legs is seen from the side a little, as they show best.
const turned = (hero: HeroView): number => (hero.character.quad ? 0.62 : 0.2);

interface Place {
  readonly hero: HeroView;
  readonly seat: Group;
  readonly angle: number;
  readonly at: Vector3;
}

export class Turntable {
  private readonly places: readonly Place[];
  private readonly step: Mesh;
  private readonly turning = new Spring(46, 10);
  private readonly heading = new Vector3();
  private readonly painter = new Vector3();
  private chosen = 0;
  private visible = true;

  constructor(private readonly scene: Scene) {
    const stone = slabShape(0.62, 4, 0.2);
    const ice = createMatter({ colour: "#a9dcff", glow: 0.2, rough: 0.3 });
    this.places = leads.map((lead, k) => {
      const hero = new HeroView(lead);
      const seat = new Group();
      const slab = new Mesh(stone, ice);
      slab.receiveShadow = true;
      slab.scale.y = 0.6;
      seat.add(slab);
      scene.add(seat, hero.root, hero.blob);
      return {
        angle: (k / leads.length) * Math.PI * 2,
        at: new Vector3(),
        hero,
        seat,
      };
    });
    // The lit stone at the front.
    this.step = new Mesh(
      slabShape(0.86, 9, 0.2),
      createMatter({ colour: "#5fe8c0", glow: 0.9, rough: 0.2 }),
    );
    this.step.scale.y = 0.35;
    this.step.position.set(centre.x, 0.05, centre.z + radius);
    scene.add(this.step);
  }

  get count(): number {
    return this.places.length;
  }

  choose(index: number): void {
    this.chosen = ((index % this.count) + this.count) % this.count;
  }

  // Where the chosen hero stands, in the scene.
  front(): Vector3 {
    return this.heading.set(centre.x, 0.12, centre.z + radius);
  }

  get shown(): boolean {
    return this.visible;
  }
  set shown(on: boolean) {
    this.visible = on;
    this.step.visible = on;
    for (const { hero, seat } of this.places) {
      seat.visible = hero.root.visible = hero.blob.visible = on;
    }
  }

  update(dt: number, eye: Vector3): void {
    if (!this.visible) return;
    // The ring turns the short way round to the chosen hero.
    const want = -(this.chosen / this.count) * Math.PI * 2;
    const gap = want - this.turning.value;
    const turn = this.turning.value + Math.atan2(Math.sin(gap), Math.cos(gap));
    this.turning.step(turn, dt);
    this.places.forEach(({ angle, at, hero, seat }, k) => {
      const a = angle + this.turning.value;
      const front = k === this.chosen;
      at.set(
        centre.x + Math.sin(a) * radius,
        0.12,
        centre.z + Math.cos(a) * radius,
      );
      seat.position.copy(at).setY(0.1);
      hero.update(dt, {
        ...waiting,
        eyesOn: front ? eye : null,
        facing: front ? turned(hero) : a * 0.35,
        place: at,
        select: front,
      });
      hero.blob.position.y = 0.14;
    });
  }

  // Sits one hero at the front by itself for its portrait, glad and looking at the painter; `rise` puts the ring back.
  sit(index: number): { readonly at: Vector3; readonly tall: number } {
    const was = this.chosen;
    this.choose(index);
    const at = this.front();
    this.places.forEach(({ hero, seat }, k) => {
      seat.visible = hero.root.visible = hero.blob.visible = k === this.chosen;
      if (k !== this.chosen) return;
      hero.land(turned(hero));
      for (let step = 0; step < 24; step += 1)
        hero.update(0.05, {
          ...waiting,
          eyesOn: this.painter.set(at.x + 0.8, at.y + 0.9, at.z + 3),
          facing: turned(hero),
          place: at,
          select: true,
        });
      seat.position.copy(at).setY(0.1);
    });
    const tall = (this.places[this.chosen]?.hero.lead.height ?? 1000) / 1000;
    this.chosen = was;
    return { at, tall };
  }
  rise(): void {
    this.shown = this.visible;
  }

  dispose(): void {
    for (const { hero, seat } of this.places) {
      hero.dispose();
      seat.removeFromParent();
    }
    this.scene.remove(this.step);
  }
}
