import { courts } from "./town-map.ts";

// The metro's trains, as the station shows them and the player boards them: at every station a train pulls in, waits at the platform
// with its doors open, and pulls out again, every twelve seconds; a ride from one stop to the next takes seven, and the line runs
// round the six districts in order. The stairs down are in the Undercity.

export const trainRound = 12;
export const rideSeconds = 7;
export const undercity = 5;

// Seconds into the train's round at `time`.
export const trainAt = (time: number): number =>
  ((time % trainRound) + trainRound) % trainRound;

export const doorsOpen = (time: number): boolean => {
  const at = trainAt(time);
  return at >= 3.4 && at < 7.6;
};

export const nextStop = (court: number): number => (court + 1) % courts.length;

// How far along the tunnel a ride has gone at `u` of the way (0 to 1, in metres): away slowly, fast between, and slowing into the stop.
export const rideDistance = (u: number): number => {
  const f = Math.max(0, Math.min(1, u));
  return 140 * (f - Math.sin(2 * Math.PI * f) / (2 * Math.PI));
};
