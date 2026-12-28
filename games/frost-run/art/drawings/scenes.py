"""Floe Run's twenty-three milestones, one scene each: `python3 make.py scenes.py <folder>`."""
from draw import *


def shade(x, y, w):
    return f'<ellipse cx="{R(x)}" cy="{R(y)}" rx="{R(w)}" ry="{R(w * .16)}" fill="#5b6fb8" opacity=".45"/>'


def shards(*places, colour="#a9e4ff", light="#f2fcff"):
    out = [at(path("M-7 6L-2-9L8-3L4 8z", colour) + path("M-2-9L8-3L1 0z", light), x, y, s, t) for x, y, s, t in places]
    return "".join(out)


def beam(x, w, colour, foot=214):
    return path(f"M{x - w} 0H{x + w}L{x + w * .6:.0f} {foot}H{x - w * .6:.0f}z", colour, opacity=.45) + path(f"M{x - w * .4:.0f} 0H{x + w * .4:.0f}L{x + w * .2:.0f} {foot}H{x - w * .2:.0f}z", "#fff", opacity=.5)


def ball(x, y, r):
    return sprite("ball", x, y, r * 2, fine=2)


MINT, GOLD, ROSE, ICE = "#7dffcf", "#ffe9a8", "#ffc2ea", "#c4f2ff"


@art("first-crystal", "silver")
def _(t):
    return stage("mint", t, shade(160, 268, 74) + sprite("crystal", 160, 172, 150) + sparks((76, 96, 15), (250, 78, 12), (238, 196, 9)), rays(160, 170, 14, 260, "#fff", .16) + glow(160, 168, 130, "g"), soft("g", "#d8ffee"))


@art("first-egg", "silver")
def _(t):
    return stage("dusk", t, shade(160, 272, 100) + sprite("nested", 160, 178, 196) + sparks((66, 92, 13), (256, 88, 15)), rays(160, 150, 14, 260, "#fff", .14) + glow(160, 150, 128, "g"), soft("g", "#ffe9ff"))


@art("first-key", "silver")
def _(t):
    return stage("sky", t, shade(160, 280, 40) + sprite("key", 160, 158, 100) + sparks((76, 110, 14), (248, 82, 13), (228, 210, 9)), rays(160, 150, 14, 260, "#fff", .18) + glow(160, 140, 126, "g"), soft("g", "#e8fbff"))


@art("floe-clear", "gold")
def _(t):
    return stage("dusk", t, sprite("slab", 160, 246, 262, fine=1) + sprite("crystal", 84, 166, 62) + sprite("nested", 160, 180, 74) + sprite("key", 238, 160, 44) + sparks((122, 84, 11), (204, 70, 13)),
                 beam(84, 24, MINT) + beam(160, 24, ROSE) + beam(238, 24, "#8fc8ff"), floor=sea(248, "#3c4fa8", "#ffd9f4"))


@art("sound-clear", "gold")
def _(t):
    drops = "".join(circle(x, y, r, "#eafcff") for x, y, r in ((64, 214, 7), (84, 190, 5), (50, 188, 4), (258, 214, 8), (276, 186, 5), (238, 194, 4), (112, 214, 5), (214, 210, 5)))
    return stage("teal", t, sprite("whale", 160, 138, 256, turn=-14) + circle(82, 121, 5, "#0d1420") + circle(80.5, 119.5, 1.6, "#fff") + path("M22 246Q48 196 78 232Q92 190 122 236Q160 214 198 236Q232 184 250 230Q284 196 300 246z", "#dffaff", opacity=.9) + drops + sparks((70, 72, 12), (262, 80, 13)),
                 glow(160, 140, 140, "g"), soft("g", "#d8fffa", .7), floor=sea(240))


@art("crown-clear", "gold")
def _(t):
    return stage("crown", t, sprite("spike", 92, 176, 92, fine=1) + sprite("spike", 236, 184, 84, flip=True, fine=1) + sprite("penguin", 160, 216, 84) + sprite("crystal", 160, 104, 62) + sparks((112, 70, 11), (212, 78, 13)),
                 rays(160, 110, 16, 270, "#fff", .15) + glow(160, 110, 110, "g"), soft("g", "#d8ffee"))


