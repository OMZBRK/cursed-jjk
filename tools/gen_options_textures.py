# -*- coding: utf-8 -*-
"""
gen_options_textures.py - textures of the Cursed Floors options screen
(client: gg.cursedfloors.client.options.CursedOptionsScreen, OptionsArt).

Black and red take on Reborn's "Parametres" atlases (minecraft/mod-hud/tools/gen_reglages_textures.py in the
Reborn repo): same sizes, same anchors, same cut bands, so the Java drawing code ports one to one. Reborn's gold
byobu, gold trims and Japanese ornaments are gone: near-black lacquer, thin red hairlines, red lacquer for the
active state, off-white for knobs. No text is baked (the code writes everything in ArcadePix).

1 texel = 1 GUI unit (menu scale: 960x540 logical in 1080p, see gg.cursedfloors.client.ui.MenuScale).

Usage (from the repo root):  python tools/gen_options_textures.py
Needs numpy and Pillow. Output: client/src/main/resources/assets/cursed/textures/gui/reglages/

Contract (shared with OptionsArt.java):
- fond.png 1280x720: drawn centred in x, top aligned.
- entete.png 540x48: plate 520x28 at (10, 8), cords from the top; title written by the code (caps top y 19).
- onglets.png 78x36: 3 cells 26x36 (rest, hover, active); texel (13, 0) = hook; plate 22x22 at (2, 8)
  (active: (2, 10)).
- onglets_pictos.png 240x16: 16x16 icons (controls, interface, audio, video, account) x state (rest, hover,
  active): u = (tab * 3 + state) * 16.
- planche.png 624x656: panel 616x648 at (2, 2) (shadow included); cut bands right = bottom = 18.
- reglette.png 304x30: groove 304x10 at (0, 0), horizontal cut 6; fill 300x4 at (2, 12); thumb 7x12 at (0, 18),
  hovered at (8, 18).
- interrupteur.png 44x64: 4 rows of 16 (off, on, off hovered, on hovered); switch 40x14 at (1, 1).
- segments.png 160x60: 3 rows of 20 (rest, hover, active); plate 156x16 at (1, 1), horizontal cut 6.
- boutons.png 600x96: 4 rows of 24 (normal, hover, disabled, red); button 596x20 at (1, 1), horizontal cut 6.
- pieces.png 120x40: rule diamond 3x3 at (1, 14); arrow 5x7 at (0, 20); scroll rail 4x40 at (100, 0); scroll
  thumb 6x16 at (108, 0).
"""
from __future__ import annotations

import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "client", "src", "main", "resources", "assets", "cursed", "textures", "gui", "reglages")

# Palette (client Theme.java): BG 060607, RED E3232C, RED_HI FF3A42, FG F0EFF2, LINE 1D1D22, LINE_STRONG 2C2C33
K = ["040405", "08080A", "0C0C0F", "111114", "16161A", "1C1C21", "232329", "2C2C33"]   # black lacquer
R = ["2A0507", "45080B", "620B10", "801016", "9E141B", "BD1A22", "E3232C", "FF3A42"]   # red lacquer
W = ["5F5E66", "8F8E98", "B9B8C0", "D8D7DC", "F0EFF2"]                                   # off-white (knobs)
RED, RED_HI, RED_DK, RED_DIM, RED_DIMMER = "E3232C", "FF3A42", "8A1218", "5A1015", "33090C"

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], float) / 16.0


