// A stance: everything about how the dragon holds itself on one frame, as plain numbers, so the gait, the action of the moment and the
// idle it plays can each say what they want and be blended by weight before any bone is turned. Angles are radians, lengths metres on
// the grown dragon. Each paw says where it goes, measured from where it stands at rest: on the ground (`free` 0, for walking and
// standing) or hanging from its shoulder or hip and moving with the body (`free` 1, for paws lifted off the ground: reaching, waving,
// tucked in a roll or a hop).
export interface Paw {
  x: number;
  y: number;
  z: number;
  free: number;
  // How far the paw tips toes-down, as it does when lifted.
  pitch: number;
}

export const stanceKeys = [
  // The whole body: rearing up about the hips (sitting, standing on hind legs), sinking toward the ground, leaning into a turn, swaying
  // sideways, and (for rolls and spins) turning over about its middle and about the vertical.
  "rear",
  "sink",
  "lean",
  "shift",
  "flip",
  "spin",
  // Lifted off the ground (a hop, the beam-in's float).
  "lift",
  // The back arching (+) or hunching (-), and the chest turning against the hips; and its breath (-1 out, 1 in), swelling the ribs.
  "arch",
  "twist",
  "breath",
  // The neck and head: up (+) and down, the head's turn (left +) and tilt.
  "neck",
  "head",
  "headYaw",
  "headRoll",
  // The jaw (0 shut, 1 wide), the lids (0 as modelled, half shut; 1 shut; -1 wide open) and the ears (-1 pinned back, 1 pricked).
  "jaw",
  "lids",
  "ears",
  // The tail lifted, swung to the side, and curled toward its tip.
  "tailLift",
  "tailSwing",
  "tailCurl",
  // The wings opened (0 folded, 1 spread) and their beat.
  "wings",
  "flap",
] as const;
export type StanceKey = (typeof stanceKeys)[number];

export type Stance = Record<StanceKey, number> & { paws: [Paw, Paw, Paw, Paw] };

// The paws, in order: front left, front right, hind left, hind right.
export const pawFL = 0;
export const pawFR = 1;
export const pawHL = 2;
export const pawHR = 3;

const restPaw = (): Paw => ({ free: 0, pitch: 0, x: 0, y: 0, z: 0 });

export function neutral(): Stance {
  return {
    arch: 0,
    breath: 0,
    ears: 0,
    flap: 0,
    flip: 0,
    head: 0,
    headRoll: 0,
    headYaw: 0,
    jaw: 0,
    lean: 0,
    lids: 0,
    lift: 0,
    neck: 0,
    paws: [restPaw(), restPaw(), restPaw(), restPaw()],
    rear: 0,
    shift: 0,
    sink: 0,
    spin: 0,
    tailCurl: 0,
    tailLift: 0,
    tailSwing: 0,
    twist: 0,
    wings: 0,
  };
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// Moves `into` toward `toward` by weight `w` (0 keeps `into`, 1 takes `toward`), key by key and paw by paw.
export function blendInto(into: Stance, toward: Stance, w: number): void {
  if (w <= 0) return;
  const t = Math.min(1, w);
  for (const key of stanceKeys) into[key] = lerp(into[key], toward[key], t);
  into.paws.forEach((paw, i) => {
    const other = toward.paws[i];
    if (other === undefined) return;
    paw.x = lerp(paw.x, other.x, t);
    paw.y = lerp(paw.y, other.y, t);
    paw.z = lerp(paw.z, other.z, t);
    paw.free = lerp(paw.free, other.free, t);
    paw.pitch = lerp(paw.pitch, other.pitch, t);
  });
}

// Smooth step, and how strongly something eased in over `rise` and out over `fall` shows at time t (0 to 1).
export const ease = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
export const envelope = (t: number, rise = 0.2, fall = 0.2): number =>
  Math.max(0, Math.min(1, t / rise, (1 - t) / fall));
