"""Connection scene "the veil": a city at night, a figure on a rooftop, and a black veil that comes down as the game loads.

Original artwork, black and red, no writing. client/.../scene/VeilScene.java moves the layers and lowers the veil.
Run: python tools/scenes/gen_veil_scene.py [--preview out.png]

Layers, far to near:
  sky, city (TW x TH, at (-EX, -EY))     sky with the moon, two rows of towers
  haze (1280x90, tiles in x)             translucent
  roof (TW x TH)                         foreground rooftop: the loading bar sits on it
  veil (1280x96, tiles in x)             lower edge of the veil: solid on top, running drips below
  figure (4 frames 34x58)                coat moving in the wind
The crow and the eyes come from the menu scene.
"""
from __future__ import annotations

import argparse
import math

import numpy as np
from PIL import Image

from gen_menu_scene import sprites
from paint import *

MOON, MR = (176, 152), 62
BLOCK = 218                                        # top of the raised block the figure stands on
SKY = ["07030A", "0D040C", "15060F", "1F0812", "2C0B16", "3C0F1B", "501421", "681C29", "842833", "A23A3F", "BF5450", "D87466"]
FAR = ["1A070F", "240A14", "300D19", "3F121F", "511827", "672230"]
NEAR = ["07030A", "0C040C", "130610", "1C0915", "290D1B", "3B1322", "54202C", "7A3438"]
FRONT = ["040206", "070308", "0B040B", "11060F", "190913", "240D19", "341320", "4C1B28", "6E2A31", "9A4340", "CC6E5C"]


def light(xs, ys, reach):
    return np.clip(1 - np.hypot(xs - MOON[0], ys - MOON[1]) / reach, 0, 1)


def sky():
    xs, ys = grid()
    d = np.hypot(xs - MOON[0], ys - MOON[1])
    n = noise(TW, TH, 70, 17, 5, (2.4, 0.6))
    v = 0.08 + 0.44 * smooth(-40, 290, ys) + 0.46 * np.clip(1 - (d - MR) / 170, 0, 1) ** 2.1
    v = v - 0.17 * smooth(0.45, 0.70, n) + np.clip(n - np.roll(n, 3, axis=0), -0.05, 0.05) * 5 * (0.3 + light(xs, ys, 280))
    img = ramp(v, SKY, 0.8).copy()
    mn = noise(TW, TH, 22, 5, 4)
    mv = 0.84 - 0.28 * smooth(0.46, 0.64, mn) - 0.2 * (d / MR) ** 4
    moon = ramp(mv, ["8E2C33", "AE4141", "BC4E4A", "C95B52", "DE7B6A", "EC9C86", "F6BEA5", "FDDCC6"], 0.35)
    img[d <= MR] = moon[d <= MR]
    band = smooth(0.52, 0.70, noise(TW, TH, 40, 33, 4, (3.4, 0.4))) * (d <= MR)
    cut = steps(band * 0.85, 6)[..., None] / 255.0
    return rgba((img * (1 - cut) + np.array(rgb("7A2730")) * cut).astype(np.uint8), np.ones((TH, TW), bool))


def tower(L, win, rs, x, w, top, base, v, detail, lit, warm):
    """One building: body, side face away from the moon, roof gear, rows of windows."""
    side = 1 if x + w / 2 < MOON[0] else -1
    L.rect(x, top, x + w, base, v)
    sw = max(2, int(w * 0.24))
    L.rect(x + w - sw, top, x + w, base, v + 26) if side > 0 else L.rect(x, top, x + sw, base, v + 26)
    L.line([(x, top), (x + w, top)], v + 90)
    kind = rs.randint(0, 5)
    if detail:
        if kind == 0:
            L.rect(x + w * 0.25, top - 7, x + w * 0.7, top, v - 8)
            L.line([(x + w * 0.25, top - 7), (x + w * 0.7, top - 7)], v + 70)
        elif kind == 1:
            L.line([(x + w * 0.5, top), (x + w * 0.5, top - rs.randint(14, 30))], v + 30)
            L.line([(x + w * 0.5 - 3, top - 9), (x + w * 0.5 + 3, top - 9)], v + 30)
        elif kind == 2:                                            # water tank
            L.rect(x + 4, top - 9, x + 13, top - 3, v)
            L.line([(x + 5, top - 3), (x + 5, top)], v)
            L.line([(x + 12, top - 3), (x + 12, top)], v)
            L.line([(x + 4, top - 9), (x + 13, top - 9)], v + 80)
        elif kind == 3:
            L.poly([(x, top), (x + w * 0.5, top - w * 0.3), (x + w, top)], v)
    sx, sy = (3, 4) if not detail else ((4, 6) if rs.rand() < 0.5 else (5, 5))
    if rs.rand() < 0.22 and detail:                                # floors of glass
        for y in range(int(top) + 5, int(base), 7):
            if rs.rand() < 0.6:
                a, b = sorted(rs.randint(2, max(4, int(w) - 2), 2))
                for xx in range(int(x) + a, int(x) + b):
                    if (xx - int(x)) % 6:
                        win.append((xx, y, 1, 2, rs.choice(warm)))
        return
    for y in range(int(top) + 4, int(base), sy):
        dense = rs.rand() * lit * 2
        for xx in range(int(x) + 3, int(x + w) - 2, sx):
            if rs.rand() < dense:
                win.append((xx, y, sx - 2 if detail else 1, 2 if detail else 1, rs.choice(warm)))


