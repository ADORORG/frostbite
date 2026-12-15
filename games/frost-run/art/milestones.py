"""Draws the 23 milestone pictures for the staff page, as plain SVG in the platform's strict subset.

Run it from the game's folder: `python3 art/milestones.py`. It writes `milestones/<id>.svg`, one for each milestone in
`src/rules/milestones.ts`. Every picture is shapes and gradients only: no text, no `use`, no styles, hex colours, one root with
`xmlns` and a `viewBox` (docs/product/milestone-drawings.md). `test/milestone-art.unit.test.ts` checks each one with the platform's own
sanitizer. Orange is the crystal's moment in the game, so no picture uses it.

The pictures are made from the modules in `art/milestone_art/`: the shapes and palette, the small figures, the badge, and the drawings in four
groups.
"""

import os

from milestone_art import heroes, moves, rounds, smashes

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "milestones")


def drawings():
    return {**rounds.drawings(), **moves.drawings(), **smashes.drawings(), **heroes.drawings()}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, svg in drawings().items():
        with open(os.path.join(OUT, f"{name}.svg"), "w", encoding="ascii") as out:
            out.write(svg + "\n")


if __name__ == "__main__":
    main()
