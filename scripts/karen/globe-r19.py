#!/usr/bin/env python3
"""Karen r19: the control-room globe, drawn in code (Natural Earth, public domain), so every red dot sits on its real city.

    python3 scripts/karen/globe-r19.py city <from> <to> <out.mp4> [seconds]     # a close crop: the world turns, the city lights
    python3 scripts/karen/globe-r19.py blaze|calm <out.mp4> <seconds>   # r25: the world alight / every light out
    python3 scripts/karen/globe-r19.py wide <clip.mp4> <out.mp4> dark|lit [ss] [seconds]   # the globe put into a Flow control-room clip

The room is Flow's (r19globe-dark.jpg or a clip from it); only the sphere is replaced. Earlier cities stay lit.
"""
import json, pathlib, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi
CACHE = pathlib.Path.home() / '.cache/karen-globe'
MB = pathlib.Path('/mnt/d/badcode-videos/karen-story/clips/r6/moodboard')
import os
FPS, W, H = int(os.environ.get('GLOBE_FPS', 24)), 1920, 1080   # 72 = fast spins, then tmix to 24 for motion blur
CX, CY, RX, RY = 957.5, 403.0, 407.5, 387.5
CITY = {'start': (28, -38), 'london': (51.5, -0.13), 'berlin': (52.5, 13.4), 'tokyo': (35.7, 139.7), 'rio': (-22.9, -43.2)}
ORDER = ['london', 'berlin', 'tokyo', 'rio']
TW, TH = 8192, 4096


def xy(lon, lat): return ((lon + 180) / 360 * TW, (90 - lat) / 180 * TH)


