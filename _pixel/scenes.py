"""The eight album pictures (112 x 84, curated pixel palettes) for the About page."""
import math
from paint import Canvas, Mix

W, H = 112, 84

MAGPIE = [
    ".....HHHH...........................",
    "....Hkkkkk..........................",
    "...HkkkeHkk.........................",
    "kkkkkkkkkkkkk.......................",
    "..kkkkkkkkkkkkk.....................",
    "....kkkkkkkkkkkkkk..................",
    ".....kkkkkkkkkkkkkkkk...............",
    ".....kkkkkkkwwwwwkkkkk..............",
    ".....kkkkkkwwwwwwbbbbkk.............",
    ".....kkkkkkwwwwwbBBbbbkk............",
    ".....wwkkkkwwwwbBBbbbbbbk...........",
    ".....wwwwwwkkkkbbBBbbbbbkkt.........",
    ".....wwwwwwwwkkbbbBBbbbbbbk.........",
    "......wwwwwwwwwkkbbbbbbbbbkkk.......",
    "......wwwwwwwwwwwkkkbbbbbkkkkkk.....",
    ".......swwwwwwwwwwwkkkkkkkkkttttk....",
    "........sswwwwwwkkk........kkttttk..",
    "..........ssskkkkk...........kktttk.",
    "............k..k...............kkttk",
    "............k..k.................kkk",
    "...........kk.kk....................",
]

MAGPIE_PAL = {
    "k": "#1e242b",
    "H": "#384856",
    "e": "#c9d4da",
    "w": "#f0eee6",
    "s": "#c4ccc9",
    "b": "#2d5b75",
    "B": "#46809e",
    "t": "#25485b",
}

FAR_BIRD = [".00.00.", "0..0..0"]

CONTROLLER = [
    "kkkkkkkkkkkkkkkkkkkkkk",
    "kggggggggggggggggggggk",
    "kggkgggggggggggggggggk",
    "kgkkkgggddgddggrrgrrgk",
    "kggkgggggggggggrrgrrgk",
    "kggggggggggggggggggggk",
    "kkkkkkkkkkkkkkkkkkkkkk",
]

HERO = [  # the little platformer on the TV
    ".rr.",
    "rssr",
    ".rr.",
    "rbbr",
    ".bb.",
    "n..n",
]

SHUTTLE = [
    "k.k.k.k.k",
    "kwkwkwkwk",
    ".kwkwkwk.",
    ".kwwwwwk.",
    "..kwwwk..",
    "..krrrk..",
    "...ccc...",
    "..ccccc..",
    "..cCCCc..",
    "...kkk...",
]

FIGURINE = [
    "..bb....",
    ".bbbb...",
    "kkebb...",
    ".bbbbo..",
    "..bbbboo",
    "..bbooo.",
    "...k.k..",
    "..wwwww.",
]


def leaf(c, x0, y0, length, angle, width, v, vein=None):
    a = math.radians(angle)
    ux, uy = math.cos(a), math.sin(a)
    px, py = -uy, ux
    pts_l, pts_r = [], []
    steps = 10
    for i in range(steps + 1):
        t = i / steps
        w = width * math.sin(math.pi * t)
        cx, cy = x0 + ux * length * t, y0 + uy * length * t
        pts_l.append((cx + px * w, cy + py * w))
        pts_r.append((cx - px * w, cy - py * w))
    c.poly(pts_l + pts_r[::-1], v)
    if vein is not None:
        c.line(x0, y0, x0 + ux * length * 0.8, y0 + uy * length * 0.8, vein)


def birding():
    c = Canvas(W, H, "#cde0eb")
    c.vgrad(0, 60, ["#86b0cf", "#a8cae0", "#cde0eb"])
    for x, y in [(84, 10), (93, 6), (100, 13)]:
        c.sprite(x, y, FAR_BIRD, {"0": "#4b6980"})
    c.ridge(0, W, 62, 7, 3, "#648d85")
    c.ridge(0, W, 72, 6, 11, Mix("#3c624b", "#4e7a5a", 0.35))
    c.rect(0, 80, W, H, "#2c4a3a")
    # branch reaching in from the left
    c.line(0, 58, 28, 52, "#3f2b1f", w=3)
    c.line(0, 58, 28, 52, "#614532", w=1)
    c.line(28, 52, 64, 46, "#3f2b1f", w=2)
    c.line(28, 52, 64, 46, "#614532", w=1)
    c.line(64, 46, 104, 42, "#3f2b1f")
    c.line(104, 42, 110, 38, "#3f2b1f")
    c.line(20, 54, 14, 40, "#3f2b1f", w=2)
    c.line(14, 40, 9, 30, "#3f2b1f")
    c.line(84, 44, 90, 36, "#3f2b1f")
    for idx, (lx, ly, ln, ang) in enumerate([(9, 30, 8, 250), (12, 36, 7, 200), (14, 41, 8, 320),
                                             (90, 36, 7, 300), (88, 38, 6, 20), (7, 32, 6, 160)]):
        col = "#4a7842" if idx % 2 == 0 else "#6a9451"
        leaf(c, lx, ly, ln, ang, 2.2, col)
    c.sprite(42, 25, MAGPIE, MAGPIE_PAL)
    # Two overlapping round eyepieces make one binocular field of view. The
    # scene stays continuous where the circles meet, with a dark housing and
    # a thin inner rim instead of a camera's focus brackets.
    for y in range(H):
        for x in range(W):
            d = min(math.hypot((x - cx) / 36, (y - 42) / 35) for cx in (38, 74))
            if d > 1:
                c.put(x, y, "#0c1714")
            elif d > 0.955:
                c.put(x, y, "#243034")
    return c