@art("perfect-haul", "iris")
def _(t):
    return stage("night", t, sprite("crystal", 90, 176, 104) + sprite("key", 236, 168, 74) + sprite("nested", 162, 206, 122) + sparks((160, 72, 24), (92, 82, 12), (232, 70, 13), (270, 128, 8), (48, 134, 9)),
                 rays(160, 150, 20, 290, "#fff", .2) + glow(160, 150, 150, "g"), soft("g", "#c8f6ff"))


@art("untouched-floe", "ice")
def _(t):
    bubble = circle(160, 160, 112, "none", stroke="#fff", stroke_width=5, opacity=.9) + path("M82 116Q100 78 138 66", "none", stroke="#fff", stroke_width=9, stroke_linecap="round", opacity=.9)
    return stage("dusk", t, shade(160, 256, 60) + sprite("pip-stand", 160, 172, 142) + bubble + ball(40, 92, 27) + ball(286, 214, 24) + shards((60, 128, 1.1, 20), (262, 180, 1, 200)), glow(160, 160, 140, "g") + circle(160, 160, 112, "#e8fbff", opacity=.3), soft("g", "#fff", .7))


@art("swift-floe", "gold")
def _(t):
    return stage("warm", t, shade(170, 262, 92) + rush((226, 116, 70), (250, 152, 56), (238, 190, 66), (262, 224, 44), wide=7, much=.8) + sprite("volt-run", 146, 170, 206) + smoke(262, 268, 1.1, "#fff", .85) + smoke(226, 274, .8, "#fff", .85),
                 glow(130, 150, 140, "g"), soft("g", "#fff3cf", .8))


@art("hop-scotch", "silver")
def _(t):
    trail = path("M292 236Q250 40 150 62", "none", stroke="#fff", stroke_width=6, stroke_linecap="round", stroke_dasharray="2 15", opacity=.9)
    return stage("sky", t, shade(170, 274, 62) + trail + ball(170, 236, 42) + sprite("pip-hop", 142, 116, 122) + rush((226, 236, 34), (232, 256, 24), wide=5, much=.8), glow(142, 116, 110, "g"), soft("g", "#fff", .7))


@art("heads-down", "silver")
def _(t):
    return stage("teal", t, shade(160, 268, 92) + sprite("nib-duck", 160, 208, 184) + sprite("dart", 140, 78, 158, fine=1) + rush((232, 66, 56), (240, 84, 44), (228, 100, 34), wide=5, much=.8), glow(160, 210, 120, "g"), soft("g", "#d8fffa", .7))


@art("close-shave", "ice")
def _(t):
    return stage("dusk", t, shade(214, 270, 52) + sprite("lumen-hurt", 206, 170, 164) + ball(78, 192, 52) + rush((14, 134, 40), (10, 256, 46), wide=6, much=.8) + sparks((132, 122, 15), (138, 236, 10)), glow(200, 150, 120, "g"), soft("g", "#fff", .7))


@art("double-spark", "gold")
def _(t):
    zap = path("M168 40L138 128L164 124L146 196L206 104L176 108L202 40z", "#fff6c0") + path("M176 52L152 116L176 112L160 162L192 114L166 118L190 52z", "#ffd34d")
    return stage("mint", t, shade(92, 266, 48) + shade(232, 266, 48) + sprite("crystal", 88, 182, 112) + sprite("crystal", 234, 182, 112, flip=True) + zap + sparks((60, 84, 13), (266, 86, 13)), rays(160, 150, 16, 270, "#fff", .16) + glow(160, 140, 130, "g"), soft("g", "#e8ffd8"))


@art("island-hopper", "ice")
def _(t):
    isles = "".join(sprite("slab", x, y, w, fine=3) for x, y, w in ((58, 262, 84), (160, 284, 92), (264, 260, 84)))
    return stage("teal", t, isles + path("M58 246Q84 196 122 196M200 206Q240 206 262 244", "none", stroke="#fff", stroke_width=5, stroke_linecap="round", stroke_dasharray="2 13", opacity=.9) + sprite("nib-hover", 162, 128, 168),
                 glow(160, 128, 130, "g"), soft("g", "#eafffb", .8), floor=sea(232))