def texture():
    f = CACHE / 'tex.npy'
    if f.exists(): return np.load(f)
    land, line = Image.new('L', (TW, TH), 0), Image.new('L', (TW, TH), 0)
    dl, dn = ImageDraw.Draw(land), ImageDraw.Draw(line)
    def polys(name):
        for ft in json.load(open(CACHE / f'dl/{name}.geojson'))['features']:
            g = ft['geometry']
            for p in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']): yield p
    for p in polys('ne_50m_land'):
        for k, ring in enumerate(p):
            pts = [xy(*c[:2]) for c in ring]
            dl.polygon(pts, fill=0 if k else 255)
            for a, b in zip(pts, pts[1:]):
                if abs(a[0] - b[0]) < TW / 4 and min(a[1], b[1]) > 4 and max(a[1], b[1]) < TH - 4 and not (min(a[0], b[0]) < 3 or max(a[0], b[0]) > TW - 3):
                    dn.line([a, b], fill=255, width=5)
    for p in polys('ne_50m_lakes'): dl.polygon([xy(*c[:2]) for c in p[0]], fill=0)
    land = np.asarray(land, np.float32) / 255; line = np.asarray(line.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
    glow = ndi.gaussian_filter(line, 9, mode=('nearest', 'wrap'))
    rng = np.random.default_rng(7); n = np.zeros((TH, TW), np.float32)
    for s, a in ((90, 1.0), (40, .6), (14, .35), (5, .2)):
        z = rng.standard_normal((TH // 4, TW // 4)).astype(np.float32)
        z = ndi.gaussian_filter(z, s / 4, mode=('nearest', 'wrap')); n += a * np.asarray(Image.fromarray(z / z.std()).resize((TW, TH), Image.BICUBIC))
    n = np.clip(n / 3, -1, 1)
    sea = np.array([8, 38, 112], np.float32); ld = np.array([44, 104, 138], np.float32)
    t = sea * (1 + .06 * n[..., None]) * (1 - land[..., None]) + ld * (1 + .32 * n[..., None]) * land[..., None]
    t += np.array([95, 175, 205], np.float32) * (.75 * line + .5 * glow)[..., None]
    t = np.clip(t, 0, 255).astype(np.float32); np.save(f, t); return t


def places():
    out = []
    for ft in json.load(open(CACHE / 'dl/ne_10m_populated_places_simple.geojson'))['features']:
        lon, lat = ft['geometry']['coordinates'][:2]; out.append((lat, lon, max(ft['properties'].get('pop_max') or 0, 1)))
    return out


def rays(lat0, lon0, w, h, cx, cy, rx, ry):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = (xx - cx) / rx, -(yy - cy) / ry
    r2 = u * u + v * v; z = np.sqrt(np.clip(1 - r2, 0, 1))
    a = np.radians(lat0)
    y3, z3 = v * np.cos(a) + z * np.sin(a), -v * np.sin(a) + z * np.cos(a)
    lat = np.arcsin(np.clip(y3, -1, 1)); lon = np.arctan2(u, z3) + np.radians(lon0)
    cover = np.clip((1 - np.sqrt(r2)) * min(rx, ry) + .5, 0, 1)
    return lat, lon, z, cover


def project(lat, lon, lat0, lon0, cx, cy, rx, ry):
    la, lo, a = np.radians(lat), np.radians(lon - lon0), np.radians(lat0)
    x, y, z = np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)
    return cx + rx * x, cy - ry * (y * np.cos(a) - z * np.sin(a)), y * np.sin(a) + z * np.cos(a)


def sphere(tex, lat0, lon0, w, h, g):
    lat, lon, z, cover = rays(lat0, lon0, w, h, *g)
    tx, ty = ((lon / (2 * np.pi) + .5) * TW) % TW, np.clip((.5 - lat / np.pi) * TH, 0, TH - 1)
    img = np.stack([ndi.map_coordinates(tex[..., c], [ty, tx], order=1, mode='grid-wrap') for c in range(3)], -1)
    return img * (.30 + .70 * z ** .7)[..., None], cover


def dots(w, h, items, lat0, lon0, g, scale, glow=1.5):
    """items = (lat, lon, strength, size); additive red light."""
    core, wide = np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
    if not items: return core[..., None] * 0
    for la, lo, s, r in items:
        x, y, z = project(la, lo, lat0, lon0, *g)
        if z < .03 or s <= 0: continue
        rr = r * scale; R = int(rr * 4 + 3)
        x0, x1, y0, y1 = int(x) - R, int(x) + R + 1, int(y) - R, int(y) + R + 1
        if x1 < 0 or y1 < 0 or x0 >= w or y0 >= h: continue
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
        yy, xx = np.mgrid[y0:y1, x0:x1]
        core[y0:y1, x0:x1] += s * np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2 * (rr * .6) ** 2)) * min(1, z * 3)
        wide[y0:y1, x0:x1] += s * np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2 * (rr * 1.3) ** 2)) * min(1, z * 3)
    halo = ndi.gaussian_filter(wide, 16 * scale)
    c = np.clip(core, 0, 1.5)[..., None]; hh = (np.clip(wide, 0, 1.2) * .35 + halo * glow)[..., None]
    return c * np.array([255, 70, 48], np.float32) + hh * np.array([210, 22, 14], np.float32)


def lay(base, red, m):
    """Red light over the sphere: it replaces the blue under it, so it stays red rather than going pink."""
    k = np.clip(red[..., :1] / 255, 0, 1) * m[..., None]
    return base * (1 - k * np.array([.35, .85, .92], np.float32)) + red * np.array([1, .8, .7], np.float32) * m[..., None]


def writer(out, w=W, h=H):
    return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264',
                             '-crf', '15', '-preset', 'medium', '-pix_fmt', 'yuv420p', str(out)], stdin=subprocess.PIPE)


