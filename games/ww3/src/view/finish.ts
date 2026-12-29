// The last touch over every frame, kept light so the clay stays crisp and clear: a little gold in the light and the book's purple in the
// deepest shadows, colour a touch richer, and a soft vignette. No blur, no brush and no grain. A flash uniform lights the frame for a
// slam or a three-count (`flashColour`), and fades in the view; past 1 (fate's light) it whites the picture out.

export const finishShader = {
  fragmentShader: `
uniform sampler2D tDiffuse;
uniform float flash;
uniform vec3 flashColour;
varying vec2 vUv;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float l = luma(c);
  c += vec3(0.16, 0.11, 0.30) * (1.0 - smoothstep(0.0, 0.3, l)) * 0.16;
  c = mix(c, c * vec3(1.03, 1.0, 0.95), smoothstep(0.55, 1.0, l));
  c = mix(vec3(luma(c)), c, 1.08);
  vec2 centred = vUv - 0.5;
  c *= 1.0 - dot(centred, centred) * 0.4;
  c = mix(c, flashColour, clamp(flash, 0.0, 1.0) * 0.55 + clamp(flash - 1.0, 0.0, 1.0) * 0.45);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
  name: "WW3Finish",
  uniforms: {
    flash: { value: 0 },
    flashColour: { value: [1, 1, 1] },
    tDiffuse: { value: null },
  },
  vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
};

// Put before the glow: a point that came out as no number at all, or endlessly bright, would be spread by it over the whole picture and
// black it out, so each such point is put right first.
export const mendShader = {
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tDiffuse;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      bvec4 whole = equal(c, c);
      gl_FragColor = all(whole) ? vec4(clamp(c.rgb, 0.0, 60.0), 1.0) : vec4(0.0, 0.0, 0.0, 1.0);
    }`,
  uniforms: { tDiffuse: { value: null } },
  vertexShader:
    "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
};
