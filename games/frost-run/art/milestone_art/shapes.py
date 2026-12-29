"""The palette and the plain SVG shapes every milestone picture is drawn from."""

MINT = "#3fe0a0"
MINT_DEEP = "#1f9e74"
MINT_PALE = "#b8f5dc"
ICE = "#eaf6ff"
FROST = "#9fd8f2"
FROST_DEEP = "#4f86a3"
EGG = "#c9bdea"
EGG_DEEP = "#8a78c4"
KEY = "#bfeaff"
KEY_DEEP = "#6fa9c7"
NIGHT = "#0b0a08"
DEEP = "#12202b"
STEEL = "#5c6f7d"
PINK = "#ff8fd8"
CYAN = "#7cf9ff"
LAMP = "#ffe9a8"
RED = "#e8475f"


def f(value):
    text = f"{value:.1f}"
    return text[:-2] if text.endswith(".0") else text


def pts(points):
    return " ".join(f"{f(x)},{f(y)}" for x, y in points)


def poly(points, fill, extra=""):
    return f'<polygon points="{pts(points)}" fill="{fill}"{extra}/>'


def circle(cx, cy, r, fill, extra=""):
    return f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="{fill}"{extra}/>'


def ellipse(cx, cy, rx, ry, fill, extra=""):
    return f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="{fill}"{extra}/>'


def path(d, fill="none", extra=""):
    return f'<path d="{d}" fill="{fill}"{extra}/>'


def line(x1, y1, x2, y2, stroke, width, extra=""):
    return (
        f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="{stroke}" '
        f'stroke-width="{f(width)}" stroke-linecap="round"{extra}/>'
    )


def stroke(colour, width, cap="round"):
    return f' stroke="{colour}" stroke-width="{f(width)}" stroke-linecap="{cap}" stroke-linejoin="round"'


def sparkle(x, y, r, fill=ICE):
    d = (
        f"M{f(x)} {f(y - r)}L{f(x + r * 0.22)} {f(y - r * 0.22)}L{f(x + r)} {f(y)}L{f(x + r * 0.22)} {f(y + r * 0.22)}"
        f"L{f(x)} {f(y + r)}L{f(x - r * 0.22)} {f(y + r * 0.22)}L{f(x - r)} {f(y)}L{f(x - r * 0.22)} {f(y - r * 0.22)}Z"
    )
    return path(d, fill)
