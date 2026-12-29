import {
  AdditiveBlending,
  type BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  PlaneGeometry,
  type Scene,
  SRGBColorSpace,
} from "three";

import { cageRing } from "../rules/levels.ts";
import type { Breakable, Item, ItemKind } from "../rules/types.ts";
import { beamCode, kindLight } from "./land/lanterns.ts";
import { setScene } from "./space.ts";
import {
  blockShape,
  createMatter,
  crystalShape,
  eggShape,
  keyShape,
  nestShape,
  spikeShape,
} from "./things/shapes.ts";

// The treasure of a round and what it waits in: crystals that turn and light the snow under them, eggs that rock in their nests, keys that
// hang in the air (the ghost keys of the Crown only half there until frost vision shows them), and the blocks and cages of ice that must
// break first. When only a few are left, or the player is lost, a beam stands on each.
interface ItemView {
  readonly item: Item;
  readonly root: Group;
  readonly body: Mesh;
  readonly pool: Mesh<PlaneGeometry, MeshBasicMaterial>;
  readonly beam: Mesh<CylinderGeometry, MeshBasicMaterial>;
  readonly own: MeshStandardMaterial | null;
  popped: number;
}

function glowPicture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext("2d");
  if (pen !== null) {
    const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, "rgba(255,255,255,0.95)");
    light.addColorStop(0.3, "rgba(255,255,255,0.42)");
    light.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = light;
    pen.fillRect(0, 0, 64, 64);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

const matter: Readonly<Record<ItemKind, Parameters<typeof createMatter>[0]>> = {
  crystal: { colour: "#00c878", edge: "#7dffd0", glow: 0.7, rough: 0.12 },
  egg: {
    colour: "#cfa9ff",
    edge: "#f0ddff",
    glow: 0.2,
    grain: "speckle",
    rough: 0.45,
  },
  key: { colour: "#1f8dff", edge: "#9fe0ff", glow: 0.6, rough: 0.2 },
};

export class PropsView {
  readonly group = new Group();
  private readonly items = new Map<number, ItemView>();
  private crates: Group[] = [];
  private cages: Group[] = [];
  private readonly shapes: Readonly<Record<ItemKind, BufferGeometry>>;
  private readonly solid: Readonly<Record<ItemKind, MeshStandardMaterial>>;
  private readonly glow = glowPicture();
  private readonly flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly shaft = new CylinderGeometry(
    0.2,
    0.2,
    9,
    12,
    1,
    true,
  ).translate(0, 4.5, 0);
  private readonly nest = nestShape();
  private readonly straw = createMatter({ colour: "#dcebff", rough: 0.9 });
  private readonly block = blockShape();
  private readonly spikes = [spikeShape(1), spikeShape(2), spikeShape(3)];
  private readonly clear = createMatter({
    clear: 0.36,
    colour: "#7fd0ff",
    glow: 0.1,
    rough: 0.08,
  });
  private readonly frost = createMatter({
    colour: "#7cc4f5",
    glow: 0.22,
    rough: 0.18,
  });
  private time = 0;
  private laidFor = -1;

  constructor(scene: Scene) {
    scene.add(this.group);
    this.shapes = { crystal: crystalShape(), egg: eggShape(), key: keyShape() };
    this.solid = {
      crystal: createMatter(matter.crystal),
      egg: createMatter(matter.egg),
      key: createMatter(matter.key),
    };
  }

  // Sets out a round's things once, when its first state is shown.
  layOut(
    stamp: number,
    items: readonly Item[],
    crates: readonly Breakable[],
    cages: readonly Breakable[],
  ): void {
    if (stamp === this.laidFor) return;
    this.laidFor = stamp;
    for (const view of this.items.values()) {
      view.pool.material.dispose();
      view.beam.material.dispose();
      view.own?.dispose();
    }
    this.group.clear();
    this.items.clear();
    this.crates = crates.map((crate, k) => {
      const root = new Group();
      const block = new Mesh(this.block, this.clear);
      block.castShadow = true;
      block.renderOrder = 2;
      root.add(block);
      root.rotation.y = k * 0.9;
      return this.stand(root, crate);
    });
    this.cages = cages.map((cage) => {
      const root = new Group();
      cageRing.forEach(([x, y], k) => {
        const spike = new Mesh(this.spikes[k % 3], this.frost);
        spike.position.set(x / 1000, -0.05, y / 1000);
        spike.rotation.y = k * 2.3;
        spike.castShadow = true;
        root.add(spike);
      });
      return this.stand(root, cage);
    });
    for (const item of items) this.items.set(item.id, this.make(item));
  }

