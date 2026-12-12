"""Card designs for the Lisbon puppets. The painted profiles, jackets and balcony
come from the approved animated model. Coordinates are in paper design units.
Run with skia-python, numpy, OpenCV and Pillow in a Windows environment.
"""

from pathlib import Path
import sys, json, hashlib, random, functools, re
from math import cos, sin, pi
import skia as sk
import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parent
sys.path.insert(0, str(ART.parents[2] / "tools"))
from cutout import trace, save

OUT = ART / "cut"
c = None
cards = {}


def lim(v):
    return max(0, min(1, v))


def color(col):
    return int(col, 16) | 0xFF000000 if isinstance(col, str) else col


def pnt(color0, w=0, alpha=1):
    p = sk.Paint(AntiAlias=True, Color=color(color0))
    if w:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(w)
        p.setStrokeCap(sk.Paint.kRound_Cap)
        p.setStrokeJoin(sk.Paint.kRound_Join)
    p.setAlphaf(lim(alpha))
    return p


def box(x, y, w, h, col, r=0, st=0, a=1):
    rect = sk.Rect.MakeXYWH(x, y, w, h)
    if r:
        c.drawRoundRect(rect, r, r, pnt(col, st, a))
    else:
        c.drawRect(rect, pnt(col, st, a))


def oval(x, y, w, h, col, st=0, a=1):
    c.drawOval(sk.Rect.MakeXYWH(x - w, y - h, w * 2, h * 2), pnt(col, st, a))


def dot(x, y, r, col, a=1):
    c.drawCircle(x, y, r, pnt(col, 0, a))


def line(x, y, xx, yy, col, w=1, a=1):
    c.drawLine(x, y, xx, yy, pnt(col, w, a))


def poly(pts, col, w=0, a=1):
    path = sk.Path()
    path.moveTo(*pts[0])
    for x, y in pts[1:]:
        path.lineTo(x, y)
    if not w:
        path.close()
    c.drawPath(path, pnt(col, w, a))


@functools.lru_cache(None)
def shape(s):
    q = iter(re.findall("[MLCQZ]|-?[0-9.]+", s))
    p = sk.Path()
    for k in q:
        if k == "Z":
            p.close()
            continue
        if k in ["M", "L", "C", "Q"]:
            mode = k
            xx = next(q)
        else:
            xx = k
        method, count = {
            "M": (p.moveTo, 1),
            "L": (p.lineTo, 1),
            "Q": (p.quadTo, 3),
            "C": (p.cubicTo, 5),
        }[mode]
        method(float(xx), *(float(next(q)) for _ in range(count)))
        if mode == "M":
            mode = "L"
    return p


def path(s, col, w=0, a=1):
    c.drawPath(shape(s), pnt(col, w, a))


def start(x, y, rot=0, sx=1, sy=None):
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(sx, sx if sy == None else sy)


def end():
    c.restore()


def gradient(x, y, w, h, clrs):
    paint = sk.Paint(
        Shader=sk.GradientShader.MakeLinear(
            [(x, y), (x, y + h)], list(map(color, clrs))
        )
    )
    c.drawRect(sk.Rect.MakeXYWH(x, y, w, h), paint)


def glow(x, y, r, col, v):
    col = color(col)
    paint = sk.Paint(
        Shader=sk.GradientShader.MakeRadial(
            (x, y), r, [(int(255 * v) << 24) | (col & 0xFFFFFF), col & 0xFFFFFF]
        )
    )
    c.drawCircle(x, y, r, paint)


faces = {}
for name, file in [("num", "BASKVILL.TTF")]:
    faces[name] = sk.Typeface.MakeFromFile("C:/Windows/Fonts/" + file)


def label(s, x, y, size, col, font="reg", a=1):
    f = sk.Font(faces[font], size)
    f.setSubpixel(True)
    c.drawString(s, x - f.measureText(s) * 0.5, y, f, pnt(col, 0, a))


ink = "10172b"
ink2 = "192539"
cream = "ffe0a2"
brass = "d29853"
red = "af3830"


