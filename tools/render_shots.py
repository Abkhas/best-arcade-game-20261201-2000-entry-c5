#!/usr/bin/env python3
"""VOIDSLING VI — NEON GRID shot renderer (Pillow).

Renders the four screenshots from the same layout the browser renderer
(game/src/render.js) draws: same coordinates, same colours, same text, same
save state. Fixed seed, fixed time, no timestamps: the cover renders
byte-identical across runs. Writes screenshots/ + render-manifest.json.
Usage: python3 tools/render_shots.py [--out DIR] [--check]
"""
import argparse
import hashlib
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1280, 720
SEED = 1583573103

# NEON GRID palette — identical to game/src/config.js PALETTE.
FIELD = (6, 6, 18)
GRID = (14, 42, 58)
GRID_DOT = (20, 56, 76)
INK = (216, 246, 255)
CYAN = (53, 240, 255)
MAGENTA = (255, 61, 240)
AMBER = (255, 179, 0)
RED = (255, 77, 46)
TEAL = (46, 230, 168)
DIM = (122, 140, 163)
BLACK = (0, 0, 0)
WHITE = (255, 255, 255)
PANEL = (10, 10, 30)
DIMMER = (3, 3, 10)

FONT_MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
FONT_MONO_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
FONT_SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FONT_SANS_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

SAVE = {
    'wave': 3, 'waveName': 'THE KING', 'waveTotal': 12,
    'score': 38720, 'best': 41050, 'runs': 48, 'lives': 8,
    'shards': 53, 'hull': 74, 'wellCharges': 2, 'multiplier': 13,
    'bossHp': 2, 'bossHpMax': 5, 'bossPhase': 'PULL', 'timerSeconds': 44,
}
LEDGER = [
    ('SLINGSHOT CHAIN', 12400), ('STAR SHARDS', 9300),
    ('WELL CRUSHES', 6200), ('WAVE CLEARS', 4100),
    ('BOSS DAMAGE', 3500), ('FLARE DODGES', 2300),
    ('ORBIT HARVESTS', 920),
]
PLANETS = [
    {'name': 'VESPER', 'ink': CYAN, 'x': 300, 'y': 330, 'r': 64, 'gravity': 102, 'spin': 0.22},
    {'name': 'ORPHEUS', 'ink': MAGENTA, 'x': 880, 'y': 300, 'r': 52, 'gravity': 84, 'spin': -0.31},
    {'name': 'HALCYON', 'ink': AMBER, 'x': 1010, 'y': 520, 'r': 40, 'gravity': 66, 'spin': 0.18},
]
SHARD_SPOTS = [
    (340, 250), (390, 290), (430, 350), (350, 420), (520, 260),
    (560, 330), (610, 410), (760, 250), (820, 360), (900, 420),
    (950, 250), (1060, 350), (1100, 450), (240, 470), (180, 330),
    (660, 520), (720, 580), (840, 560), (980, 600), (1140, 580),
    (420, 560), (300, 580), (560, 470), (700, 300),
]
ROCK_SPOTS = [
    (520, 180), (640, 220), (780, 430), (950, 180),
    (1080, 300), (240, 560), (880, 620), (420, 180),
]
BOSS = {'name': 'THE VOID KING', 'x': 568, 'y': 36, 'r': 18}


def font(path, size, bold=False):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()


def mono(size, bold=False):
    return font(FONT_MONO_BOLD if bold else FONT_MONO, size, bold)


def head(size):
    return font(FONT_SANS_BOLD, size, True)


def num(n):
    return f'{n:,}'


# ---- drawing helpers ------------------------------------------------------

