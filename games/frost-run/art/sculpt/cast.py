"""The heroes of Floe Run and those who watch them, each as a list of round shapes (`solid.py`) with a skeleton and a pair of eyes."""
import math

from solid import Solid, curve


class Creature:
    """`bones`: name -> (parent, where it turns). `eyes`: where, how big, which way out they look (degrees), and their colours."""

    def __init__(self, bones, eyes, triangles):
        self.solid = Solid()
        self.bones = bones
        self.eyes = eyes
        self.triangles = triangles


def pip():
    c = Creature(
        {"root": (None, (0, 0.17, 0)), "body": ("root", (0, 0.2, 0)), "head": ("body", (0, 0.52, 0)), "ear.L": ("head", (0.17, 0.86, -0.02)),
         "ear.R": ("head", (-0.17, 0.86, -0.02)), "arm.L": ("body", (0.27, 0.46, 0.04)), "arm.R": ("body", (-0.27, 0.46, 0.04)),
         "leg.L": ("root", (0.14, 0.19, 0)), "shin.L": ("leg.L", (0.14, 0.12, 0.012)), "foot.L": ("shin.L", (0.14, 0.05, 0)),
         "leg.R": ("root", (-0.14, 0.19, 0)), "shin.R": ("leg.R", (-0.14, 0.12, 0.012)), "foot.R": ("shin.R", (-0.14, 0.05, 0)),
         "scarf.1": ("body", (-0.17, 0.5, -0.2)), "scarf.2": ("scarf.1", (-0.24, 0.43, -0.33)), "scarf.3": ("scarf.2", (-0.27, 0.37, -0.46)),
         "scarf.4": ("scarf.3", (-0.28, 0.32, -0.58)), "tuft": ("head", (0, 0.98, 0))},
        [((0.112, 0.7, 0.256), 0.05, 24, "#1b1420", "#1b1420")], 6000)
    s = c.solid
    snow, cool, belly, blush, red, cream, toe = "#9cccf6", "#5f9be6", "#ffffff", "#ff9fb4", "#e8202f", "#fff1dc", "#ff8a3c"
    s.egg((0, 0.34, 0), (0.29, 0.27, 0.27), snow, "body", 0.05)
    s.egg((0, 0.3, 0.075), (0.21, 0.2, 0.215), belly, "body", 0.05)
    s.egg((0, 0.7, 0), (0.29, 0.255, 0.26), snow, "head", 0.05)
    s.egg((0.15, 0.625, 0.14), (0.105, 0.085, 0.1), belly, "head", 0.05, both=True)
    s.egg((0.1, 0.7, 0.11), (0.125, 0.13, 0.155), belly, "head", 0.03, both=True)
    s.egg((0.187, 0.632, 0.178), (0.05, 0.034, 0.04), blush, "head", 0.012, both=True)
    s.egg((0, 0.655, 0.265), (0.032, 0.026, 0.03), toe, "head", 0.006)
    # Two soft ears that flop, blue inside.
    s.chain([(0.15, 0.86, -0.02), (0.215, 0.99, -0.03), (0.262, 1.06, -0.06)], [0.072, 0.06, 0.026], snow, "ear.L", 0.03, both=True)
    s.egg((0.212, 0.965, 0.02), (0.034, 0.07, 0.026), "#ffb8c9", "ear.L", 0.01, rot=(0, 0, -26), both=True)
    s.chain([(0, 0.93, 0.01), (0.012, 1.02, 0.0), (0.05, 1.07, 0.03)], [0.05, 0.034, 0.012], cool, "tuft", 0.025)
    s.cone((0.27, 0.45, 0.04), (0.36, 0.33, 0.09), 0.062, 0.05, snow, "arm.L", 0.03, both=True)
    s.egg((0.372, 0.315, 0.1), 0.054, cool, "arm.L", 0.02, both=True)
    s.cone((0.14, 0.2, 0), (0.14, 0.1, 0.01), 0.078, 0.06, cool, "leg.L", 0.03, both=True)
    s.cone((0.14, 0.13, 0.01), (0.14, 0.06, 0.0), 0.06, 0.054, cool, "shin.L", 0.02, both=True)
    s.egg((0.145, 0.045, 0.05), (0.078, 0.045, 0.115), toe, "foot.L", 0.015, both=True)
    s.egg((0, 0.33, -0.27), 0.065, belly, "body", 0.02)
    # The scarf: a fat ring in stripes and one long tail that the wind has.
    for k in range(20):
        a = k / 20 * math.tau
        s.egg((math.sin(a) * 0.235, 0.5 + 0.018 * math.cos(a), math.cos(a) * 0.225), (0.074, 0.066, 0.074), red if k % 4 < 2 else cream, "body", 0.01)
    way = curve([(-0.15, 0.5, -0.19), (-0.22, 0.44, -0.31), (-0.265, 0.375, -0.45), (-0.285, 0.32, -0.6), (-0.28, 0.29, -0.73)], 4)
    for k, p in enumerate(way):
        s.egg(p, (0.07 + 0.012 * (k / len(way)), 0.022, 0.034), red if k % 4 < 2 else cream, f"scarf.{min(4, 1 + k // 4)}", 0.012, rot=(-22, 14, 12))
    return c


