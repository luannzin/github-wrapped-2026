"""Draws the README banner from Luan's real year:

    python tools/banner.py

assets/banner.webp (the year filling in week by week, its biggest day lighting up, then
dithering out) and assets/banner.png (the whole year, still, for reduced motion). The year is
read from the live site's /api/year/luannzin, the same one the story plays.

It is the lines' world (luannzin/lines, DESIGN.md): a field of dots on a 4px grid, Bayer-dithered
from the night to a dusk glow, and the name in their 5x7 pixel face. The graph is drawn in it with
GitHub's five levels as the night and the four dusk colours, so the busiest days are the gold ones.
Needs Pillow.
"""

import json
import os
import urllib.request

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "assets")
YEAR = "https://gh-wrapped-2026.vercel.app/api/year/luannzin"


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5)) + (255,)


NIGHT = rgb("#110d24")
DUSK = [rgb("#3a2a6b"), rgb("#7a3361"), rgb("#e0703f"), rgb("#ffd180")]
LIT = rgb("#ffffff")
INK = rgb("#f5f5f5")
MUTED = rgb("#b2b2b2")
BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))
CELL = 4  # a 3px dot every 4px, as on the lines' banners
W, H = 1600, 420

# The graph: a day is 5x5 dots, a week a column of seven, one empty cell between days.
DAY = 5
PITCH = (DAY + 1) * CELL
GX, GY = 112, 172  # on the grid, so a day's dots are the field's dots

# 5x7 pixel face, Slideline's: one string of 35 cells per glyph, rows top to bottom. Only the
# letters these words need, and every digit, since the total grows.
FONT = {
    "A": ".###.#...##...#######...##...##...#",
    "B": "####.#...##...#####.#...##...#####.",
    "C": ".###.#...##....#....#....#...#.###.",
    "D": "####.#...##...##...##...##...#####.",
    "E": "######....#....####.#....#....#####",
    "G": ".###.#...##....#.####...##...#.####",
    "H": "#...##...##...#######...##...##...#",
    "I": ".###...#....#....#....#....#...###.",
    "L": "#....#....#....#....#....#....#####",
    "N": "#...###..##.#.##..###...##...##...#",
    "O": ".###.#...##...##...##...##...#.###.",
    "P": "####.#...##...#####.#....#....#....",
    "Q": ".###.#...##...##...##.#.##..#..##.#",
    "R": "####.#...##...#####.#.#..#..#.#...#",
    "S": ".#####....#.....###.....#....#####.",
    "T": "#####..#....#....#....#....#....#..",
    "U": "#...##...##...##...##...##...#.###.",
    "W": "#...##...##...##.#.##.#.##.#.#.#.#.",
    "Y": "#...##...#.#.#...#....#....#....#..",
    "Z": "#####....#...#...#...#...#....#####",
    "0": ".###.#...##..###.#.###..##...#.###.",
    "1": "..#...##....#....#....#....#...###.",
    "2": ".###.#...#....#...#...#...#...#####",
    "3": "####.....#....#.###.....#....#####.",
    "4": "...#...##..#.#.#..#.#####...#....#.",
    "5": "######....####.....#....##...#.###.",
    "6": "..##..#...#....####.#...##...#.###.",
    "7": "#####....#...#...#...#....#....#...",
    "8": ".###.#...##...#.###.#...##...#.###.",
    "9": ".###.#...##...#.####....#...#..##..",
    ",": "." * 25 + "..#...#...",
    "·": "." * 17 + "#" + "." * 17,
    " ": "." * 35,
}


