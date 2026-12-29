// How much the picture does, in steps the page moves between by how long frames take: sharper pixels, smoother edges, shadows, bloom,
// more coils of hair and more of the crowd at the top; at the bottom, enough to stay quick on a phone or in software. Never fewer than
// one pixel drawn for each pixel on the screen, so the picture is never blurred up from a smaller one.
export interface Quality {
  // Device pixels per CSS pixel, at most (never under 1).
  readonly pixels: number;
  // Samples a pixel for smooth edges (0 for none).
  readonly samples: number;
  // The key light's shadow map size, 0 for none.
  readonly shadows: number;
  readonly bloom: boolean;
  // How much hair, crowd and confetti to make, 0.2 to 1.
  readonly amount: number;
}

export const qualities: readonly Quality[] = [
  { amount: 0.25, bloom: false, pixels: 1, samples: 0, shadows: 0 },
  { amount: 0.5, bloom: true, pixels: 1.5, samples: 2, shadows: 1_024 },
  { amount: 0.8, bloom: true, pixels: 2, samples: 4, shadows: 1_024 },
  { amount: 1, bloom: true, pixels: 2, samples: 4, shadows: 2_048 },
];

// Where a machine starts: near the top for a desktop, a step down for a touch screen.
export const startingQuality = (touch: boolean): number => (touch ? 1 : 2);

// Frame times in, a step up or down out: two seconds of slow frames step down, ten seconds of quick ones step up, though never back to a
// step it had to come down from: every change makes the picture's surfaces ready again, which is a stop the player sees.
export interface Ladder {
  frame(milliseconds: number): number;
  readonly step: () => number;
}

export function createLadder(start: number): Ladder {
  let step = start;
  let most = qualities.length - 1;
  let slow = 0;
  let quick = 0;
  return {
    frame(milliseconds) {
      if (milliseconds > 26) {
        slow += milliseconds;
        quick = 0;
      } else if (milliseconds < 15) {
        quick += milliseconds;
        slow = Math.max(0, slow - milliseconds);
      }
      if (slow > 2_000 && step > 0) {
        step -= 1;
        most = step;
        slow = 0;
      } else if (quick > 10_000 && step < most) {
        step += 1;
        quick = 0;
      }
      return step;
    },
    step: () => step,
  };
}

export const qualityAt = (step: number): Quality =>
  qualities[Math.max(0, Math.min(qualities.length - 1, step))] ?? {
    amount: 0.25,
    bloom: false,
    pixels: 1,
    samples: 0,
    shadows: 0,
  };

// What a graphics context says it runs on.
interface Describes {
  getExtension(
    name: "WEBGL_debug_renderer_info",
  ): { readonly UNMASKED_RENDERER_WEBGL: number } | null;
  getParameter(name: number): unknown;
}

// Whether that is the processor (SwiftShader, llvmpipe, the basic render driver) and not a graphics card.
export function isSoftware(context: Describes): boolean {
  try {
    const info = context.getExtension("WEBGL_debug_renderer_info");
    const name =
      info === null
        ? ""
        : String(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
    return /swiftshader|llvmpipe|lavapipe|softpipe|software|basic render/i.test(
      name,
    );
  } catch {
    return false;
  }
}

// The same of this browser, asked on a canvas of its own: the page's screen can be drawn on in one way only, so it is not touched until
// the way is known.
export function drawnInSoftware(page: Document): boolean {
  const context = page.createElement("canvas").getContext("webgl2");
  if (context === null) return false;
  const software = isSoftware(context);
  context.getExtension("WEBGL_lose_context")?.loseContext();
  return software;
}
