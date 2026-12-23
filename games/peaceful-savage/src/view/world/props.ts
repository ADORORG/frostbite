import { print } from "../book/print.ts";
import { bluebell, poppy } from "./flowers.ts";
import { homely } from "./props-home.ts";
import {
  type Builder,
  cupboard,
  leafy,
  type Making,
  patch,
  type Prop,
  screen,
  spout,
} from "./props-make.ts";
import { playful } from "./props-play.ts";
import { restful } from "./props-rest.ts";
import { block } from "./shapes.ts";

const builders: Readonly<Record<string, Builder>> = {
  ...homely,
  ...playful,
  ...restful,
  bluebells: patch(bluebell, "#5b7fe8", 26, 1.25),
  fridge: cupboard("#d9d2c6", "lacquer", "#dff2f7"),
  hallplant: leafy("#24506a", 26, 0.62, 0.05, "#3f8a4a"),
  ice: spout("#c9d6de", "metal"),
  juice: spout("#e2902a", "lacquer"),
  plant: leafy("#7a2c4a", 22, 0.6, 0.042, "#3d8a56"),
  poppies: patch(poppy, "#d8371f", 16, 1.1),
  tap: spout("#b9c4cc", "metal"),
  wardrobe: cupboard("#7a4a2e", "wood", "#2a1a12"),
  // Daddy's board, with what he has been working out on it.
  whiteboard: (making) => {
    const [w, h, d] = making.size;
    const board = print(
      w * 0.9,
      h * 0.86,
      {
        words:
          "What is heavy gets lighter as soon as four hands are holding it.",
      },
      "#eef1ee",
    );
    board.position.set(0, h / 2, d / 2 + 0.012);
    return { parts: [...screen("#c9c9d2")(making).parts, board] };
  },
  window: screen("#8a5230"),
};

export function propFor(id: string, making: Making): Prop {
  const builder = builders[id];
  if (builder !== undefined) return builder(making);
  const [w, h, d] = making.size;
  return { parts: [block(making.body, [w, h, d], [0, h / 2, 0])] };
}