def finish(a, rng):
    g = ndi.zoom(rng.standard_normal((H // 2, W // 2)).astype(np.float32), 2, order=1) * 5.0
    return np.clip(a + g[..., None], 0, 255).astype(np.uint8)


def ease(x): x = np.clip(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10)


def city(src, dst, out, secs):
    tex = texture(); rng = np.random.default_rng(3); n = int(secs * FPS)
    k = 2.0; ox, oy = 477, 4                       # a 960x540 window of the room, doubled
    room = Image.open(MB / 'r19globe-dark.jpg').convert('RGB').resize((W, H)).crop((ox, oy, ox + 960, oy + 540)).resize((W, H), Image.LANCZOS)
    room = np.asarray(room.filter(ImageFilter.GaussianBlur(5)), np.float32)
    g = ((CX - ox) * k, (CY - oy) * k, RX * k, RY * k)
    a, b = CITY[src], CITY[dst]
    # the camera sees the top of the sphere, so each city sits a little above the middle: tilt = latitude - 22
    la = lambda c: c[0] - 22
    dlon = (b[1] - a[1] + 180) % 360 - 180
    done = ORDER[:ORDER.index(dst)]
    p = writer(out)
    for f in range(n):
        t = f / FPS; e = ease((t - .15) / (secs * .58))
        lat0 = la(a) + (la(b) - la(a)) * e; lon0 = a[1] + dlon * e + t * .5
        s, cov = sphere(tex, lat0, lon0, W, H, g)
        on = secs * .60; s_on = np.clip((t - on) / .12, 0, 1) * (1 + .25 * np.exp(-((t - on) * 2)) * np.cos((t - on) * 9)) if t >= on else 0
        it = [(*CITY[c], .9, 6.5) for c in done] + [(*b, s_on, 7.5 + 3 * np.exp(-max(t - on, 0) * 3))]
        red = dots(W, H, it, lat0, lon0, g, 2.0)
        base = room * (1 - cov[..., None]) + s * cov[..., None]
        base = lay(base, red, np.maximum(cov, .15))
        p.stdin.write(finish(base, rng).tobytes())
    p.stdin.close(); p.wait()


def spread(secs, seed=11, start=.4):
    """Every place in the world, lighting outwards from the four cities: (lat, lon, start second, dot size)."""
    pl = places(); R = np.random.default_rng(seed); seeds = [CITY[c] for c in ORDER]
    v = lambda p: np.array([np.cos(np.radians(p[0])) * np.cos(np.radians(p[1])), np.cos(np.radians(p[0])) * np.sin(np.radians(p[1])), np.sin(np.radians(p[0]))])
    sv = [v(s) for s in seeds]; items = []
    for la, lo, pop in pl:
        d = min(np.arccos(np.clip(v((la, lo)) @ s, -1, 1)) for s in sv)
        st = start + d / 1.3 * (secs * .5) + R.random() * .5
        items.append((la, lo, st, 1.1 + .5 * np.log10(pop) / 3))
        for _ in range(2): items.append((la + R.normal(0, 1.1), lo + R.normal(0, 1.4), st + .2 + R.random() * .9, .9))
    return items


def blaze(out, secs):
    """The close crop again, the whole world alight and turning."""
    tex = texture(); rng = np.random.default_rng(9); n = int(secs * FPS); k = 2.0; ox, oy = 477, 4
    room = Image.open(MB / 'r19globe-dark.jpg').convert('RGB').resize((W, H)).crop((ox, oy, ox + 960, oy + 540)).resize((W, H), Image.LANCZOS)
    room = np.asarray(room.filter(ImageFilter.GaussianBlur(5)), np.float32) * np.array([1, .84, .74]) + np.array([9, 0, 0])
    g = ((CX - ox) * k, (CY - oy) * k, RX * k, RY * k); pl = spread(secs)
    p = writer(out)
    for f in range(n):
        t = f / FPS; lat0, lon0 = 14, -75 - 13 * t
        s, cov = sphere(tex, lat0, lon0, W, H, g)
        red = dots(W, H, [(la, lo, .62 + .12 * np.sin(t * 5 + la * 3 + lo), r) for la, lo, st, r in pl], lat0, lon0, g, 1.5, .25)
        base = lay(room * (1 - cov[..., None]) + s * cov[..., None], red, np.maximum(cov, .15))
        p.stdin.write(finish(base, rng).tobytes())
    p.stdin.close(); p.wait()


def calm(out, secs):
    """r25: the close crop, the world turning with every red light out (Sean has hung up)."""
    tex = texture(); rng = np.random.default_rng(13); n = int(secs * FPS); k = 2.0; ox, oy = 477, 4
    room = Image.open(MB / 'r19globe-dark.jpg').convert('RGB').resize((W, H)).crop((ox, oy, ox + 960, oy + 540)).resize((W, H), Image.LANCZOS)
    room = np.asarray(room.filter(ImageFilter.GaussianBlur(5)), np.float32)
    g = ((CX - ox) * k, (CY - oy) * k, RX * k, RY * k)
    p = writer(out)
    for f in range(n):
        t = f / FPS; lat0, lon0 = 14, -75 - 6 * t
        s, cov = sphere(tex, lat0, lon0, W, H, g)
        p.stdin.write(finish(room * (1 - cov[..., None]) + s * cov[..., None], rng).tobytes())
    p.stdin.close(); p.wait()


def wide(clip, out, mode, ss, secs):
    tex = texture(); rng = np.random.default_rng(5); n = int(secs * FPS)
    rd = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(ss), '-i', str(clip), '-t', str(secs), '-vf', f'scale={W}:{H}:flags=lanczos,fps={FPS}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    g = (CX, CY, RX, RY)
    seeds = [CITY[c] for c in ORDER]; items = spread(secs)
    p = writer(out)
    for f in range(n):
        buf = rd.stdout.read(W * H * 3)
        if len(buf) < W * H * 3: break
        fr = np.frombuffer(buf, np.uint8).reshape(H, W, 3).astype(np.float32); t = f / FPS
        lat0, lon0 = 24, (-60 + 26 * t) if mode == 'dark' else (-30 + 9 * t)
        s, cov = sphere(tex, lat0, lon0, W, H, g)
        # Karen stands in front: warm or very dark-warm pixels low in the middle are hers
        fb = ndi.gaussian_filter(fr, (1.2, 1.2, 0)); warm = (fb[..., 0] + 6 > fb[..., 2]).astype(np.float32)
        box = np.zeros((H, W), np.float32); box[530:, 790:1130] = 1
        kar = warm * box; kar = ndi.binary_fill_holes(ndi.binary_opening(ndi.binary_closing(kar > .5, iterations=5), iterations=3))
        lab, nl = ndi.label(kar)
        if nl > 1: kar = lab == (1 + np.argmax(ndi.sum(kar, lab, range(1, nl + 1))))
        m = cov * (1 - ndi.gaussian_filter(kar.astype(np.float32), 1.3))
        base = fr * (1 - m[..., None]) + s * m[..., None]
        if mode == 'lit':
            it = [(*c, .9, 3.6) for c in seeds] + [(la, lo, min(1, max(0, (t - st) / .25)) * .85, r) for la, lo, st, r in items if t > st]
            base = lay(base, dots(W, H, it, lat0, lon0, g, 1.0, 1.5 if t < 1 else .3 + 1.2 * np.exp(-(t - 1) * 2)), m)
            k = ease((t - .6) / (secs * .6))            # the room goes red as the world lights
            base = base * (1 - k * np.array([0, .16, .26], np.float32) * (1 - m[..., None])) + k * (1 - m[..., None]) * np.array([9, 0, 0], np.float32)
        p.stdin.write(finish(base, rng).tobytes())
    p.stdin.close(); p.wait(); rd.kill()


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'city': city(a[1], a[2], a[3], float(a[4]) if len(a) > 4 else 3.4)
    elif a[0] == 'blaze': blaze(a[1], float(a[2]))
    elif a[0] == 'calm': calm(a[1], float(a[2]))
    else: wide(a[1], a[2], a[3], float(a[4]) if len(a) > 4 else 0, float(a[5]) if len(a) > 5 else 8)
