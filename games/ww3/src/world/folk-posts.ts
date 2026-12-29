import { type Place, places } from "./pastimes.ts";
import { pick } from "./pick.ts";
import { aroundCourt, court, courts, frontAngle, frontOf } from "./town-map.ts";

const post = (
  kind: Place["kind"],
  x: number,
  z: number,
  yaw: number,
): Place => ({
  high: 0,
  kind,
  lasts: [50, 90],
  need: "company",
  x,
  yaw,
  z,
});
// Where the four with a place of their own keep it: Nova by her stall on the plaza, Cedric before the arcade, Augusta before the café and
// Dex at the Hover Park's bowl.
export function posts(): readonly (Place | null)[] {
  const beside = (store: number, turn: number): Place => {
    const front = frontOf("store", store);
    const angle = frontAngle(front);
    const [x, z] = aroundCourt(
      store === 0 ? 0 : 1,
      angle + turn,
      court.door - 0.6,
    );
    return post("view", x, z, Math.atan2(-Math.cos(angle), -Math.sin(angle)));
  };
  const stall = places.find((one) => one.kind === "sell") ?? null;
  const bowl = frontAngle(frontOf("park", 2));
  const [bx, bz] = aroundCourt(2, bowl + 0.35, court.face - 2);
  return [
    stall,
    beside(1, 0.2),
    beside(0, -0.22),
    post(
      "watch",
      bx,
      bz,
      Math.atan2(pick(courts, 2).x - bx, pick(courts, 2).z - bz),
    ),
  ];
}