def dash_circle(d, cx, cy, r, dash, gap, color, width=1):
    """Dashed circle: arc segments of `dash` px with `gap` px between."""
    circ = 2 * math.pi * r
    step = dash + gap
    n = max(1, int(circ // step))
    for i in range(n):
        a0 = (i * step / circ) * 360.0
        a1 = ((i * step + dash) / circ) * 360.0
        d.arc([cx - r, cy - r, cx + r, cy + r], a0, a1, fill=color, width=width)


def dash_line(d, x1, y1, x2, y2, dash, gap, color, width=1):
    length = math.hypot(x2 - x1, y2 - y1)
    if length == 0:
        return
    ux, uy = (x2 - x1) / length, (y2 - y1) / length
    pos = 0.0
    while pos < length:
        end = min(pos + dash, length)
        d.line([x1 + ux * pos, y1 + uy * pos, x1 + ux * end, y1 + uy * end],
               fill=color, width=width)
        pos += dash + gap


def polygon(d, cx, cy, r, sides, rot, color, width=2):
    pts = []
    for i in range(sides):
        a = rot + (i / sides) * 2 * math.pi
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    pts.append(pts[0])
    d.line(pts, fill=color, width=width, joint='curve')


def text(d, s, x, y, f, color, anchor='ls'):
    d.text((x, y), s, font=f, fill=color, anchor=anchor)


def rotated_text(img, s, x, y, f, color, angle_deg):
    """Text rotated around (x, y), centred — mirrors canvas rotate+fillText."""
    tmp = Image.new('RGBA', (900, 120), (0, 0, 0, 0))
    td = ImageDraw.Draw(tmp)
    td.text((450, 60), s, font=f, fill=color + (255,), anchor='ms')
    rot = tmp.rotate(angle_deg, expand=True, resample=Image.BICUBIC)
    img.paste(rot, (int(x - rot.width / 2), int(y - rot.height / 2)), rot)


# ---- field ----------------------------------------------------------------

def draw_field(d):
    d.rectangle([0, 0, W, H], fill=FIELD)
    for x in range(0, W + 1, 64):
        d.line([(x, 0), (x, H)], fill=GRID, width=1)
    for y in range(0, H + 1, 64):
        d.line([(0, y), (W, y)], fill=GRID, width=1)
    for x in range(0, W + 1, 64):
        for y in range(0, H + 1, 64):
            d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=GRID_DOT)


def draw_planet(d, p, time=0.0):
    x, y, r, ink = p['x'], p['y'], p['r'], p['ink']
    dash_circle(d, x, y, p['gravity'], 10, 8, ink, width=1)
    d.ellipse([x - r, y - r, x + r, y + r], outline=ink, width=3)
    for i in range(6):
        a = (i / 6) * 2 * math.pi + p['spin'] * time
        d.line([(x, y), (x + math.cos(a) * r, y + math.sin(a) * r)], fill=ink, width=1)
    d.line([(x - r * 0.7, y - r * 0.4), (x + r * 0.7, y + r * 0.35)], fill=ink, width=1)
    d.line([(x - r * 0.4, y + r * 0.7), (x + r * 0.5, y - r * 0.65)], fill=ink, width=1)
    text(d, p['name'], x, y + r + 24, mono(15, True), ink, anchor='ms')


def draw_comet(d, cx, cy, angle, trail):
    if len(trail) > 1:
        d.line(trail, fill=CYAN, width=2, joint='curve')
    pts = []
    for px, py in [(16, 0), (-10, -9), (-10, 9)]:
        rx = px * math.cos(angle) - py * math.sin(angle)
        ry = px * math.sin(angle) + py * math.cos(angle)
        pts.append((cx + rx, cy + ry))
    d.polygon(pts, fill=WHITE, outline=CYAN, width=2)


def draw_well(d, x, y, crushes, time=0.0):
    for i in range(3):
        r = 34 + i * 18 + math.sin(time * 2 + i) * 2
        dash_circle(d, x, y, r, 12, 7, CYAN, width=2)
    for i in range(12):
        a = time * 1.4 + i * 0.52
        r = 64 - i * 4.6
        px, py = x + math.cos(a) * r, y + math.sin(a) * r
        d.rectangle([px - 2, py - 2, px + 2, py + 2], fill=AMBER)
    for i in range(4):
        a = (i / 4) * 2 * math.pi + 0.4
        ox, oy = x + math.cos(a) * 84, y + math.sin(a) * 84
        ix, iy = x + math.cos(a) * 72, y + math.sin(a) * 72
        d.line([(ox, oy), (ix, iy)], fill=CYAN, width=2)
        d.line([(ix, iy), (ix - math.cos(a - 0.5) * 8, iy - math.sin(a - 0.5) * 8)], fill=CYAN, width=2)
        d.line([(ix, iy), (ix - math.cos(a + 0.5) * 8, iy - math.sin(a + 0.5) * 8)], fill=CYAN, width=2)
    d.ellipse([x - 12, y - 12, x + 12, y + 12], fill=BLACK, outline=CYAN, width=2)
    text(d, 'WELL — PULLING', x, y - 92, mono(15, True), CYAN, anchor='ms')
    text(d, f'CRUSH ×{crushes}', x, y + 92, mono(15, True), AMBER, anchor='ms')


def draw_shards(d):
    for i, (x, y) in enumerate(SHARD_SPOTS):
        s = 5 + math.sin(i * 0.7) * 1.5
        d.polygon([(x, y - s), (x + s, y), (x, y + s), (x - s, y)], fill=AMBER)


def draw_rocks(d):
    for i, (x, y) in enumerate(ROCK_SPOTS):
        size = 12 + (i * 7) % 9
        rot = i * 0.8
        polygon(d, x, y, size, 5, rot, MAGENTA, width=2)
        d.line([(x - 6, y - 6), (x + 6, y + 6)], fill=MAGENTA, width=2)
        d.line([(x - 6, y + 6), (x + 6, y - 6)], fill=MAGENTA, width=2)


def draw_flares(d):
    for i in range(2):
        y0 = 130 + i * 70
        d.line([(18, y0), (38, y0 + 14), (26, y0 + 30), (48, y0 + 48)], fill=RED, width=3, joint='curve')


def draw_boss(d, hp, phase):
    bx, by, bw, bh = 540, 8, 260, 56
    d.rectangle([bx, by, bx + bw, by + bh], fill=BLACK, outline=MAGENTA, width=2)
    text(d, BOSS['name'], bx + bw / 2, by + 22, mono(15, True), MAGENTA, anchor='ms')
    pips = ''.join('◆' if i < hp else '◇' for i in range(5))
    text(d, f'HP {pips} {hp}/5', bx + bw / 2, by + 46, mono(14, True), INK, anchor='ms')
    x, y, r = BOSS['x'], BOSS['y'], BOSS['r']
    d.ellipse([x - r, y - r, x + r, y + r], fill=BLACK, outline=MAGENTA, width=3)
    for i in range(8):
        a = (i / 8) * 2 * math.pi
        d.line([(x + math.cos(a) * (r + 3), y + math.sin(a) * (r + 3)),
                (x + math.cos(a) * (r + 8), y + math.sin(a) * (r + 8))], fill=MAGENTA, width=1)
    text(d, f'NEXT: {phase}', 670, 84, mono(14, True), RED, anchor='ms')


def draw_hud(d, state):
    text(d, f"SCORE {num(state['score'])}", 24, 42, mono(34, True), AMBER, anchor='ls')
    text(d, f"BEST {num(state['best'])}", 24, 64, mono(15), DIM, anchor='ls')
    text(d, f"WAVE {state['wave']} OF {state['waveTotal']} · {state['waveName']}", 1256, 34, mono(21, True), INK, anchor='rs')
    mm, ss = divmod(state['timerSeconds'], 60)
    text(d, f'{mm}:{ss:02d} — WAVE ENDS', 1256, 58, mono(16, True), AMBER, anchor='rs')
    text(d, 'FLARES · 2 INCOMING · 8s', 1256, 88, mono(15, True), RED, anchor='rs')
    d.line([(0, 652), (W, 652)], fill=GRID_DOT, width=1)
    lives = '●' * state['lives']
    text(d, f'LIVES {lives} {state["lives"]}', 24, 678, mono(16, True), INK, anchor='ls')
    text(d, f"HULL {state['hull']}%", 24, 702, mono(16, True), TEAL, anchor='ls')
    d.rectangle([118, 690, 118 + 180, 690 + 14], outline=TEAL, width=1)
    d.rectangle([119, 691, 119 + int(178 * state['hull'] / 100), 691 + 12], fill=TEAL)
    pips = ''.join('◆' if i < state['wellCharges'] else '◇' for i in range(3))
    text(d, f'WELL {pips} {state["wellCharges"]}/3', 640, 678, mono(17, True), CYAN, anchor='ms')
    text(d, '[G] DROP WELL · 15 SHARDS', 640, 702, mono(14), DIM, anchor='ms')
    text(d, f"×{state['multiplier']}", 1256, 664, mono(26, True), AMBER, anchor='rs')
    text(d, f"SHARDS {state['shards']}", 1256, 688, mono(16, True), AMBER, anchor='rs')
    text(d, '[B] BURST 10 · [O] ORBIT LOCK 5', 1256, 710, mono(14), DIM, anchor='rs')


def headline(img, s, x, y, color=AMBER, size=46):
    rotated_text(img, s, x, y, head(size), color, 8.0)


# ---- scenes -----------------------------------------------------------------

def scene_cover():
    img = Image.new('RGB', (W, H), FIELD)
    d = ImageDraw.Draw(img)
    draw_field(d)
    for p in PLANETS:
        draw_planet(d, p)
    draw_shards(d)
    draw_rocks(d)
    draw_flares(d)
    draw_well(d, 700, 410, 5)
    trail = [(330, 300), (360, 315), (390, 330), (415, 348), (435, 362), (452, 372), (470, 380)]
    draw_comet(d, 470, 380, -0.55, trail)
    draw_boss(d, 2, 'PULL')
    draw_hud(d, SAVE)
    headline(img, 'SLINGSHOT! ×13', 640, 565)
    return img


def scene_well():
    img = Image.new('RGB', (W, H), FIELD)
    d = ImageDraw.Draw(img)
    draw_field(d)
    for p in PLANETS:
        draw_planet(d, p)
    draw_shards(d)
    draw_rocks(d)
    draw_flares(d)
    draw_well(d, 640, 400, 5)
    trail = [(420, 300), (455, 305), (490, 312), (520, 320), (545, 326), (560, 330)]
    draw_comet(d, 560, 330, -0.35, trail)
    state = dict(SAVE)
    state['wellCharges'] = 3
    draw_boss(d, 2, 'DEVOUR')
    draw_hud(d, state)
    headline(img, 'WELL CRUSH ×5 +1,000', 640, 565)
    return img


def scene_pick():
    img = Image.new('RGB', (W, H), FIELD)
    d = ImageDraw.Draw(img)
    draw_field(d)
    d.rectangle([0, 0, W, H], fill=(3, 3, 10))
    text(d, 'WAVE 3 CLEARED — PICK 1 OF 3', 640, 120, head(40), INK, anchor='ms')
    text(d, 'CHOOSE AN UPGRADE — ONE STAYS, THE REST BURN', 640, 158, mono(16), DIM, anchor='ms')
    cards = [
        ('WELLS HOLD LONGER', 'well vortex lasts +3s', 'SET BONUS: 2 wells at once'),
        ('+1 WELL CHARGE', 'max well charges 3 → 4', 'SET BONUS: charges refill on wave clear'),
        ('WELL PULLS HARDER', 'well pull radius +60, crush +100', 'SET BONUS: crushed rocks drop shards'),
    ]
    card_w, gap, y, h = 340, 36, 200, 280
    total = card_w * 3 + gap * 2
    x0 = (W - total) // 2
    for i, (name, effect, bonus) in enumerate(cards):
        x = x0 + i * (card_w + gap)
        d.rectangle([x, y, x + card_w, y + h], fill=PANEL,
                    outline=AMBER if i == 1 else CYAN, width=2)
        text(d, name, x + card_w / 2, y + 52, mono(19, True), INK, anchor='ms')
        text(d, effect, x + card_w / 2, y + 96, mono(15), DIM, anchor='ms')
        text(d, bonus, x + card_w / 2, y + 130, mono(13), TEAL, anchor='ms')
        text(d, 'COST: FREE', x + card_w / 2, y + 168, mono(15, True), AMBER, anchor='ms')
        d.rectangle([x + 90, y + 200, x + 250, y + 244], outline=AMBER, width=2)
        text(d, 'TAKE IT', x + card_w / 2, y + 230, mono(17, True), AMBER, anchor='ms')
    strip = (f"SCORE {num(SAVE['score'])} · WAVE {SAVE['wave']} OF {SAVE['waveTotal']} · "
             f"LIVES {SAVE['lives']} · SHARDS {SAVE['shards']} · HULL {SAVE['hull']}% · "
             f"WELL {SAVE['wellCharges']}/3 · ×{SAVE['multiplier']}")
    text(d, strip, 640, 560, mono(16, True), INK, anchor='ms')
    text(d, 'PRESS 1 / 2 / 3 TO TAKE — THE REST BURN', 640, 596, mono(14), DIM, anchor='ms')
    return img


def scene_gameover():
    img = Image.new('RGB', (W, H), FIELD)
    d = ImageDraw.Draw(img)
    draw_field(d)
    d.rectangle([0, 0, W, H], fill=(3, 3, 10))
    text(d, 'GAME OVER', 640, 96, head(54), RED, anchor='ms')
    text(d, '— THE WELL TOOK EMBER —', 640, 140, mono(20, True), RED, anchor='ms')
    text(d, 'FINAL SCORE', 640, 196, mono(17), DIM, anchor='ms')
    text(d, num(SAVE['score']), 640, 258, head(64), AMBER, anchor='ms')
    y0 = 306
    for i, (label, value) in enumerate(LEDGER):
        y = y0 + i * 26
        text(d, label, 400, y, mono(16), INK, anchor='ls')
        text(d, num(value), 880, y, mono(16, True), AMBER, anchor='rs')
    ly = y0 + 7 * 26 + 6
    d.line([(400, ly), (880, ly)], fill=GRID_DOT, width=1)
    text(d, 'TOTAL', 400, ly + 28, mono(16, True), INK, anchor='ls')
    text(d, num(SAVE['score']), 880, ly + 28, mono(16, True), AMBER, anchor='rs')
    text(d, 'BOSS ALIVE: THE VOID KING · HP 2/5 · MAX CHAIN ×13', 640, ly + 72, mono(16, True), MAGENTA, anchor='ms')
    text(d, f"BEST {num(SAVE['best'])} · RUNS {SAVE['runs']}", 640, ly + 102, mono(16), DIM, anchor='ms')
    text(d, 'PRESS R — INSTANT RESTART', 640, ly + 142, mono(18, True), INK, anchor='ms')
    return img


SCENES = {
    '01-cover.jpg': scene_cover,
    '02-pick.jpg': scene_pick,
    '03-gameover.jpg': scene_gameover,
    '04-well.jpg': scene_well,
}


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        h.update(f.read())
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(HERE, 'screenshots'))
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    manifest = {'seed': SEED, 'shots': {}}
    for name, fn in SCENES.items():
        img = fn()
        path = os.path.join(args.out, name)
        img.save(path, 'JPEG', quality=85)
        size = os.path.getsize(path)
        manifest['shots'][name] = {
            'bytes': size, 'sha256': sha256_file(path),
            'width': W, 'height': H,
        }
        print(f'{name}: {size} bytes sha {manifest["shots"][name]["sha256"][:8]}')
        if size > 262144:
            print(f'FAIL: {name} over the 256 KiB cap')
            sys.exit(1)
    # Cover determinism: render the cover twice, hashes must match.
    again = scene_cover()
    tmp = os.path.join(args.out, '.cover-check.jpg')
    again.save(tmp, 'JPEG', quality=85)
    det = sha256_file(tmp) == manifest['shots']['01-cover.jpg']['sha256']
    os.remove(tmp)
    manifest['coverDeterministic'] = det
    print(f'cover determinism: {"IDENTICAL" if det else "MISMATCH"}')
    with open(os.path.join(HERE, 'render-manifest.json'), 'w') as f:
        json.dump(manifest, f, indent=2)
    if args.check and not det:
        sys.exit(1)
    print('render-manifest.json written')


if __name__ == '__main__':
    main()
