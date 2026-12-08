"""Menu scene "the shrine in the woods": dark cedars framing a torii in a lake and a temple under a red moon.

Original artwork, black and red, no writing. Every still part is a texture; client/.../scene/MenuScene.java moves the
layers (parallax, mist) and adds the animated parts. Run: python tools/scenes/gen_menu_scene.py [--preview out.png]

Layers, far to near, all TW x TH placed at (-EX, -EY) unless noted:
  sky, temple, lake, grove, frame        opaque or cut-out
  mist (1280x110, tiles in x), rays      translucent
  eyes (4 frames 26x9), crow (4 frames 14x9), glow (64x64)   sprites
"""
from __future__ import annotations

import argparse
import math

import numpy as np
from PIL import Image

from paint import *

MOON, MR = (322, 118), 64
GATE = 296                                         # foot of the torii
SHORE = 238                                        # water line under the temple
SKY = ["0A0306", "12050A", "1C070D", "2A0A12", "3B0E18", "50131E", "691A26", "852430", "A2343C", "BD4B4D", "D46A64", "E58D80"]
FAR = ["16060C", "220911", "300D17", "42131E", "571B27", "702732", "8B3840", "A85050"]
MID = ["0B0407", "14060A", "1F080E", "2E0C14", "42121C", "5B1B25", "7B2A30", "A0433F", "C86B58"]
NEAR = ["040203", "070304", "0B0407", "10060A", "17080D", "200A11", "2C0E16", "3C131C", "521A24", "6E272E", "923E3E"]


def light(xs, ys, reach):
    return np.clip(1 - np.hypot(xs - MOON[0], (ys - MOON[1]) * 1.05) / reach, 0, 1)


def sky():
    xs, ys = grid()
    d = np.hypot(xs - MOON[0], ys - MOON[1])
    v = 0.10 + 0.34 * smooth(-40, 235, ys) + 0.50 * np.clip(1 - (d - MR) / 190, 0, 1) ** 2.0
    n = noise(TW, TH, 60, 3, 5, (2.6, 0.7))
    bank = smooth(0.46, 0.72, n) * smooth(-30, 60, ys)
    edge = np.clip(n - np.roll(n, 3, axis=0), -0.05, 0.05) * 5
    v = v - 0.20 * bank + edge * (0.3 + light(xs, ys, 260))
    img = ramp(v, SKY, 0.9).copy()
    # moon: pale, stained, crossed by thin bands of cloud
    disc = d <= MR
    mn = noise(TW, TH, 26, 8, 4)
    mv = 0.84 - 0.26 * smooth(0.46, 0.64, mn) - 0.22 * (d / MR) ** 4 + 0.10 * smooth(MOON[1] + 34, MOON[1] - 34, ys)
    wob = noise(TW, TH, 7, 77, 2) - 0.5
    for cx, cy, r in [(-22, -26, 6), (27, 4, 8), (-10, 24, 5), (34, -28, 4), (-42, 8, 4), (6, -44, 3), (46, 22, 4)]:
        e = np.hypot(xs - MOON[0] - cx, ys - MOON[1] - cy) / r + wob * 0.5
        mv = np.where(e < 1, mv - 0.09 * smooth(1.0, 0.5, e), np.where((e < 1.35) & (ys > MOON[1] + cy), mv + 0.07, mv))
    moon = ramp(mv, ["8E2C33", "AE4141", "BC4E4A", "C95B52", "D46B5E", "DE7B6A", "E58B78", "EC9C86", "F1AD95", "F6BEA5", "FACDB5", "FDDCC6"], 0.35)
    img[disc] = moon[disc]
    band = smooth(0.50, 0.70, noise(TW, TH, 46, 21, 4, (3.4, 0.45))) * disc * smooth(MOON[1] - 20, MOON[1] + 60, ys)
    cut = steps(band * 0.9, 6)[..., None] / 255.0
    img = (img * (1 - cut) + np.array(rgb("8E2C33")) * cut).astype(np.uint8)
    # ridges, paler with distance
    for k, (base, amp, seed, tone) in enumerate([(178, 62, 5, 0.50), (198, 44, 9, 0.39), (214, 30, 14, 0.29)]):
        prof = noise(TW, 1, 120 - 24 * k, seed, 6)[0]
        centre = np.exp(-((np.arange(TW) - EX - MOON[0]) / 120.0) ** 2)
        top = base - amp * (prof - 0.35) * 1.7 + 12 * centre
        inside = ys >= top[None, :]
        depth = ys - top[None, :]
        rock = noise(TW, TH, 14, seed + 40, 3, (0.6, 1.5))
        vv = tone + 0.10 * (rock - 0.5) + 0.30 * smooth(8, 70, depth) * (0.5 + 0.5 * light(xs, ys, 330))
        vv = np.where(depth < 1.5, vv + 0.13 * light(xs, ys, 300), vv)
        img[inside] = ramp(vv, SKY, 0.9)[inside]
    return rgba(img, np.ones((TH, TW), bool))