def nib():
    c = Creature(
        {"root": (None, (0, 0.24, 0)), "body": ("root", (0, 0.28, -0.01)), "head": ("body", (0, 0.58, 0.05)), "jaw": ("head", (0, 0.66, 0.13)),
         "ear.L": ("head", (0.17, 0.8, -0.03)), "ear.R": ("head", (-0.17, 0.8, -0.03)),
         "wing.L": ("body", (0.09, 0.52, -0.12)), "wingtip.L": ("wing.L", (0.32, 0.68, -0.19)), "wing.R": ("body", (-0.09, 0.52, -0.12)),
         "wingtip.R": ("wing.R", (-0.32, 0.68, -0.19)), "arm.L": ("body", (0.15, 0.45, 0.05)), "arm.R": ("body", (-0.15, 0.45, 0.05)),
         "leg.L": ("root", (0.125, 0.25, 0.0)), "shin.L": ("leg.L", (0.135, 0.15, 0.03)), "foot.L": ("shin.L", (0.135, 0.06, -0.01)),
         "leg.R": ("root", (-0.125, 0.25, 0.0)), "shin.R": ("leg.R", (-0.135, 0.15, 0.03)), "foot.R": ("shin.R", (-0.135, 0.06, -0.01)),
         "tail.1": ("body", (0, 0.24, -0.17)), "tail.2": ("tail.1", (0, 0.18, -0.32)), "tail.3": ("tail.2", (0, 0.16, -0.46)),
         "tail.4": ("tail.3", (0, 0.18, -0.6))},
        [((0.122, 0.755, 0.2), 0.06, 34, "#ffe08a", "#15202e")], 7200)
    s = c.solid
    hide, deep, belly, wing, rib, horn, pink = "#4fb6e8", "#2a78bf", "#e8f6ff", "#b79bff", "#7a5fe0", "#fff0cf", "#ff9ecb"
    s.egg((0, 0.33, 0), (0.185, 0.19, 0.165), hide, "body", 0.05)
    s.egg((0, 0.45, 0.02), (0.14, 0.15, 0.13), hide, "body", 0.05)
    s.egg((0, 0.33, 0.065), (0.14, 0.17, 0.125), belly, "body", 0.02)
    s.egg((0, 0.46, 0.075), (0.095, 0.12, 0.09), belly, "body", 0.02)
    # A big round head, cheeks, a soft snout with a smile cut into it.
    s.egg((0, 0.75, 0.04), (0.235, 0.205, 0.205), hide, "head", 0.05)
    s.egg((0.12, 0.665, 0.115), (0.095, 0.075, 0.09), hide, "head", 0.05, both=True)
    s.egg((0, 0.67, 0.215), (0.105, 0.062, 0.1), belly, "head", 0.035)
    s.egg((0, 0.618, 0.17), (0.085, 0.03, 0.1), belly, "jaw", 0.012)
    s.egg((0.034, 0.705, 0.303), (0.011, 0.008, 0.012), deep, "head", 0.003, cut=True, both=True)
    s.egg((0, 0.642, 0.29), (0.07, 0.007, 0.05), "#a13b5e", "jaw", 0.003, cut=True)
    s.egg((0.168, 0.685, 0.175), (0.034, 0.022, 0.03), pink, "head", 0.01, both=True)
    s.chain([(0.1, 0.9, -0.01), (0.135, 0.98, -0.05), (0.13, 1.05, -0.12)], [0.042, 0.03, 0.01], horn, "head", 0.012, both=True)
    s.chain([(0.19, 0.79, -0.02), (0.29, 0.83, -0.06), (0.37, 0.81, -0.12)], [0.05, 0.045, 0.012], hide, "ear.L", 0.03, both=True)
    s.egg((0.275, 0.812, -0.028), (0.06, 0.024, 0.02), pink, "ear.L", 0.008, rot=(0, 20, 6), both=True)
    for k, (y, z, r) in enumerate([(0.955, 0.0, 0.05), (0.92, -0.09, 0.055), (0.83, -0.16, 0.05), (0.56, -0.115, 0.045), (0.46, -0.145, 0.05), (0.35, -0.175, 0.045)]):
        s.cone((0, y, z), (0, y + 0.055 - 0.012 * k, z - 0.05), r, 0.008, wing, "head" if k < 3 else "body", 0.012)
    s.chain([(0, 0.25, -0.13), (0, 0.175, -0.29), (0, 0.15, -0.44), (0, 0.17, -0.58), (0, 0.24, -0.7)], [0.12, 0.088, 0.062, 0.042, 0.03], hide,
            ["tail.1", "tail.2", "tail.3", "tail.4"], 0.03, steps=6)
    for k, (y, z) in enumerate([(0.27, -0.26), (0.225, -0.38), (0.21, -0.5)]):
        s.cone((0, y - 0.02, z), (0, y + 0.03, z - 0.03), 0.03 - 0.004 * k, 0.006, wing, f"tail.{k + 1}", 0.01)
    s.egg((0, 0.3, -0.745), (0.075, 0.07, 0.03), wing, "tail.4", 0.015, rot=(-30, 0, 0))
    s.cone((0.145, 0.45, 0.05), (0.21, 0.36, 0.115), 0.048, 0.036, hide, "arm.L", 0.02, both=True)
    s.egg((0.218, 0.34, 0.13), 0.042, belly, "arm.L", 0.015, both=True)
    s.egg((0.125, 0.23, 0.005), (0.092, 0.105, 0.1), hide, "leg.L", 0.03, both=True)
    s.cone((0.135, 0.17, 0.025), (0.135, 0.07, -0.005), 0.06, 0.045, hide, "shin.L", 0.02, both=True)
    s.egg((0.14, 0.042, 0.045), (0.066, 0.042, 0.105), hide, "foot.L", 0.02, both=True)
    for dx in (-0.036, 0, 0.036):
        s.egg((0.14 + dx, 0.032, 0.143 - abs(dx) * 0.5), (0.02, 0.02, 0.026), horn, "foot.L", 0.006, both=True)
    # Wings: three fingers and the skin between them.
    a, b = (0.09, 0.52, -0.12), (0.32, 0.7, -0.19)
    s.cone(a, b, 0.032, 0.024, rib, "wing.L", 0.012, both=True)
    tips = [(0.6, 0.76, -0.27), (0.56, 0.56, -0.29), (0.42, 0.42, -0.28)]
    for tip in tips:
        s.cone(b, tip, 0.02, 0.009, rib, "wingtip.L", 0.01, both=True)
    ring = [tips[0], tips[1], tips[2], (0.13, 0.4, -0.17)]
    for p, q in zip(ring, ring[1:]):
        for t in (0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0):
            sag = 1 - 0.26 * math.sin(math.pi * t)
            e = [b[i] + ((p[i] + (q[i] - p[i]) * t) - b[i]) * sag for i in range(3)]
            s.cone(b, e, 0.015, 0.0145, wing, "wingtip.L" if p is not ring[2] or t < 0.4 else "wing.L", 0.02, both=True)
    for t in (0.1, 0.25, 0.4, 0.55, 0.7, 0.85):
        m = [a[i] + (b[i] - a[i]) * t for i in range(3)]
        e = [0.13 + (0.42 - 0.13) * t, 0.4 + 0.05 * math.sin(math.pi * t), -0.17 - 0.11 * t]
        s.cone(m, e, 0.015, 0.0145, wing, "wing.L", 0.02, both=True)
    return c