def gaming():
    wall = "#1c202a"
    floor = "#14171f"
    c = Canvas(W, H, wall)
    c.rect(0, 62, W, H, floor)
    c.radial(57, 70, 46, "#344659", floor, ry=14)
    # A wall of collectibles: one long top shelf and two stacked side bays.
    # Solid dark cubbies give each tiny silhouette room to read.
    c.rect(0, 0, W, 60, wall)
    for x in (1, 29, 84, 110):
        c.rect(x, 0, x + 1, 60, "#241914")
    for x0, x1, y in [(1, 111, 17), (1, 29, 37), (84, 111, 37),
                       (1, 29, 57), (84, 111, 57)]:
        c.rect(x0, y, x1, y + 3, "#3b2820")
        c.rect(x0, y, x1, y + 1, "#785741")
    c.rect(0, 60, W, 62, "#241914")

    # Mushroom, Space Invader, Triforce, Portal portals, Splatoon squid,
    # and a Poké Ball run across the top shelf.
    c.sprite(5, 4, [
        "...rrrrrr...", "..rrwwwrrr..", ".rrrwwwrrrr.", "rrrrrrrrrwwr",
        "rwwrrrrrrwww", "rwwrrrrrrrrr", "rrrrrrrrrrrr", ".kkkcccckkk.",
        "...kcccck...", "...kcccck...", "...kcccck...", "....kkkk....",
    ], {"r": "#d4463c", "w": "#f2efe6", "c": "#ecd4b2", "k": "#1a1c22"})
    c.sprite(24, 6, [
        "..g.....g..", "...g...g...", "..ggggggg..", ".ggkgggkgg.",
        "ggggggggggg", "g.ggggggg.g", "g.g.....g.g", "...gg.gg...",
    ], {"g": "#74bc54", "k": "#1c202a"})
    for tx, ty in [(46, 3), (42, 10), (50, 10)]:
        c.poly([(tx, ty), (tx - 3, ty + 5), (tx + 3, ty + 5)], "#e6bf49")
    c.ring(64, 10, 5, "#3ea8e0", t=1.5)
    c.ring(73, 10, 5, "#eb8234", t=1.5)
    c.rect(58, 3, 62, 17, wall)
    c.rect(75, 3, 78, 17, wall)
    c.sprite(82, 3, [
        ".....m.....", "....mmm....", "...mmmmm...", "..mmmmmmm..",
        ".mmmmmmmmm.", "mmmmmmmmmmm", "..mwwwwwm..", "..mwkwkwm..",
        "..mwwwwwm..", "...mmmmm...", "..mm.m.mm..", ".mm..m..mm.",
    ], {"m": "#d95484", "w": "#f2efe6", "k": "#1a1c22"})
    c.ellipse(102, 10, 5, 5, "#eceae2")
    for y in range(5, 10):
        for x in range(97, 108):
            if math.hypot((x + 0.5 - 102) / 5.0, (y + 0.5 - 10) / 5.0) <= 1.0:
                c.put(x, y, "#d4463c")
    c.rect(97, 9, 107, 11, "#1a1c22")
    c.rect(101, 8, 104, 12, "#1a1c22")
    c.rect(102, 9, 103, 11, "#f2efe6")

    # A Companion Cube and a potion bottle on the upper-left shelf.
    c.rect(4, 23, 17, 36, "#9ea7af")
    c.frame(4, 23, 17, 36, "#252930")
    c.frame(6, 25, 15, 34, "#d0d6dc")
    c.rect(7, 26, 14, 33, "#505862")
    c.sprite(8, 27, ["pp.pp", "ppppp", "ppppp", ".ppp.", "..p.."], {"p": "#e680a2"})
    c.sprite(20, 25, [
        ".ccc.", ".kkk.", ".glg.", "kglgk", "glllg", "bbbbb",
        "bbbbb", "bbbbb", ".kkk.",
    ], {"c": "#a8764a", "k": "#262d36", "g": "#c8dce8", "l": "#8ad0f5", "b": "#4296d6"})
    # A handheld console and a small stack of cartridges below.
    c.rect(5, 41, 16, 56, "#c6c3b6")
    c.rect(6, 42, 15, 49, "#343940")
    c.rect(7, 43, 14, 48, "#8ba35c")
    c.rect(8, 50, 9, 55, "#24272d")
    c.rect(6, 52, 11, 53, "#24272d")
    c.put(13, 51, "#a83b54")
    c.put(14, 53, "#a83b54")
    for y, col in [(43, "#dfb84c"), (48, "#c94c44"), (53, "#4a80b8")]:
        c.rect(20, y, 27, y + 3, col)
        c.rect(21, y, 25, y + 1, "#262930")

    # Hollow Knight's horned mask and a Creeper in the upper-right bay.
    c.sprite(87, 22, [
        "w........w", "ww......ww", ".ww....ww.", ".wwwwwwww.",
        ".wwwwwwww.", ".wkkwwkkw.", ".wkkwwkkw.", "..wwwwww..",
        "...wwww...", "...cccc...", "..cccccc..", "...c..c...",
    ], {"w": "#f0ede3", "k": "#15171c", "c": "#4f627d"})
    c.sprite(101, 22, [
        "gggggggg", "gggggggg", "gkkggkkg", "gkkggkkg", "gggkkggg",
        "ggkkkkgg", "ggkggkgg", "gggggggg", "..gggg..", "..dddd..",
        "..gggg..", "..dddd..", ".dddddd.", ".dd..dd.",
    ], {"g": "#5aa647", "d": "#448236", "k": "#161a16"})
    # A sword and shield, with game cases filling the last shelf.
    c.line(89, 42, 89, 52, "#d4dce2")
    c.line(86, 50, 92, 50, "#dfb84c")
    c.line(89, 52, 89, 56, "#4574b0")
    c.poly([(92, 44), (98, 44), (98, 51), (95, 55), (92, 51)], "#3b6ca8")
    c.line(95, 46, 95, 51, "#e5c152")
    for x, h, col in [(100, 43, "#c94842"), (103, 41, "#4278b8"), (106, 44, "#59964d")]:
        c.rect(x, h, x + 2, 57, col)
        c.put(x, h + 2, "#1c202a")
        c.put(x, 54, "#1c202a")
    # stand
    c.rect(24, 54, 88, 58, "#2b1f1a")
    c.rect(27, 58, 30, 66, "#2b1f1a")
    c.rect(82, 58, 85, 66, "#2b1f1a")
    # CRT
    c.rect(30, 20, 84, 54, "#676f78")
    c.frame(30, 20, 84, 54, "#242830")
    for (x, y) in [(30, 20), (83, 20), (30, 53), (83, 53)]:
        c.put(x, y, wall)
    c.rect(34, 24, 72, 50, "#191c22")
    c.rect(35, 25, 71, 49, "#8ec6e8")
    for (x, y) in [(35, 25), (70, 25), (35, 48), (70, 48)]:
        c.put(x, y, "#191c22")
    # the game on screen
    c.rect(35, 44, 71, 45, "#5a994a")
    c.rect(35, 45, 71, 49, "#8c593b")
    for x in range(35, 71, 4):
        c.put(x, 45, "#b8825c")
        c.put(x + 2, 47, "#b8825c")
    c.rect(48, 35, 58, 37, "#b86b3d")
    c.put(52, 35, "#e6aa65")
    c.ellipse(63.5, 31.5, 1.5, 2, "#f2cb46")
    c.sprite(40, 38, HERO, {"r": "#d6453c", "s": "#f0cba8", "b": "#3b67a8", "n": "#5c3b28", "k": "#262930"})
    c.rect(66, 38, 70, 44, "#429446")
    c.rect(65, 37, 71, 39, "#5cb858")
    c.rect(69, 39, 70, 44, "#2a692e")
    # panel
    c.rect(74, 26, 81, 49, "#3a3f47")
    c.ellipse(77.5, 30.5, 2, 2, "#1c1f25")
    c.ellipse(77.5, 36.5, 2, 2, "#1c1f25")
    c.put(79, 27, "#d94a3f")
    for y in (41, 43, 45, 47):
        c.rect(75, y, 80, y + 1, "#1e2128")
    # antenna
    c.ellipse(57, 20, 6, 2, "#2c3138")
    c.line(54, 19, 50, 16, "#88919b")
    c.line(60, 19, 64, 16, "#88919b")
    # controller and cord
    c.line(30, 64, 33, 70, "#1c1f26")
    c.line(28, 58, 30, 64, "#1c1f26")
    c.sprite(34, 70, CONTROLLER, {
        "k": "#1c1f26", "g": "#c4c7ca", "d": "#50555e", "r": "#d4463c",
    })
    return c


