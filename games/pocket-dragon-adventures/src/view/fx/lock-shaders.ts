// The lock's drawing: the sigil that stands facing the eye round what is locked on to, and the lightning that jumps to it and crawls over it.
const noise = /* glsl */ `
float lockBit(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float lockSoft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lockBit(i), lockBit(i + vec2(1.0, 0.0)), f.x), mix(lockBit(i + vec2(0.0, 1.0)), lockBit(i + vec2(1.0, 1.0)), f.x), f.y); }`;

export const sigilVertex = /* glsl */ `
uniform vec3 middle; uniform float size; uniform float charge; uniform float clock; uniform float snap;
varying vec2 vAt;
void main() {
  vAt = position.xy;
  vec4 centre = viewMatrix * vec4(middle, 1.0);
  float shake = (charge * charge * 0.02 + snap * 0.03) * size;
  centre.xy += position.xy * size * 1.7 + shake * vec2(sin(clock * 71.0), cos(clock * 83.0));
  gl_Position = projectionMatrix * centre;
}`;

export const sigilFragment = /* glsl */ `
uniform float charge; uniform float clock; uniform float shown; uniform float snap; uniform vec3 colour;
varying vec2 vAt;
${noise}
const float PI = 3.14159265;
void main() {
  float r = length(vAt) * 1.7;
  float a = atan(vAt.y, vAt.x);
  float turn = clock * (0.35 + 0.4 * charge) + charge * charge * 5.0;
  // Three claws, closing in.
  float reach = mix(1.18, 0.86, charge) + 0.05 * snap + 0.02 * sin(clock * 5.0) * (1.0 - charge);
  float third = mod(a + turn, PI * 2.0 / 3.0) - PI / 3.0;
  float along = abs(third) / (0.62 - 0.12 * charge);
  float hook = reach - 0.20 * along * along;
  float thick = 0.055 * (1.0 - along * 0.85) + 0.012 * charge;
  float claw = (1.0 - smoothstep(thick * 0.55, thick, abs(r - hook))) * step(along, 1.0);
  float spur = (1.0 - smoothstep(0.012, 0.03, abs(third) * r)) * smoothstep(hook - 0.02, hook, r) * (1.0 - smoothstep(hook + 0.10, hook + 0.24, r));
  // The ring between them: a boiling edge of plasma, filling round as the charge does.
  float boil = lockSoft(vec2(a * 5.0 + turn * 2.0, r * 6.0 - clock * 4.0)) * 0.6 + lockSoft(vec2(a * 13.0 - turn, r * 14.0 - clock * 9.0)) * 0.4;
  float edge = reach * 0.80 + (boil - 0.5) * (0.05 + 0.20 * charge);
  float ring = exp(-pow(abs((r - edge) / (0.018 + 0.05 * charge)), 2.0));
  float filled = smoothstep(-0.02, 0.02, charge - fract((a + PI * 0.5) / (PI * 2.0)));
  ring *= mix(0.16, 1.0, filled) * (0.30 + 1.0 * boil * boil);
  // Heat inside it, and tongues licking off its outside.
  float heat = charge * charge * 0.13 * smoothstep(edge, 0.0, r) * (0.5 + 0.8 * lockSoft(vAt * 7.0 + vec2(0.0, -clock * 3.0)));
  float tongue = charge * smoothstep(0.48, 0.9, lockSoft(vec2(a * 9.0, r * 3.5 - clock * 6.0))) * smoothstep(edge, edge + 0.04, r) * (1.0 - smoothstep(edge, edge + 0.42, r));
  float blaze = snap * snap * (exp(-r * 2.2) * 1.4 + exp(-pow(abs((r - 1.25 + snap * 0.7) / 0.05), 2.0)));
  float beat = 0.82 + 0.18 * sin(clock * (4.0 + 22.0 * charge));
  float power = (claw * (0.95 + 0.35 * charge) + spur * 0.8 + ring * (0.5 + 0.45 * charge) + tongue * 0.55) * beat + heat + blaze * 0.7;
  // Only aimed at, it is a hint; it burns once the charge is on it.
  power *= mix(0.62, 1.0, smoothstep(0.0, 0.2, charge));
  vec3 tint = mix(colour, vec3(1.0, 0.36, 0.07), clamp(tongue * 0.9 + heat * 3.0 + ring * 0.45, 0.0, 0.85));
  gl_FragColor = vec4(tint * power * shown, 1.0);
}`;

