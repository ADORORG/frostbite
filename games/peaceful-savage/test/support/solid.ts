import { blocked, type Point } from "../../src/rules/geometry.ts";
import { walls } from "../../src/rules/layout.ts";

// Whether something solid stands at a point of the plan.
export const collides = (at: Point): boolean => blocked(at, walls);
