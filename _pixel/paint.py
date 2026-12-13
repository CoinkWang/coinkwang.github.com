"""Tiny pixel painter for the `pixel` theme's 112x84 album scenes.

Colours are hex strings or RGB tuples; `Mix(c0, c1, t)` ordered-dithers
between two colours with a 4x4 Bayer matrix, keeping the handmade retro
texture without smooth anti-aliased gradients.
"""
import math
import struct
import zlib

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

_RGB_CACHE = {}


def hexrgb(h):
    rgb = _RGB_CACHE.get(h)
    if rgb is None:
        s = h.lstrip("#")
        rgb = tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
        _RGB_CACHE[h] = rgb
    return rgb


class Mix:
    """Ordered Bayer dither between `c0` (t=0) and `c1` (t=1)."""
    __slots__ = ("c0", "c1", "t")

    def __init__(self, c0, c1, t):
        self.c0 = c0 if isinstance(c0, tuple) else hexrgb(c0)
        self.c1 = c1 if isinstance(c1, tuple) else hexrgb(c1)
        self.t = max(0.0, min(1.0, float(t)))


def resolve(v, x, y):
    if v is None:
        return None
    if isinstance(v, Mix):
        return v.c1 if BAYER[y % 4][x % 4] < round(v.t * 16) else v.c0
    if isinstance(v, str):
        return hexrgb(v)
    return v


class Canvas:
    def __init__(self, w, h, fill="#000000"):
        self.w, self.h = w, h
        self.px = [[resolve(fill, x, y) for x in range(w)] for y in range(h)]

    def put(self, x, y, v):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h and v is not None:
            self.px[y][x] = resolve(v, x, y)

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[y][x]
        return None

    def rect(self, x0, y0, x1, y1, v):
        for y in range(int(y0), int(y1)):
            for x in range(int(x0), int(x1)):
                self.put(x, y, v)

    def frame(self, x0, y0, x1, y1, v, t=1):
        self.rect(x0, y0, x1, y0 + t, v)
        self.rect(x0, y1 - t, x1, y1, v)
        self.rect(x0, y0, x0 + t, y1, v)
        self.rect(x1 - t, y0, x1, y1, v)

    def ellipse(self, cx, cy, rx, ry, v):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx = (x + 0.5 - cx) / max(rx, 0.01)
                dy = (y + 0.5 - cy) / max(ry, 0.01)
                if dx * dx + dy * dy <= 1.0:
                    self.put(x, y, v)

    def ring(self, cx, cy, r, v, t=1):
        for y in range(int(cy - r) - 2, int(cy + r) + 3):
            for x in range(int(cx - r) - 2, int(cx + r) + 3):
                d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
                if r - t <= d <= r:
                    self.put(x, y, v)

    def poly(self, pts, v):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(math.ceil(max(ys))) + 1):
            sy = y + 0.5
            xs = []
            n = len(pts)
            for i in range(n):
                (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
                if (y0 <= sy < y1) or (y1 <= sy < y0):
                    xs.append(x0 + (sy - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for a, b in zip(xs[0::2], xs[1::2]):
                for x in range(int(round(a)), int(round(b))):
                    self.put(x, y, v)

    def line(self, x0, y0, x1, y1, v, w=1):
        x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        err = dx + dy
        while True:
            for ox in range(w):
                for oy in range(w):
                    self.put(x0 + ox, y0 + oy, v)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def vgrad(self, y0, y1, c0, c1=None, x0=0, x1=None):
        """Vertical Bayer-dithered gradient. Pass two colours (c0, c1) or a
        list of >=2 colour stops as c0."""
        if isinstance(c0, (list, tuple)) and not (len(c0) == 3 and isinstance(c0[0], int)):
            stops = list(c0)
        else:
            stops = [c0, c1]
        x1 = self.w if x1 is None else x1
        n = len(stops) - 1
        span = max(1, (y1 - y0 - 1))
        for y in range(int(y0), int(y1)):
            u = (y - y0) / span * n
            i = min(n - 1, int(u))
            m = Mix(stops[i], stops[i + 1], u - i)
            for x in range(int(x0), int(x1)):
                self.put(x, y, m)

    def radial(self, cx, cy, r, c_in, c_out, ry=None):
        ry = ry or r
        for y in range(int(cy - ry), int(cy + ry) + 1):
            for x in range(int(cx - r), int(cx + r) + 1):
                d = math.hypot((x + 0.5 - cx) / r, (y + 0.5 - cy) / ry)
                if d <= 1:
                    self.put(x, y, Mix(c_in, c_out, d))

    def sprite(self, x, y, rows, palette, flip=False):
        for j, row in enumerate(rows):
            if flip:
                row = row[::-1]
            for i, ch in enumerate(row):
                if ch in palette:
                    self.put(x + i, y + j, palette[ch])

    def ridge(self, x0, x1, base, amp, seed, v, step=3):
        """A bumpy silhouette (tree line, hills) from `base` down to the bottom."""
        h = []
        s = seed
        for _ in range(x0, x1):
            s = (s * 1103515245 + 12345) & 0x7FFFFFFF
            h.append(s % 1000 / 1000.0)
        # smooth into clumps
        prof = []
        for i in range(len(h)):
            k = h[max(0, i - step):i + step + 1]
            prof.append(sum(k) / len(k))
        for i, x in enumerate(range(x0, x1)):
            top = int(base - amp * (0.5 + 0.5 * math.sin(i / 5.3 + seed) * 0.6 + (prof[i] - 0.5) * 1.4))
            for y in range(top, self.h):
                self.put(x, y, v)


def write_png(path, canvas, palette=None, scale=1):
    w, h = canvas.w * scale, canvas.h * scale
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            px = canvas.px[y // scale][x // scale]
            raw.extend(palette[px] if palette is not None else px)

    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def write_png_rgba(path, w, h, pixels):
    """pixels: rows of (r, g, b, a) tuples."""
    raw = bytearray()
    for row in pixels:
        raw.append(0)
        for px in row:
            raw.extend(px)

    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)