def lumen():
    c = Creature(
        {"root": (None, (0, 0.26, 0)), "body": ("root", (0, 0.3, 0)), "head": ("body", (0, 0.6, 0)), "beard": ("head", (0, 0.66, 0.16)),
         "arm.L": ("body", (0.17, 0.55, 0)), "fore.L": ("arm.L", (0.27, 0.45, 0.02)), "lamp": ("fore.L", (0.33, 0.38, 0.13)),
         "arm.R": ("body", (-0.17, 0.55, 0)), "fore.R": ("arm.R", (-0.27, 0.45, 0.02)),
         "leg.L": ("root", (0.095, 0.28, 0)), "shin.L": ("leg.L", (0.1, 0.17, 0.02)), "foot.L": ("shin.L", (0.1, 0.07, -0.01)),
         "leg.R": ("root", (-0.095, 0.28, 0)), "shin.R": ("leg.R", (-0.1, 0.17, 0.02)), "foot.R": ("shin.R", (-0.1, 0.07, -0.01)),
         "coat.L": ("body", (0.13, 0.33, -0.05)), "coat.R": ("body", (-0.13, 0.33, -0.05)), "wisp.1": ("body", (0, 0.4, -0.17)),
         "wisp.2": ("wisp.1", (0, 0.34, -0.32)), "wisp.3": ("wisp.2", (0, 0.36, -0.46))},
        [((0.088, 0.755, 0.187), 0.038, 20, "#f7fdff", "#0d2a3a")], 7000)
    s = c.solid
    ghost, pale, coat, trim, hat, brass, lamp, boot, leather = ("#8fdcff", "#d9f6ff", "#2b5fa8", "#ffd27a", "#f0b13c", "#b98534", "#fff3c0", "#5b3a2a", "#7a4c30")
    s.egg((0, 0.42, 0), (0.18, 0.17, 0.145), coat, "body", 0.04)
    s.egg((0, 0.53, 0), (0.17, 0.1, 0.13), coat, "body", 0.04)
    s.cone((0.1, 0.36, -0.03), (0.14, 0.22, -0.07), 0.09, 0.06, coat, "coat.L", 0.03, both=True)
    s.egg((0, 0.385, 0.0), (0.184, 0.03, 0.15), leather, "body", 0.006)
    s.egg((0, 0.385, 0.148), (0.036, 0.03, 0.016), trim, "body", 0.004)
    for y in (0.46, 0.53):
        s.egg((0.0, y, 0.135), 0.017, trim, "body", 0.004)
    # A round ghostly face with a great soft beard of light.
    s.egg((0, 0.75, 0), (0.2, 0.18, 0.185), ghost, "head", 0.04)
    s.egg((0, 0.715, 0.195), (0.038, 0.032, 0.036), pale, "head", 0.012)
    s.egg((0.125, 0.7, 0.13), (0.05, 0.032, 0.045), "#ffc4d6", "head", 0.012, both=True)
    s.egg((0, 0.63, 0.13), (0.14, 0.085, 0.09), pale, "beard", 0.03)
    s.chain([(0, 0.62, 0.17), (0, 0.53, 0.2), (0.012, 0.46, 0.19)], [0.1, 0.066, 0.015], pale, "beard", 0.03)
    s.chain([(0.06, 0.62, 0.15), (0.095, 0.55, 0.17), (0.11, 0.5, 0.16)], [0.06, 0.04, 0.012], pale, "beard", 0.02, both=True)
    s.chain([(0.01, 0.69, 0.215), (0.06, 0.676, 0.21), (0.12, 0.69, 0.175)], [0.026, 0.026, 0.009], pale, "head", 0.01, both=True)
    s.egg((0.088, 0.812, 0.182), (0.036, 0.012, 0.014), pale, "head", 0.006, rot=(0, 20, 10), both=True)
    # The miner's hat and its lamp.
    s.egg((0, 0.855, -0.01), (0.215, 0.135, 0.205), hat, "head", 0.008)
    s.egg((0, 0.845, 0.01), (0.255, 0.026, 0.25), hat, "head", 0.012)
    s.egg((0, 0.94, -0.01), (0.03, 0.055, 0.17), hat, "head", 0.02)
    s.cone((0, 0.9, 0.17), (0, 0.905, 0.225), 0.055, 0.062, brass, "head", 0.008)
    s.egg((0, 0.905, 0.248), (0.05, 0.05, 0.03), lamp, "head", 0.004, glow=1)
    s.cone((0.165, 0.55, 0), (0.265, 0.45, 0.02), 0.06, 0.052, coat, "arm.L", 0.02, both=True)
    s.cone((0.27, 0.45, 0.02), (0.325, 0.385, 0.11), 0.054, 0.046, coat, "fore.L", 0.012, both=True)
    s.egg((0.31, 0.402, 0.085), (0.05, 0.05, 0.03), trim, "fore.L", 0.008, rot=(40, 0, 0), both=True)
    s.egg((0.335, 0.375, 0.13), 0.047, ghost, "fore.L", 0.012, both=True)
    # A lantern in his left hand, a pick across his back.
    s.cone((0.335, 0.35, 0.135), (0.335, 0.31, 0.135), 0.012, 0.012, brass, "lamp", 0.004)
    s.egg((0.335, 0.295, 0.135), (0.05, 0.02, 0.05), brass, "lamp", 0.006)
    s.egg((0.335, 0.235, 0.135), (0.045, 0.055, 0.045), lamp, "lamp", 0.004, glow=1)
    s.egg((0.335, 0.178, 0.135), (0.055, 0.02, 0.055), brass, "lamp", 0.006)
    s.cone((-0.21, 0.36, -0.16), (0.17, 0.72, -0.19), 0.019, 0.019, leather, "body", 0.006)
    s.chain([(0.03, 0.8, -0.2), (0.16, 0.725, -0.2), (0.235, 0.59, -0.2)], [0.012, 0.034, 0.012], "#9fb6c4", "body", 0.006)
    s.cone((0.095, 0.28, 0), (0.1, 0.17, 0.02), 0.066, 0.056, "#24406e", "leg.L", 0.02, both=True)
    s.cone((0.1, 0.17, 0.02), (0.1, 0.09, -0.005), 0.06, 0.056, boot, "shin.L", 0.012, both=True)
    s.egg((0.1, 0.045, 0.03), (0.062, 0.045, 0.1), boot, "foot.L", 0.015, both=True)
    s.chain([(0, 0.42, -0.12), (0, 0.35, -0.3), (0.02, 0.37, -0.45), (0, 0.44, -0.57)], [0.08, 0.06, 0.04, 0.008], ghost, ["wisp.1", "wisp.2", "wisp.3"], 0.03, steps=5)
    return c