def text(img, s, x, y, scale, color):
    """`s` in the 5x7 face, `scale` image pixels per font pixel, 1 font pixel between letters."""
    px = img.load()
    for ch in s:
        for i, c in enumerate(FONT[ch]):
            if c == "#":
                gx, gy = x + (i % 5) * scale, y + (i // 5) * scale
                for yy in range(gy, gy + scale):
                    for xx in range(gx, gx + scale):
                        px[xx, yy] = color
        x += 6 * scale


def width(s, scale):
    return len(s) * 6 * scale - scale


def dot(px, x, y, color):
    for yy in range(y, y + CELL - 1):
        for xx in range(x, x + CELL - 1):
            px[xx, yy] = color


def field(calm):
    """Night dithering toward a dusk glow just past the year's last week, where the rest of it
    would go. Under
    `calm` (rectangles: the words and the graph) it is plain night, coming back over 160px so the
    calm has no edge: over 48px it read as a plate behind the graph."""
    img = Image.new("RGBA", (W, H), NIGHT)
    px = img.load()
    ramp = [NIGHT] + DUSK
    gx, gy, reach = 1500, 250, 560
    for y in range(0, H, CELL):
        for x in range(0, W, CELL):
            near = max(0.0, 1 - ((x - gx) ** 2 + ((y - gy) * 1.6) ** 2) ** 0.5 / reach)
            t = max(near**1.6, 0.08 + 0.25 * (y / H) ** 2)
            away = min(max(x0 - x, x - x1, y0 - y, y - y1, 0) for x0, y0, x1, y1 in calm)
            t *= min(1.0, away / 160)
            c = ramp[max(0, min(4, round(t * 4 + BAYER[(y // CELL) % 4][(x // CELL) % 4] / 16 - 0.5)))]
            if c != NIGHT:
                dot(px, x, y, c)
    return img


def draw(base, days, weeks=99, lit=None, shown=16):
    """The graph on `base`: the first `weeks` weeks, the day `lit` in white, and of each day only
    the dots whose Bayer turn is under `shown`. A quiet day is one violet dot in its middle; the
    others fill in the dusk, gold busiest."""
    img = base.copy()
    px = img.load()
    for week, weekday, level, _ in days:
        if week >= weeks:
            continue
        x0, y0 = GX + week * PITCH, GY + weekday * PITCH
        if not level:
            dot(px, x0 + 2 * CELL, y0 + 2 * CELL, DUSK[0])
            continue
        color = LIT if (week, weekday) == lit else DUSK[level - 1]
        for j in range(DAY):
            for i in range(DAY):
                if BAYER[j % 4][i % 4] < shown:
                    dot(px, x0 + i * CELL, y0 + j * CELL, color)
    return img


def main():
    with urllib.request.urlopen(YEAR, timeout=60) as r:
        data = json.load(r)
    # (week, weekday, level, count) a day; 1 January 2026 was a Thursday, four rows down
    days = [((4 + i) // 7, (4 + i) % 7, lv, n) for i, (lv, n) in enumerate(zip(data["levels"], data["days"]))]
    weeks = days[-1][0] + 1

    name, line = "GITHUB WRAPPED 2026", "YOUR YEAR ON GITHUB, TOLD BY ITS OWN LITTLE SQUARES"
    caption = f"{data['login'].upper()} · {data['total']:,} CONTRIBUTIONS"
    calm = [
        (GX, 50, GX + width(name, 7), 50 + 49),
        (GX, 118, GX + width(line, 3), 118 + 21),
        (GX, GY, GX + (weeks - 1) * PITCH + DAY * CELL, GY + 6 * PITCH + DAY * CELL),
        (GX, 356, GX + width(caption, 3), 356 + 21),
    ]
    base = field(calm)
    text(base, name, GX, 50, 7, INK)
    text(base, line, GX, 118, 3, INK)
    text(base, caption, GX, 356, 3, MUTED)
    biggest = max(days, key=lambda d: d[3])[:2]

    os.makedirs(ASSETS, exist_ok=True)
    draw(base, days).save(os.path.join(ASSETS, "banner.png"), optimize=True)

    # The year fills in a week a frame, the biggest day blinks twice, it rests, then every day
    # goes out in Bayer order, a sixteenth of its dots a frame, and the loop starts on the field.
    full = draw(base, days)
    frames = [(draw(base, days, 0), 500)]
    frames += [(draw(base, days, w + 1), 45) for w in range(weeks)]
    frames += [(full, 500)]
    frames += [(draw(base, days, lit=biggest), 160), (full, 160)] * 2
    frames += [(full, 3200)]
    frames += [(draw(base, days, shown=16 - k), 50) for k in range(1, 16)]
    frames[0][0].save(
        os.path.join(ASSETS, "banner.webp"),
        save_all=True,
        append_images=[f for f, _ in frames[1:]],
        duration=[ms for _, ms in frames],
        loop=0,
        lossless=True,
        method=6,
    )
    print(f"{data['total']} in {weeks} weeks, biggest day {max(d[3] for d in days)}")


if __name__ == "__main__":
    main()
