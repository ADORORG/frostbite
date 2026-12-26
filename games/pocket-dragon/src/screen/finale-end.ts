import {
  between,
  defuSpot,
  fraction,
  giantSpot,
  hopShare,
  mix,
  rocketSpot,
  seconds,
  smooth,
  type Place,
} from "./finale.ts";

// The finale's second half (`finale.ts` has its first, and says how it is measured): the giant dragon, its fire, the rocket burning,
// and DeFu's getaway on her tiger dragon.
// The giant dragon: it grows out of the glow, faces the camera, turns to the rocket and breathes fire on it, turns to watch DeFu flee,
// and turns back to the camera once she has gone.
export interface Giant {
  readonly breath: number;
  readonly facing: number;
  readonly grown: number;
}
const toward = (place: Place): number =>
  Math.atan2(place.x - giantSpot.x, place.y - giantSpot.y);
export const fireFrom = 0.655;

export function giantAt(share: number): Giant | null {
  if (share < 0.53) return null;
  const turned = mix(0, toward(rocketSpot), smooth(between(share, 0.63, 0.66)));
  return {
    breath:
      between(share, fireFrom, fireFrom + 0.015) *
      (1 - between(share, 0.735, 0.75)),
    facing: mix(
      mix(turned, toward(defuSpot), smooth(between(share, 0.8, 0.84))),
      0,
      smooth(between(share, 0.93, 0.98)),
    ),
    grown: smooth(between(share, 0.53, 0.63)),
  };
}

// A blob of the giant's fire, `at` of `count` along the way from its mouth to the rocket, flickering and growing as it goes.
export function fireBlob(
  mouth: Place,
  at: number,
  count: number,
  share: number,
): Place & { readonly size: number } {
  const along = fraction(seconds(share) * 2.2 + at / count);
  const wobbling = Math.sin(seconds(share) * 23 + at * 1.7) * 0.25 * along;
  return {
    lift: mix(mouth.lift, 1.3, along) + wobbling,
    size: 0.25 + along * 0.55,
    x: mix(mouth.x, rocketSpot.x, along) + wobbling,
    y: mix(mouth.y, rocketSpot.y, along) - wobbling,
  };
}

// The rocket burning: how charred it is, how big its flames are, how far it has toppled over (west, away from the giant), and how
// much smoke rises from it; each from 0 to 1. The flames die down and the smoke clears before DeFu's getaway.
export interface Burn {
  readonly char: number;
  readonly fall: number;
  readonly flames: number;
  readonly smoke: number;
}

export const burnAt = (share: number): Burn => ({
  char: between(share, 0.67, 0.72),
  fall: smooth(between(share, 0.715, 0.765)),
  flames: between(share, 0.665, 0.69) * (1 - between(share, 0.8, 0.88)),
  smoke: between(share, 0.68, 0.74) * (1 - between(share, 0.79, 0.86)),
});

// DeFu's getaway: her tiger dragon swoops down from the sky beside her on her platform, she hops onto its back, and it flies off
// north into the sky with her. Their places' lifts are above the platform's top; `facing` is as a hatchling's.
export interface Getaway {
  readonly defu: (Place & { readonly riding: boolean }) | null;
  readonly tiger:
    (Place & { readonly facing: number; readonly flying: boolean }) | null;
}
// The tiger lands on the platform's front edge, beside her.
const perch: Place = { lift: 0, x: defuSpot.x + 1.3, y: defuSpot.y + 0.4 };
const sky: Place = { lift: 7, x: defuSpot.x + 8, y: defuSpot.y - 2 };
const gone: Place = { lift: 11, x: defuSpot.x - 3, y: defuSpot.y - 12 };
export const backLift = 0.55;
const along = (from: Place, to: Place, share: number): Place => ({
  lift: mix(from.lift, to.lift, share),
  x: mix(from.x, to.x, share),
  y: mix(from.y, to.y, share),
});
const facingFrom = (from: Place, to: Place): number =>
  Math.atan2(to.x - from.x, to.y - from.y);

export function getawayAt(share: number): Getaway {
  const standing = { ...defuSpot, riding: false };
  if (share < 0.75) return { defu: standing, tiger: null };
  if (share >= 0.975) return { defu: null, tiger: null };
  const leaving = between(share, 0.875, 0.975);
  const tiger =
    leaving > 0
      ? {
          ...along(perch, gone, leaving * leaving),
          facing: facingFrom(perch, gone),
          flying: true,
        }
      : {
          ...along(sky, perch, smooth(between(share, 0.75, 0.8))),
          facing: share < 0.8 ? facingFrom(sky, perch) : 0,
          flying: share < 0.8,
        };
  const hop = between(share, hopShare, 0.845);
  if (hop <= 0) return { defu: standing, tiger };
  const back = { ...tiger, lift: tiger.lift + backLift };
  const defuNow =
    hop < 1
      ? {
          ...along(defuSpot, back, smooth(hop)),
          lift: mix(0, backLift, hop) + Math.sin(hop * Math.PI) * 0.8,
        }
      : back;
  return { defu: { ...defuNow, riding: hop >= 1 }, tiger };
}

// Confetti over the hall once DeFu has gone, from 0 to 1, or null before.
export const confettiShare = (share: number | null): number | null =>
  share === null || share < 0.88 ? null : between(share, 0.88, 1);