def hrimm():
    c = Creature(
        {"root": (None, (0, 0.34, 0)), "body": ("root", (0, 0.42, 0)), "head": ("body", (0, 0.86, 0.1)), "beard": ("head", (0, 0.84, 0.25)),
         "arm.L": ("body", (0.33, 0.82, 0.0)), "fore.L": ("arm.L", (0.46, 0.55, 0.03)), "arm.R": ("body", (-0.33, 0.82, 0.0)),
         "fore.R": ("arm.R", (-0.46, 0.55, 0.03)), "leg.L": ("root", (0.16, 0.34, 0)), "shin.L": ("leg.L", (0.165, 0.2, 0.02)),
         "foot.L": ("shin.L", (0.165, 0.08, 0)), "leg.R": ("root", (-0.16, 0.34, 0)), "shin.R": ("leg.R", (-0.165, 0.2, 0.02)),
         "foot.R": ("shin.R", (-0.165, 0.08, 0))},
        [((0.075, 0.965, 0.262), 0.032, 14, "#eaffff", "#0a5fd0")], 7000)
    s = c.solid
    stone, deep, ice, snow, belt = "#5f8fd6", "#33579f", "#5fe6ff", "#f4faff", "#5a2f86"
    s.egg((0, 0.5, 0.0), (0.25, 0.2, 0.2), stone, "body", 0.05)
    s.egg((0, 0.73, -0.01), (0.34, 0.24, 0.235), stone, "body", 0.06)
    s.egg((0, 0.6, 0.075), (0.225, 0.2, 0.18), "#8db8ee", "body", 0.03)
    s.cone((0, 0.74, 0.225), (0, 0.6, 0.255), 0.022, 0.022, ice, "body", 0.006, glow=0.8)
    for y, w in ((0.72, 0.075), (0.63, 0.05)):
        s.cone((0, y - 0.035, 0.243), (w, y + 0.012, 0.232), 0.016, 0.012, ice, "body", 0.006, both=True, glow=0.8)
    s.egg((0, 0.44, 0), (0.245, 0.05, 0.205), belt, "body", 0.01)
    s.egg((0, 0.43, 0.2), (0.065, 0.055, 0.025), "#ffd27a", "body", 0.006)
    # A mantle of snow over his shoulders.
    for x, y, z, r in ((0.31, 0.92, -0.02, 0.15), (0.17, 0.98, -0.1, 0.14), (0, 0.98, -0.15, 0.15)):
        s.egg((x, y, z), (r, r * 0.62, r), snow, "body", 0.04, both=x > 0)
    s.egg((0, 0.95, 0.12), (0.16, 0.155, 0.165), stone, "head", 0.03)
    s.egg((0, 1.005, 0.245), (0.13, 0.03, 0.05), deep, "head", 0.02)
    s.egg((0, 0.925, 0.29), (0.04, 0.036, 0.04), "#8db8ee", "head", 0.012)
    s.egg((0.1, 0.885, 0.2), (0.06, 0.045, 0.06), snow, "beard", 0.03, both=True)
    for x, long, r in ((0, 0.25, 0.062), (0.065, 0.2, 0.052), (0.12, 0.14, 0.042)):
        s.cone((x, 0.87, 0.235 - x * 0.4), (x * 1.1, 0.87 - long, 0.25 - x * 0.3), r, 0.007, "#c9f3ff" if x else snow, "beard", 0.012, both=x > 0, glow=0.15)
    # His crown of spires.
    for a, long in ((0, 0.24), (38, 0.2), (76, 0.15), (-38, 0.2), (-76, 0.15)):
        x, z = math.sin(math.radians(a)), math.cos(math.radians(a))
        s.cone((x * 0.115, 1.05, 0.1 + z * 0.075), (x * 0.18, 1.07 + long, 0.08 + z * 0.11), 0.042, 0.006, ice, "head", 0.008, glow=0.35)
    s.cone((0.33, 0.82, 0), (0.46, 0.56, 0.03), 0.12, 0.095, stone, "arm.L", 0.03, both=True)
    s.cone((0.46, 0.56, 0.03), (0.5, 0.3, 0.09), 0.1, 0.125, stone, "fore.L", 0.02, both=True)
    s.egg((0.505, 0.235, 0.11), (0.115, 0.1, 0.12), deep, "fore.L", 0.03, both=True)
    s.cone((0.41, 0.235, 0.17), (0.4, 0.17, 0.22), 0.045, 0.035, deep, "fore.L", 0.015, both=True)
    for dy in (0.42, 0.5):
        s.cone((0.56, dy, 0.03), (0.66, dy + 0.06, 0.0), 0.034, 0.006, ice, "fore.L", 0.008, both=True, glow=0.3)
    s.cone((0.16, 0.34, 0), (0.165, 0.2, 0.02), 0.115, 0.095, stone, "leg.L", 0.03, both=True)
    s.cone((0.165, 0.2, 0.02), (0.165, 0.08, 0.0), 0.095, 0.1, stone, "shin.L", 0.02, both=True)
    s.egg((0.17, 0.055, 0.035), (0.115, 0.055, 0.145), deep, "foot.L", 0.02, both=True)
    return c