@art("crate-cracker", "gold")
def _(t):
    crack = path("M160 122L146 156L170 172L150 206L164 236M170 172L204 160M146 156L112 150", "none", stroke="#0f4f86", stroke_width=5, stroke_linejoin="round", stroke_linecap="round")
    return stage("sky", t, shade(160, 268, 92) + sprite("block", 160, 188, 166) + sprite("egg", 160, 190, 62) + crack + shards((60, 118, 1.8, 10), (262, 116, 2, 60), (238, 74, 1.4, 120), (92, 76, 1.5, 200), (46, 196, 1.2, 80), (278, 190, 1.3, 20)),
                 rays(160, 180, 14, 270, "#fff", .2) + glow(160, 170, 130, "g"), soft("g", "#e8fbff"))


@art("snow-crusher", "gold")
def _(t):
    lumps = "".join(sprite("chunk", x, y, w, fine=3) for x, y, w in ((44, 214, 50), (276, 218, 54), (56, 268, 34), (262, 272, 32)))
    return stage("night", t, shade(160, 278, 82) + sprite("hrimm-win", 160, 162, 212) + lumps + shards((36, 128, 1.3, 30), (286, 136, 1.4, 90), (112, 268, 1, 10), (212, 270, 1, 60), colour="#c9dcf4", light="#fff"), rays(160, 160, 16, 280, "#fff", .14) + glow(160, 150, 140, "g"), soft("g", "#c8dcff"))


@art("wall-breaker", "ice")
def _(t):
    return stage("crown", t, sprite("spike", 54, 176, 82, turn=22, fine=1) + sprite("spike", 268, 176, 82, flip=True, turn=-22, fine=1) + shade(160, 272, 66) + sprite("nested", 160, 206, 124) + shards((104, 92, 1.7, 0), (214, 88, 1.8, 90), (160, 60, 1.6, 40), (88, 256, 1.2, 100), (238, 258, 1.2, 10)),
                 rays(160, 190, 16, 290, "#fff", .18) + glow(160, 180, 120, "g"), soft("g", "#ffe9ff"))


@art("frost-sight", "ice")
def _(t):
    eye = path("M26 160Q160 30 294 160Q160 290 26 160z", "#f2fbff") + path("M26 160Q160 30 294 160", "none", stroke="#2f6fc4", stroke_width=10, stroke_linecap="round") + path("M26 160Q160 290 294 160", "none", stroke="#8fc4f2", stroke_width=7, stroke_linecap="round") + circle(160, 160, 78, "#2f9be0") + circle(160, 160, 62, "#0b2f6a") + circle(160, 160, 62, "url(#g)")
    return stage("night", t, eye + sprite("key", 160, 160, 48) + circle(120, 118, 13, "#fff") + sparks((58, 74, 14), (262, 72, 12), (58, 252, 10), (264, 250, 13)), "", soft("g", "#6fdcff", .8), floor="", sky=True)


def winner(light, name, w, y, glow_colour, turn=0, x=160, flip=False):
    def scene(t):
        bits = "".join(at(path("M-5-3H5V3H-5z", c), a, b, 1.2, r) for a, b, c, r in ((52, 70, "#ffd34d", 20), (92, 44, "#ff7fc4", -30), (236, 48, "#7dffcf", 40), (276, 88, "#7fc4ff", -10), (40, 130, "#7fc4ff", 60), (284, 150, "#ffd34d", 15), (138, 34, "#7dffcf", 80), (196, 32, "#ffd34d", -50)))
        return stage(light, t, shade(x, 282, w * .3) + sprite(name, x, y, w, flip=flip) + bits, rays(160, 170, 18, 300, "#fff", .22) + glow(160, 160, 150, "g"), soft("g", glow_colour))
    return scene


art("win-as-volt", "gold")(winner("teal", "volt-stand", 156, 164, "#eafffb"))
art("win-as-nib", "gold")(winner("rose", "nib-win", 236, 164, "#fff0f8"))
art("win-as-lumen", "gold")(winner("warm", "lumen-win", 214, 166, "#fff6d8"))
art("win-as-hrimm", "gold")(winner("sky", "hrimm-stand", 236, 170, "#f2fcff"))
art("win-as-pip", "gold")(winner("mint", "pip-win", 164, 170, "#f2fff8"))
