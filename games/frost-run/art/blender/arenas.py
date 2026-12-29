"""The three rounds' scenery. The numbers that matter to play (where the land, rocks, islets and
pillars are) mirror src/rules/levels.ts: rules millimetres (x east, y south) become Blender metres
(x, -y). Everything else is dressing: water, floating chunks, distant bergs and peaks, an aurora.
"""
import math

import bpy  # noqa: F401
import bmesh

import lib_export
import lib_mesh
import lib_scene
from arena_aurora import AURORA, curtain
from arena_shapes import CLIFF, DEEP, SNOW, at, berg, chunks, cracks, floe, h, mix, rock, water


# ---- mirror of src/rules/levels.ts (millimetres) ----
FLOE_ROCKS = [(2936, -9035, 1050), (8643, -4404, 800), (8940, 2905, 1200), (4530, 8520, 900),
              (-2763, 9037, 1100), (-8643, 4404, 850), (-8888, -3060, 1150), (-4358, -8554, 950)]
SOUND_LAND = [(0, 0, 5600), (7053, -9708, 2300), (11413, 3708, 2000), (0, 12000, 2400), (-11413, 3708, 2100), (-7053, -9708, 2200)]
CROWN_PILLARS = [(3253, -3253, 700), (3253, 3253, 700), (-3253, 3253, 700), (-3253, -3253, 700)]


def floe_round():
    scene = lib_scene.use_scene("Floe")
    ice = lib_mesh.material("arena_ice", "#FFFFFF", rough=0.4, vcol=True)
    stone = lib_mesh.material("arena_rock", "#FFFFFF", rough=0.85, vcol=True)
    sea = lib_mesh.material("arena_water", "#0B1C25", rough=0.08)
    dark = lib_mesh.material("arena_crack", "#5B8FB0", rough=0.6)
    main = lib_mesh.join([floe("Floe", 0, 0, 9.65, seed=1.0, mat=ice), cracks("floe_cracks", 0, 0, 8.6, 1.0, 9, dark)], "Floe")
    rocks = [rock(*at(x, y), r / 1000.0, i + 1, stone) for i, (x, y, r) in enumerate(FLOE_ROCKS)]
    rock_obj = lib_mesh.join(rocks, "Rocks")
    avoid = [(0, 0, 10.2)]
    floating = chunks(9, 12.5, 19.0, 4, ice, avoid)
    bergs = lib_mesh.join([berg(math.cos(a) * d, math.sin(a) * d, s, i + 20, ice) for i, (a, d, s) in
                      enumerate(((1.9, 34, 3.4), (2.6, 40, 4.5), (0.9, 38, 3.8), (3.8, 33, 3.0), (5.2, 41, 4.2), (4.4, 36, 2.6)))], "Bergs")
    sea_obj = water(mat=sea)
    return scene, [main, rock_obj, bergs, sea_obj, *floating]


def sound_round():
    scene = lib_scene.use_scene("Sound")
    ice = lib_mesh.material("arena_ice", "#FFFFFF", rough=0.4, vcol=True)
    sea = lib_mesh.material("arena_water", "#0B1C25", rough=0.08)
    objs = []
    for i, (x, y, r) in enumerate(SOUND_LAND):
        bx, by = at(x, y)
        name = "Floe" if i == 0 else f"Islet.{i}"
        objs.append(floe(name, bx, by, r / 1000.0 + (0.6 if i == 0 else 0.55), seed=10.0 + i, wobble=0.45 if i == 0 else 0.3,
                         rings=7 if i == 0 else 4, segs=48 if i == 0 else 28, mat=ice))
    avoid = [(at(x, y)[0], at(x, y)[1], r / 1000.0 + 1.0) for x, y, r in SOUND_LAND]
    objs += chunks(10, 16.0, 22.0, 9, ice, avoid)
    objs.append(lib_mesh.join([berg(math.cos(a) * d, math.sin(a) * d, s, i + 40, ice) for i, (a, d, s) in
                          enumerate(((1.6, 36, 4.0), (2.4, 42, 5.0), (0.7, 40, 3.6), (3.6, 37, 3.2), (5.0, 44, 4.6)))], "Bergs"))
    objs.append(water(size=160, mat=sea))
    return scene, objs