def volt():
    legs = {}
    for name, x, z in (("fleg", 0.115, 0.17), ("bleg", 0.115, -0.2)):
        for side, m in ((".L", 1), (".R", -1)):
            legs[name + side] = ("body", (x * m, 0.44, z))
            legs[name.replace("leg", "shin") + side] = (name + side, (x * m, 0.25, z + (0.015 if z > 0 else -0.03)))
            legs[name.replace("leg", "foot") + side] = (name.replace("leg", "shin") + side, (x * m, 0.07, z))
    c = Creature(
        {"root": (None, (0, 0.44, 0)), "body": ("root", (0, 0.5, 0)), "neck": ("body", (0, 0.62, 0.22)), "head": ("neck", (0, 0.78, 0.33)),
         "ear.L": ("head", (0.13, 0.86, 0.3)), "ear.R": ("head", (-0.13, 0.86, 0.3)), "tail.1": ("body", (0, 0.6, -0.36)), **legs},
        [((0.088, 0.832, 0.452), 0.042, 42, "#fff6a0", "#1a0b3a")], 8000)
    s = c.solid
    wool, wool2, face, muzzle, horn, horn2, hoof, sock = "#6a2ff0", "#9a4bff", "#2be0ff", "#c8fbff", "#ff5fc4", "#ffd34d", "#ffe14d", "#2b1a9c"
    s.egg((0, 0.56, -0.02), (0.2, 0.19, 0.31), wool, "body", 0.04)
    n = 0
    for ring, (z, r) in enumerate(((-0.29, 0.13), (-0.19, 0.2), (-0.08, 0.225), (0.04, 0.225), (0.15, 0.2), (0.23, 0.14))):
        for k in range(9):
            a = (k + 0.5 * (ring % 2)) / 9 * math.tau
            if math.cos(a) < -0.78:
                continue
            n += 1
            s.egg((math.sin(a) * r * 0.93, 0.56 + math.cos(a) * r * 0.86, z), 0.078 + 0.012 * ((n * 7) % 3), wool2 if (n * 5) % 7 < 3 else wool, "body", 0.012)
    # A shaggy bib over the chest, so that it is wool from the front as well.
    for k, (x, y, z) in enumerate(((0, 0.6, 0.31), (0.075, 0.57, 0.29), (-0.075, 0.57, 0.29), (0, 0.51, 0.31), (0.08, 0.47, 0.26), (-0.08, 0.47, 0.26),
                                   (0, 0.425, 0.27), (0.045, 0.36, 0.215), (-0.045, 0.36, 0.215))):
        s.egg((x, y, z), 0.06 if k != 3 else 0.068, wool2 if k % 3 == 0 else wool, "body", 0.008)
    s.cone((0, 0.6, 0.2), (0, 0.76, 0.32), 0.125, 0.1, wool, "neck", 0.03)
    for a in range(0, 360, 60):
        x, y = math.sin(math.radians(a)), math.cos(math.radians(a))
        s.egg((x * 0.1, 0.69 + y * 0.07, 0.265 - y * 0.05), 0.068, wool2 if a % 120 else wool, "neck", 0.012)
    s.egg((0, 0.83, 0.36), (0.125, 0.125, 0.135), face, "head", 0.03)
    s.cone((0, 0.8, 0.42), (0, 0.735, 0.54), 0.09, 0.066, face, "head", 0.03)
    s.egg((0, 0.725, 0.56), (0.066, 0.052, 0.05), muzzle, "head", 0.015)
    s.egg((0.026, 0.742, 0.6), (0.009, 0.007, 0.014), sock, "head", 0.003, cut=True, both=True)
    s.egg((0, 0.702, 0.6), (0.036, 0.004, 0.026), sock, "head", 0.003, cut=True)
    for x, y, z in ((0, 0.96, 0.33), (0.06, 0.945, 0.36), (-0.06, 0.945, 0.36), (0, 0.935, 0.42), (0.045, 0.95, 0.28), (-0.045, 0.95, 0.28)):
        s.egg((x, y, z), 0.05, wool2, "head", 0.012)
    s.chain([(0.115, 0.85, 0.3), (0.2, 0.845, 0.28), (0.265, 0.81, 0.27)], [0.03, 0.034, 0.009], face, "ear.L", 0.012, both=True)
    # Horns that curl right round, in rings.
    way, thick = [], []
    for k in range(46):
        t = k / 45
        a = -0.6 + t * 6.6
        r = 0.135 * (1 - 0.62 * t)
        way.append((0.1 + 0.05 * t + 0.1 * t * t, 0.9 - 0.015 + math.sin(math.pi / 2 - a) * r - 0.03 * t, 0.27 - math.sin(a) * r))
        thick.append(0.05 * (1 - 0.78 * t) * (1 + 0.16 * (k % 5 in (0, 1))))
    for k in range(45):
        s.cone(way[k], way[k + 1], thick[k], thick[k + 1], horn2 if k % 5 in (0,) else horn, "head", 0.005, both=True, glow=0.35)
    for name, z, back in (("fleg", 0.17, 0.015), ("bleg", -0.2, -0.03)):
        shin, foot = name.replace("leg", "shin") + ".L", name.replace("leg", "foot") + ".L"
        s.cone((0.115, 0.45, z), (0.115, 0.25, z + back), 0.075 if z < 0 else 0.065, 0.045, wool, name + ".L", 0.02, both=True)
        s.cone((0.115, 0.25, z + back), (0.115, 0.1, z), 0.043, 0.035, sock, shin, 0.012, both=True)
        s.cone((0.115, 0.075, z), (0.115, 0.03, z + 0.012), 0.042, 0.052, hoof, foot, 0.006, both=True, glow=0.6)
    s.egg((0, 0.61, -0.385), (0.06, 0.07, 0.06), wool2, "tail.1", 0.015)
    s.egg((0, 0.65, -0.43), 0.045, horn, "tail.1", 0.012, glow=0.3)
    return c


