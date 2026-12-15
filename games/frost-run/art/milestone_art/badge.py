"""The round badge every milestone picture sits in, and the ice it stands on."""

from milestone_art.shapes import ICE, MINT, circle, ellipse, path


def badge(emblem, aurora=MINT):
    defs = (
        "<defs>"
        '<radialGradient id="sky" cx="50%" cy="36%" r="64%"><stop offset="0" stop-color="#1d3a4a"/><stop offset="1" stop-color="#0b0a08"/></radialGradient>'
        '<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf6ff"/><stop offset="1" stop-color="#4f86a3"/></linearGradient>'
        f'<linearGradient id="aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{aurora}" stop-opacity="0"/>'
        f'<stop offset="0.5" stop-color="{aurora}" stop-opacity="0.55"/><stop offset="1" stop-color="#9fd8f2" stop-opacity="0"/></linearGradient>'
        '<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fbff"/><stop offset="1" stop-color="#a9d3e8"/></linearGradient>'
        '<radialGradient id="snow" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#a9c8da"/></radialGradient>'
        '<linearGradient id="egg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ece6ff"/><stop offset="1" stop-color="#9d8bd6"/></linearGradient>'
        '<clipPath id="disc"><circle cx="64" cy="64" r="55"/></clipPath>'
        "</defs>"
    )
    stars = "".join(circle(x, y, r, ICE, ' opacity="0.7"') for x, y, r in [(30, 34, 1.2), (96, 28, 1), (104, 52, 1.3), (22, 60, 0.9), (84, 18, 0.8)])
    sky = (
        circle(64, 64, 60, "url(#rim)")
        + circle(64, 64, 55, "url(#sky)")
        + f'<g clip-path="url(#disc)">'
        + path("M4 58C30 30 62 44 84 30S118 18 128 26L128 44C112 38 96 50 80 52S34 50 4 76Z", "url(#aur)")
        + stars
        + emblem
        + "</g>"
    )
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">{defs}{sky}</svg>'


def ground(y=96):
    return ellipse(64, y + 22, 70, 28, "#1b2f3c") + ellipse(64, y + 20, 64, 24, "url(#ice)", ' opacity="0.25"')
