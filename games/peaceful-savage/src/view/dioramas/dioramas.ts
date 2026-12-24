import type { RelicFind } from "../../script/finds.ts";
import { banneker } from "./banneker.ts";
import { jones } from "./jones.ts";
import type { Diorama } from "./kit.ts";
import { mccoy } from "./mccoy.ts";
import { morgan } from "./morgan.ts";
import { walker } from "./walker.ts";
import { woods } from "./woods.ts";

export type { Diorama } from "./kit.ts";

const builds: Readonly<Record<RelicFind, () => Diorama>> = {
  banneker,
  jones,
  mccoy,
  morgan,
  walker,
  woods,
};

export const buildDiorama = (relic: RelicFind): Diorama => builds[relic]();