def penguin():
    c = Creature({"root": (None, (0, 0, 0))}, [((0.062, 0.375, 0.118), 0.019, 24, "#1a1420", "#1a1420")], 700)
    s = c.solid
    s.egg((0, 0.2, 0), (0.15, 0.19, 0.135), "#2d3f63", "root", 0.04)
    s.egg((0, 0.36, 0.01), (0.12, 0.11, 0.115), "#2d3f63", "root", 0.04)
    s.egg((0, 0.18, 0.045), (0.12, 0.155, 0.105), "#f7fbff", "root", 0.012)
    s.egg((0.047, 0.365, 0.06), (0.062, 0.062, 0.068), "#f7fbff", "root", 0.012, both=True)
    s.cone((0, 0.338, 0.115), (0, 0.33, 0.165), 0.025, 0.007, "#ffa53c", "root", 0.004)
    s.cone((0.135, 0.27, 0), (0.205, 0.15, 0.0), 0.034, 0.018, "#2d3f63", "root", 0.012, both=True)
    s.egg((0.06, 0.018, 0.05), (0.045, 0.018, 0.065), "#ffa53c", "root", 0.006, both=True)
    s.egg((0, 0.29, 0.0), (0.128, 0.03, 0.122), "#ff5f7a", "root", 0.006)
    return c