def roof(L, cx, y, half, h, flare=5, v=60, rim=210):
    """Curved hip roof seen from the front: ridge, concave slopes, upturned corners, lit ridge and eave."""
    n = 14
    left = []
    for i in range(n + 1):
        t = i / n
        left.append((cx - half * (0.34 + 0.66 * t ** 1.25), y - h * (1 - t) ** 1.55 - (flare * max(0, t - 0.72) / 0.28 * 0.55)))
    right = [(2 * cx - x, yy) for x, yy in left[::-1]]
    L.poly(left + [(cx - half * 0.9, y + 2), (cx + half * 0.9, y + 2)] + right, v)
    for t in np.linspace(-0.82, 0.82, max(5, int(half / 3))):      # tile ribs
        L.line([(cx + half * 0.33 * t, y - h + 2), (cx + half * 0.95 * t, y)], v + 16)
    L.line(left, rim)
    L.line(right, rim - 40)
    L.line([left[0], right[-1]], min(255, rim + 30))
    L.line([(cx - half * 0.9, y + 2), (cx + half * 0.9, y + 2)], v - 34)


def temple():
    xs, ys = grid()
    rs = np.random.RandomState(4)
    L = Layer()
    # wooded island
    prof = 206 + 34 * (np.abs(np.arange(-EX, VW + EX) - 322) / 190.0) ** 1.7
    L.poly([(-EX, VH)] + [(x, prof[i] + rs.uniform(-2, 2)) for i, x in enumerate(range(-EX, VW + EX)) if i % 3 == 0] + [(VW + EX, VH)], 50)

    def pine(x, b, h, v):
        L.line([(x, b), (x, b - h)], v - 12)
        for k in range(int(h / 3.2)):
            t = k / (h / 3.2)
            w = (1 - t) ** 0.8 * h * 0.27 * rs.uniform(0.7, 1.1)
            yy = b - 3 - t * h
            L.poly([(x, yy - 4), (x - w, yy + 1.5), (x - w * 0.4, yy), (x + w * 0.4, yy), (x + w, yy + 1.5)], v + rs.randint(-14, 18))

    for _ in range(95):
        x = rs.uniform(90, 560)
        if abs(x - 322) < 62:
            continue
        pine(x, np.interp(x, np.arange(-EX, VW + EX), prof) + 6, rs.uniform(20, 46) * (0.75 + 0.4 * rs.rand()), rs.randint(50, 78))
    # wings
    for cx, hw, y in ((262, 30, 206), (382, 30, 206)):
        L.rect(cx - hw + 6, y - 15, cx + hw - 6, y + 4, 34)
        for i in range(6):
            x = cx - hw + 9 + i * (2 * hw - 18) / 5
            L.line([(x, y - 14), (x, y + 3)], 74)
        roof(L, cx, y - 15, hw, 13, 4, 62, 170)
    # main hall, two storeys, and the tower behind it
    y = 148
    for half, h, body in ((15, 8, 7), (18, 9, 8), (21, 9, 9)):
        roof(L, 322, y, half, h, 4, 52, 205)
        L.rect(322 - half * 0.58, y + 2, 322 + half * 0.58, y + 2 + body, 30)
        y += body + 8
    L.line([(322, 140), (322, 124)], 60)
    for i in range(4):
        L.line([(320, 127 + 3 * i), (324, 127 + 3 * i)], 70)
    roof(L, 322, 180, 40, 17, 6, 60, 225)
    L.rect(296, 182, 348, 190, 32)
    roof(L, 322, 194, 54, 13, 7, 64, 235)
    L.rect(284, 196, 360, 213, 28)
    for i in range(10):
        x = 285 + i * 8.2
        L.rect(x, 196, x + 1, 213, 92)
    # stairs to the water
    for i in range(13):
        y = 213 + i * 2
        w = 13 + i * 0.9
        L.rect(322 - w, y, 322 + w, y + 1, 128 - i * 3)
        L.rect(322 - w, y + 1, 322 + w, y + 2, 44)
    for s in (-1, 1):
        for x, yb in ((322 + s * 34, 221), (322 + s * 48, 227)):
            L.rect(x - 1, yb - 8, x + 1, yb, 70)
            L.rect(x - 3, yb - 11, x + 3, yb - 8, 60)
            L.poly([(x - 5, yb - 11), (x, yb - 15), (x + 5, yb - 11)], 110)
    m, v = L.mask & (ys < SHORE + 1), L.val
    rim = m & ~np.roll(m, 1, axis=0)
    mist = smooth(188, 240, ys) * 0.34
    val = v * (0.75 + 0.45 * light(xs, ys, 250)) + 0.16 * rim * light(xs, ys, 240) + mist + 0.06 * (noise(TW, TH, 5, 2, 2) - 0.5)
    img = ramp(val, FAR, 0.7).copy()
    # warm windows
    for x0, x1, y0, y1 in [(289, 356, 199, 210), (300, 345, 184, 188), (238, 286, 194, 205), (358, 406, 194, 205), (314, 331, 151, 155), (312, 333, 168, 172)]:
        for x in range(x0, x1):
            if (x - x0) % 8 in (0, 7) or rs.rand() < 0.04:
                continue
            on = rs.rand(1)[0] < 0.93
            for y in range(y0, y1):
                if not on or (y - y0) % 5 == 4:
                    continue
                img[y + EY, x + EX] = rgb(("FFD9A0", "FFB66B", "EE8446", "C85A33")[min(3, int((y - y0) / max(1, y1 - y0) * 3 + rs.rand() * 1.1))])
    for s in (-1, 1):
        for x, yb in ((322 + s * 34, 221), (322 + s * 48, 227)):
            img[yb - 10 + EY:yb - 8 + EY, x - 2 + EX:x + 2 + EX] = rgb("FFC07A")
    return rgba(img, m)