def crown_round():
    scene = lib_scene.use_scene("Crown")
    ice = lib_mesh.material("arena_ice", "#FFFFFF", rough=0.4, vcol=True)
    stone = lib_mesh.material("arena_rock", "#FFFFFF", rough=0.85, vcol=True)
    sky = lib_mesh.material("arena_aurora", "#FFFFFF", rough=0.5, emit="#7FFFE0", strength=1.5, alpha=0.6, vcol=True)
    cloud = lib_mesh.material("arena_cloud", "#FFFFFF", rough=0.9, vcol=True)
    dark = lib_mesh.material("arena_crack", "#5B8FB0", rough=0.6)
    plateau = lib_mesh.join([floe("Plateau", 0, 0, 10.25, seed=30.0, depth=9.0, wobble=0.5, rings=9, segs=60, mat=ice),
                        cracks("crown_cracks", 0, 0, 9.0, 30.0, 12, dark)], "Plateau")
    pillars = []
    for i, (x, y, r) in enumerate(CROWN_PILLARS):
        bx, by = at(x, y)
        height = 3.2 + 1.2 * h(i + 5, 7)
        bm = lib_mesh.tube([(bx, by, -0.1), (bx, by, height * 0.55), (bx, by, height)], [r / 1000.0 * 1.05, r / 1000.0 * 0.8, r / 1000.0 * 0.45], sides=6)
        tip = lib_mesh.cone(r / 1000.0 * 0.45, 0.0, 0.9, segments=6)
        lib_mesh.transform(tip, loc=(bx, by, height + 0.45))
        p = lib_mesh.mesh_object(f"pillar_{i}", lib_mesh.merge(bm, tip), ice)
        lib_mesh.paint(p, lambda c, n, k: mix(CLIFF, SNOW, min(1.0, max(0.0, c.z / 4.5 + 0.2 * n.z))))
        base = rock(bx, by, r / 1000.0 * 1.35, i + 60, stone)
        # Each pillar is its own object, so the game can fade the one that stands between the camera and the hero.
        pillars.append(lib_mesh.join([p, base], f"Pillar.{i + 1}"))
    peaks = []
    for i in range(10):
        a = math.tau * i / 10 + 0.3 * h(i)
        d = 36 + 10 * h(i + 3)
        s = 9 + 7 * h(i + 7)
        cx, cy = math.cos(a) * d, math.sin(a) * d
        crags = []
        for j, (dx, dy, f) in enumerate(((0, 0, 1.0), (s * 0.45, s * 0.1, 0.62), (-s * 0.4, -s * 0.15, 0.55), (s * 0.1, s * 0.4, 0.48))):
            crag = lib_mesh.lumpy(lib_mesh.cone(s * 0.6 * f, 0.0, s * f, segments=6), 0.8 * f, scale=0.35, seed=i * 5 + j)
            lib_mesh.transform(crag, rot=(0, 0, 37 * j + 11 * i), loc=(cx + dx, cy + dy, s * f / 2 - 7))
            crags.append(crag)
        pk = lib_mesh.mesh_object(f"peak_{i}", lib_mesh.merge(*crags), ice)
        lib_mesh.paint(pk, lambda c, n, k: SNOW if c.z > 1.0 + 2 * h(k) else mix(DEEP, CLIFF, 0.5 + 0.3 * h(k)))
        peaks.append(pk)
    # The aurora hangs far off behind the peaks, round all of the horizon but the south, where the camera stands in a run.
    aurora = [curtain(f"aurora_{i}", sky, *shape) for i, shape in enumerate(AURORA)]
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=30, y_segments=30, size=90)
    lib_mesh.lumpy(bm, 1.6, scale=0.08, seed=5, along="z")
    lib_mesh.transform(bm, loc=(0, 0, -6.5))
    clouds = lib_mesh.mesh_object("Clouds", bm, cloud)
    lib_mesh.paint(clouds, lambda c, n, k: mix((0.42, 0.4, 0.55), (0.85, 0.86, 0.95), min(1.0, max(0.0, (c.z + 7.5) / 2.5))))
    return scene, [plateau, *pillars, lib_mesh.join(peaks, "Peaks"), lib_mesh.join(aurora, "Aurora"), clouds]


BUILDERS = ((floe_round, "arena-floe.glb"), (sound_round, "arena-sound.glb"), (crown_round, "arena-crown.glb"))


def build_all(export=True):
    out = []
    for builder, filename in BUILDERS:
        scene, objs = builder()
        if export:
            with lib_scene.in_scene(scene):
                out.append(lib_export.export_glb(objs, filename))
    return out


if __name__ == "__main__":
    build_all()
