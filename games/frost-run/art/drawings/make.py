"""python3 make.py scenes.py out [most bytes] [names...]: draws every scene of a file, each as finely as fits. scenes.py begins `from draw import *` and sets RAW[:] and FACES."""
import os, re, runpy, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import draw
scenes, out = sys.argv[1], sys.argv[2]; most = int(sys.argv[3]) if len(sys.argv) > 3 else 15400; only = sys.argv[4:]
runpy.run_path(scenes); os.makedirs(out, exist_ok=True)
for name, (tier, scene) in draw.SCENES.items():
    if only and name not in only: continue
    for level in range(7):
        draw.LEVEL[0] = level; svg = scene(tier); count = svg.count("<") - svg.count("</")
        fits = len(svg) <= most and count <= 200 and all(len(value) <= 4096 for value in re.findall(r'"([^"]*)"', svg))
        if fits: break
    open(f"{out}/{name}.svg", "w").write(svg); print(f"{name}: {len(svg)} bytes, {count} shapes, saving {level}" + ("" if fits else "  TOO BIG: a smaller sprite, or fewer of them"))
