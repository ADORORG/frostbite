import { type PerspectiveCamera, Vector3 } from "three";

import { settle, smooth, Spring } from "./move/springs.ts";

// The camera: one rig on springs, which never snaps. While a round is played it runs close behind the hero, low enough to see the sky, looking
// a little ahead of where it goes; "up" is always up, so it never turns round. A new round opens with a sweep down out of the sky; between
// rounds there is a short film (the hero glad, then the whale); the hero select looks the hero in the face; the end of a run goes round it.
type Mode = "chase" | "film" | "finale" | "select";

// Where the hero select leaves its hero in sight: the middle of that room and how tall it is, as shares of the screen.
export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly height: number;
}

export interface CameraRig {
  readonly chase: () => void;
  // The film between rounds: the hero first, and then whatever is going on at `over`.
  readonly film: (over: Vector3) => void;
  readonly finale: () => void;
  // Says where on the screen the hero select's hero is to stand.
  readonly frame: (room: Frame) => void;
  // Starts the sweep down into a new round.
  readonly intro: () => void;
  readonly select: (front: Vector3) => void;
  readonly shake: (amount: number) => void;
  readonly update: (
    dt: number,
    focus: Vector3,
    velocity: Vector3,
    grown: number,
  ) => void;
}

// How tall a hero on the turntable is taken to be, and how far it may stand over the writing above and below its room.
const heroSpan = 1.35;
const overlap = 1.35;
// How long the film stays on the hero.
const firstShot = 1.7;

export function createCameraRig(
  camera: PerspectiveCamera,
  stillness: () => boolean,
): CameraRig {
  let mode: Mode = "select";
  let sweep = 1;
  let shaking = 0;
  let clock = 0;
  let since = 0;
  let orbit = 0;
  let room: Frame = { height: 1, x: 0.5, y: 0.5 };
  let shiftX = 0;
  let shiftY = 0;
  const wide = new Spring(40, 11);
  const front = new Vector3();
  const over = new Vector3();
  const look = new Vector3(0, 1, 0);
  const place = new Vector3(0, 5, 11);
  const wantPlace = new Vector3();
  const wantLook = new Vector3();
  const high = new Vector3();
  const lead = new Vector3();
  camera.position.copy(place);

  function chasePose(focus: Vector3, velocity: Vector3, grown: number): void {
    const back = (camera.aspect < 1 ? 1.12 : 1) * (1 + 0.42 * grown);
    lead.copy(velocity).multiplyScalar(0.24).clampLength(0, 1.7);
    wantPlace.set(
      focus.x + lead.x * 0.35,
      focus.y * 0.4 + 4.15 * back,
      focus.z + 6.3 * back + lead.z * 0.45,
    );
    wantLook.set(
      focus.x + lead.x,
      focus.y * 0.55 + 1.05 + 0.5 * grown,
      focus.z - 1.9 + lead.z,
    );
  }

  function selectPose(): void {
    // The card covers part of the screen, so the hero is framed in the room it leaves: the camera stands far enough back for the hero to
    // fit that room's height, and the lens is shifted (below) so the hero stands in its middle.
    const reach = 2 * Math.tan((camera.fov * Math.PI) / 360);
    const back = Math.max(
      camera.aspect < 1 ? 3.6 : 3,
      heroSpan / (reach * Math.max(0.05, room.height) * overlap),
    );
    wantPlace.set(
      front.x + Math.sin(clock * 0.25) * 0.35,
      front.y + 1.05,
      front.z + back,
    );
    wantLook.set(front.x, front.y + 0.64, front.z);
  }

  function filmPose(focus: Vector3): void {
    if (since < firstShot) {
      wantPlace.set(focus.x + 1.5 - since * 0.5, 1.15, focus.z + 3.3);
      wantLook.set(focus.x, focus.y + 0.75, focus.z);
      return;
    }
    const t = since - firstShot;
    wantPlace.set(
      focus.x * 0.6 + over.x * 0.4,
      2.1 + t * 0.35,
      Math.max(over.z + 8.5, focus.z * 0.3 + over.z * 0.7),
    );
    wantLook.set(over.x, 2.4 + t * 0.2, over.z - 5);
  }

  function pose(
    dt: number,
    focus: Vector3,
    velocity: Vector3,
    grown: number,
  ): number {
    if (mode === "select") {
      selectPose();
      return 2.6;
    }
    if (mode === "film") {
      filmPose(focus);
      return 3.6;
    }
    if (mode === "finale") {
      orbit += dt * 0.24;
      wantPlace.set(
        focus.x + Math.sin(orbit) * 4.3,
        focus.y + 1.7,
        focus.z + Math.cos(orbit) * 4.3,
      );
      wantLook.set(focus.x, focus.y + 0.95, focus.z);
      return 2;
    }
    chasePose(focus, velocity, grown);
    if (sweep >= 1) return 6.5;
    sweep = stillness() ? 1 : Math.min(1, sweep + dt / 1.9);
    const t = smooth(sweep);
    high.set(focus.x + 5 * (1 - t), 13, focus.z + 17);
    wantPlace.lerpVectors(high, wantPlace, t);
    return 4 + 5 * t;
  }

  return {
    chase() {
      mode = "chase";
    },
    film(at) {
      mode = "film";
      since = 0;
      over.copy(at);
    },
    finale() {
      mode = "finale";
      orbit = Math.atan2(place.x - look.x, place.z - look.z);
    },
    frame(next) {
      room = next;
    },
    intro() {
      mode = "chase";
      sweep = 0;
      place.set(5, 13, 19);
      look.set(0, 0, 0);
    },
    select(at) {
      mode = "select";
      front.copy(at);
    },
    shake(amount) {
      if (!stillness()) shaking = Math.min(1, shaking + amount);
    },
    update(dt, focus, velocity, grown) {
      clock += dt;
      since += dt;
      const rate = pose(dt, focus, velocity, grown);
      const still = stillness();
      place.lerp(wantPlace, still ? 1 : settle(rate, dt));
      look.lerp(wantLook, still ? 1 : settle(rate * 1.35, dt));
      camera.position.copy(place);
      // The faster it goes, the wider it sees.
      const quick = mode === "chase" ? Math.min(1, velocity.length() / 9) : 0;
      wide.step(still ? 0 : quick * 7, dt);
      const fov = (camera.aspect < 1 ? 62 : 50) + wide.value;
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      // The lens shift eases like the camera does, and is let go of once a run has the whole screen.
      const wantX = mode === "select" ? 0.5 - room.x : 0;
      const wantY = mode === "select" ? 0.5 - room.y : 0;
      const near = still ? 1 : settle(rate * 1.5, dt);
      shiftX += (wantX - shiftX) * near;
      shiftY += (wantY - shiftY) * near;
      const { aspect } = camera;
      if (Math.abs(shiftX) + Math.abs(shiftY) > 0.0005)
        camera.setViewOffset(aspect, 1, shiftX * aspect, shiftY, aspect, 1);
      else if (camera.view?.enabled === true) camera.clearViewOffset();
      if (shaking > 0.001) {
        const amount = shaking * shaking * 0.28;
        camera.position.x += Math.sin(clock * 61) * amount;
        camera.position.y += Math.sin(clock * 47 + 1.3) * amount;
        shaking *= Math.exp(-7 * dt);
      }
      camera.lookAt(look);
    },
  };
}