def lantern(x, y, n):
    start(x, y)
    path("M-22 -63 L-7 -76 -3 -81 3 -81 7 -76 22 -63 Z", ink)
    dot(0, -84, 3, ink)
    path("M-18 -61 L18 -61 11 -20 -11 -20 Z", "ffcb70")
    path("M-6 -61 L7 -61 4 -20 -4 -20 Z", "fff3b4")
    path("M-18 -61 L18 -61 11 -20 -11 -20 Z M-7 -61 L-4 -20 M7 -61 L4 -20", ink, 3)
    box(-15, -22, 30, 6, ink, 2)
    path("M-12 -18 L-3 -8 -3 8 3 8 3 -8 12 -18", ink)
    end()


def iron(x, y, w, h):
    line(x, y, x + w, y, ink, 6)
    line(x, y - 3, x + w, y - 3, brass, 1.25, 0.65)
    line(x, y + 7, x + w, y + 7, ink, 2.4)
    for i in range(x + 7, x + w - 6, 18):
        line(i, y, i, y + h, ink, 3)
        for k in [-1, 1]:
            oval(i + 5, y + h / 2 + k * 7, 5, 10, ink, 1.6)
        dot(i, y + 12, 3, ink)


skin = "efae73"
sh = "ac614a"
edge = "6b3430"
bone = "f8d596"
silver = "cbc6ac"
wine = "6e2130"
scarlet = "c64031"


def pin(x, y, r):
    dot(x, y, r + 0.8, ink)
    dot(x, y, r, brass)
    dot(x - r * 0.22, y - r * 0.22, r * 0.5, cream)
    line(x - r * 0.4, y + r * 0.4, x + r * 0.4, y - r * 0.4, edge, 1)


def face(girl, old, shut=False, voice=0):
    hair = silver if old else "261c26"
    mid = "757684" if old else "50303a"
    if girl:
        for x, y, r in [(-34, -16, 18), (-41, -8, 15), (-38, 1, 11), (-30, 5, 10)]:
            dot(x, y, r, ink)
            dot(x, y, r - 1.8, mid)
            oval(x + 1, y - 1, r * 0.7, r * 0.7, hair, 2.4)
        path("M-36 3 Q-25 7 -20 2 L-24 20 -31 27 -26 7 -40 19 Z", red)
    else:
        path("M-36 -11 Q-39 8 -21 18 L-14 27 4 0 Z", mid)
    path(
        "M-23 -25 Q0 -42 22 -21 Q28 -12 24 -6 L32 6 25 7 26 12 24 14 25 21 Q21 26 7 24 L6 42 -15 39 -12 13 -24 7 Z",
        ink,
        3.1,
    )
    path(
        "M-23 -25 Q0 -42 22 -21 Q28 -12 24 -6 L32 6 25 7 26 12 24 14 25 21 Q21 26 7 24 L6 42 -15 39 -12 13 -24 7 Z",
        skin,
    )
    path("M-16 3 Q-4 15 8 24 L6 36 -14 37 -13 14 -22 9 Z", sh)
    path("M1 -12 Q7 -2 6 6 Q10 15 21 15 Q15 22 6 19 Q-3 15 -9 1 Z", "df855d")
    path("M23 -11 L21 0 29 6 24 7 19 5", bone)
    if girl:
        path(
            "M-8 15 C-31 17 -45 -4 -30 -28 C-17 -49 22 -42 28 -22 L29 -13 Q21 -14 11 -24 Q0 -10 -11 -7 Z",
            ink,
            3,
        )
        path(
            "M-8 15 C-31 17 -45 -4 -30 -28 C-17 -49 22 -42 28 -22 L29 -13 Q21 -14 11 -24 Q0 -10 -11 -7 Z",
            hair,
        )
        for k in range(4):
            start(-k * 3, -k * 2)
            path("M-19 2 Q-16 -13 12 -26", mid, 1.55)
            end()
        path("M-30 6 Q-33 -24 -11 -36 Q-29 -24 -27 10 Z", scarlet)
        path("M-32 1 Q-32 -21 -16 -33", cream, 1.2)
    else:
        path(
            "M-14 12 L-31 8 Q-41 -17 -22 -31 Q-6 -46 17 -35 L27 -29 26 -20 Q18 -14 4 -19 L-5 -11 -7 4 Z",
            ink,
            3,
        )
        path(
            "M-14 12 L-31 8 Q-41 -17 -22 -31 Q-6 -46 17 -35 L27 -29 26 -20 Q18 -14 4 -19 L-5 -11 -7 4 Z",
            hair,
        )
        path("M-29 -5 Q-27 -25 -7 -29 M-26 -1 Q-23 -14 -6 -21", mid, 2)
        if old:
            path("M-9 5 Q1 19 13 20 L23 19 Q26 25 22 29 Q2 31 -11 12 Z", hair)
    oval(-11, 4, 5.9, 8, skin)
    path("M-14 4 Q-14 -2 -9 3 L-10 7", sh, 1.3)
    if girl:
        dot(-12, 11, 2.8, cream)
        oval(-12, 18, 3.2, 5, brass)
        dot(-12, 19, 1.8, cream)
    path("M7 -7 Q14 -12 21 -8", mid if old else ink, 2)
    if shut:
        path("M8 -2 Q14 3 20 -2", ink, 1.8)
    else:
        path("M8 -1 Q14 -5 19 -1 Q15 2 8 -1", bone)
        path("M8 -1 Q14 -5 19 -1", ink, 1.65)
        dot(16, -1.1, 1.93, ink)
    if old:
        path("M4 -2 L8 0 M4 1 L8 2 M21 8 Q16 11 16 15 M13 3 L17 3", sh, 1)
    path("M18 13 Q22 12 25 13", wine, 1.8 if girl else 1.3)
    if voice:
        oval(21.5, 13.7, 3.9, voice * 1.55 + 0.6, wine)
        oval(21.9, 13.5, 3.3, voice * 1.5, ink)
        if voice > 1:
            oval(22, 12, 2.75, 0.7, cream)
    if not girl:
        path("M26 10 Q11 6 5 13 L11 13 8 16 Q15 15 26 10", mid)