def writing():
    c = Canvas(W, H, Mix("#7d563a", "#724d33", 0.45))
    for y in (5, 18, 31, 64, 79):
        for x in range(W):
            if (x * 7 + y) % 13 < 8:
                c.put(x, y + ((x // 11) % 2), "#5d3e28")
            elif (x * 5 + y) % 17 == 0:
                c.put(x, y, "#926748")
    # notebook
    c.rect(9, 13, 57, 75, "#f3eddc")
    c.rect(57, 13, 103, 75, "#f3eddc")
    c.rect(9, 75, 103, 77, "#d0c6ad")
    c.rect(53, 13, 57, 75, Mix("#f3eddc", "#dcd2ba", 0.5))
    c.rect(56, 13, 57, 77, "#b4a88e")
    c.frame(8, 12, 104, 78, "#38261e")
    seed = 7
    for i, y in enumerate(range(22, 72, 6)):
        for x in list(range(13, 52, 2)) + list(range(61, 100, 2)):
            c.put(x, y, "#a8b6be")
        # handwriting: left page full, right page four lines
        for (xa, xb, full) in [(13, 52, True), (61, 100, i < 4)]:
            if not full:
                continue
            x = xa
            while x < xb - 3:
                seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
                n = 3 + seed % 8
                end = min(x + n, xb if (i % 3 or xa != 13) else xb - 10)
                if end <= x:
                    break
                for xx in range(x, end):
                    c.put(xx, y - 2 + ((xx + seed) % 3 == 0), "#2a3b52")
                x = end + 2
    # pen (ebony barrel with gold nib and clip)
    c.line(68, 58, 104, 28, "#232833", w=2)
    c.line(105, 27, 110, 23, "#232833", w=2)
    c.poly([(63, 63), (68, 57), (70, 59)], "#dfb54c")
    c.line(96, 32, 90, 37, "#e5c362")
    # cup
    c.ellipse(100, 76, 11, 10, "#ebe6da")
    c.ellipse(100, 76, 8, 7, "#3a2113")
    c.ellipse(97, 73, 3, 2, "#78492a")
    c.rect(86, 74, 89, 79, "#ebe6da")
    return c


def reading():
    c = Canvas(W, H, "#cfc8b8")
    c.rect(6, 6, 106, 84, Mix("#322319", "#281b13", 0.45))
    c.rect(4, 2, 108, 6, "#5c3d28")
    c.rect(4, 2, 8, 84, "#5c3d28")
    c.rect(104, 2, 108, 84, "#5c3d28")
    c.rect(4, 40, 108, 43, "#5c3d28")
    c.rect(4, 79, 108, 82, "#5c3d28")
    c.rect(8, 43, 104, 45, "#3a2619")
    c.rect(8, 6, 104, 8, "#3a2619")

    book_styles = {
        "red": ("#b84a3d", "#f0d47a"),
        "green": ("#3f6b4e", "#e6decb"),
        "navy": ("#335075", "#e8c86a"),
        "ochre": ("#cf9a3c", "#3a2818"),
        "cream": ("#e6dfcc", "#4a4036"),
        "plum": ("#7d4056", "#ece4d4"),
        "teal": ("#427378", "#e8e2d2"),
        "brown": ("#7d5034", "#e8c86a"),
        "sage": ("#68845b", "#2a2e26"),
        "slate": ("#546578", "#e8e4d8"),
    }

    def shelf(x, base, books):
        for (w, h, style) in books:
            if style == "lean":
                c.poly([(x, base), (x + 5, base), (x + 13, base - 21), (x + 8, base - 23)], "#702f3a")
                c.line(x + 4, base - 4, x + 10, base - 18, "#e2be58")
                x += 12
                continue
            body, band = book_styles[style]
            c.rect(x, base - h, x + w, base, body)
            c.rect(x, base - h + 3, x + w, base - h + 4, band)
            c.rect(x, base - 5, x + w, base - 4, band)
            if w >= 5:
                c.rect(x + w // 2, base - h + 7, x + w // 2 + 1, base - 9, band)
            x += w
        return x

    x = shelf(9, 40, [
        (5, 26, "navy"), (4, 22, "ochre"), (6, 29, "green"), (3, 20, "cream"), (5, 25, "red"),
        (7, 28, "teal"), (4, 23, "brown"), (5, 27, "cream"), ("", "", "lean"),
    ])
    c.sprite(x + 4, 32, FIGURINE, {
        "b": "#4482ad", "o": "#e38846", "k": "#23262c", "e": "#f0ede3", "w": "#d6cfc0",
    })
    shelf(x + 16, 40, [
        (6, 24, "plum"), (5, 30, "navy"), (4, 21, "sage"), (6, 26, "cream"), (4, 28, "red"),
        (5, 22, "brown"),
    ])
    x = shelf(9, 79, [
        (4, 28, "teal"), (6, 31, "red"), (5, 25, "cream"), (4, 29, "green"), (7, 26, "ochre"),
        (5, 30, "navy"), (3, 22, "cream"), (6, 27, "slate"), (5, 24, "brown"), (4, 30, "sage"),
        (6, 26, "plum"),
    ])
    # an e-reader leaning on the last book
    c.poly([(x + 2, 79), (x + 16, 79), (x + 22, 52), (x + 8, 52)], "#2a2e34")
    c.poly([(x + 5, 76), (x + 15, 76), (x + 20, 55), (x + 10, 55)], "#dfe3d9")
    for k in range(4):
        y = 59 + k * 4
        dx = int((y - 55) * 6 / 21)
        c.line(x + 19 - dx - 7, y, x + 19 - dx - 1, y, "#585e5a")
    return c


def gardening():
    c = Canvas(W, H, Mix("#cec4b0", "#c4b9a3", 0.4))
    c.rect(0, 64, W, H, Mix("#a89e8b", "#9c927f", 0.45))
    # window
    c.rect(12, 4, 72, 60, "#4c3526")
    for (x0, y0, x1, y1) in [(16, 8, 41, 30), (44, 8, 68, 30), (16, 33, 41, 56), (44, 33, 68, 56)]:
        c.vgrad(y0, y1, ["#84b3d6", "#a8cde2", "#c9e2ef"], x0=x0, x1=x1)
    c.ellipse(25, 16, 6, 2, "#f2f1eb")
    c.ellipse(30, 15, 4, 2, "#f2f1eb")
    c.ellipse(58, 22, 5, 2, "#f2f1eb")
    c.ellipse(58, 44, 9, 8, "#588a4e")
    c.ellipse(52, 48, 7, 6, "#6ea159")
    c.rect(56, 50, 58, 56, "#5c412d")
    c.ellipse(22, 54, 7, 4, "#588a4e")
    c.ellipse(33, 53, 7, 5, "#6ea159")
    c.rect(8, 58, 76, 62, "#4c3526")
    c.rect(8, 58, 76, 59, "#6d4e38")
    c.rect(10, 62, 74, 64, "#342419")
    # terracotta pot and plant
    c.poly([(28, 44), (48, 44), (45, 58), (31, 58)], "#c46342")
    c.rect(27, 42, 49, 45, "#9c482c")
    for x in range(31, 46, 3):
        c.put(x, 50, "#eddac2")
    stems = [(38, 42, 30, 26), (38, 42, 44, 22), (38, 42, 50, 34), (38, 42, 27, 36), (38, 42, 37, 18)]
    for (sx, sy, ex, ey) in stems:
        c.line(sx, sy, ex, ey, "#365c32")
    for (lx, ly, ln, ang, w, col) in [(30, 26, 14, 215, 5.5, "#2f6338"), (44, 22, 14, 305, 6, "#4b8a48"),
                                      (50, 34, 13, 340, 5, "#2f6338"), (27, 36, 12, 180, 4.5, "#4b8a48"),
                                      (37, 18, 13, 265, 5.5, "#3b7540")]:
        leaf(c, lx, ly, ln, ang, w, col, vein="#8ec472")
    # watering can
    c.rect(13, 50, 23, 58, "#6f94a8")
    c.frame(13, 50, 23, 58, "#354b58")
    c.line(23, 53, 28, 47, "#354b58", w=2)
    c.rect(27, 46, 30, 48, "#6f94a8")
    c.ring(13, 53, 4, "#354b58", t=1.5)
    c.rect(15, 48, 21, 50, "#354b58")
    # pressed ginkgo in a frame
    c.rect(80, 12, 106, 48, "#3c2b1f")
    c.rect(82, 14, 104, 46, "#f2ecdf")
    cx, cy, r = 93, 36, 10
    for y in range(cy - r, cy + 1):
        for x in range(cx - r, cx + r + 1):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            ang = math.degrees(math.atan2(cy - (y + 0.5), x + 0.5 - cx))
            if d <= r and 35 <= ang <= 145 and not (86 <= ang <= 94 and d > r - 4):
                c.put(x, y, "#e6bb3c" if int(ang) % 9 else "#bd8924")
    c.line(93, 36, 93, 42, "#7a5330")
    c.rect(88, 43, 99, 44, "#c9bfa8")
    return c


def fitness():
    c = Canvas(W, H, "#bfd8e8")
    c.vgrad(0, 58, ["#74a6cf", "#9ac2de", "#bfd8e8"])
    c.ellipse(24, 14, 9, 3, "#f3f2ec")
    c.ellipse(30, 12, 6, 3, "#f3f2ec")
    c.rect(16, 16, 36, 17, "#aec9de")
    c.ridge(0, W, 60, 10, 5, "#6b9687")
    c.ridge(0, W, 67, 5, 17, Mix("#4b7c4a", "#5f9156", 0.45))
    c.rect(0, 70, W, H, "#484f57")
    c.rect(0, 70, W, 71, "#2a2f36")
    for x in range(2, W, 12):
        c.rect(x, 77, x + 6, 78, "#ecebe4")
    # small-wheel folding bike, parked: little wheels, one long main tube with
    # its hinge, a tall handlepost and a long seatpost
    R, F, wy = 36, 76, 61
    for hx in (R, F):
        c.ring(hx, wy, 8.5, "#1e2228", t=2)
        c.ring(hx, wy, 6.5, "#9ea8b0", t=1)
        for a in (0, 60, 120):
            r = math.radians(a)
            c.line(hx - 5 * math.cos(r), wy - 5 * math.sin(r),
                   hx + 5 * math.cos(r), wy + 5 * math.sin(r), "#8c969e")
        c.rect(hx - 1, wy - 1, hx + 1, wy + 1, "#252930")
        # mudguard over the top of the wheel
        for a in range(196, 345, 2):
            r = math.radians(a)
            c.put(hx + 10.5 * math.cos(r), wy + 10.5 * math.sin(r), "#424a52")
    bb = (53, 62)
    frame_white = "#f4f3ee"
    frame_shade = "#5b6975"
    # subtle underside shadow so the white frame reads crisply against the sky
    for (x0, y0, x1, y1) in [
        (R, wy, bb[0], bb[1]),
        (R, wy, 47, 51),
        (bb[0], bb[1], 49, 41),
        (49, 49, 70, 45),
        (70, 43, 72, 51),
        (72, 51, F, wy),
    ]:
        c.line(x0, y0 + 1, x1, y1 + 1, frame_shade, w=2)
    c.line(R, wy, bb[0], bb[1], frame_white, w=2)   # rear frame
    c.line(R, wy, 47, 51, frame_white, w=2)
    c.rect(46, 50, 50, 53, "#2b3036")               # suspension block
    c.line(bb[0], bb[1], 49, 41, frame_white, w=2)  # seat tube
    c.line(49, 41, 48, 33, "#363d45", w=2)          # long seatpost
    c.rect(42, 31, 53, 33, "#6b4228")               # leather saddle
    c.rect(44, 33, 50, 34, "#4f2f1c")
    c.line(49, 49, 70, 45, frame_white, w=2)        # main tube
    c.rect(58, 45, 61, 49, "#2b3036")               # hinge clamp
    c.line(70, 43, 72, 51, frame_white, w=2)        # head tube
    c.line(72, 51, F, wy, frame_white, w=2)         # fork
    c.line(70, 44, 68, 27, "#363d45", w=2)          # handlepost
    c.rect(63, 25, 75, 27, "#2e333a")            # bar
    c.rect(63, 27, 65, 30, "#6b4228")            # grips
    c.rect(73, 27, 75, 30, "#6b4228")
    c.rect(73, 40, 75, 44, "#2b3036")            # front carrier block
    c.rect(75, 37, 86, 49, "#cfa062")            # front bag
    c.frame(75, 37, 86, 49, "#422e1d")
    c.rect(75, 37, 86, 41, "#966d3c")
    c.rect(79, 41, 82, 43, "#2a2018")
    c.ring(bb[0], bb[1], 4.5, "#323840", t=1.5)  # chainring and crank
    c.line(bb[0], bb[1], 57, 67, "#323840", w=2)
    c.rect(55, 67, 61, 68, "#22262c")
    # shuttlecock in flight
    c.sprite(96, 8, SHUTTLE, {
        "k": "#323840", "w": "#f3f1ea", "r": "#c9483e", "c": "#dfc096", "C": "#b8956a",
    })
    for k in range(3):
        c.line(92 - k * 5, 22 + k * 3, 94 - k * 5, 21 + k * 3, "#5a7c96")
    return c


GUITAR = [
    ".........kkk..........",
    "........khhhk.........",
    "........khhhtk........",
    "........khhhhhk.......",
    "........khhhhhtk......",
    "........khhhhhk.......",
    "........khhhhtk.......",
    "........khhhhk........",
    ".........knnk.........",
    ".........knnk.........",
    ".........knfk.........",
    ".........knnk.........",
    ".........knnk.........",
    ".........knnk.........",
    ".........knfk.........",
    ".........knnk.........",
    ".........knnk.........",
    ".........knnk.........",
    ".........knfk.........",
    ".........knnk.........",
    ".........knnk.........",
    ".........knnk.........",
    ".........knfk.........",
    ".........knnk.........",
    ".........knnk.........",
    ".........knnk.........",
    "..kk.....knfk.........",
    ".kbbk....knnk....kk...",
    ".kbbbk...knnk...kbbk..",
    ".kbbbbk..knnk..kbbbk..",
    ".kbbbbbk.knnk.kbbbbk..",
    ".kbbbbbbkknnkknbbbbbk.",
    ".kbbbbbbppppppppbbbbk..",
    "..kbbbppkkppppppbbbk..",
    "..kbbbpppppppppppbbk..",
    "...kbbpppkkppppppbbk..",
    "...kbbppppppppppbbbk..",
    "...kbbppppppkkppbbbk.",
    "..kbbbpppppppppppbbbk.",
    ".kbbbbpppppppppppbbbbk",
    ".kbbbbbpppppppkppbbbbk",
    "kbbbbbbbpppkkppppbbbbk",
    "kbbbbbbbbppppppkbbbbbk",
    "kbbbbbbbbbbbbbbbbbbbbk",
    "kbbbbbbbbssssbbbbbbbbk",
    "kbbbbbbbbbbbbbbbbbbbbk",
    ".kbbbbbbbbbbbbbbbbbbbk",
    ".kbbbbbbbbbbbbbbbbbbk.",
    "..kbbbbbbbbbbbbbbbbk..",
    "...kbbbbbbbbbbbbbbk...",
    "....kkkbbbbbbbbkkk....",
    ".......kkkkkkkk.......",
]

GUITAR_PAL = {
    "k": "#19202b",
    "h": "#3b2c24",
    "t": "#d4dae0",
    "n": "#5a3a28",
    "f": "#dce2e6",
    "b": "#477fb3",
    "p": "#f0ead8",
    "s": "#9aa4ae",
}

ERHU = [
    "...kk.......",
    "..kwwk......",
    "..kwwk......",
    "...kwk......",
    "...kwk......",
    "...kwkkkkkk.",
    "...kwkiiiik.",
    "...kwkkkkkk.",
    "...kwk......",
    "...kwk......",
    "...kwkkkkkk.",
    "...kwkiiiik.",
    "...kwkkkkkk.",
    "...kwk......",
] + ["..skwk......"] * 6 + [".ssswk......"] + ["..skwk......"] * 37 + [
    ".kkkkkkkk...",
    "kwwwwwwwwk..",
    "kwmmmmmmwk..",
    "kwmMmmmmwk..",
    "kwmmmmmmwk..",
    "kwmmmmmmwk..",
    "kwwwwwwwwk..",
    ".kkkkkkkk...",
    "...kwk......",
    "...kwk......",
    "..kkkkk.....",
]

ERHU_PAL = {
    "k": "#2b140e",
    "w": "#874230",
    "i": "#ebe3cf",
    "s": "#ebe7db",
    "m": "#b8a278",
    "M": "#e4d7b6",
}


def music():
    c = Canvas(W, H, "#161924")
    c.rect(0, 0, W, H, Mix("#171b27", "#202536", 0.35))
    c.poly([(40, 0), (58, 0), (92, 76), (8, 76)], "#302d3a")
    c.poly([(45, 0), (53, 0), (74, 76), (24, 76)], Mix("#4a423a", "#3b353b", 0.45))
    c.rect(0, 76, W, H, "#231e1d")
    c.ellipse(50, 78, 38, 5, "#78674c")
    # Compact MIDI keyboard on an X stand at the back of the stage.
    c.line(67, 22, 96, 40, "#2e3442")
    c.line(99, 22, 69, 40, "#2e3442")
    c.rect(57, 8, 108, 22, "#191c24")
    c.rect(59, 10, 106, 20, "#414752")
    c.rect(61, 12, 70, 18, "#252932")
    c.rect(63, 13, 65, 15, "#e3843c")
    c.rect(67, 13, 69, 15, "#54a6d4")
    for x in range(72, 105, 3):
        c.rect(x, 12, x + 2, 19, "#f0ede3")
    for x in (74, 80, 83, 89, 95, 98):
        c.rect(x, 12, x + 1, 16, "#1b1d22")
    # amp
    c.rect(80, 42, 108, 78, "#2c3038")
    c.frame(80, 42, 108, 78, "#16181e")
    c.rect(83, 50, 105, 75, Mix("#3c3732", "#25221f", 0.5))
    for x in (84, 88, 92, 96):
        c.rect(x, 45, x + 2, 47, "#d6ad4e")
    c.rect(100, 45, 103, 46, "#8a929a")
    c.rect(104, 45, 105, 46, "#de4b3e")
    # erhu, bow resting across it
    c.sprite(24, 5, ERHU, ERHU_PAL)
    c.line(8, 76, 44, 40, "#c79a58")
    c.line(9, 76, 45, 40, "#ece8dc")
    c.rect(7, 73, 11, 77, "#874230")
    # guitar on a stand
    c.line(58, 68, 54, 78, "#454c56")
    c.line(70, 68, 74, 78, "#454c56")
    c.sprite(53, 17, GUITAR, GUITAR_PAL)
    # The erhu and guitar feed a stompbox on the floor; its output runs to
    # the amplifier. Dark input cables cross the lit stage, while the output
    # cable is lighter against the shadow at the amplifier's foot.
    c.line(32, 68, 35, 75, "#191b22")
    c.line(35, 75, 44, 79, "#191b22")
    c.line(68, 65, 70, 73, "#191b22")
    c.line(70, 73, 64, 79, "#191b22")
    c.line(65, 79, 77, 81, "#828992")
    c.line(77, 81, 91, 79, "#828992")
    c.line(91, 79, 91, 76, "#828992")
    c.rect(44, 74, 65, 82, "#191b22")
    c.rect(46, 75, 63, 81, "#d98434")
    c.rect(48, 77, 57, 78, "#3e332c")
    c.rect(59, 76, 62, 79, "#d4dae0")
    c.put(47, 76, "#e0483c")
    return c


SPARK = [  # the Claude mark
    "...c...",
    ".c.c.c.",
    "..ccc..",
    "ccccccc",
    "..ccc..",
    ".c.c.c.",
    "...c...",
]


def coding():
    wall = "#1a202c"
    c = Canvas(W, H, wall)
    c.rect(0, 0, W, 66, Mix("#1a202c", "#222938", 0.35))
    c.radial(64, 32, 60, "#2f3b4d", wall, ry=38)
    c.rect(0, 66, W, H, "#4a372b")
    c.rect(0, 66, W, 67, "#6b503e")
    c.radial(64, 70, 44, "#6f5d4e", "#4a372b", ry=8)
    # MacBook: aluminium rim, black bezel with the notch, the Claude app
    c.rect(32, 10, 97, 57, "#a2abb4")
    c.rect(33, 11, 96, 56, "#16191f")
    x0, y0, x1, y1 = 35, 13, 94, 54
    c.rect(x0, y0, x1, y1, "#f4eee3")
    c.rect(61, 13, 69, 15, "#16191f")
    # sidebar: chats, the open one highlighted
    c.rect(x0, y0, 47, y1, "#e3d9c8")
    c.sprite(37, 16, [".c.", "ccc", ".c."], {"c": "#d97757"})
    for i, n in enumerate([8, 6, 9, 7, 5, 8]):
        y = 22 + i * 4
        if i == 1:
            c.rect(36, y - 1, 46, y + 2, "#f4eee3")
        c.rect(37, y, 37 + n, y + 1, "#7a7167")
    c.rect(37, 50, 40, 52, "#7a7167")
    # the conversation: a question in a bubble, the answer beside the mark
    c.rect(72, 17, 91, 23, "#dfd4c2")
    for (x, y) in [(72, 17), (90, 17), (72, 22), (90, 22)]:
        c.put(x, y, "#f4eee3")
    c.rect(74, 19, 89, 20, "#4d463f")
    c.rect(78, 21, 89, 22, "#4d463f")
    c.sprite(50, 25, SPARK, {"c": "#d97757"})
    for (x, y, n) in [(59, 26, 28), (59, 29, 24), (50, 33, 38), (50, 36, 34), (50, 39, 22)]:
        c.rect(x, y, x + n, y + 1, "#3b3834")
    # composer
    c.rect(50, 43, 91, 52, "#b5aa99")
    c.rect(51, 44, 90, 51, "#faf6ee")
    c.put(50, 43, "#f4eee3"); c.put(90, 43, "#f4eee3"); c.put(50, 51, "#f4eee3"); c.put(90, 51, "#f4eee3")
    c.rect(53, 46, 70, 47, "#9e9486")
    c.rect(53, 49, 56, 50, "#9e9486")
    c.rect(85, 47, 89, 51, "#d97757")
    c.put(87, 48, "#faf6ee")
    c.rect(86, 49, 89, 50, "#faf6ee")
    # base, keyboard and trackpad, seen from above
    c.poly([(32, 57), (97, 57), (104, 66), (25, 66)], "#aeb6be")
    c.poly([(36, 58), (93, 58), (97, 62), (32, 62)], "#2e333a")
    for (y, xa, xb) in [(59, 35, 94), (61, 34, 96)]:
        for x in range(xa, xb, 3):
            c.put(x, y, "#171a20")
    c.rect(55, 63, 74, 66, "#939ca6")
    c.rect(25, 66, 104, 67, "#7c858e")
    # a dark-green coffee mug, steaming
    c.ring(4, 59, 4.5, "#3a6e58", t=1.5)
    c.rect(4, 50, 21, 70, "#2b5946")
    c.rect(4, 50, 21, 51, "#528770")
    c.rect(4, 69, 21, 70, "#1c3c2f")
    for (sx, sy) in [(9, 46), (15, 42)]:
        for k in range(6):
            c.put(sx + (k // 2) % 2, sy - k, "#8f9ea8")
    return c


SCENES = [
    ("birding", birding),
    ("gaming", gaming),
    ("writing", writing),
    ("reading", reading),
    ("gardening", gardening),
    ("fitness", fitness),
    ("music", music),
    ("coding", coding),
]