def whale():
    c = Creature({"root": (None, (0, 0, 0)), "tail.1": ("root", (0, 0.1, -1.3)), "tail.2": ("tail.1", (0, 0.2, -2.3)), "fin.L": ("root", (0.75, -0.25, 0.7)),
                  "fin.R": ("root", (-0.75, -0.25, 0.7))}, [((0.83, 0.0, 1.35), 0.09, 78, "#0d1420", "#0d1420")], 3000)
    s = c.solid
    back, belly = "#2c4f86", "#dcecff"
    s.egg((0, 0, 0.35), (0.95, 0.85, 1.75), back, "root", 0.3)
    s.egg((0, -0.3, 0.75), (0.82, 0.62, 1.5), belly, "root", 0.1)
    s.chain([(0, 0.05, -0.7), (0, 0.12, -1.6), (0, 0.26, -2.5)], [0.72, 0.42, 0.18], back, ["root", "tail.1", "tail.2"], 0.2)
    s.chain([(0, 0.28, -2.45), (0.45, 0.34, -2.85), (0.95, 0.42, -2.98)], [0.17, 0.14, 0.04], back, "tail.2", 0.08, both=True)
    s.chain([(0.72, -0.25, 0.7), (1.2, -0.5, 0.35), (1.55, -0.62, -0.1)], [0.2, 0.17, 0.05], back, "fin.L", 0.08, both=True)
    s.cone((0, 0.8, -0.35), (0, 1.02, -0.62), 0.16, 0.04, back, "root", 0.1)
    for k, x in enumerate((0.0, 0.2, 0.4)):
        s.chain([(x, -0.86 + x * 0.35, 1.5 - x * 0.4), (x * 1.3, -0.95 + x * 0.4, 0.6), (x, -0.8 + x * 0.3, -0.3)], [0.012, 0.022, 0.012], "#9fbfe6", "root", 0.01, both=x > 0)
    return c


cast = {"hrimm": hrimm, "lumen": lumen, "nib": nib, "penguin": penguin, "pip": pip, "volt": volt, "whale": whale}