def hat():
    path(
        "M-37 1 Q-55 -9 -41 -21 Q-29 -32 -4 -29 Q18 -29 31 -11 L53 -2 Q55 4 24 2 L-30 7 Z",
        ink,
        3.7,
    )
    path(
        "M-37 1 Q-55 -9 -41 -21 Q-29 -32 -4 -29 Q18 -29 31 -11 L53 -2 Q55 4 24 2 L-30 7 Z",
        "293447",
    )
    path("M-43 -12 Q-18 -30 8 -24 M-43 -6 Q-9 -15 30 -7", "516075", 1.7)
    path("M-34 0 Q-5 -6 47 0 L27 2 -31 7 Z", ink)
    path("M-35 0 Q-6 -6 30 -2", brass, 1.2)
    dot(-26, 2, 1.9, brass)


def skirt(swing):
    start(0, -22, swing, 1, 1)
    path("M-26 0 Q-40 30 -64 127 Q-17 146 58 130 L23 1 Z", ink, 3.6)
    path("M-26 0 Q-40 30 -64 127 Q-17 146 58 130 L23 1 Z", wine)
    path("M-14 0 Q-31 56 -46 125 L-18 132 -4 0 Z", "8c2732")
    path("M-2 0 Q-16 110 -12 135 L28 132 8 0 Z", "a93130")
    path("M13 0 Q23 59 37 131 L50 129 19 2 Z", red)
    path("M-62 122 Q-14 140 56 124 M-60 115 Q-18 132 54 117", brass, 2)
    path("M-57 111 Q-13 125 52 112", scarlet, 3)
    for i in range(-4, 5):
        x = i * 11
        y = 105 - i * i * 0.43
        dot(x, y, 2, brass)
        dot(x, y - 5, 1.3, brass)
    end()