  private stand(root: Group, { x, y }: Breakable): Group {
    setScene(root.position, x, y, 0);
    this.group.add(root);
    return root;
  }

  private light(kind: ItemKind, opacity: number): MeshBasicMaterial {
    return new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: kindLight[kind],
      depthWrite: false,
      opacity,
      side: DoubleSide,
      transparent: true,
    });
  }

  private make(item: Item): ItemView {
    const root = new Group();
    setScene(root.position, item.x, item.y, 0);
    const own = item.ghost
      ? createMatter({ ...matter[item.kind], clear: 0.99 })
      : null;
    const body = new Mesh(this.shapes[item.kind], own ?? this.solid[item.kind]);
    body.castShadow = !item.ghost;
    const pool = new Mesh(this.flat, this.light(item.kind, 0.5));
    pool.material.map = this.glow;
    pool.position.y = 0.03;
    const beam = new Mesh(this.shaft, this.light(item.kind, 0));
    beamCode(beam.material);
    beam.visible = false;
    root.add(body, pool, beam);
    if (item.kind === "egg" && item.crate < 0) {
      const nest = new Mesh(this.nest, this.straw);
      nest.receiveShadow = true;
      root.add(nest);
    }
    this.group.add(root);
    return { beam, body, item, own, pool, popped: -1, root };
  }

  // `bright`: 0 to 1, how plainly whatever is left should show itself.
  update(
    dt: number,
    items: readonly Item[],
    crates: readonly Breakable[],
    cages: readonly Breakable[],
    sees: boolean,
    bright: number,
  ): void {
    this.time += dt;
    crates.forEach(({ brokenAt }, k) => {
      const view = this.crates[k];
      if (view !== undefined) view.visible = brokenAt < 0;
    });
    cages.forEach(({ brokenAt }, k) => {
      const view = this.cages[k];
      if (view !== undefined) view.visible = brokenAt < 0;
    });
    for (const item of items) {
      const view = this.items.get(item.id);
      if (view === undefined) continue;
      if (item.takenAt >= 0) this.pop(view, dt);
      else this.wait(view, item, sees, bright);
    }
  }

  private wait(
    view: ItemView,
    item: Item,
    sees: boolean,
    bright: number,
  ): void {
    const { beam, body, own, pool } = view;
    const beat = this.time + item.id * 1.7;
    if (item.kind === "egg") {
      // Something in there is nearly ready.
      const rock = Math.max(0, Math.sin(beat * 0.9)) ** 8;
      body.position.y = item.crate >= 0 ? 0.2 : 0.07;
      body.rotation.set(0, item.id, Math.sin(beat * 24) * 0.1 * rock);
    } else {
      const size = item.kind === "key" ? 1.35 : 1.25;
      body.scale.setScalar(size);
      body.position.y = item.z / 1000 + 0.12 + Math.sin(beat * 2.1) * 0.08;
      body.rotation.set(0, beat * (item.kind === "key" ? 1.2 : 1.5), 0.08);
    }
    const shown = !item.ghost || sees;
    if (own !== null)
      own.opacity = shown ? 0.95 : 0.1 + 0.07 * Math.sin(beat * 3);
    const high = item.kind === "egg" ? 0 : item.z / 1000;
    pool.scale.setScalar(1.9 + high * 0.5);
    pool.material.opacity = shown
      ? (0.42 + 0.1 * Math.sin(beat * 2.6)) / (1 + high * 0.5)
      : 0.08;
    beam.material.opacity +=
      ((shown ? bright : bright * 0.5) * 0.3 - beam.material.opacity) * 0.08;
    beam.visible = beam.material.opacity > 0.01;
  }

  private pop(view: ItemView, dt: number): void {
    if (!view.root.visible) return;
    view.popped = Math.max(0, view.popped) + dt;
    const share = view.popped / 0.22;
    view.beam.visible = false;
    view.body.scale.setScalar(
      Math.max(0.01, share < 0.35 ? 1.3 + share * 1.8 : 1.93 * (1 - share)),
    );
    view.body.position.y += dt * 2.4;
    view.pool.material.opacity *= Math.exp(-12 * dt);
    // The nest an egg lay in stays.
    if (share < 1) return;
    view.body.visible = view.pool.visible = false;
    if (view.item.kind !== "egg") view.root.visible = false;
  }
}
