"""
Resident 404 — Photorealistic Seamless 1024x1024 PBR Texture Generator (v2)
Runs inside Blender 4.2's bundled Python (numpy 1.24 + bpy.data.images).

Generates authentic 1980s-1990s Taiwanese old apartment (台灣老公寓) PBR sets:
  - Base Color (albedo)  [sRGB PNG]
  - Roughness            [linear grayscale PNG]
  - Normal Map           [tangent-space OpenGL RGB PNG]
  - Ambient Occlusion    [linear grayscale PNG]

Key realism improvements over v1:
  - plaster: real latex paint roller stipple (multi-scale smooth FBM, NOT blurry
    clouds & NOT pixel static), natural straight-branched structural cracks,
    layered peeling paint revealing gray cement + crusty white 壁癌 efflorescence.
  - green_tile / beige_tile: coherent kiln hue family (subtle natural variation),
    tiny rare jagged chips (3%), real vertical mineral water/dust grime streaks.
  - terrazzo: denser crisp angular stone aggregate chips + oxidized brass strips.
  - concrete: subtle multi-scale cement grit + soft formwork marks (no polka dots).
  - wood_floor / wood_dark: stretched realistic teak wood grain + knots + board variation.
  - rust_iron: weathered dark oxide rust (less cartoon-orange) + painted enamel patina.
"""

import math
import os
import bpy
import numpy as np

OUT_DIR = "/app/applet/public/textures/pbr"
os.makedirs(OUT_DIR, exist_ok=True)


def save_png(arr, path, is_srgb=True):
    h, w = arr.shape[:2]
    if arr.ndim == 2:
        rgba = np.ones((h, w, 4), dtype=np.float32)
        rgba[..., 0] = arr
        rgba[..., 1] = arr
        rgba[..., 2] = arr
    elif arr.shape[2] == 3:
        rgba = np.ones((h, w, 4), dtype=np.float32)
        rgba[..., :3] = arr
    else:
        rgba = arr.astype(np.float32)

    rgba = np.clip(rgba[::-1], 0.0, 1.0)
    img = bpy.data.images.new(name=os.path.basename(path), width=w, height=h, alpha=False)
    img.colorspace_settings.name = "sRGB" if is_srgb else "Non-Color"
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-8), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def tileable_value_noise(h, w, freq_y, freq_x, rng):
    grid = rng.random((freq_y, freq_x), dtype=np.float32)
    yy = (np.arange(h, dtype=np.float32) / h) * freq_y
    xx = (np.arange(w, dtype=np.float32) / w) * freq_x
    yi = np.floor(yy).astype(np.int32)
    xi = np.floor(xx).astype(np.int32)
    yf = yy - yi
    xf = xx - xi
    ty = yf * yf * yf * (yf * (yf * 6.0 - 15.0) + 10.0)
    tx = xf * xf * xf * (xf * (xf * 6.0 - 15.0) + 10.0)
    y0 = yi % freq_y
    y1 = (yi + 1) % freq_y
    x0 = xi % freq_x
    x1 = (xi + 1) % freq_x

    v00 = grid[np.ix_(y0, x0)]
    v10 = grid[np.ix_(y0, x1)]
    v01 = grid[np.ix_(y1, x0)]
    v11 = grid[np.ix_(y1, x1)]

    a = v00 + (v10 - v00) * tx[None, :]
    b = v01 + (v11 - v01) * tx[None, :]
    return a + (b - a) * ty[:, None]


def fbm_aniso(h, w, fy, fx, octaves=5, persistence=0.52, seed=42):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), dtype=np.float32)
    amp = 1.0
    total = 0.0
    for o in range(octaves):
        cy = fy * (2 ** o)
        cx = fx * (2 ** o)
        if cy >= h // 2 or cx >= w // 2:
            break
        out += tileable_value_noise(h, w, cy, cx, rng) * amp
        total += amp
        amp *= persistence
    return out / max(total, 1e-6)


def fbm_periodic(h, w, base_freq=4, octaves=5, persistence=0.52, seed=42):
    return fbm_aniso(h, w, base_freq, base_freq, octaves, persistence, seed)