def coat(g, old):
    if g:
        path(
            "M-16 -111 Q-45 -103 -35 -68 L-28 -13 25 -13 27 -53 Q42 -72 20 -97 L6 -111 Z",
            ink,
            3,
        )
        path(
            "M-16 -111 Q-45 -103 -35 -68 L-28 -13 25 -13 27 -53 Q42 -72 20 -97 L6 -111 Z",
            scarlet,
        )
        path("M1 -109 L23 -94 25 -63 3 -74 Z", bone)
        path(
            "M-19 -110 Q-40 -98 -43 -67 L-48 1 -26 -22 24 -55 28 -74 Q8 -86 -10 -111 Z",
            "4a1d31" if old else "852337",
        )
        path("M-18 -108 Q-3 -82 25 -69 L22 -62 Q-2 -70 -23 -100", brass, 2)
        for i in range(6):
            line(23 - i * 4, -65 + i * 3, 24 - i * 4, -51 + i * 3, cream, 1.1)
        box(-29, -28, 56, 12, ink, 2)
        line(-26, -25, 26, -25, brass, 1.4)
        path("M-15 -116 L13 -110 13 -100 1 -99 Z", red)
    else:
        path(
            "M-11 -112 L13 -109 34 -87 28 -34 40 21 3 11 -43 24 -33 -30 Q-51 -103 -11 -112 Z",
            ink,
            4,
        )
        path(
            "M-11 -112 L13 -109 34 -87 28 -34 40 21 3 11 -43 24 -33 -30 Q-51 -103 -11 -112 Z",
            "213046",
        )
        path("M-12 -111 L13 -106 24 -97 24 -57 Z", "eec889")
        path("M-13 -110 L1 -95 15 -97 20 -60 9 -78 Z", scarlet)
        path("M-18 -109 L-23 -93 -12 -91 -15 -83 25 -44 2 -91 Z", "44576b")
        path(
            "M-20 -110 L-25 -94 -12 -91 -16 -83 24 -43 M25 -76 L26 -21 39 18 M-37 20 L-7 10",
            brass,
            1.35,
        )
        for i in range(3):
            dot(21, -40 + i * 13, 2.1, brass)
        path("M-31 -20 L-10 -22 -10 -14 -30 -12 Z", "3b475e")


def upper(girl, back):
    d = 52 if girl else 55
    col = ("bd382e" if girl else "304158") if not back else (wine if girl else ink2)
    h = 14
    box(-h, -11, h * 2, d + 21, ink, 13.5)
    box(-h + 2, -9, h * 2 - 4, d + 17, col, 12)
    line(-h + 3, 1, -h + 3, d - 3, brass, 1.4, 0.62)
    if girl:
        for j in range(3):
            dot(1, 5 + j * 11, 2.1, cream)
            dot(6, 8 + j * 11, 1.45, brass)
            dot(-4, 8 + j * 11, 1.45, brass)
    else:
        line(7, 4, 7, d - 9, "51647a", 1.5)
    pin(0, 0, 5.2)


def lower(girl, back):
    d = 59 if girl else 63
    col = ("bd382e" if girl else "304158") if not back else (wine if girl else ink2)
    box(-10.7, -9, 21.4, d, ink, 10)
    box(-9, -7, 18, d - 4, col, 8)
    box(-9, d - 23, 18, 12, bone if girl else "c39a69", 2)
    box(-8, d - 21, 16, 3, red if girl else ink2)
    line(-8, 1, -8, d - 25, brass, 1.4, 0.86)
    pin(0, 0, 4.3)
    start(0, d, 90)
    hand = "M-12 -5 L-5 -6 1 -10 Q6 -12 5 -8 L4 -5 12 -4 Q17 -3 14 1 Q10 6 1 6 L-12 5 Z"
    path(hand, ink, 2.1)
    path(hand, skin)
    line(5, 2, 12, 1, sh, 1)
    end()