def torii(L, cx, base, s, lit=1.0):
    """Large gate: two leaning pillars, tie beam, curved double lintel."""
    v = int(120 * lit)
    for side in (-1, 1):
        x0, x1 = cx + side * 33 * s, cx + side * 29 * s
        L.poly([(x0 - 3.6 * s, base), (x1 - 2.8 * s, base - 72 * s), (x1 + 2.8 * s, base - 72 * s), (x0 + 3.6 * s, base)], v)
        L.poly([(x0 - side * 3.6 * s, base), (x1 - side * 2.8 * s, base - 72 * s), (x1 - side * 1.2 * s, base - 72 * s), (x0 - side * 1.8 * s, base)], v + 70)
        L.rect(x0 - 5 * s, base - 7 * s, x0 + 5 * s, base, 30)
    L.rect(cx - 41 * s, base - 57 * s, cx + 41 * s, base - 51 * s, v)
    L.line([(cx - 41 * s, base - 57 * s), (cx + 41 * s, base - 57 * s)], v + 80)
    L.rect(cx - 4 * s, base - 70 * s, cx + 4 * s, base - 57 * s, v - 30)

    def beam(y, half, th, up, val, top):
        n = 24
        a = [(cx + half * (2 * i / n - 1), y - up * abs(2 * i / n - 1) ** 2.6) for i in range(n + 1)]
        L.poly(a + [(x * 0.985 + cx * 0.015, yy + th) for x, yy in a[::-1]], val)
        L.line(a, top)

    beam(base - 73 * s, 46 * s, 6 * s, 6 * s, v, v + 60)
    beam(base - 79 * s, 52 * s, 6 * s, 8 * s, 34, 235)