def box_blur_periodic(arr, radius=2, passes=1):
    out = arr.astype(np.float32).copy()
    for _ in range(passes):
        acc = np.zeros_like(out)
        for dy in range(-radius, radius + 1):
            acc += np.roll(out, dy, axis=0)
        out = acc / (2 * radius + 1)
        acc = np.zeros_like(out)
        for dx in range(-radius, radius + 1):
            acc += np.roll(out, dx, axis=1)
        out = acc / (2 * radius + 1)
    return out


def height_to_normal(height, strength=2.6):
    tl = np.roll(np.roll(height, 1, axis=0), 1, axis=1)
    t = np.roll(height, 1, axis=0)
    tr = np.roll(np.roll(height, 1, axis=0), -1, axis=1)
    l = np.roll(height, 1, axis=1)
    r = np.roll(height, -1, axis=1)
    bl = np.roll(np.roll(height, -1, axis=0), 1, axis=1)
    b = np.roll(height, -1, axis=0)
    br = np.roll(np.roll(height, -1, axis=0), -1, axis=1)

    dx = ((tr + 2.0 * r + br) - (tl + 2.0 * l + bl)) * strength
    dy = ((bl + 2.0 * b + br) - (tl + 2.0 * t + tr)) * strength
    dz = np.ones_like(height)

    inv_len = 1.0 / np.sqrt(dx * dx + dy * dy + dz * dz + 1e-8)
    nrm = np.empty((*height.shape, 3), dtype=np.float32)
    nrm[..., 0] = (-dx * inv_len) * 0.5 + 0.5
    nrm[..., 1] = (dy * inv_len) * 0.5 + 0.5
    nrm[..., 2] = (dz * inv_len) * 0.5 + 0.5
    return nrm


def save_pbr_set(name, albedo, rough, height, ao, normal_strength=2.6):
    nrm = height_to_normal(height, strength=normal_strength)
    save_png(albedo, os.path.join(OUT_DIR, f"{name}_albedo.png"), is_srgb=True)
    save_png(np.clip(rough, 0.04, 1.0), os.path.join(OUT_DIR, f"{name}_rough.png"), is_srgb=False)
    save_png(nrm, os.path.join(OUT_DIR, f"{name}_normal.png"), is_srgb=False)
    save_png(np.clip(ao, 0.0, 1.0), os.path.join(OUT_DIR, f"{name}_ao.png"), is_srgb=False)
    print(f"  ✓ {name} (albedo/rough/normal/ao)")