def facade():
    n = True
    r = random.Random(409)
    wall = "214462"
    tile = "85b1b1"
    start(-845, 0)
    # facades
    box(0, -1, 142, 564, wall)
    box(852, -1, 428, 564, wall)
    for x in list(range(4, 131, 28)) + list(range(861, 1273, 28)):
        for y in range(-6, 543, 28):
            box(x, y, 27, 27, tile, 0, 0, 0.58)
            poly([(x, y + 13), (x + 13, y), (x + 27, y + 13), (x + 13, y + 27)], wall)
            for dx, dy in [(5, 0), (-5, 0), (0, 5), (0, -5)]:
                oval(
                    x + 13 + dx,
                    y + 13 + dy,
                    2 + abs(dx) * 0.48,
                    2 + abs(dy) * 0.48,
                    tile,
                )
            dot(x + 13, y + 13, 1.85, cream, 0.58)
    for x in [136, 855]:
        box(x - 9, 0, 18, 561, "323749")
        box(x - 5, 0, 3, 556, "ce9564", 0, 0, 0.85)
        for y in range(28, 539, 36):
            box(x - 12, y, 26, 4, ink)
    for x in [0, 852]:
        w = 142 if x == 0 else 428
        box(x, 512, w, 52, "202a3b")
        box(x, 510, w, 5, ink)
        box(x, 511, w, 1.7, brass)
    for x in [926, 1116, 1150]:
        y = 64 if x not in (9, 1150) else 300
        box(x - 10, y - 10, 113, 170, "30384b")
        box(x - 6, y - 6, 105, 158, ink)
        box(x, y, 93, 149, "ffb65f" if n else "e99149")
        for xx in [x + 20, x + 46, x + 71]:
            box(xx, y, 5, 154, ink2)
        for yy in [y + 25, y + 82, y + 126]:
            box(x, yy, 93, 5, ink2)
        for j in [-1, 1]:
            start(x + (0 if j == 1 else 93), y, 0, j, 1)
            path("M0 0 L36 0 Q33 52 12 93 L24 149 0 149 Z", "862d34", 0, 0.9)
            path("M0 0 L18 0 Q21 52 5 93 L12 149 0 149 Z", "491c33", 0, 0.81)
            end()

    for x, w in [(835, 445)]:
        box(x, 212, w, 22, ink)
        box(x, 217, w, 2, brass)
        for j in range(x + 20, x + w, 62):
            poly([(j, 231), (j + 14, 258), (j + 28, 231)], ink)
            box(j, 206, 28, 6, "732c29", 0)
            box(j + 2, 193, 24, 13, "ad4736", 3)
            for k in range(17):
                dot(
                    j + r.uniform(-6, 33),
                    r.uniform(160, 193),
                    r.uniform(3, 10),
                    r.choice(["87613a", "292b32", "303e3a", "a13929", "f57838"]),
                )
        iron(x, 143, w, 67)
    # door with fan
    start(995, 560)
    for rad, col in [
        (104, ink),
        (100, "a57053"),
        (96, "454459"),
        (88, "cea269"),
        (84, ink),
        (78, "fec16c"),
    ]:
        dot(0, -204, rad, col)
        box(-rad, -204, 2 * rad, 204, col)
    for j in range(9):
        line(0, -206, 80 * cos(j * pi / 8), -206 - 80 * sin(j * pi / 8), ink, 4)
    oval(0, -206, 38, 38, ink, 4)
    box(-79, -206, 158, 206, ink)
    box(-79, -206, 158, 206, "392334")
    for x in range(-72, 76, 16):
        box(x, -204, 3, 200, "673734")
    box(-22, -233, 44, 29, cream, 5)
    label("18", 0, -211, 25, ink, "num")
    box(-112, -10, 224, 10, ink)
    line(-110, -10, 110, -10, brass, 2)
    end()
    end()


def door():
    box(-78, -205, 156, 202, ink)
    for x in [-73, 3]:
        box(x, -195, 70, 186, "22434c")
        for y in [-186, -68]:
            h = 107 if y == -186 else 51
            box(x + 8, y, 54, h, "986a46", 4, 2.5)
            box(x + 12, y + 5, 46, h - 10, "122f3e", 4)
            box(x + 13, y + 7, 43, h - 15, "274b50", 3)
        dot(x + 35, -105, 10, brass)
        dot(x + 35, -105, 7, ink)
        oval(x + 35, -97, 6, 9, brass, 2.5)
    box(-78, -205, 156, 202, ink, 1, 4)


def lamp():
    n = False
    start(-200, 0)
    box(195, 320, 9, 245, ink)
    box(196, 330, 1.5, 215, brass)
    for y, w, h in [
        (469, 15, 76),
        (538, 20, 13),
        (551, 29, 12),
        (344, 19, 5),
        (326, 21, 7),
    ]:
        box(199.5 - w / 2, y, w, h, ink, 2)
        line(200 - w / 2, y, 199 + w / 2, y, "ad7349", 1.2)
    lantern(200, 320, n)
    end()


def leg(girl, shin, back):
    col = ("592335" if girl else "2c3648") if not back else "171a2c"
    l, r = (12, 9) if shin else (17, 12)
    d = 59 if shin else 68
    poly([(-l, 0), (l, 0), (r, d + 5), (-r, d + 5)], ink, 3)
    poly([(-l, 0), (l, 0), (r, d + 5), (-r, d + 5)], col)
    dot(0, 0, l, col)
    dot(0, d, r, col)
    if not back:
        line(-l + 4, 0, -r + 3, d - 3, "61404a" if girl else "51566a", 2)
        line(l, 2, r, d - 2, brass, 1.2, 0.56)
    if shin:
        pin(0, 0, 4.1)
        start(0, d)
        path("M-12 -9 L9 -10 Q14 -1 28 1 Q36 4 32 10 L-13 10 Z", ink)
        path("M-10 -8 L7 -9 Q13 -1 25 2 L2 3 -10 0 Z", "923a30" if girl else "6f4934")
        line(-11, 8, 31, 8, brass, 1.5)
        for x in (4, 8, 12):
            line(x, -4, x + 1, -1, brass, 1)
        end()


