// @vitest-environment jsdom
import {
  AmbientLight,
  Color,
  DataUtils,
  DirectionalLight,
  FogExp2,
  Group,
  PerspectiveCamera,
  PointLight,
  Scene,
  type WebGLRenderer,
} from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildCharacter } from "../src/view/body/character.ts";
import { developed, filmed } from "../src/view/developing.ts";
import { filmAlone, sittings } from "../src/view/portrait.ts";
import { drawing, noDrawing } from "./support/pen.ts";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const half = (value: number): number => DataUtils.toHalfFloat(value);

describe("one of the family filmed alone, for a card", () => {
  it("develops the picture the right way up, in film's own curve, as solid as it was drawn", () => {
    expect(filmed(0, 0, 0).every((v) => v < 0.02)).toBe(true);
    const white = filmed(40, 40, 40);
    expect(white.every((v) => v > 0.95 && v <= 1)).toBe(true);
    const [red = 0, green = 0, blue = 0] = filmed(0.6, 0.1, 0.05);
    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(blue);
    // Two by two: only the lower left dot was drawn, and only half of it.
    const read = new Uint16Array(16);
    read.set([half(0.2), half(0.2), half(0.2), half(0.5)], 0);
    const into = new Uint8ClampedArray(16);
    developed(read, 2, into);
    expect([...into.slice(0, 8)].every((v) => v === 0)).toBe(true);
    expect(into[11]).toBe(128);
    expect(into[8]).toBeGreaterThan(120);
    expect([...into.slice(12)].every((v) => v === 0)).toBe(true);
  });

  const studio = () => {
    const scene = new Scene();
    scene.background = new Color("#123456");
    scene.fog = new FogExp2("#123456", 0.02);
    const key = new DirectionalLight("#ffffff", 1);
    const fill = new AmbientLight("#ffffff", 0.2);
    const house = new Group();
    const lamp = new PointLight("#ff0000", 3, 5);
    lamp.position.set(1, 2, 3);
    house.add(lamp);
    scene.add(key, key.target, fill, house);
    return { fill, house, key, lamp, scene };
  };
  const tone = { fade: { value: 0.2 }, value: 0.4 };
  const kai = buildCharacter("kai", { detail: 0, hairAmount: 0.1, tone });

  it("films them whole and in colour with nothing behind them, and leaves the world as it found it", () => {
    drawing();
    const { fill, house, key, lamp, scene } = studio();
    scene.add(kai.root);
    kai.root.visible = false;
    let filmedOnce = false;
    const renderer = {
      clear: () => undefined,
      getClearAlpha: () => 1,
      readRenderTargetPixels: () => undefined,
      render: (drawn: Scene, lens: PerspectiveCamera) => {
        filmedOnce = true;
        expect(drawn.background).toBeNull();
        expect(kai.root.visible).toBe(true);
        expect(tone).toEqual({ fade: { value: 1 }, value: 1 });
        // The lens sees them and the lights, and nothing of the house.
        expect(kai.root.children[0]?.layers.test(lens.layers)).toBe(true);
        expect(lamp.layers.test(lens.layers)).toBe(true);
        expect(house.layers.test(lens.layers)).toBe(false);
      },
      setClearAlpha: () => undefined,
      setRenderTarget: () => undefined,
    } as unknown as WebGLRenderer;
    const picture = filmAlone({ fill, key, renderer, scene }, kai, tone, 8);
    expect(filmedOnce).toBe(true);
    expect(picture?.width).toBe(8);
    expect(tone).toEqual({ fade: { value: 0.2 }, value: 0.4 });
    expect(kai.root.visible).toBe(false);
    expect(scene.background).toEqual(new Color("#123456"));
    expect(lamp.parent).toBe(house);
    expect(lamp.position.toArray()).toEqual([1, 2, 3]);
    expect(lamp.intensity).toBe(3);
    expect(Object.keys(sittings)).toHaveLength(4);
  });

  it("has no picture where the browser cannot draw one, or the graphics give way", () => {
    const { fill, key, scene } = studio();
    const renderer = {
      getClearAlpha: () => 1,
      setClearAlpha: () => undefined,
      setRenderTarget: () => undefined,
    } as unknown as WebGLRenderer;
    noDrawing();
    expect(filmAlone({ fill, key, renderer, scene }, kai, tone, 8)).toBeNull();
    drawing();
    expect(filmAlone({ fill, key, renderer, scene }, kai, tone, 8)).toBeNull();
    expect(tone.value).toBe(0.4);
  });
});
