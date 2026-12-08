"""Small pixel-art painting kit shared by the menu scene generators (numpy + Pillow only)."""
from __future__ import annotations

import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GUI = os.path.join(ROOT, "client", "src", "main", "resources", "assets", "cursed", "textures", "gui")

# Scene space: 640x360 units, 1 texel = 1 unit, plus a margin for parallax and other aspect ratios.
VW, VH = 640, 360
EX, EY = 110, 40
TW, TH = VW + 2 * EX, VH + 2 * EY

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def grid(w=TW, h=TH):
    """Scene coordinates of every texel centre."""
    ys, xs = np.mgrid[0:h, 0:w].astype(float)
    return xs - EX + 0.5, ys - EY + 0.5


def noise(w, h, cell, seed, octaves=3, stretch=(1, 1), wrap=False):
    """Value noise, 0..1. With wrap the result tiles horizontally."""
    rs = np.random.RandomState(seed)
    out, amp, tot = np.zeros((h, w)), 1.0, 0.0
    for o in range(octaves):
        cx, cy = max(1.0, cell * stretch[0] / 2 ** o), max(1.0, cell * stretch[1] / 2 ** o)
        nx, ny = max(1, int(round(w / cx))) if wrap else int(w / cx) + 2, int(h / cy) + 2
        g = rs.rand(ny + 1, nx + 1)
        if wrap:
            g[:, nx] = g[:, 0]
            fx = np.arange(w) * nx / w
        else:
            fx = np.arange(w) / cx
        fy = np.arange(h) / cy
        ix, iy = np.minimum(fx.astype(int), nx - 1), np.minimum(fy.astype(int), ny - 1)
        tx, ty = fx - ix, fy - iy
        tx, ty = tx * tx * (3 - 2 * tx), (ty * ty * (3 - 2 * ty))[:, None]
        a = g[iy][:, ix] * (1 - tx) + g[iy][:, ix + 1] * tx
        b = g[iy + 1][:, ix] * (1 - tx) + g[iy + 1][:, ix + 1] * tx
        out += amp * (a * (1 - ty) + b * ty)
        tot += amp
        amp *= 0.5
    return out / tot


def ramp(v, colours, dither=0.6):
    """0..1 values to a colour ramp, with narrow ordered dithering between steps."""
    h, w = v.shape
    b = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    i = np.floor(np.clip(v, 0, 1) * (len(colours) - 1) + 0.5 + (b - 0.47) * dither)
    pal = np.array([rgb(c) for c in colours], np.uint8)
    return pal[np.clip(i, 0, len(colours) - 1).astype(int)]


def steps(a, n=10, dither=0.8):
    """Alpha 0..1 to n dithered levels (0..255)."""
    h, w = a.shape
    b = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    return (np.clip(np.floor(np.clip(a, 0, 1) * n + 0.5 + (b - 0.47) * dither), 0, n) * 255 / n).astype(np.uint8)


def rgba(colour, alpha):
    if alpha.dtype == bool:
        alpha = alpha.astype(np.uint8) * 255
    return np.dstack([colour, alpha])


def flat(c, h, w):
    return np.broadcast_to(np.array(rgb(c), np.uint8), (h, w, 3))


def blur(a, r):
    return np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))) / 255.0


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


class Layer:
    """Painter's buffer: a value (0..255 light) and a coverage mask, in scene coordinates."""

    def __init__(self, w=TW, h=TH, ox=EX, oy=EY):
        self.v, self.m = Image.new("L", (w, h), 0), Image.new("L", (w, h), 0)
        self.dv, self.dm = ImageDraw.Draw(self.v), ImageDraw.Draw(self.m)
        self.o = (ox, oy)

    def _p(self, pts):
        return [(x + self.o[0], y + self.o[1]) for x, y in pts]

    def poly(self, pts, v):
        p = self._p(pts)
        self.dv.polygon(p, fill=int(v))
        self.dm.polygon(p, fill=255)

    def line(self, pts, v, width=1):
        p = self._p(pts)
        self.dv.line(p, fill=int(v), width=int(width))
        self.dm.line(p, fill=255, width=int(width))

    def disc(self, x, y, rx, v, ry=None):
        ry = rx if ry is None else ry
        x, y = x + self.o[0], y + self.o[1]
        self.dv.ellipse([x - rx, y - ry, x + rx, y + ry], fill=int(v))
        self.dm.ellipse([x - rx, y - ry, x + rx, y + ry], fill=255)

    def rect(self, x0, y0, x1, y1, v):
        self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], v)

    @property
    def val(self):
        return np.asarray(self.v) / 255.0

    @property
    def mask(self):
        return np.asarray(self.m) > 0


def save(folder, name, arr):
    d = os.path.join(GUI, folder)
    os.makedirs(d, exist_ok=True)
    Image.fromarray(np.ascontiguousarray(arr).astype(np.uint8), "RGBA").save(os.path.join(d, name + ".png"), optimize=True)


def over(dst, arr, x, y):
    im = Image.fromarray(np.ascontiguousarray(arr).astype(np.uint8), "RGBA")
    c = Image.new("RGBA", dst.size, (0, 0, 0, 0))
    c.paste(im, (int(x), int(y)))
    dst.alpha_composite(c)
