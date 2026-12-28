import { ShaderMaterial } from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

// Mends the picture before its glow is spread. The world is drawn in half-size numbers, and now and then a single point of it comes out as
// no number at all, or as one too great to write down: a sine a hair under minus one, raised to a power; a glint straight into the lens.
// Which points do is up to the graphics chip. On its own nobody would see it, but the glow blurs every point over the whole of a phone's
// screen, and anything mixed with no number is no number: all three colours of it, and the page shows through where the picture was; one, or
// too bright a one, and the screen is black for as long as the point is there. So each such point takes the colour of those beside it, and
// none is let shine brighter than the glow can bear.
export const brightest = 256;

export const mendShader = {
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    // Such a number has every bit of its exponent set. The bits are read as a whole number, since a graphics chip may take it that no number
    // is ever broken, and leave out any other question.
    bool broken(vec3 colour) {
      return any(equal(floatBitsToUint(colour) & 0x7f800000u, uvec3(0x7f800000u)));
    }
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      vec3 colour = texelFetch(tDiffuse, at, 0).rgb;
      if (broken(colour)) {
        ivec2 last = textureSize(tDiffuse, 0) - 1;
        vec3 sum = vec3(0.0);
        float count = 0.0;
        for (int k = 0; k < 9; k += 1) {
          vec3 beside = texelFetch(tDiffuse, clamp(at + 2 * ivec2(k % 3 - 1, k / 3 - 1), ivec2(0), last), 0).rgb;
          if (broken(beside)) continue;
          sum += clamp(beside, 0.0, ${brightest.toFixed(1)});
          count += 1.0;
        }
        colour = sum / max(count, 1.0);
      }
      gl_FragColor = vec4(clamp(colour, 0.0, ${brightest.toFixed(1)}), 1.0);
    }
  `,
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
} as const;

export const createMend = (): ShaderPass =>
  new ShaderPass(
    new ShaderMaterial({
      ...mendShader,
      depthTest: false,
      depthWrite: false,
      uniforms: { tDiffuse: { value: null } },
    }),
  );