def body(g, old):
    if g:
        skirt(0)
    coat(g, old)
    if g:
        for x in (-28, -15, -2, 11, 24):
            for i in range(3):
                start(x * (0.6 + i * 0.39), -4 + i * 33, 0, 0.82)
                flower(0, 0, "da7551" if old else "f18a54", 4)
                end()
        for x in (-27, -14, 0):
            flower(x, -46 + x * 0.37, "d77046", 6)
        line(-7, 9, 17, 4, ink, 4)
        line(-7, 8, 17, 3, brass, 1.6)
    else:
        for x in range(-28, 28, 4):
            line(x, -32, x - 6, 7, "6a7995", 0.62, 0.4)
        path("M-20 -36 Q-15 -12 16 -28", brass, 1.1)
        pin(14, -27, 2.3)


def flower(x, y, col, r):
    for i in range(5):
        dot(x + r * cos(i * 2 * pi / 5), y + r * sin(i * 2 * pi / 5), 0.59 * r, col)
    dot(x, y, r * 0.4, cream)


def bakery():
    box(0, 0, 327, 490, "874132")
    box(4, 4, 319, 480, "c77045")
    for j in [0, 313]:
        box(j, 0, 14, 490, ink)
    for i in range(12, 320, 14):
        for j in (170, 202, 223, 248, 264):
            line(i, j, i + 10, j, cream, 1, 0.38)
    for x in (30, 131, 231):
        box(x, 26, 67, 133, ink, 4)
        box(x + 5, 30, 57, 128, "ffb25a")
        for xx in [x + 15, x + 34, x + 50]:
            box(xx, 30, 4, 126, ink)
        box(x, 80, 67, 6, ink)
    iron(4, 110, 315, 60)
    box(0, 165, 327, 11, ink)
    box(16, 294, 294, 168, ink)
    for i in range(3):
        box(22 + 95 * i, 300, 87, 145, "d1824b")
        for y in [342, 390, 438]:
            box(23 + i * 95, y - 33, 84, 34, "73402d")
            for j in range(3):
                x = 37 + i * 95 + j * 27
                oval(x, y - 9, 12, 9, "f6a737")
                for k in [-5, 0, 5]:
                    line(x + k, y - 9, x + k + 4, y - 15, cream, 1.8)
            box(22 + i * 95, y, 87, 4, ink)
    for i in range(13):
        col = "fff2bb" if i % 2 else "a9372e"
        box(1 + i * 25, 249, 25, 51, col)
        dot(13 + i * 25, 300, 12, col)
    box(10, 185, 307, 55, "572733", 12)
    label("PADARIA", 163, 227, 42, cream, "num")
    box(0, 469, 327, 20, ink)
    line(0, 471, 326, 471, brass, 3)


def tram():
    for x in [65, 118, 275, 330]:
        dot(x, 224, 24, ink)
        dot(x, 224, 15, "495265")
        pin(x, 224, 8)
    path("M180 51 L130 11 225 1 269 45 M142 13 L240 13", ink, 6)
    box(6, 43, 390, 178, ink, 22)
    box(10, 45, 381, 169, "ec9c24", 16)
    box(14, 58, 373, 82, "712e26")
    box(0, 36, 399, 20, ink, 7)
    box(47, 30, 280, 9, "594846", 4)
    for i in range(9):
        x = 18 + i * 41
        box(x, 66, 36, 68, ink, 5)
        box(x + 3, 68, 30, 63, "ffdd8c", 4)
        if i in [0, 2, 4, 5, 8]:
            dot(x + 16, 104, 10, "653b34")
            oval(x + 18, 125, 14, 10, "653b34")
        line(x, 86, x + 35, 86, ink, 2)
    for y in [140, 200, 218]:
        box(4, y, 390, 5, ink)
    box(150, 150, 100, 44, "edcd86", 9)
    label("28", 200, 184, 34, ink, "num")
    for x in [24, 374]:
        dot(x, 175, 13, ink)
        dot(x, 175, 10, "fff4b9")
        box(x - 20, 208, 42, 13, "23202c", 5)


