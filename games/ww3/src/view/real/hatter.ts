import type { Put } from "../body/kit.ts";
import type { Dress } from "../body/palette.ts";
import { eyewear } from "./eyewear.ts";
import { standing } from "./hats-grand.ts";
import { hardHat } from "./hats-hard.ts";
import { pulledOn } from "./hats.ts";
import type { HeadForm } from "./headform.ts";

// Whatever somebody wears on their head or before their eyes, made to fit them; false for what nobody here makes.
export const hatOf = (
  put: Put,
  form: HeadForm,
  gear: string,
  dress: Dress,
): boolean =>
  [pulledOn, standing, hardHat, eyewear].some((make) =>
    make(put, form, gear, dress),
  );