def city():
    xs, ys = grid()
    rs = np.random.RandomState(29)
    out = np.zeros((TH, TW, 4), np.uint8)
    for row, (pal, hmin, hmax, wmin, wmax, v, lit, warm) in enumerate([
            (FAR, 150, 226, 16, 38, 60, 0.16, ["8A3A3C", "A84C44", "70303A"]),
            (NEAR, 176, 262, 26, 58, 54, 0.22, ["FFC07A", "F09A54", "D8703F", "B5443A", "FFE0B0"])]):
        L, win = Layer(), []
        x = -EX
        while x < VW + EX:
            w = rs.randint(wmin, wmax)
            c = abs(x + w / 2 - 300) / 360
            top = rs.uniform(hmin, hmax) - (34 if row else 44) * min(1.3, c) ** 1.4 * (1 if row else 0.5)
            near_moon = max(0.0, 1 - abs(x + w / 2 - MOON[0]) / 130)   # keep the sky open behind the figure
            top = top + (90 if row else 74) * near_moon ** 0.6
            tower(L, win, rs, x, w, int(top), VH + EY, v + rs.randint(-10, 10), row == 1, lit, warm)
            x += w + (rs.randint(0, 9) if row else rs.randint(-4, 3))
        if row == 0:                                               # lattice tower
            cx, top, base = 428, 70, 262
            for s in (-1, 1):
                L.line([(cx + s * 25 * (t ** 2.1) + s, top + 26 + (base - top - 26) * t) for t in np.linspace(0, 1, 30)], 120, 2)
            for t in np.linspace(0.06, 1, 17):
                hw, y = 25 * t ** 2.1 + 1, top + 26 + (base - top - 26) * t
                L.line([(cx - hw, y), (cx + hw, y)], 96)
                t2 = min(1, t + 0.058)
                h2, y2 = 25 * t2 ** 2.1 + 1, top + 26 + (base - top - 26) * t2
                L.line([(cx - hw, y), (cx + h2, y2)], 78)
                L.line([(cx + hw, y), (cx - h2, y2)], 78)
            L.rect(cx - 6, 142, cx + 6, 147, 110)
            L.line([(cx, top), (cx, top + 28)], 130)
            win += [(cx, top, 1, 2, "FF4A40"), (cx - 5, 144, 2, 1, "FFB070"), (cx + 2, 144, 2, 1, "FFB070")]
        m = L.mask
        val = L.val * (0.7 + 0.8 * light(xs, ys, 420)) + 0.30 * smooth(190, 320, ys) * (1.2 - 0.5 * row) + 0.03 * (noise(TW, TH, 4, 3, 2) - 0.5)
        edge = m & ~np.roll(m, 1, axis=0)
        val = val + 0.18 * edge * light(xs, ys, 360)
        img = ramp(val, pal, 0.6).copy()
        for (wx, wy, ww, wh, c) in win:
            a, b = wy + EY, wx + EX
            if 0 <= a < TH - 2 and 0 <= b < TW - ww and m[a, b]:
                img[a:a + wh, b:b + ww] = rgb(c)
        out[m] = np.dstack([img, np.full((TH, TW), 255, np.uint8)])[m]
    # glow of the streets
    g = steps(smooth(232, 350, ys) * 0.5, 20, 0.6)[..., None] / 255.0
    out[..., :3] = (out[..., :3] * (1 - g) + np.array(rgb("5A1622")) * g).astype(np.uint8)
    return out


def haze():
    W, H = 1280, 90
    n = noise(W, H, 80, 51, 5, (2.4, 0.5), wrap=True)
    a = smooth(0.40, 0.78, n) * np.sin(np.pi * np.arange(H)[:, None] / H) ** 1.2
    return rgba(flat("8E2C38", H, W), steps(a * 0.45, 24, 0.5))