def rail():
    iron(0, 12, 280, 77)
    for x in (4, 140, 276):
        box(x - 4, 5, 8, 85, ink)
        dot(x, 6, 6, ink)
        dot(x, 4, 2, brass)
    box(0, 85, 280, 14, ink)
    line(1, 87, 279, 87, brass, 2)


def pavement():
    box(0, 0, 320, 37, "403543")
    for j in range(4):
        for i in range(20):
            x = i * 16
            y = 1 + j * 6
            poly(
                [(x + 2, y), (x + 16, y), (x + 13, y + 5), (x, y + 5)],
                "ddad72" if sin(x * 2 * pi / 80 + j * 0.86) > 0.12 else "202236",
            )
    for j in [0, 25, 35]:
        line(0, j, 320, j, brass, 1.7)


def basket():
    path("M12 26 Q86 -17 174 26", "f1cb8b", 9)
    path("M0 21 L181 21 164 89 14 89 Z", ink, 5)
    path("M0 21 L181 21 164 89 14 89 Z", "9d542f")
    for j in range(8):
        y = 25 + j * 8
        for x in range(6 + j * 2, 160 - j * 2, 15):
            line(x, y, x + 12, y, brass if (j + x) % 2 else "613328", 4)
    for y in (21, 29, 86):
        k = 0 if y < 40 else 13
        line(k, y, 181 - k, y, "572933", 6)
        line(k, y - 2, 181 - k, y - 2, "e3ac5e", 2)


def linen(w, h):
    box(0, 0, w, h, "ffedc7")
    for i in range(0, w - 21, 32):
        poly([(i, 0), (i + 16, h), (i + 1, h)], "b56e46", 0, 0.18)
        poly([(i + 9, 0), (i + 15, 0), (i + 21, h)], "ffffdd", 0, 0.68)
    for x in [4, w - 6]:
        line(x, 0, x, h, "8f4231", 2)
    for y in [9, 15, h - 26, h - 20, h - 6]:
        line(1, y, w - 1, y, "a24339", 2.5)
    for x in range(17, w - 12, 26):
        flower(x, h - 37, "306684", 4)
        poly([(x - 6, h - 14), (x, h - 17), (x + 6, h - 14), (x, h - 10)], "1e4d78")


def scarf():
    for j in range(2):
        start(0, 0, (-8 if j else 8), 1, 0.78 if not j else 1)
        box(-15, -7, 32, 133, ink, 7)
        box(-13, -5, 28, 130, "efa01b", 5)
        for y in range(0, 99, 6):
            for x in range(-10, 11, 6):
                poly([(x - 2, y), (x, y + 3), (x + 2, y)], "a94f18", 1.3)
        for y in (8, 95, 108, 118):
            box(-13, y, 28, 5, "992227")
        for x in range(-11, 16, 5):
            line(x, 124, x + 2, 134 + 2 * cos(x), "f9be50", 3.2)
        line(-11, 0, -11, 122, cream, 1.5)
        end()


def pocket():
    path("M-16 3 L16 -3 14 15 Q5 26 -15 19 Z", wine)
    line(-16, 3, 16, -3, ink, 4)
    line(-16, 3, 16, -3, brass, 1.6)
    flower(-1, 11, "da7551", 4)


def key():
    oval(0, 0, 12, 12, ink, 8)
    oval(0, 0, 12, 12, "ffcf63", 5)
    path("M0 11 L0 54 M0 42 L13 42 M0 50 L13 50", ink, 10)
    path("M0 11 L0 54 M0 42 L13 42 M0 50 L13 50", "ffd65f", 6)


def peg():
    box(0, 0, 13, 40, "8a4332", 3)
    box(2, 2, 9, 36, "f9c06b", 2)
    pin(6, 17, 3)


def linePost():
    box(0, 0, 12, 320, ink, 3)
    box(3, 3, 7, 314, "8c4833", 2)
    pin(6, 12, 6)
    box(-9, 312, 31, 8, ink)


