import { leads } from "../../rules/leads.ts";
import { milestones } from "../../rules/milestones.ts";
import {
  type Bits,
  createSealer,
  lettersOf,
  nonceBits,
  type Seal,
} from "./code.ts";
import { hashed } from "./cipher.ts";

// What a card's fine print says, sealed so that a picture whose numbers were painted over still says what was true: which card, whose hero, how
// the run stood, when, in which run, on what kind of device, and which copy it is.
//
// What it is for: spotting a card that was changed or made up, and telling two copies apart. It is not a lock: the page draws the seal, so
// whoever reads the page can learn to draw one, and nothing of worth may ever hang on it. And it is about nobody: no name, no place, no make
// of phone. (`run` is worked out from the run's seed, which is in the record the platform replays, so there a card can be checked against the
// run itself.)
export const devices = ["computer", "phone", "tablet"] as const;
export type Device = (typeof devices)[number];

export interface Entry {
  readonly card: string;
  readonly lead: number;
  readonly round: number;
  readonly score: number;
  readonly crystals: number;
  readonly eggs: number;
  readonly keys: number;
  readonly device: Device;
  // Minutes since 2026 began, UTC.
  readonly at: number;
  readonly run: number;
  readonly copy: number;
}

// (A seal is read by the order of these: a new one goes at the end, with a new edition.)
const edition = 1;
const sealer = createSealer(
  [
    ["edition", 4],
    ["card", 7],
    ["lead", 4],
    ["round", 3],
    ["device", 2],
    ["score", 17],
    ["crystals", 6],
    ["eggs", 5],
    ["keys", 5],
    ["at", 23],
    ["run", 25],
    ["copy", 10],
  ],
  // (Not a secret, and not to be taken for one: it only makes this game's seals its own.)
  "floe run card seal 1",
);
export const sealLong = sealer.long;
const order = milestones.map(({ id }) => id);

const began = Date.UTC(2026, 0, 1);
const minute = 60_000;
export const minuteOf = (time: number): number =>
  Math.max(0, Math.trunc((time - began) / minute));
export const timeSaid = (at: number): string =>
  new Date(began + at * minute).toISOString().slice(0, 16).replace("T", " ");
export const runMark = (seed: number): number =>
  hashed(
    [5, 6],
    [seed >>> 24, (seed >>> 16) & 255, (seed >>> 8) & 255, seed & 255],
  )[0] >>> 7;

export const sealOf = (entry: Entry, nonce: number): Seal =>
  sealer.seal(
    {
      ...entry,
      card: order.indexOf(entry.card),
      device: devices.indexOf(entry.device),
      edition,
    },
    nonce % 2 ** nonceBits,
  );

export function entryIn(bits: Bits | null): Entry | null {
  const said = sealer.open(bits);
  if (said?.("edition") !== edition) return null;
  const card = order[said("card")];
  const device = devices[said("device")];
  if (card === undefined || device === undefined) return null;
  if (leads[said("lead")] === undefined) return null;
  return {
    at: said("at"),
    card,
    copy: said("copy"),
    crystals: said("crystals"),
    device,
    eggs: said("eggs"),
    keys: said("keys"),
    lead: said("lead"),
    round: said("round"),
    run: said("run"),
    score: said("score"),
  };
}

export const finePrint = ({ at, copy, device, run }: Entry): string =>
  `REGISTERED ${timeSaid(at)} UTC · RUN ${lettersOf(run, 5)} · ${device.toUpperCase()} · COPY ${String(copy)}`;