def roof():
    """Rooftop: parapet across the picture, raised on the left where the figure stands, pipes, fence, aerials."""
    xs, ys = grid()
    rs = np.random.RandomState(8)
    L = Layer()
    L.rect(-EX, 306, VW + EX, VH + EY, 22)
    L.rect(-EX, 302, VW + EX, 306, 70)
    L.line([(-EX, 302), (VW + EX, 302)], 220)
    b = BLOCK                                                       # raised block
    L.rect(-EX, b + 4, 206, 306, 26)
    L.rect(-EX, b, 211, b + 4, 74)
    L.line([(-EX, b), (211, b)], 250)
    L.line([(206, b + 4), (206, 302)], 170)
    L.line([(205, b + 4), (205, 302)], 70)
    for y in range(b + 12, 302, 10):                                # brickwork
        for x in range(-EX + (y // 10 % 2) * 9, 204, 18):
            if rs.rand() < 0.55:
                L.line([(x, y), (min(204, x + rs.randint(6, 15)), y)], rs.randint(34, 78))
    L.rect(120, 246, 150, 268, 12)
    for y in range(248, 268, 3):
        L.line([(122, y), (148, y)], 84)
    L.line([(176, b + 4), (176, 302)], 78, 2)
    for y in range(b + 10, 302, 22):
        L.line([(174, y), (179, y)], 130)
    for x in range(500, VW + EX, 13):                               # fence on the right
        L.line([(x, 268), (x, 302)], 64)
    for y in (268, 284):
        L.line([(500, y), (VW + EX, y)], 130)
    for x in range(500, VW + EX, 5):
        L.line([(x, 284), (x + 16, 268)], 34)
        L.line([(x, 268), (x + 16, 284)], 34)
    L.rect(566, 238, 612, 302, 24)                                  # stair head and tank
    L.rect(562, 234, 616, 238, 60)
    L.line([(562, 234), (616, 234)], 220)
    L.line([(566, 238), (566, 302)], 150)
    L.rect(578, 262, 594, 302, 8)
    for s in (0, 22):
        L.line([(580 + s * 0.8, 234), (580 + s * 0.8, 224)], 40, 2)
    L.poly([(574, 224), (604, 224), (604, 202), (589, 196), (574, 202)], 34)
    L.line([(574, 224), (574, 202), (589, 196), (604, 202)], 190)
    for y in (208, 216):
        L.line([(574, y), (604, y)], 16)
    L.line([(52, b), (52, b - 58)], 60)                              # aerial
    for y, w in ((b - 55, 13), (b - 48, 10), (b - 41, 8)):
        L.line([(52 - w, y), (52 + w, y)], 90)
    pts = [(52 + (574 - 52) * t, b - 50 + 38 * t + 26 * 4 * t * (1 - t)) for t in np.linspace(0, 1, 60)]
    L.line(pts, 30)
    for _ in range(90):
        x, y = rs.uniform(-EX, VW + EX), rs.uniform(309, 350)
        L.line([(x, y), (x + rs.uniform(3, 20), y)], rs.randint(8, 46))
    m = L.mask
    val = L.val * (0.55 + 0.75 * light(xs, ys, 420)) * (1 - 0.75 * smooth(306, 345, ys)) + 0.03 * (noise(TW, TH, 3, 9, 2) - 0.5)
    return rgba(ramp(val, FRONT, 0.5), m)


def veil():
    """Edge of the veil: thick black liquid, long drips, thin dark-red sheen on the rims."""
    W, H = 1280, 96
    rs = np.random.RandomState(3)
    ln = 16 + 18 * noise(W, 1, 60, 5, 3, wrap=True)[0]
    x = np.arange(W)
    for _ in range(120):
        c, w, h = rs.uniform(0, W), rs.uniform(1.6, 6.5), rs.uniform(8, 56) * rs.rand() ** 0.6
        d = np.abs((x - c + W / 2) % W - W / 2)
        ln = np.maximum(ln, (18 + h) * np.clip(1 - (d / w) ** 3, 0, 1) ** 0.5 + 10 * np.exp(-(d / (w * 2.4)) ** 2) + 6)
    ys = np.arange(H)[:, None] + 0.5
    m = ys <= ln[None, :]
    dist = ln[None, :] - ys
    out = np.zeros((H, W, 4), np.uint8)
    out[m] = rgb("040206") + (255,)
    sheen = noise(W, H, 12, 14, 3, (0.5, 3), wrap=True)
    out[m & (sheen > 0.62) & (dist < 40)] = rgb("0D040B") + (255,)
    rim = m & ~(np.roll(m, -1, axis=0) & np.roll(m, -1, axis=1))
    rim[-1] = False
    out[rim] = rgb("6E1A26") + (255,)
    out[m & (dist < 1.2)] = rgb("C23A3C") + (255,)
    # shadow under the edge
    sh = ~m & (ys <= ln[None, :] + 9)
    out[sh] = rgb("040206") + (0,)
    a = steps(np.clip(1 - (ys - ln[None, :]) / 9, 0, 1) * 0.55 * np.ones((H, W)), 8)
    out[sh, 3] = a[sh]
    return out


def figure():
    """Someone seen from behind, hands in pockets, long dark coat lifted by the wind. Four frames."""
    F = []
    for f in range(4):
        L = Layer(34, 58, 0, 0)
        ph = f * math.pi / 2
        for s in (-1, 1):                                          # legs
            L.poly([(15 + s * 3 - 2, 36), (15 + s * 3 + 2, 36), (15 + s * 3.6 + 1.8, 57), (15 + s * 3.6 - 2, 57)], 40)
            L.rect(15 + s * 3.6 - 2.6, 55, 15 + s * 3.6 + 2, 58, 18)
        hem = [(9 + i * 2.1, 49 + i * 0.35 - 0.10 * i * i + 1.3 * math.sin(ph + i * 0.8)) for i in range(11)]   # long coat
        L.poly([(9.5, 24), (21.5, 24), (23.5, 34), (27 + 0.6 * math.sin(ph), 40)] + hem[::-1] + [(8.6, 36)], 62)
        L.poly([(15, 50), (16.5, 38), (18.5 + 0.5 * math.sin(ph), 50)], 20)
        L.poly([(8.5, 14), (13, 11.5), (18, 11.5), (22, 14), (22.5, 26), (21, 35), (9.5, 35), (8, 26)], 74)
        L.poly([(8.5, 14), (6.6, 22), (7, 31), (10, 33), (10.5, 20)], 56)
        L.poly([(22, 14), (24, 22), (23.4, 31), (20.6, 33), (20, 20)], 110)
        L.rect(12.5, 9.5, 18.5, 12.5, 100)                         # collar
        L.disc(15.5, 6.2, 4, 46, 4.6)
        for i in range(7):                                         # untidy hair
            a = math.pi + i * math.pi / 6
            L.poly([(15.5 + 3.6 * math.cos(a) - 1.2, 5.4 + 3 * math.sin(a)), (15.5 + (6.4 + 0.4 * math.sin(ph + i)) * math.cos(a) + 1, 5.6 + 5.6 * math.sin(a)), (15.5 + 3.6 * math.cos(a) + 1.4, 6 + 3 * math.sin(a))], 46)
        m, v = L.mask, L.val
        right = m & ~np.roll(m, -1, axis=1)
        top = m & ~np.roll(m, 1, axis=0)
        val = v * 0.5 + 0.16 * right + 0.10 * top
        F.append(rgba(ramp(val, FRONT, 0.2), m))
    return np.concatenate(F, axis=1)


def build():
    return dict(sky=sky(), city=city(), haze=haze(), roof=roof(), veil=veil(), figure=figure())


def veil_edge(x, level):
    """Height of the veil above column x (a dome: lower on the sides); mirrored in VeilScene.java."""
    return level + 62 * ((x - 320) / 320.0) ** 2


def compose(t, level=40, f=0):
    s = sprites()
    im = Image.new("RGBA", (VW, VH), (0, 0, 0, 255))
    over(im, t["sky"], -EX, -EY)
    over(im, t["city"], -EX, -EY)
    over(im, t["haze"], -300, 216)
    for x, y, fr in ((330, 150, 0), (350, 138, 1), (372, 158, 2), (392, 144, 3)):
        over(im, s["crow"][:, fr * 14:fr * 14 + 14], x, y)
    for x in range(-4, VW, 4):
        y = int(veil_edge(x, level)) - 20
        over(im, np.broadcast_to(np.array([4, 2, 6, 255], np.uint8), (max(1, y), 4, 4)), x, 0) if y > 0 else None
        u = (x + 400) % 1280
        over(im, t["veil"][:, u:u + 4], x, y)
    over(im, t["roof"], -EX, -EY)
    over(im, t["figure"][:, f * 34:f * 34 + 34], 157, BLOCK - 57)
    return im


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview")
    a = ap.parse_args()
    t = build()
    for k, v in t.items():
        save("scene_veil", k, v)
    if a.preview:
        compose(t).resize((VW * 2, VH * 2), Image.NEAREST).convert("RGB").save(a.preview)