def hexc(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def canvas(w, h):
    return np.zeros((h, w, 4), np.uint8)


def rect(px, x, y, w, h, col):
    if w <= 0 or h <= 0:
        return
    H, Wd = px.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(Wd, x + w), min(H, y + h)
    if x0 < x1 and y0 < y1:
        px[y0:y1, x0:x1] = hexc(col) if isinstance(col, str) else col


def blend(px, x, y, w, h, col, a):
    """Alpha-composite a flat colour (a in 0..1, scalar or (h, w) array) over px."""
    H, Wd = px.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(Wd, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return
    a = np.broadcast_to(np.asarray(a, float), (h, w))[y0 - y:y1 - y, x0 - x:x1 - x][..., None]
    reg = px[y0:y1, x0:x1].astype(float)
    c = np.array(hexc(col), float)
    out_a = a + reg[..., 3:4] / 255 * (1 - a)
    rgb = (c[:3] * a + reg[..., :3] * (reg[..., 3:4] / 255) * (1 - a)) / np.maximum(out_a, 1e-6)
    reg[..., :3] = rgb
    reg[..., 3:4] = out_a * 255
    px[y0:y1, x0:x1] = np.clip(reg, 0, 255).astype(np.uint8)


def noise(w, h, cell, seed):
    """Smooth value noise in 0..1."""
    rs = np.random.default_rng(seed)
    gw, gh = w // cell + 2, h // cell + 2
    g = rs.random((gh, gw))
    ys, xs = np.mgrid[0:h, 0:w].astype(float)
    gx, gy = xs / cell, ys / cell
    x0, y0 = gx.astype(int), gy.astype(int)
    fx, fy = gx - x0, gy - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = g[y0, x0] * (1 - fx) + g[y0, x0 + 1] * fx
    b = g[y0 + 1, x0] * (1 - fx) + g[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


def quant(v, ramp, ox=0, oy=0, dither=0.55):
    """Map 0..1 values onto a colour ramp with a light ordered dither at the band edges."""
    h, w = v.shape
    ys, xs = np.mgrid[0:h, 0:w]
    t = BAYER[(ys + oy) % 4, (xs + ox) % 4] - 0.5
    n = len(ramp)
    idx = np.clip(np.floor(np.clip(v, 0, 0.9999) * n + t * dither), 0, n - 1).astype(int)
    lut = np.array([hexc(c) for c in ramp], np.uint8)
    return lut[idx]


def lacquer(px, x, y, w, h, ramp, base=0.25, grad=0.12, shine=1.0, seed=0, flat=False):
    """Lacquer fill: dark base, soft top-down gradient, diagonal sheen, faint grain."""
    if w <= 0 or h <= 0:
        return
    ys, xs = np.mgrid[0:h, 0:w].astype(float)
    v = np.full((h, w), base)
    if not flat:
        v += grad * (1 - ys / max(1, h - 1))
        d = (xs + ys * 0.9) / (w + h * 0.9)
        v += shine * (0.16 * np.exp(-((d - 0.18) / 0.10) ** 2) + 0.08 * np.exp(-((d - 0.27) / 0.03) ** 2))
    v += (noise(w, h, 14, seed) - 0.5) * 0.06
    px[y:y + h, x:x + w] = quant(v, ramp, x, y)


def hairline(px, x, y, w, h, light=RED, dark=RED_DK):
    """1-unit red trim: lighter top and left, darker bottom and right."""
    rect(px, x, y, w, 1, light)
    rect(px, x, y, 1, h, light)
    rect(px, x, y + h - 1, w, 1, dark)
    rect(px, x + w - 1, y, 1, h, dark)


def hairline_dim(px, x, y, w, h):
    hairline(px, x, y, w, h, RED_DIM, RED_DIMMER)


def hairline_hot(px, x, y, w, h):
    hairline(px, x, y, w, h, RED_HI, RED)


def shadow(px, x, y, w, h, dx=1, dy=2, force=0.55):
    blend(px, x + dx, y + dy, w, h, "000000", force)


def save(name, px, size):
    assert px.shape[1] == size[0] and px.shape[0] == size[1], (name, px.shape, size)
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(px, "RGBA").save(os.path.join(OUT, name), optimize=True)
    print(f"  {name:22s} {size[0]}x{size[1]}")


# ------------------------------------------------------------------ backdrop
def fond():
    w, h = 1280, 720
    px = canvas(w, h)
    ys, xs = np.mgrid[0:h, 0:w].astype(float)
    v = 0.30 + (noise(w, h, 48, 3) - 0.5) * 0.10 + (noise(w, h, 9, 4) - 0.5) * 0.04
    v -= 0.10 * (ys / h)                                      # a touch darker towards the floor
    px[:, :] = quant(v, ["040405", "060607", "08080A", "0A0A0C", "0C0C0F"])
    # faint 24-unit grid, like the title screen backdrop
    for x in range(0, w, 24):
        blend(px, x, 0, 1, h, "FFFFFF", 0.025)
    for y in range(0, h, 24):
        blend(px, 0, y, w, 1, "FFFFFF", 0.025)
    # red glow under the header and a low ember along the floor (cursed energy, very subdued)
    top = np.exp(-(((xs - w / 2) / (w * 0.42)) ** 2) - ((ys / (h * 0.30)) ** 2))
    blend(px, 0, 0, w, h, RED, quantise_alpha(top * 0.16))
    low = np.exp(-(((xs - w / 2) / (w * 0.55)) ** 2) - (((h - ys) / (h * 0.14)) ** 2))
    blend(px, 0, 0, w, h, "8C1017", quantise_alpha(low * 0.20))
    # thin red horizon lines framing the work area
    for yy, a in ((78, 0.22), (690, 0.18)):
        fade = np.clip(1 - np.abs(np.arange(w) - w / 2) / (w * 0.46), 0, 1) ** 1.5
        blend(px, 0, yy, w, 1, RED, fade[None, :] * a)
    # vignette
    d = np.sqrt(((xs - w / 2) / (w * 0.62)) ** 2 + ((ys - h * 0.50) / (h * 0.78)) ** 2)
    blend(px, 0, 0, w, h, "000000", quantise_alpha(np.clip((d - 0.45) / 0.65, 0, 1) ** 1.4 * 0.75))
    px[..., 3] = 255
    save("fond.png", px, (w, h))


def quantise_alpha(a, steps=6):
    """Alpha in crisp steps with an ordered dither (pixel-art look, no smooth gradients)."""
    h, w = a.shape
    ys, xs = np.mgrid[0:h, 0:w]
    t = BAYER[ys % 4, xs % 4] - 0.5
    m = float(np.max(a)) if np.max(a) > 0 else 1.0
    q = np.clip(np.floor(a / m * steps + t * 0.9 + 0.5), 0, steps) / steps * m
    return q


# ------------------------------------------------------------------ header and tabs
def diamond(px, x, y, col_hi=RED_HI, col=RED, col_lo=RED_DK):
    """3x3 diamond with its top-left at (x, y)."""
    rect(px, x + 1, y, 1, 1, col_hi)
    rect(px, x, y + 1, 1, 1, col)
    rect(px, x + 1, y + 1, 1, 1, col_hi)
    rect(px, x + 2, y + 1, 1, 1, col_lo)
    rect(px, x + 1, y + 2, 1, 1, col_lo)


def entete():
    px = canvas(540, 48)
    cx, w, y, h = 270, 520, 8, 28
    x = cx - w // 2
    for sgn in (-1, 1):                                       # hanging cords
        a = cx + sgn * (w // 2 - 40)
        rect(px, a, 0, 1, y, RED_DK)
        rect(px, a - 1, y - 2, 3, 3, RED)
        rect(px, a, y - 1, 1, 1, RED_HI)
    shadow(px, x, y, w, h, 2, 3, 0.6)
    rect(px, x - 1, y - 1, w + 2, h + 2, "000000")
    lacquer(px, x + 1, y + 1, w - 2, h - 2, K, base=0.22, grad=0.14, seed=7)
    hairline(px, x, y, w, h)
    rect(px, x + 1, y + 1, w - 2, 1, K[0])
    rect(px, x + 3, y + 3, w - 6, 1, "3A0A0E")
    rect(px, x + 3, y + h - 4, w - 6, 1, "3A0A0E")
    # red end tabs and flanking rules around the title
    for sgn in (-1, 1):
        ex = cx + sgn * (w // 2 - 6) - (2 if sgn < 0 else 0)
        rect(px, ex - 1 if sgn > 0 else ex, y + 6, 3, h - 12, R[4])
        rect(px, ex - 1 if sgn > 0 else ex, y + 6, 3, 1, R[6])
        for X in (cx + sgn * 80, cx + sgn * 200):
            diamond(px, X - 1, 21)
        rect(px, min(cx + sgn * 86, cx + sgn * 194), 22, 109, 1, RED_DK)
    save("entete.png", px, (540, 48))


def tab_plate(px, x, y, state, seed):
    shadow(px, x, y, 22, 22, 1, 1, 0.55)
    rect(px, x - 1, y - 1, 24, 24, "000000")
    if state == 2:
        lacquer(px, x + 1, y + 1, 20, 20, R, base=0.48, grad=0.16, shine=1.3, seed=seed)
        hairline_hot(px, x, y, 22, 22)
    elif state == 1:
        lacquer(px, x + 1, y + 1, 20, 20, K, base=0.40, grad=0.16, shine=1.6, seed=seed)
        hairline(px, x, y, 22, 22)
    else:
        lacquer(px, x + 1, y + 1, 20, 20, K, base=0.22, grad=0.12, shine=0.8, seed=seed)
        hairline_dim(px, x, y, 22, 22)


def onglets():
    px = canvas(78, 36)
    for i in range(3):
        ox = i * 26
        ty = 10 if i == 2 else 8
        rect(px, ox + 13, 0, 1, ty, RED if i else RED_DK)
        tab_plate(px, ox + 2, ty, i, seed=i)
        rect(px, ox + 12, ty - 1, 3, 2, RED_HI if i else RED)
    save("onglets.png", px, (78, 36))


ICONS = {
    # pixel icons (Reborn's tools/pictos.py, kanji-free): '#' stroke, 'o' darker fill
    "controles": [".##########.", "#oooooooooo#", "#o#oooooo#o#", "####oooo#o##", "#o#oooooo#o#",
                  "#oooooooooo#", ".###....###."],
    "interface": ["############", "#o#oooooooo#", "############", "#oo#ooooooo#", "#oo#ooooooo#", "#oo#ooooooo#",
                  "############"],
    "audio": [".....#......", "....##...#..", "###o#..#..#.", "#ooo#...#.#.", "#ooo#...#.#.", "#ooo#...#.#.",
              "###o#..#..#.", "....##...#..", ".....#......"],
    "video": ["############", "#oooooooooo#", "#oooooooooo#", "#oooooooooo#", "#oooooooooo#", "############",
              ".....##.....", "...######..."],
    "compte": ["....####....", "...#oooo#...", "...#oooo#...", "...#oooo#...", "....####....", "............",
               "..########..", ".#oooooooo#.", "#oooooooooo#", "############"],
}


def icon(px, cx, cy, rows, col, shade):
    w, h = max(len(r) for r in rows), len(rows)
    x0, y0 = int(round(cx - w / 2)), int(round(cy - h / 2))
    c = hexc(col)
    dark = tuple(int(v * 0.55) for v in c[:3]) + (255,)
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch != ".":
                rect(px, x0 + i + 1, y0 + j + 1, 1, 1, shade)
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch != ".":
                rect(px, x0 + i, y0 + j, 1, 1, c if ch == "#" else dark)


def onglets_pictos():
    order = ("controles", "interface", "audio", "video", "compte")
    px = canvas(len(order) * 48, 16)
    for o, name in enumerate(order):
        for e, (col, sh) in enumerate((("7F7E88", "000000"), ("F0EFF2", "000000"), ("FFFFFF", "2A0507"))):
            icon(px, (o * 3 + e) * 16 + 8, 8, ICONS[name], col, sh)
    save("onglets_pictos.png", px, (len(order) * 48, 16))


# ------------------------------------------------------------------ panel
def planche():
    px = canvas(624, 656)
    x, y, w, h = 2, 2, 616, 648
    lay = canvas(624, 656)
    shadow(lay, x, y, w, h, 2, 3, 0.6)
    rect(lay, x - 1, y - 1, w + 2, h + 2, "000000")
    # flat lacquer (no vertical gradient: the panel is cut and re-glued at any height)
    lacquer(lay, x + 1, y + 1, w - 2, h - 2, K[:6], base=0.42, flat=True, seed=31)
    hairline(lay, x, y, w, h)
    rect(lay, x + 1, y + 1, w - 2, 1, K[0])
    rect(lay, x + 1, y + 1, 1, h - 2, K[0])
    rect(lay, x + 1, y + h - 2, w - 2, 1, K[0])
    rect(lay, x + w - 2, y + 1, 1, h - 2, K[0])
    inner = "2E0A0D"
    rect(lay, x + 3, y + 3, w - 6, 1, inner)
    rect(lay, x + 3, y + h - 4, w - 6, 1, inner)
    rect(lay, x + 3, y + 3, 1, h - 6, inner)
    rect(lay, x + w - 4, y + 3, 1, h - 6, inner)
    # red corner brackets (in place of Reborn's gold kanagu), each inside its cut band
    L = 9
    for (cx, cy, sx, sy) in ((x + 5, y + 5, 1, 1), (x + w - 6, y + 5, -1, 1), (x + 5, y + h - 6, 1, -1),
                             (x + w - 6, y + h - 6, -1, -1)):
        for k in range(L):
            rect(lay, cx + sx * k, cy, 1, 1, RED if k < L - 1 else RED_DK)
            rect(lay, cx, cy + sy * k, 1, 1, RED if k < L - 1 else RED_DK)
        rect(lay, cx, cy, 1, 1, RED_HI)
    a = lay[..., 3].astype(float) * 0.96
    lay[..., 3] = a.astype(np.uint8)
    px[:] = lay
    save("planche.png", px, (624, 656))


# ------------------------------------------------------------------ controls
def reglette():
    px = canvas(304, 30)
    lacquer(px, 1, 1, 302, 8, K[:4], base=0.30, flat=True, seed=2)
    rect(px, 0, 0, 304, 1, RED_DIMMER)
    rect(px, 0, 9, 304, 1, RED_DIM)
    rect(px, 0, 0, 1, 10, RED_DIMMER)
    rect(px, 303, 0, 1, 10, RED_DIM)
    rect(px, 1, 1, 302, 1, "000000")
    for x in range(30, 300, 30):
        rect(px, x, 7, 1, 2, "3A0A0E")
    for j, c in enumerate((RED_HI, RED, R[5], R[4])):
        rect(px, 2, 12 + j, 300, 1, c)
    for k, ox in enumerate((0, 8)):
        x, y = ox, 18
        shadow(px, x, y, 7, 12, 1, 1, 0.5)
        if k:
            lacquer(px, x + 1, y + 1, 5, 10, R, base=0.55, shine=0.6, seed=k)
            hairline_hot(px, x, y, 7, 12)
            rect(px, x + 3, y + 3, 1, 6, "FFFFFF")
        else:
            lacquer(px, x + 1, y + 1, 5, 10, W[:4], base=0.50, shine=0.4, seed=k)
            hairline(px, x, y, 7, 12)
            rect(px, x + 3, y + 3, 1, 6, RED)
    save("reglette.png", px, (304, 30))


def interrupteur():
    px = canvas(44, 64)
    for r, (on, hot) in enumerate(((False, False), (True, False), (False, True), (True, True))):
        x, y, w, h = 1, r * 16 + 1, 40, 14
        shadow(px, x, y, w, h, 1, 1, 0.5)
        if on:
            lacquer(px, x + 1, y + 1, w - 2, h - 2, R, base=0.46 if hot else 0.40, shine=1.4 if hot else 1.0, seed=r)
            (hairline_hot if hot else hairline)(px, x, y, w, h)
        else:
            lacquer(px, x + 1, y + 1, w - 2, h - 2, K, base=0.34 if hot else 0.20, shine=1.4 if hot else 0.7, seed=r)
            (hairline if hot else hairline_dim)(px, x, y, w, h)
        rect(px, x + 5, y + 6, w - 10, 2, "050505")
        kx = x + w - 11 if on else x + 3
        shadow(px, kx, y + 2, 8, 10, 1, 1, 0.6)
        if on:
            lacquer(px, kx + 1, y + 3, 6, 8, W[1:], base=0.55, shine=0.5, seed=r)
            hairline(px, kx, y + 2, 8, 10, "FFFFFF", W[1])
        else:
            lacquer(px, kx + 1, y + 3, 6, 8, ["2C2C33", "3A3A42", "4A4A53", "5F5E66"], base=0.45, shine=0.5, seed=r)
            hairline(px, kx, y + 2, 8, 10, "6E6D76" if hot else "4A4A53", "1C1C21")
        rect(px, x + (8 if on else w - 9), y + 6, 2, 2, "FFFFFF" if on else "3A3A42")
    save("interrupteur.png", px, (44, 64))


def segments():
    px = canvas(160, 60)
    for r in range(3):
        x, y, w, h = 1, r * 20 + 1, 156, 16
        shadow(px, x, y, w, h, 1, 2, 0.5)
        if r == 2:
            lacquer(px, x + 1, y + 1, w - 2, h - 2, R, base=0.44, shine=1.2, seed=r)
            hairline_hot(px, x, y, w, h)
            for (cx, cy) in ((x + 2, y + 2), (x + w - 3, y + 2), (x + 2, y + h - 3), (x + w - 3, y + h - 3)):
                rect(px, cx, cy, 1, 1, "FFB0B4")
        elif r == 1:
            lacquer(px, x + 1, y + 1, w - 2, h - 2, K, base=0.36, shine=1.6, seed=r)
            hairline(px, x, y, w, h)
        else:
            lacquer(px, x + 1, y + 1, w - 2, h - 2, K, base=0.20, shine=0.8, seed=r)
            hairline_dim(px, x, y, w, h)
    save("segments.png", px, (160, 60))


def boutons():
    px = canvas(600, 96)
    for r, state in enumerate(("normal", "hover", "disabled", "red")):
        x, y, w, h = 1, r * 24 + 1, 596, 20
        shadow(px, x, y, w, h, 1, 2, 0.6 if state != "disabled" else 0.35)
        rect(px, x - 1, y - 1, w + 2, h + 2, "000000")
        if state == "red":
            lacquer(px, x + 1, y + 1, w - 2, h - 2, R, base=0.40, shine=1.3, seed=w)
            hairline_hot(px, x, y, w, h)
        elif state == "hover":
            lacquer(px, x + 1, y + 1, w - 2, h - 2, K, base=0.36, shine=1.7, seed=w)
            hairline_hot(px, x, y, w, h)
        elif state == "normal":
            lacquer(px, x + 1, y + 1, w - 2, h - 2, K, base=0.24, shine=1.1, seed=w)
            hairline(px, x, y, w, h)
        else:
            lacquer(px, x + 1, y + 1, w - 2, h - 2, K[:4], base=0.30, shine=0.4, seed=w)
            hairline_dim(px, x, y, w, h)
    save("boutons.png", px, (600, 96))


def pieces():
    px = canvas(120, 40)
    rect(px, 3, 15, 87, 1, RED_DK)                          # rule (reference only, the code fills the line)
    for X in (1, 30):
        diamond(px, X, 14)
    for j, row in enumerate(("#....", "##...", "###..", "####.", "###..", "##...", "#....")):
        for i, ch in enumerate(row):
            if ch == "#":
                rect(px, i, 20 + j, 1, 1, RED_HI if i < 2 else RED)
    rect(px, 100, 0, 4, 40, "0C0C0F")
    rect(px, 100, 0, 1, 40, "2C2C33")
    rect(px, 103, 0, 1, 40, "16161A")
    lacquer(px, 109, 1, 4, 14, R, base=0.50, shine=0.0, flat=True, seed=1)
    hairline_hot(px, 108, 0, 6, 16)
    save("pieces.png", px, (120, 40))


def main():
    print("options textures ->", os.path.relpath(OUT, ROOT))
    fond()
    entete()
    onglets()
    onglets_pictos()
    planche()
    reglette()
    interrupteur()
    segments()
    boutons()
    pieces()


if __name__ == "__main__":
    main()
