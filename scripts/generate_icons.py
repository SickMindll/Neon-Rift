#!/usr/bin/env python3
"""Generate crisp launcher PNG icons for OrbitStrike with pure Python stdlib."""

import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES_DIR = os.path.join(ROOT, "android", "res")

DENSITIES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else hi if v > hi else v


def mix(a, b, t):
    return a + (b - a) * t


def point_in_poly(x, y, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def dist_to_segment(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    c1 = vx * wx + vy * wy
    if c1 <= 0:
        return math.hypot(px - ax, py - ay)
    c2 = vx * vx + vy * vy
    if c2 <= c1:
        return math.hypot(px - bx, py - by)
    t = c1 / c2
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def blend_over(dst, sr, sg, sb, sa):
    da = dst[3]
    oa = sa + da * (1.0 - sa)
    if oa <= 1e-6:
        return [0.0, 0.0, 0.0, 0.0]
    r = (sr * sa + dst[0] * da * (1.0 - sa)) / oa
    g = (sg * sa + dst[1] * da * (1.0 - sa)) / oa
    b = (sb * sa + dst[2] * da * (1.0 - sa)) / oa
    return [r, g, b, oa]


def sample_icon(u, v, is_round):
    # u, v in [-1, 1]
    px, py = u, v

    # Mask: rounded square or circle
    if is_round:
        edge_d = math.hypot(px, py) - 0.96
    else:
        r_corner = 0.34
        qx = abs(px) - (0.94 - r_corner)
        qy = abs(py) - (0.94 - r_corner)
        edge_d = math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r_corner

    if edge_d > 0.02:
        return [0.0, 0.0, 0.0, 0.0]

    mask_alpha = clamp(1.0 - edge_d / 0.02)

    # Space background radial gradient
    rad = math.hypot(px, py + 0.08)
    t = clamp(rad / 1.35)
    bg_r = mix(15.0, 4.0, t) / 255.0
    bg_g = mix(46.0, 11.0, t) / 255.0
    bg_b = mix(78.0, 24.0, t) / 255.0
    col = [bg_r, bg_g, bg_b, 1.0]

    # Subtle nebula tint
    neb = math.exp(-((px + 0.36) ** 2 + (py + 0.34) ** 2) * 3.2) * 0.25
    col = blend_over(col, 0.12, 0.65, 0.95, neb)
    neb2 = math.exp(-((px - 0.44) ** 2 + (py - 0.28) ** 2) * 4.0) * 0.2
    col = blend_over(col, 0.45, 0.28, 0.95, neb2)

    # Star dots
    stars = [
        (-0.62, -0.48, 0.024),
        (0.58, -0.52, 0.020),
        (-0.70, 0.24, 0.018),
        (0.66, 0.44, 0.022),
        (-0.34, 0.66, 0.016),
        (0.32, -0.70, 0.015),
        (0.72, -0.06, 0.016),
    ]
    for sx, sy, sr in stars:
        d = math.hypot(px - sx, py - sy)
        if d < sr * 2.5:
            a = math.exp(-(d / sr) ** 2 * 1.4) * 0.85
            col = blend_over(col, 0.85, 0.96, 1.0, a)

    # Glowing orbital ring (tilted ellipse)
    ca, sa = math.cos(-0.42), math.sin(-0.42)
    rx = px * ca - py * sa
    ry = px * sa + py * ca
    ring_norm = math.hypot(rx / 0.72, ry / 0.34)
    ring_d = abs(ring_norm - 1.0)
    if ring_d < 0.16:
        glow = math.exp(-(ring_d / 0.045) ** 2) * 0.85
        col = blend_over(col, 0.26, 0.86, 1.0, glow)
    if ring_d < 0.032:
        col = blend_over(col, 0.82, 0.98, 1.0, 0.85)

    # Outer cyan/teal rim glow
    rim_d = abs(edge_d + 0.022)
    if rim_d < 0.055:
        col = blend_over(col, 0.28, 0.86, 1.0, clamp(1.0 - rim_d / 0.055) * 0.72)

    # Ship coordinates rotated slightly up-right for dynamic energy
    ang = 0.26
    cs, sn = math.cos(ang), math.sin(ang)
    sx = px * cs - py * sn
    sy = px * sn + py * cs

    # Engine thruster plumes
    for ex in (-0.13, 0.13):
        if sy > 0.20:
            plume_w = mix(0.085, 0.008, clamp((sy - 0.20) / 0.42))
            if abs(sx - ex) < plume_w * 2.1 and sy < 0.68:
                falloff = math.exp(-((sx - ex) / (plume_w + 1e-4)) ** 2) * clamp(1.0 - (sy - 0.20) / 0.46)
                col = blend_over(col, 0.20, 0.88, 1.0, falloff * 0.9)
                col = blend_over(col, 0.95, 1.0, 1.0, falloff * falloff * 0.85)

    # Ship cyan aura
    ship_aura = math.exp(-((sx * 1.15) ** 2 + (sy * 0.9) ** 2) * 4.5) * 0.32
    col = blend_over(col, 0.20, 0.82, 1.0, ship_aura)

    # Ship silhouette polygons
    wings = [
        (0.0, -0.58),
        (0.15, -0.14),
        (0.50, 0.24),
        (0.42, 0.36),
        (0.19, 0.22),
        (0.11, 0.42),
        (0.0, 0.30),
        (-0.11, 0.42),
        (-0.19, 0.22),
        (-0.42, 0.36),
        (-0.50, 0.24),
        (-0.15, -0.14),
    ]
    hull_core = [
        (0.0, -0.56),
        (0.13, -0.12),
        (0.17, 0.24),
        (0.0, 0.36),
        (-0.17, 0.24),
        (-0.13, -0.12),
    ]
    cockpit = [
        (0.0, -0.34),
        (0.068, -0.10),
        (0.048, 0.08),
        (0.0, 0.14),
        (-0.048, 0.08),
        (-0.068, -0.10),
    ]
    wing_accent_l = [(-0.20, 0.02), (-0.43, 0.24), (-0.36, 0.30), (-0.18, 0.16)]
    wing_accent_r = [(0.20, 0.02), (0.43, 0.24), (0.36, 0.30), (0.18, 0.16)]

    if point_in_poly(sx, sy, wings):
        # Metallic shaded body
        shade = clamp(0.65 - sx * 0.45 - sy * 0.22)
        col = blend_over(col, mix(0.12, 0.42, shade), mix(0.26, 0.60, shade), mix(0.42, 0.78, shade), 1.0)

    if point_in_poly(sx, sy, wing_accent_l) or point_in_poly(sx, sy, wing_accent_r):
        col = blend_over(col, 0.99, 0.74, 0.22, 0.95)

    if point_in_poly(sx, sy, hull_core):
        shade = clamp(0.85 - sx * 1.15 - sy * 0.18)
        col = blend_over(col, mix(0.48, 0.92, shade), mix(0.76, 0.98, shade), mix(0.92, 1.0, shade), 1.0)

    if point_in_poly(sx, sy, cockpit):
        glow = clamp(0.9 - sy * 1.2)
        col = blend_over(col, mix(0.06, 0.40, glow), mix(0.32, 0.94, glow), mix(0.55, 1.0, glow), 1.0)

    # Crisp ship outline highlight
    for i in range(len(wings)):
        ax, ay = wings[i]
        bx, by = wings[(i + 1) % len(wings)]
        d = dist_to_segment(sx, sy, ax, ay, bx, by)
        if d < 0.026:
            col = blend_over(col, 0.52, 0.96, 1.0, clamp(1.0 - d / 0.026) * 0.95)

    # Small golden target glint near nose
    glint_d = math.hypot(sx - 0.0, sy + 0.66)
    if glint_d < 0.13:
        col = blend_over(col, 1.0, 0.88, 0.45, math.exp(-(glint_d / 0.045) ** 2) * 0.9)

    col[3] *= mask_alpha
    return col


def png_chunk(chunk_type, data):
    return (
        struct.pack(">I", len(data))
        + chunk_type
        + data
        + struct.pack(">I", zlib.crc32(chunk_type + data) & 0xFFFFFFFF)
    )


def write_png(path, size, pixels):
    raw = bytearray()
    for y in range(size):
        raw.append(0)  # Filter type None
        row = pixels[y * size : (y + 1) * size]
        for r, g, b, a in row:
            raw.extend((r, g, b, a))
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", ihdr) + png_chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + png_chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def render_icon(size, is_round):
    ss = 3 if size <= 96 else 2
    pixels = []
    inv = 1.0 / (ss * ss)
    for y in range(size):
        for x in range(size):
            ar = ag = ab = aa = 0.0
            for sy in range(ss):
                v = ((y + (sy + 0.5) / ss) / size) * 2.0 - 1.0
                for sx in range(ss):
                    u = ((x + (sx + 0.5) / ss) / size) * 2.0 - 1.0
                    r, g, b, a = sample_icon(u, v, is_round)
                    ar += r * a
                    ag += g * a
                    ab += b * a
                    aa += a
            aa *= inv
            if aa > 1e-5:
                r = int(round(clamp(ar * inv / aa) * 255))
                g = int(round(clamp(ag * inv / aa) * 255))
                b = int(round(clamp(ab * inv / aa) * 255))
                a = int(round(clamp(aa) * 255))
            else:
                r = g = b = a = 0
            pixels.append((r, g, b, a))
    return pixels


def main():
    for folder, size in DENSITIES.items():
        sq_path = os.path.join(RES_DIR, folder, "ic_launcher.png")
        rd_path = os.path.join(RES_DIR, folder, "ic_launcher_round.png")
        write_png(sq_path, size, render_icon(size, False))
        write_png(rd_path, size, render_icon(size, True))
        print(f"Generated {folder}: {size}x{size}")


if __name__ == "__main__":
    main()