def boat():
    path("M-38 0 Q-9 6 45 -3 L31 7 -21 7 Z", ink2)
    line(0, -70, 0, 4, ink2, 3)
    path("M-1 -65 L-1 -7 -36 -10 Q-15 -28 -3 -65", cream)
    path("M1 -57 L31 -13 1 -7 Z", "b74725")


def card(name, draw, bounds=(-90, -150, 90, 170), scale=3, center=False):
    global c
    x, y, x2, y2 = bounds
    surface = sk.Surface((x2 - x) * scale, (y2 - y) * scale)
    c = surface.getCanvas()
    c.clear(0)
    c.scale(scale, scale)
    c.translate(-x, -y)
    draw()
    rgba = surface.makeImageSnapshot().toarray(
        colorType=sk.ColorType.kRGBA_8888_ColorType
    )
    ys, xs = np.where(rgba[:, :, 3] > 8)
    l, r, t, b = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    if center:
        half = max(-x * scale - l, r + x * scale)
        l, r = -x * scale - half, -x * scale + half
    rgba = rgba[t:b, l:r].copy()
    # Simulate the dry grain and broken ink of the print on each original vector card.
    rng = np.random.default_rng(175)
    h, w = rgba.shape[:2]
    sparkle = rng.normal(1, 0.075, (h, w, 1))
    inkdust = rng.random((h, w, 1)) > 0.97
    rgba[:, :, :3] = np.clip(rgba[:, :, :3] * sparkle + inkdust * 43, 0, 255)
    file = OUT / (name + ".webp")
    ow, oh = save(rgba, str(file), 1400)
    cards[name] = dict(
        w=ow,
        h=oh,
        aspect=w / h,
        box=[x + l / scale, y + t / scale, x + r / scale, y + b / scale],
        shapes=trace(rgba[:, :, 3]),
    )


def main():
    OUT.mkdir(exist_ok=True)
    for girl, k in [(True, "rosa"), (False, "manuel")]:
        for old in (False, True):
            age = "Old" if old else ""
            for suffix, shut, voice in [
                ("", False, 0),
                ("Blink", True, 0),
                ("Word", False, 1),
                ("Note", False, 2),
                ("Sigh", True, 2),
            ]:
                card(
                    k + age + "Face" + suffix,
                    lambda: face(girl, old, shut, voice),
                    scale=5,
                )
            card(k + age + "Body", lambda: body(girl, old), center=True)
        for back in (False, True):
            v = k + ("Far" if back else "Near")
            card(v + "Upper", lambda: upper(girl, back), scale=4)
            card(v + "Lower", lambda: lower(girl, back), scale=4)
            card(v + "Thigh", lambda: leg(girl, False, back))
            card(v + "Shin", lambda: leg(girl, True, back))
    for name, func in [
        ("pocket", pocket),
        ("hat", hat),
        ("key", key),
        ("peg", peg),
        ("scarf", scarf),
        ("boat", boat),
    ]:
        card(name, func, scale=4)
    for name, func in [
        ("bakery", bakery),
        ("tram", tram),
        ("post", linePost),
        ("lamp", lamp),
        ("paving", pavement),
        ("rail", rail),
        ("basket", basket),
        ("wash", lambda: linen(385, 229)),
        ("flat", facade),
        ("door", door),
    ]:
        card(name, func, (-94, -222, 472, 580), 2)
    for name in ["day", "night", "poster"]:
        file = OUT / (name + ".webp")
        w, h = Image.open(file).size
        cards[name] = dict(w=w, h=h, aspect=w / h, box=[0, 0, w, h], opaque=True)
        prompt = ART / "prompts" / f"{name}.prompt"
        digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
        info = dict(
            model="gpt-image-2.6-sunburst",
            mode="generate",
            quality="high",
            size=[w, h],
            prompt="prompts/" + prompt.name,
            prompt_sha256=digest(prompt),
            file="cut/" + file.name,
            sha256=digest(file),
        )
        (ART / "receipts" / f"{name}.json").write_text(
            json.dumps(info, indent=2) + "\n"
        )
    (OUT / "index.json").write_text(json.dumps(cards, separators=(",", ":")) + "\n")
    assert all(len(v.get("shapes", [])) <= 1 for v in cards.values()), (
        "Each theatre cutout must be connected."
    )
    print(len(cards), "cards")


if __name__ == "__main__":
    main()