export const arcVertex = /* glsl */ `
attribute float kind;
uniform vec3 middle; uniform vec3 mouth; uniform float size; uniform float charge; uniform float clock; uniform float leaps;
varying float vSide; varying float vAlong; varying float vPower;
${noise}
vec3 jolt(float t, float seed, float wild) {
  float n = 0.0; vec3 off = vec3(0.0); float grain = 5.0; float much = 1.0;
  for (int k = 0; k < 3; k += 1) {
    off += much * (vec3(lockSoft(vec2(t * grain, seed)), lockSoft(vec2(t * grain, seed + 17.0)), lockSoft(vec2(t * grain, seed + 31.0))) - 0.5);
    grain *= 2.3; much *= 0.55;
  }
  return off * wild;
}
vec3 place(float t, float strike) {
  float seed = kind * 7.3 + strike * 3.7;
  if (kind < leaps) {
    // From its jaws to the thing, bowing out on the way.
    vec3 span = middle - mouth;
    float far = length(span);
    vec3 to = middle + size * 0.45 * vec3(lockBit(vec2(seed, 1.0)) - 0.5, lockBit(vec2(seed, 2.0)) - 0.5, lockBit(vec2(seed, 3.0)) - 0.5);
    float bow = sin(t * 3.14159);
    return mix(mouth, to, t) + jolt(t, seed, (0.35 + 0.10 * far) * bow) + vec3(0.0, bow * 0.10 * far * (lockBit(vec2(seed, 5.0)) - 0.2), 0.0);
  }
  // Over the thing itself, from one place on it to another.
  float a0 = lockBit(vec2(seed, 1.0)) * 6.283; float a1 = a0 + 0.8 + 1.7 * lockBit(vec2(seed, 2.0));
  float h0 = (lockBit(vec2(seed, 3.0)) - 0.5) * 1.5; float h1 = (lockBit(vec2(seed, 4.0)) - 0.5) * 1.5;
  float a = mix(a0, a1, t); float h = mix(h0, h1, t);
  float round_ = sqrt(max(0.05, 1.0 - h * h * 0.8));
  return middle + size * 0.92 * vec3(cos(a) * round_, h, sin(a) * round_) + jolt(t, seed, size * 0.35 * sin(t * 3.14159));
}
void main() {
  float beats = 9.0 + 9.0 * charge;
  float own = lockBit(vec2(kind, 9.0));
  float strike = floor(clock * beats + own * 5.0);
  float since = fract(clock * beats + own * 5.0);
  float t = position.x + 0.5;
  vec3 here = place(t, strike);
  vec3 next = place(min(1.0, t + 0.02), strike) - place(max(0.0, t - 0.02), strike);
  vec3 toEye = normalize(cameraPosition - here);
  vec3 across = normalize(cross(next, toEye) + vec3(1e-5));
  float wide = (kind < leaps ? 0.055 : 0.032) * (0.5 + charge) * (1.0 - 0.6 * since);
  here += across * (position.y * 2.0) * wide;
  vSide = position.y * 2.0; vAlong = t;
  vPower = step(lockBit(vec2(strike, kind + 40.0)), 0.25 + 0.75 * charge) * (1.0 - since * 0.75) * smoothstep(0.02, 0.25, charge);
  gl_Position = projectionMatrix * viewMatrix * vec4(here, 1.0);
}`;

export const arcFragment = /* glsl */ `
uniform vec3 colour;
varying float vSide; varying float vAlong; varying float vPower;
void main() {
  float core = exp(-vSide * vSide * 26.0);
  float halo = exp(-vSide * vSide * 4.0) * 0.32;
  vec3 tint = mix(vec3(0.45, 0.72, 1.0), colour, 0.45);
  gl_FragColor = vec4((vec3(1.0) * core * 1.6 + tint * halo * 1.8) * vPower * smoothstep(0.0, 0.05, vAlong), 1.0);
}`;