def lake(upper):
    """Water: mirrored sky and temple, darkened, broken by ripples, with the gate standing in it."""
    xs, ys = grid()
    src = upper[..., :3].astype(float)
    n = noise(TW, TH, 10, 31, 3, (4.5, 0.35))
    out = np.zeros((TH, TW, 3))
    s0 = SHORE + EY
    for j in range(s0, TH):
        d = j - s0
        sj = int(np.clip(s0 - 1 - d * 1.12, 0, TH - 1))
        sh = ((n[j] - 0.5) * (10 + d * 0.45)).astype(int)
        out[j] = src[sj, np.clip(np.arange(TW) + sh, 0, TW - 1)]
    d = ys - SHORE
    k = 0.56 - 0.22 * smooth(0, 110, d)
    out = out * k[..., None] * np.array([1.0, 0.66, 0.68]) + np.array(rgb("12050A")) * 0.35
    rip = smooth(0.62, 0.72, n) * np.exp(-((xs - MOON[0]) / (26 + d * 0.55)) ** 2) * smooth(2, 26, d)
    out = out + rip[..., None] * np.array([150, 62, 50])
    glow = np.exp(-(np.clip(d, 0, None) / 7.0)) * light(xs, ys, 330)
    out = out + glow[..., None] * np.array([84, 34, 36])
    img = np.clip(out, 0, 255)
    img = (np.round(img / 9 + (np.tile(BAYER, (TH // 4 + 1, TW // 4 + 1))[:TH, :TW, None] - 0.5) * 0.9) * 9).clip(0, 255).astype(np.uint8)
    m = ys >= SHORE
    # gate and its reflection
    G = Layer()
    torii(G, 322, GATE, 0.92)
    gm, gv = G.mask, G.val
    red = ["12040A", "260810", "430C17", "6A1220", "97202A", "C13A38", "EE7C5E", "FFC09A"]
    gimg = ramp(gv * (0.82 + 0.25 * light(xs, ys, 260)), red, 0.6)
    refl = np.zeros((TH, TW), bool)
    base = GATE + EY
    for j in range(base, min(TH, base + 82)):
        sj = base - 1 - (j - base)
        sh = ((n[j] - 0.5) * (4 + (j - base) * 0.10)).astype(int)
        idx = np.clip(np.arange(TW) + sh, 0, TW - 1)
        row = gm[sj, idx] & (n[j] < 0.66)
        img[j, row] = (gimg[sj, idx][row] * 0.36 + img[j, row] * 0.25).astype(np.uint8)
    img[gm] = gimg[gm]
    return rgba(img, m | gm)


def leaves(L, rs, x, y, spread, count, v0, v1, size=(2, 5), droop=0.4, flatten=0.55):
    """Cluster of small pointed leaves, dark behind, lighter on top and towards the moon."""
    for i in range(count):
        a, r = rs.uniform(0, 2 * math.pi), spread * math.sqrt(rs.rand())
        px, py = x + math.cos(a) * r, y + math.sin(a) * r * flatten
        t = i / count
        lit = 0.5 + 0.5 * math.cos(a - math.atan2(MOON[1] - y, MOON[0] - x))
        v = v0 + (v1 - v0) * t * (0.35 + 0.65 * lit) * rs.uniform(0.5, 1.1)
        s = rs.uniform(*size)
        b = rs.uniform(-0.9, 0.9) + (math.pi if px < x else 0)
        dx, dy = math.cos(b) * s, math.sin(b) * s * 0.6 + s * droop
        L.poly([(px, py), (px + dx * 0.5 - dy * 0.28, py + dy * 0.5 + dx * 0.28), (px + dx, py + dy), (px + dx * 0.5 + dy * 0.28, py + dy * 0.5 - dx * 0.28)], np.clip(v, 2, 250))


def branch(L, rs, x, y, ang, length, width, v, leaf, depth=0):
    """Crooked branch with side shoots; leaf = None or the arguments of leaves()."""
    n = max(4, int(length / 7))
    for i in range(n):
        nx, ny = x + math.cos(ang) * length / n, y + math.sin(ang) * length / n
        w = max(1, width * (1 - 0.8 * i / n))
        L.line([(x, y), (nx, ny)], v, w)
        if w >= 2:
            L.line([(x, y - w / 2), (nx, ny - w / 2)], v + 40)
        x, y = nx, ny
        ang += rs.uniform(-0.28, 0.28)
        if depth < 2 and i > 0 and rs.rand() < 0.62:
            branch(L, rs, x, y, ang + rs.choice([-1, 1]) * rs.uniform(0.4, 1.0), length * rs.uniform(0.3, 0.55), w * 0.6, v, leaf, depth + 1)
        if leaf and (depth > 0 or i > n * 0.35):
            leaves(L, rs, x, y, leaf[0] * rs.uniform(0.6, 1.1), int(leaf[1]), leaf[2], leaf[3], leaf[4])


def trunk(L, rs, x, top, base, w0, w1, v, lean=0, roots=True):
    """Cedar trunk: flared foot, vertical bark plates, light on the moon side."""
    side = 1 if x < MOON[0] else -1
    n = 40
    prof = []
    for i in range(n + 1):
        t = i / n
        w = w1 + (w0 - w1) * t + (w0 * 0.9 * max(0, t - 0.84) / 0.16 if roots else 0) * max(0, t - 0.84) / 0.16
        prof.append((x + lean * (1 - t) + 1.5 * math.sin(t * 9 + x), top + (base - top) * t, w))
    L.poly([(cx - w, y) for cx, y, w in prof] + [(cx + w, y) for cx, y, w in prof[::-1]], v)
    for _ in range(int(w0 * 16)):
        u = rs.uniform(-0.96, 0.96)
        i0 = rs.randint(0, n - 3)
        i1 = min(n, i0 + rs.randint(2, 9))
        lit = np.clip(0.5 + 0.5 * u * side, 0, 1) ** 2.6
        val = v * 0.4 + lit * 150 * rs.uniform(0.35, 1.0) if rs.rand() < 0.62 else v * 0.25
        L.line([(cx + w * u, y) for cx, y, w in prof[i0:i1]], np.clip(val, 2, 240), 1)


def finish(L, pal, reach, base, gain, rimgain, seed):
    xs, ys = grid()
    m, v = L.mask, L.val
    k = light(xs, ys, reach)
    sx = np.where(xs < MOON[0], -1, 1)
    open_side = np.where(sx < 0, ~np.roll(m, -1, axis=1), ~np.roll(m, 1, axis=1)) | (~np.roll(m, 1, axis=0) & (ys > MOON[1]))
    val = v * (base + gain * k) + rimgain * (m & open_side) * k ** 1.3 + 0.05 * (noise(TW, TH, 3, seed, 2) - 0.5)
    return val, m


def grove():
    """Middle distance: slim cedars on both banks and the great cedar right of the gate."""
    rs = np.random.RandomState(12)
    L = Layer()
    for s, xs0 in ((-1, (88, 118, 141, 166, 186)), (1, (446, 528, 558, 590, 620))):
        for x in xs0:
            b = 262 + abs(x - 322) * 0.10 + rs.uniform(-4, 8)
            trunk(L, rs, x, -EY, b, rs.uniform(3.4, 6), rs.uniform(2.2, 3.6), 54, rs.uniform(-6, 6))
            for _ in range(8):
                y = rs.uniform(-20, 130)
                branch(L, rs, x, y, (0 if rs.rand() < 0.5 else math.pi) + rs.uniform(-0.1, 0.5), rs.uniform(14, 34), 1.5, 44, (6, 13, 34, 190, (2, 4)))
    # banks
    for s, edge in ((-1, 214), (1, 424)):
        pts = [(edge + s * t * 330, 270 - 20 * smooth(0, 1, np.array(t)) + rs.uniform(-2, 2) - 8 * t) for t in np.linspace(0, 1, 60)]
        L.poly(pts + [(edge + s * 330, VH + EY), (edge - s * 4, 278), (edge, 272)], 46)
        for _ in range(420):
            t = rs.rand() ** 1.2
            x, y = edge + s * t * 300, 271 - 26 * t + rs.uniform(-2, 34 * t + 4)
            h = rs.uniform(3, 8)
            L.line([(x, y), (x + rs.uniform(-2.5, 2.5), y - h)], rs.randint(40, 150))
        for _ in range(16):
            t = rs.uniform(0.05, 0.8)
            x, y = edge + s * t * 280, 269 - 20 * t + rs.uniform(0, 12)
            r = rs.uniform(3, 8)
            L.disc(x, y, r, 40, r * 0.6)
            L.disc(x - s * r * 0.25, y - r * 0.25, r * 0.6, 120, r * 0.28)
    # the great cedar
    trunk(L, rs, 482, -EY, 292, 17, 12, 50, 8)
    for y, a, ln in ((20, math.pi + 0.25, 84), (54, math.pi + 0.1, 60), (8, 0.3, 80), (70, 0.15, 60), (-10, math.pi + 0.5, 96)):
        branch(L, rs, 482 + (10 if math.cos(a) > 0 else -10), y, a, ln, 5, 40, (9, 22, 26, 225, (2, 5)))
    for y in (166, 169, 172, 175):                              # sacred rope around it
        L.line([(467 - (y - 166) * .2, y), (482, y + 4), (498 + (y - 166) * .2, y)], 150 if y % 2 else 235, 2)
    val, m = finish(L, MID, 360, 0.55, 1.0, 0.24, 6)
    xs, ys = grid()
    val = val + 0.13 * smooth(150, 262, ys) * light(xs, ys, 300) * (ys < 285)
    return rgba(ramp(val, MID, 0.6), m)


def frame():
    """Foreground: almost black foliage, roots and vines around the opening, softly lit towards the moon."""
    rs = np.random.RandomState(23)
    L = Layer()
    xs, ys = grid()
    L.rect(-EX, -EY, 24, VH + EY, 3)
    L.rect(624, -EY, VW + EX, VH + EY, 3)
    # two trunks, half out of the picture
    trunk(L, rs, 44, -EY, VH + 30, 44, 34, 30, -8)
    trunk(L, rs, 606, -EY, VH + 30, 38, 30, 26, 10)
    trunk(L, rs, -60, -EY, VH + 30, 46, 40, 10, 0)
    trunk(L, rs, 708, -EY, VH + 30, 46, 40, 10, 0)
    # limbs crossing the top
    for x, y, a, ln, w in ((60, 60, -0.35, 190, 11), (52, 12, 0.12, 230, 9), (70, 110, -0.6, 110, 6), (590, 30, math.pi - 0.06, 190, 9),
                           (596, 84, math.pi + 0.35, 120, 7), (600, -10, math.pi - 0.2, 240, 8), (580, 130, math.pi + 0.55, 70, 5)):
        branch(L, rs, x, y, a, ln, w, 22, (13, 24, 8, 170, (3, 7)))
    for _ in range(150):                                        # canopy
        x = rs.uniform(-EX, VW + EX)
        depth = 26 + 70 * (abs(x - 322) / 330) ** 1.5
        leaves(L, rs, x, rs.uniform(-EY, depth), rs.uniform(12, 24), 34, 5, 150, (3, 8))
    for s in (-1, 1):                                           # walls of leaves on both sides
        for _ in range(110):
            t = rs.rand()
            x = 322 + s * rs.uniform(262 - 20 * math.sin(t * 3.1), 440)
            leaves(L, rs, x, t * VH, rs.uniform(12, 24), 26, 4, 105, (3, 8))
    # hanging vines
    for _ in range(64):
        x = rs.choice([rs.uniform(60, 250), rs.uniform(392, 610)]) if rs.rand() < 0.86 else rs.uniform(250, 392)
        y0 = 4 + 46 * (abs(x - 322) / 270) ** 1.4
        ln = rs.uniform(22, 92) * (0.45 + 0.8 * abs(x - 322) / 300)
        px = x
        for j in range(int(ln)):
            px += rs.uniform(-0.28, 0.28)
            L.line([(px, y0 + j), (px, y0 + j + 1)], 30 + 40 * rs.rand())
            if rs.rand() < 0.34:
                d = rs.choice([-1, 1])
                L.poly([(px, y0 + j), (px + d * 2.5, y0 + j + 0.5), (px + d * 3.4, y0 + j + 3), (px + d, y0 + j + 2)], rs.randint(24, 150))
    # ground: mound, stones, roots, grass
    prof = lambda x: 322 - 52 * np.clip((abs(x - 300) - 70) / 270, 0, 1) ** 1.25
    xx = np.arange(-EX, VW + EX + 4, 4)
    L.poly([(-EX, VH + EY)] + [(x, prof(x) + rs.uniform(-2, 2)) for x in xx] + [(VW + EX, VH + EY)], 16)
    for _ in range(46):
        x = rs.uniform(-60, 700)
        y, r = prof(x) + rs.uniform(2, 34), rs.uniform(4, 13)
        L.disc(x, y, r, 14, r * 0.55)
        L.disc(x + (2 if x < 322 else -2), y - r * 0.22, r * 0.7, 62, r * 0.25)
    for _ in range(20):
        x = rs.choice([rs.uniform(60, 220), rs.uniform(420, 600)])
        a = (0.15 if x < 322 else math.pi - 0.15) + rs.uniform(-0.2, 0.3)
        branch(L, rs, x, prof(x) + 5, a, rs.uniform(30, 80), rs.uniform(2, 5), 30, None, 1)
    for _ in range(1500):
        x = rs.uniform(-EX, VW + EX)
        y = prof(x) + rs.uniform(-1, 40)
        h = rs.uniform(4, 14)
        L.line([(x, y), (x + rs.uniform(-1, 1), y - h * 0.6), (x + rs.uniform(-4, 4), y - h)], rs.randint(6, 130) * (0.35 + 0.65 * max(0, 1 - abs(x - 322) / 260)))
    # stone lantern on the left bank
    x, y = 206, 312
    L.rect(x - 8, y - 4, x + 8, y + 3, 60)
    L.rect(x - 4, y - 26, x + 4, y - 4, 48)
    L.line([(x + 3, y - 26), (x + 3, y - 4)], 170)
    L.poly([(x - 10, y - 26), (x + 10, y - 26), (x + 7, y - 30), (x - 7, y - 30)], 90)
    L.rect(x - 7, y - 42, x + 7, y - 30, 44)
    L.poly([(x - 14, y - 41), (x - 11, y - 45), (x - 4, y - 52), (x + 4, y - 52), (x + 11, y - 45), (x + 14, y - 41)], 56)
    L.line([(x + 4, y - 52), (x + 11, y - 45), (x + 14, y - 41)], 210)
    L.disc(x, y - 54, 2.4, 120)
    val, m = finish(L, NEAR, 400, 0.42, 1.05, 0.22, 16)
    fx = (xs - x) / 46
    near_l = np.exp(-(fx ** 2 + ((ys - y + 30) / 34) ** 2))
    val = val + near_l * (0.14 + 0.5 * L.val)
    # the outside sinks into black
    val = val * (1 - 0.72 * smooth(200, 350, np.abs(xs - 322))) * (1 - 0.5 * smooth(325, 365, ys))
    img = ramp(val, NEAR, 0.6).copy()
    for yy in range(y - 40, y - 32):
        for xw in range(x - 4, x + 5):
            if xw != x:
                img[yy + EY, xw + EX] = rgb(("FFE2B0", "FFB768", "E9763C")[min(2, abs(yy - (y - 36)) // 2)])
    return rgba(img, m)


def mist():
    W, H = 1280, 110
    n = noise(W, H, 90, 41, 5, (2.2, 0.55), wrap=True)
    ys = np.arange(H)[:, None] / H
    a = smooth(0.40, 0.78, n) * np.sin(np.pi * ys) ** 1.3
    return rgba(flat("B84A48", H, W), steps(a * 0.46, 26, 0.5))


def rays():
    """Light falling from the moon through the branches."""
    xs, ys = grid()
    ang = np.degrees(np.arctan2(xs - MOON[0], ys - MOON[1] + 70))
    n = np.interp(ang, np.linspace(-90, 90, 181), np.convolve(np.random.RandomState(6).rand(189), np.ones(3) / 3, "same")[4:185])
    d = np.hypot(xs - MOON[0], ys - MOON[1])
    a = smooth(0.52, 0.80, n) * smooth(30, 90, d) * np.clip(1 - d / 270, 0, 1) * (np.abs(ang) < 74)
    return rgba(flat("FF5A48", TH, TW), steps(blur(a, 2.2) * 0.30, 28, 0.5))


def sprites():
    out = {}
    # a pair of eyes in the dark: closed, slit, half, open
    E = np.zeros((9, 104, 4), np.uint8)
    for f, op in enumerate((0.0, 0.3, 0.65, 1.0)):
        for s in (-1, 1):
            for y in range(9):
                for x in range(10):
                    u, w = (x - 4.5) / 5.0, (y - 4 - s * (x - 4.5) * 0.26)
                    hgt = 3.1 * op * math.sqrt(max(0, 1 - u * u))
                    if op and abs(w) <= hgt:
                        c = "FFE9D2" if abs(x - 4.5) < 1 and abs(w) < hgt * 0.5 else "FF3A30" if abs(w) < hgt * 0.75 else "A30F18"
                        if abs(x - 4.5) < 0.6:
                            c = "2A0308"
                        E[y, f * 26 + (1 if s < 0 else 15) + x] = rgb(c) + (255,)
    out["eyes"] = E
    crow = [["....##........", ".....##.......", "......##......", "#.....###..##.", ".############o", "..########....", "....###.......", "..............", ".............."],
            ["..............", "...###........", "....####......", "#....####..##.", ".############o", "..########....", "....###.......", "..............", ".............."],
            ["..............", "..............", "..............", "#..#####...##.", ".############o", "..########....", "....###.......", "..............", ".............."],
            ["..............", "..............", "..............", "#..........##.", ".############o", "..#########...", "....######....", "....###.......", "...##........."]]
    C = np.zeros((9, 56, 4), np.uint8)
    for f, fr in enumerate(crow):
        for y, row in enumerate(fr):
            for x, ch in enumerate(row):
                if ch != ".":
                    C[y, f * 14 + x] = rgb("0A0306" if ch == "#" else "3B0E18") + (255,)
    out["crow"] = C
    ys, xs = np.mgrid[0:64, 0:64] - 31.5
    g = np.clip(1 - np.hypot(xs, ys) / 31, 0, 1) ** 2
    out["glow"] = rgba(flat("FF8A4A", 64, 64), steps(g * 0.8, 24))
    return out


def build():
    t = {"sky": sky(), "temple": temple()}
    base = Image.fromarray(t["sky"], "RGBA")
    base.alpha_composite(Image.fromarray(np.ascontiguousarray(t["temple"]), "RGBA"))
    t["lake"] = lake(np.asarray(base))
    t.update(grove=grove(), frame=frame(), mist=mist(), rays=rays(), **sprites())
    return t


def compose(t):
    im = Image.new("RGBA", (VW, VH), (0, 0, 0, 255))
    for n in ("sky", "temple", "lake"):
        over(im, t[n], -EX, -EY)
    over(im, t["mist"], -200, 186)
    over(im, t["grove"], -EX, -EY)
    over(im, t["mist"], -620, 214)
    over(im, t["rays"], -EX, -EY)
    over(im, t["frame"], -EX, -EY)
    over(im, t["eyes"][:, 78:104], 566, 214)
    for x, y, f in ((250, 70, 0), (268, 62, 2), (280, 78, 1)):
        over(im, t["crow"][:, f * 14:f * 14 + 14], x, y)
    return im


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview")
    a = ap.parse_args()
    t = build()
    for k, v in t.items():
        save("scene_menu", k, v)
    if a.preview:
        compose(t).resize((VW * 2, VH * 2), Image.NEAREST).convert("RGB").save(a.preview)