def draw_structural_cracks(h, w, count=5, seed=101, max_len=240):
    """Crisp angular masonry/plaster hairline cracks with occasional short forks."""
    rng = np.random.default_rng(seed)
    mask = np.zeros((h, w), dtype=np.float32)

    def trace(x, y, base_ang, steps, strength):
        ang = base_ang
        for s in range(steps):
            # Subtle angular kinks rather than wiggly sine worms
            if s % 14 == 0:
                ang += rng.normal(0.0, 0.38)
            else:
                ang += rng.normal(0.0, 0.06)
            x = (x + math.cos(ang) * 1.5) % w
            y = (y + math.sin(ang) * 1.5) % h
            ix, iy = int(x), int(y)
            taper = math.sin(s / max(steps, 1) * math.pi) ** 0.55
            val = strength * taper
            mask[iy, ix] = max(mask[iy, ix], val)
            if rng.random() < 0.35:
                mask[(iy + 1) % h, ix] = max(mask[(iy + 1) % h, ix], val * 0.55)
            if s == steps // 2 and steps > 80 and rng.random() < 0.6:
                trace(x, y, ang + rng.choice([-0.7, 0.7]), steps // 3, strength * 0.65)

    for _ in range(count):
        # Structural plaster cracks mostly run diagonally or vertically
        ang = rng.choice([math.pi * 0.5, math.pi * 0.35, math.pi * 0.65]) + rng.normal(0.0, 0.16)
        trace(rng.uniform(0, w), rng.uniform(0, h), ang, int(rng.integers(max_len // 2, max_len)), rng.uniform(0.55, 0.85))
    return np.clip(box_blur_periodic(mask, 1, 1), 0.0, 1.0)


# =============================================================================
# 1. AGED TAIWANESE CEMENT PLASTER WALL (水泥油漆牆・微顆粒批土・壁癌剝落)
# =============================================================================

def build_plaster(size=1024):
    h = w = size
    broad = fbm_periodic(h, w, base_freq=2, octaves=4, persistence=0.52, seed=11)
    mid = fbm_periodic(h, w, base_freq=8, octaves=4, persistence=0.50, seed=12)
    # Fine latex paint roller stipple (48..192 frequency = ~5-20px soft bumps, NOT 1px static!)
    stipple = fbm_periodic(h, w, base_freq=48, octaves=3, persistence=0.45, seed=13)
    brush = fbm_aniso(h, w, fy=10, fx=28, octaves=3, persistence=0.48, seed=14)
    warp = fbm_periodic(h, w, base_freq=5, octaves=3, persistence=0.5, seed=15)

    paint_a = np.array([0.79, 0.75, 0.66], dtype=np.float32)  # warm aged ivory cream
    paint_b = np.array([0.70, 0.67, 0.58], dtype=np.float32)  # yellowed smoke/age tint
    paint_c = np.array([0.65, 0.64, 0.57], dtype=np.float32)  # cool damp gray-cream
    col = paint_a * broad[..., None] + paint_b * (1.0 - broad[..., None])
    col = col * (0.94 + 0.11 * mid[..., None])
    cool_m = smoothstep(0.52, 0.82, brush) * 0.24
    col = col * (1.0 - cool_m[..., None]) + paint_c * cool_m[..., None]
    # Gentle roller texture tonal nuance (±2.5%, realistic up close!)
    col *= (0.975 + 0.05 * stipple[..., None])

    height = 0.68 + 0.06 * (mid - 0.5) + 0.045 * (stipple - 0.5) + 0.025 * (brush - 0.5)
    rough = 0.82 + 0.07 * (mid - 0.5) + 0.05 * (stipple - 0.5)
    ao = np.ones((h, w), dtype=np.float32) * 0.96

    # Seamless organic vertical damp seepage bands (no horizontal edge bias when tiling vertically!)
    drip_noise = fbm_aniso(h, w, fy=2, fx=12, octaves=4, persistence=0.55, seed=16)
    damp_patch = fbm_periodic(h, w, base_freq=3, octaves=4, persistence=0.54, seed=17)
    drip_zone = smoothstep(0.50, 0.78, drip_noise + (warp - 0.5) * 0.18)
    damp = np.clip(drip_zone * smoothstep(0.36, 0.74, damp_patch) * 0.85, 0.0, 0.62)
    damp_col = np.array([0.50, 0.48, 0.40], dtype=np.float32)
    col = col * (1.0 - damp[..., None] * 0.42) + damp_col * (damp[..., None] * 0.42)
    rough = rough * (1.0 - damp * 0.14) + 0.70 * (damp * 0.14)
    ao -= damp * 0.07

    # Seamless localized peeling paint islands revealing raw gray cement mortar + powdery white 壁癌
    peel_f = fbm_periodic(h, w, base_freq=5, octaves=4, persistence=0.54, seed=18)
    peel_d = fbm_periodic(h, w, base_freq=22, octaves=3, persistence=0.50, seed=19)
    peel_score = peel_f * 0.66 + peel_d * 0.34 + damp * 0.14
    peel_raw = smoothstep(0.75, 0.78, peel_score)
    peel_rim = smoothstep(0.72, 0.75, peel_score) * (1.0 - peel_raw)
    mortar = np.array([0.52, 0.50, 0.46], dtype=np.float32) * (0.88 + 0.24 * stipple[..., None])
    col = col * (1.0 - peel_raw[..., None]) + mortar * peel_raw[..., None]
    height = height - peel_raw * 0.18 + peel_rim * 0.06
    rough = rough * (1.0 - peel_raw) + (0.93 + 0.05 * stipple) * peel_raw
    ao = ao - peel_raw * 0.16 - peel_rim * 0.09

    # Crusty white efflorescence (壁癌) halo around damp/peeling edges
    eff_f = fbm_periodic(h, w, base_freq=16, octaves=4, persistence=0.54, seed=21)
    eff_mask = np.clip(smoothstep(0.48, 0.74, eff_f) * smoothstep(0.14, 0.56, peel_rim * 2.5 + damp * 0.50), 0.0, 0.68)
    eff_col = np.array([0.87, 0.85, 0.81], dtype=np.float32)
    col = col * (1.0 - eff_mask[..., None] * 0.65) + eff_col * (eff_mask[..., None] * 0.65)
    height += eff_mask * 0.05 * stipple
    rough = np.maximum(rough, 0.94 * eff_mask)

    # Fine realistic structural cracks (subtle, not cartoon!)
    cracks = draw_structural_cracks(h, w, count=5, seed=23, max_len=240)
    col *= 1.0 - cracks[..., None] * 0.34
    height -= cracks * 0.20
    ao -= cracks * 0.26

    save_pbr_set("plaster", col, rough, np.clip(height, 0.0, 1.0), np.clip(ao, 0.38, 1.0), normal_strength=2.2)


# =============================================================================
# 2. CLASSIC TAIWANESE RETRO CERAMIC WALL TILES ( cohérent hue family + glaze!)
# =============================================================================

def build_ceramic_tile(name, size, cols, rows, base_rgb, grout_rgb, seed=101, gloss_range=(0.22, 0.34)):
    h = w = size
    rng = np.random.default_rng(seed)
    mid = fbm_periodic(h, w, base_freq=4, octaves=4, persistence=0.50, seed=seed + 1)
    fine = fbm_periodic(h, w, base_freq=28, octaves=3, persistence=0.45, seed=seed + 2)
    drip = fbm_aniso(h, w, fy=3, fx=18, octaves=4, persistence=0.55, seed=seed + 3)

    tw = w / cols
    th = h / rows
    grout_px = max(4.0, size * 0.0055)
    bevel_px = max(8.0, size * 0.012)

    albedo = np.broadcast_to(np.array(grout_rgb, dtype=np.float32), (h, w, 3)).copy()
    albedo *= 0.88 + 0.24 * fine[..., None]
    height = 0.14 + 0.04 * (fine - 0.5)
    rough = np.full((h, w), 0.95, dtype=np.float32)

    # COHERENT glaze variation (±3% luminance, tiny warm/cool shift — NO rogue blue/black tiles!)
    lum_var = rng.normal(0.0, 0.038, size=(rows, cols, 1)).astype(np.float32)
    hue_shift = np.stack([
        rng.normal(0.0, 0.009, size=(rows, cols)),
        rng.normal(0.0, 0.012, size=(rows, cols)),
        rng.normal(0.0, 0.009, size=(rows, cols)),
    ], axis=-1).astype(np.float32)
    tile_rough = rng.uniform(gloss_range[0], gloss_range[1], size=(rows, cols)).astype(np.float32)
    tile_chip = rng.random(size=(rows, cols)) < 0.035
    tile_chip_corner = rng.integers(0, 4, size=(rows, cols))

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r_idx = np.floor(yy / th).astype(np.int32) % rows
    stagger = (r_idx % 2) * (tw * 0.5)
    x_st = (xx + stagger) % w
    c_idx = np.floor(x_st / tw).astype(np.int32) % cols

    lx = x_st - np.floor(x_st / tw) * tw
    ly = yy - np.floor(yy / th) * th

    dx = np.minimum(lx, tw - lx)
    dy = np.minimum(ly, th - ly)
    edge_d = np.minimum(dx, dy)

    edge_blend = smoothstep(grout_px * 0.42, grout_px * 0.65, edge_d)
    bevel_t = smoothstep(grout_px * 0.5, grout_px * 0.5 + bevel_px, edge_d)

    base = np.array(base_rgb, dtype=np.float32)[None, None, :]
    t_col = base * (1.0 + lum_var[r_idx, c_idx]) + hue_shift[r_idx, c_idx]
    # Gentle glazed pillow shading & subtle kiln edge pooling
    pillow = 1.0 - 0.07 * ((ly / th - 0.5) * 2.0) ** 2 - 0.03 * ((lx / tw - 0.5) * 2.0) ** 2
    t_col *= pillow[..., None] * (0.96 + 0.08 * mid[..., None])
    t_col *= 1.0 - 0.06 * smoothstep(0.72, 1.0, ly / th)[..., None]

    albedo = albedo * (1.0 - edge_blend[..., None]) + t_col * edge_blend[..., None]

    # Subtle curved pillow relief so fluorescent corridor lights streak naturally across each tile!
    tile_h = 0.28 + 0.64 * bevel_t + 0.022 * (mid - 0.5)
    tile_h += 0.016 * np.sin((lx / tw) * math.pi) * np.sin((ly / th) * math.pi)
    height = height * (1.0 - edge_blend) + tile_h * edge_blend

    t_r = tile_rough[r_idx, c_idx] + 0.045 * (mid - 0.5)
    rough = rough * (1.0 - edge_blend) + t_r * edge_blend
    ao = 0.46 + 0.54 * smoothstep(grout_px * 0.35, grout_px * 0.5 + bevel_px * 0.90, edge_d)

    # Very rare small jagged corner chip
    chip_mask = np.zeros((h, w), dtype=np.float32)
    for rr in range(rows):
        for cc in range(cols):
            if not tile_chip[rr, cc]:
                continue
            corner = tile_chip_corner[rr, cc]
            cx = 0.0 if corner in (0, 2) else tw
            cy = 0.0 if corner in (0, 1) else th
            sel = (r_idx == rr) & (c_idx == cc)
            cd = np.hypot(lx - cx, ly - cy)
            cm = sel & (cd < size * 0.008 + size * 0.009 * fine) & (edge_d > grout_px * 0.5)
            chip_mask[cm] = 1.0
    bisque = np.array([0.60, 0.54, 0.46], dtype=np.float32)
    albedo = albedo * (1.0 - chip_mask[..., None]) + bisque * chip_mask[..., None]
    height -= chip_mask * 0.22
    rough = rough * (1.0 - chip_mask) + 0.92 * chip_mask
    ao -= chip_mask * 0.22

    # Natural vertical water/dust grime streaks (dulls glaze roughness locally)
    y_norm = yy / h
    streaks = np.clip(smoothstep(0.55, 0.80, drip) * (0.28 + 0.72 * y_norm), 0.0, 0.65)
    grime = np.array([0.22, 0.21, 0.17], dtype=np.float32)
    albedo = albedo * (1.0 - streaks[..., None] * 0.28) + grime * (streaks[..., None] * 0.28)
    rough = np.clip(rough + streaks * 0.28, 0.18, 0.97)

    # Subtle rising damp near floor
    damp_bot = smoothstep(0.70, 1.0, y_norm) * (0.65 + 0.35 * mid)
    albedo *= 1.0 - damp_bot[..., None] * 0.24
    ao -= damp_bot * 0.14
    rough = np.clip(rough + damp_bot * 0.12, 0.18, 0.97)

    save_pbr_set(name, albedo, rough, np.clip(height, 0.0, 1.0), np.clip(ao, 0.30, 1.0), normal_strength=3.0)


# =============================================================================
# 3. CLASSIC 1980s TAIWANESE TERRAZZO FLOOR (磨石子地坪 + 黃銅條)
# =============================================================================

def build_terrazzo(size=1024):
    h = w = size
    rng = np.random.default_rng(303)
    mid = fbm_periodic(h, w, base_freq=3, octaves=4, persistence=0.50, seed=31)
    fine = fbm_periodic(h, w, base_freq=24, octaves=3, persistence=0.45, seed=32)

    # Warm stone-gray cement matrix (slightly brighter for authentic indoor terrazzo readability)
    base = np.array([0.50, 0.49, 0.45], dtype=np.float32)[None, None, :]
    albedo = base * (0.91 + 0.18 * mid[..., None]) * (0.96 + 0.08 * fine[..., None])
    height = np.full((h, w), 0.72, dtype=np.float32) + 0.02 * (mid - 0.5)
    rough = 0.40 + 0.14 * (mid - 0.5) + 0.06 * (fine - 0.5)
    ao = np.full((h, w), 0.96, dtype=np.float32)

    palette = [
        np.array([0.78, 0.75, 0.69], dtype=np.float32),
        np.array([0.24, 0.26, 0.24], dtype=np.float32),
        np.array([0.40, 0.46, 0.39], dtype=np.float32),
        np.array([0.60, 0.54, 0.44], dtype=np.float32),
        np.array([0.84, 0.82, 0.76], dtype=np.float32),
        np.array([0.34, 0.35, 0.32], dtype=np.float32),
    ]
    chip_r = [0.30, 0.36, 0.34, 0.38, 0.26, 0.40]

    for _ in range(5200):
        cx = rng.uniform(0, w)
        cy = rng.uniform(0, h)
        rx = rng.uniform(2.0, 8.2)
        ry = rx * rng.uniform(0.45, 0.95)
        ang = rng.uniform(0, math.tau)
        ca, sa = math.cos(ang), math.sin(ang)
        ci = int(rng.integers(0, len(palette)))
        c_col = palette[ci] * rng.uniform(0.88, 1.10)
        cr = chip_r[ci]
        rad = int(math.ceil(max(rx, ry))) + 1
        for dy in range(-rad, rad + 1):
            for dx in range(-rad, rad + 1):
                ux = (dx * ca + dy * sa) / rx
                uy = (-dx * sa + dy * ca) / ry
                if abs(ux) ** 1.55 + abs(uy) ** 1.55 <= 1.0:
                    py = (int(cy) + dy) % h
                    px = (int(cx) + dx) % w
                    albedo[py, px] = c_col
                    rough[py, px] = cr
                    height[py, px] = 0.745 + 0.02 * ((ci % 3) - 1)

    height = box_blur_periodic(height, 1, 1)

    # Oxidized brass dividing grid strips
    strip_px = 6
    yy, xx = np.mgrid[0:h, 0:w]
    d_x = np.minimum(xx % (w // 2), (w // 2) - (xx % (w // 2)))
    d_y = np.minimum(yy % (h // 2), (h // 2) - (yy % (h // 2)))
    d_strip = np.minimum(d_x, d_y).astype(np.float32)
    strip_mask = smoothstep(strip_px * 0.55, strip_px * 0.32, d_strip)
    brass = np.array([0.64, 0.54, 0.32], dtype=np.float32) * (0.85 + 0.22 * fine[..., None])
    albedo = albedo * (1.0 - strip_mask[..., None]) + brass * strip_mask[..., None]
    rough = rough * (1.0 - strip_mask) + 0.30 * strip_mask
    height -= strip_mask * 0.12
    ao -= smoothstep(strip_px * 2.4, strip_px * 0.4, d_strip) * 0.26

    # Soft foot-traffic scuff clouds
    scuff = smoothstep(0.54, 0.82, fbm_periodic(h, w, base_freq=5, octaves=4, seed=39))
    dust = np.array([0.29, 0.28, 0.25], dtype=np.float32)
    albedo = albedo * (1.0 - scuff[..., None] * 0.20) + dust * (scuff[..., None] * 0.20)
    rough = np.clip(rough + scuff * 0.24, 0.24, 0.86)

    save_pbr_set("terrazzo", albedo, rough, np.clip(height, 0.0, 1.0), np.clip(ao, 0.40, 1.0), normal_strength=1.6)

    # Matching Stair Tread
    st_alb = albedo[:h // 2].copy()
    st_rgh = rough[:h // 2].copy()
    st_h = height[:h // 2].copy()
    st_ao = ao[:h // 2].copy()
    sy = np.linspace(0.0, 1.0, st_alb.shape[0], dtype=np.float32)[:, None]
    edge_wear = smoothstep(0.18, 0.0, sy) * 0.34 + smoothstep(0.76, 1.0, sy) * 0.42
    st_alb *= 1.0 - edge_wear[..., None] * 0.48
    st_rgh = np.clip(st_rgh + edge_wear * 0.28, 0.26, 0.94)
    st_ao -= edge_wear * 0.22
    for gy in (0.14, 0.21, 0.28):
        gm = smoothstep(0.015, 0.005, np.abs(sy - gy))
        st_alb = st_alb * (1.0 - gm[..., None] * 0.60) + np.array([0.14, 0.13, 0.11])[None, None, :] * (gm[..., None] * 0.60)
        st_h -= gm * 0.36
        st_rgh = np.maximum(st_rgh, gm * 0.94)
        st_ao -= gm * 0.44
    save_pbr_set("stair_tread", st_alb, st_rgh, np.clip(st_h, 0.0, 1.0), np.clip(st_ao, 0.30, 1.0), normal_strength=2.9)


# =============================================================================
# 4. WEATHERED TAIWANESE CONCRETE (天花板・梁・頂樓)
# =============================================================================

def build_concrete(size=1024):
    h = w = size
    broad = fbm_periodic(h, w, base_freq=3, octaves=4, persistence=0.52, seed=41)
    mid = fbm_periodic(h, w, base_freq=10, octaves=4, persistence=0.50, seed=42)
    fine = fbm_periodic(h, w, base_freq=40, octaves=3, persistence=0.46, seed=43)

    # Subtle formwork bands (very gentle, realistic poured cement)
    yy = np.linspace(0.0, 4.0, h, dtype=np.float32)[:, None]
    plank_seam = smoothstep(0.018, 0.0, np.minimum(yy % 1.0, 1.0 - (yy % 1.0)))
    plank_var = (np.floor(yy) % 4).astype(np.int32)
    plank_tint = np.take(np.array([0.97, 1.02, 0.985, 1.015], dtype=np.float32), plank_var)

    base = np.array([0.52, 0.51, 0.48], dtype=np.float32)[None, None, :]
    albedo = base * plank_tint[..., None] * (0.86 + 0.26 * broad[..., None]) * (0.93 + 0.14 * mid[..., None])
    albedo *= 0.94 + 0.12 * fine[..., None]
    albedo *= 1.0 - plank_seam[..., None] * 0.16

    height = 0.66 + 0.08 * (mid - 0.5) + 0.06 * (fine - 0.5) - plank_seam * 0.14
    rough = 0.84 + 0.10 * (mid - 0.5) + 0.05 * (fine - 0.5)
    ao = np.broadcast_to(0.96 - plank_seam * 0.20, (h, w)).copy()

    # Soft damp seepage mottling
    damp = smoothstep(0.55, 0.80, fbm_periodic(h, w, base_freq=5, octaves=4, seed=44))
    albedo *= 1.0 - damp[..., None] * 0.22
    rough = rough * (1.0 - damp * 0.18) + 0.68 * (damp * 0.18)

    cracks = draw_structural_cracks(h, w, count=4, seed=46, max_len=210)
    albedo *= 1.0 - cracks[..., None] * 0.34
    height -= cracks * 0.20
    ao -= cracks * 0.28

    save_pbr_set("concrete", albedo, rough, np.clip(height, 0.0, 1.0), np.clip(ao, 0.35, 1.0), normal_strength=2.2)


# =============================================================================
# 5. AGED TAIWANESE TEAK WOOD FLOOR & DARK WOOD (natural elongated fibers!)
# =============================================================================

def build_wood(name, size, planks_x=8, base_rgb=(0.45, 0.30, 0.19), rough_base=0.42, seed=60):
    h = w = size
    rng = np.random.default_rng(seed)
    mid = fbm_aniso(h, w, fy=4, fx=10, octaves=4, persistence=0.50, seed=seed + 1)
    warp = fbm_aniso(h, w, fy=3, fx=14, octaves=4, persistence=0.48, seed=seed + 2)
    fiber_n = fbm_aniso(h, w, fy=6, fx=96, octaves=3, persistence=0.48, seed=seed + 3)
    pore_n = fbm_aniso(h, w, fy=12, fx=160, octaves=2, persistence=0.45, seed=seed + 4)

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    pw = w / planks_x
    p_idx = np.floor(xx / pw).astype(np.int32) % planks_x
    lx = xx - p_idx * pw

    y_off = (p_idx * 0.37) % 1.0
    ly_full = ((yy / h) + y_off) % 1.0
    butt_d = np.minimum(ly_full, 1.0 - ly_full) * h
    edge_x = np.minimum(lx, pw - lx)
    seam_d = np.minimum(edge_x, butt_d * 0.85)
    seam_mask = smoothstep(3.2, 1.2, seam_d)

    p_tone = rng.normal(0.0, 0.08, size=planks_x).astype(np.float32)[p_idx]
    p_warm = np.stack([
        rng.normal(0.0, 0.025, size=planks_x),
        rng.normal(0.0, 0.015, size=planks_x),
        rng.normal(0.0, 0.010, size=planks_x),
    ], axis=-1).astype(np.float32)[p_idx]

    # Subtle cathedral/straight teak grain driven by anisotropic FBM (NO artificial sine waves!)
    cathedral = np.sin((fiber_n * 3.8 + warp * 2.4 + (lx / pw - 0.5) * 2.2) * math.pi) * 0.5 + 0.5
    grain = cathedral * 0.55 + fiber_n * 0.30 + pore_n * 0.15

    b = np.array(base_rgb, dtype=np.float32)[None, None, :]
    dark = b * 0.60
    albedo = b * (0.68 + 0.32 * grain[..., None]) + dark * (0.32 * (1.0 - grain[..., None]))
    albedo = albedo * (1.0 + p_tone[..., None]) + p_warm
    albedo *= 0.90 + 0.20 * mid[..., None]
    albedo *= 1.0 - seam_mask[..., None] * 0.68

    height = 0.68 + 0.045 * (grain - 0.5) - seam_mask * 0.42
    rough = rough_base + 0.16 * (1.0 - grain) + 0.08 * (mid - 0.5) + seam_mask * 0.44
    ao = 1.0 - smoothstep(10.0, 1.0, seam_d) * 0.50

    save_pbr_set(name, albedo, rough, np.clip(height, 0.0, 1.0), np.clip(ao, 0.30, 1.0), normal_strength=2.1)


# =============================================================================
# 6. WEATHERED TAIWANESE PAINTED IRON (生鏽墨綠老鐵門)
# =============================================================================

def build_rust_iron(size=1024):
    h = w = size
    broad = fbm_periodic(h, w, base_freq=3, octaves=4, seed=71)
    mid = fbm_periodic(h, w, base_freq=10, octaves=4, seed=72)
    fine = fbm_periodic(h, w, base_freq=36, octaves=3, seed=73)

    enamel = np.array([0.21, 0.27, 0.24], dtype=np.float32)[None, None, :] * (0.86 + 0.28 * broad[..., None])
    enamel *= 0.95 + 0.10 * fine[..., None]
    rust_dark = np.array([0.22, 0.13, 0.08], dtype=np.float32)
    rust_mid = np.array([0.36, 0.19, 0.10], dtype=np.float32)

    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    edge_bias = np.maximum(smoothstep(0.18, 0.0, xx) + smoothstep(0.82, 1.0, xx), smoothstep(0.72, 1.0, yy))
    rust_field = mid * 0.55 + fine * 0.45 + edge_bias * 0.30
    rust_mask = smoothstep(0.65, 0.80, rust_field)
    rust_col = rust_dark * (1.0 - fine[..., None]) + rust_mid * fine[..., None]

    albedo = enamel * (1.0 - rust_mask[..., None]) + rust_col * rust_mask[..., None]
    height = 0.72 + 0.03 * (broad - 0.5) - rust_mask * (0.14 + 0.08 * fine)
    rough = (0.38 + 0.12 * (mid - 0.5)) * (1.0 - rust_mask) + (0.90 + 0.07 * fine) * rust_mask
    ao = 1.0 - rust_mask * 0.26

    save_pbr_set("rust_iron", albedo, rough, np.clip(height, 0.0, 1.0), np.clip(ao, 0.38, 1.0), normal_strength=2.5)


if __name__ == "__main__":
    print("=== Rebuilding Refined v2 Taiwanese Apartment PBR Textures ===")
    build_plaster(1024)
    build_ceramic_tile(
        "green_tile",
        1024,
        cols=5,
        rows=10,
        base_rgb=(0.24, 0.40, 0.32),
        grout_rgb=(0.31, 0.30, 0.26),
        seed=101,
        gloss_range=(0.22, 0.34),
    )
    build_ceramic_tile(
        "beige_tile",
        1024,
        cols=5,
        rows=10,
        base_rgb=(0.71, 0.65, 0.54),
        grout_rgb=(0.38, 0.36, 0.31),
        seed=151,
        gloss_range=(0.24, 0.38),
    )
    build_terrazzo(1024)
    build_concrete(1024)
    build_wood("wood_floor", 1024, planks_x=8, base_rgb=(0.44, 0.30, 0.19), rough_base=0.40, seed=60)
    build_wood("wood_dark", 512, planks_x=4, base_rgb=(0.28, 0.18, 0.12), rough_base=0.44, seed=65)
    build_rust_iron(1024)
    print("=== ALL v2 PBR TEXTURE SETS COMPLETE ===")
