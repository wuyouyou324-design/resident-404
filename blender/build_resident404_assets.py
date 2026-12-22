"""
Resident 404 (404號住戶) — High-Detail Blender 4.2 Asset Pipeline
Generates richly sculpted, multi-part, Z-up-accurate 3D assets with embedded
procedural PBR textures (albedo, roughness/metallic, normal, printed graphics)
exported as glTF Binary (.glb) directly to /app/applet/public/models/.

Coordinate convention (CRITICAL):
  Blender uses Z-up, X-right, -Y-front.
  glTF exporter (export_yup=True) maps Blender (X, Y, Z) -> Three.js (X, Z, -Y).
  So EVERY object in this script is built:
    - Upright along +Z, resting flush on Z = 0
    - Facing -Y (which becomes +Z in Three.js)
"""

import math
import os
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Euler, Matrix

OUT_DIR = "/app/applet/public/models"
TEX_DIR = "/app/applet/blender/textures"
BLEND_PATH = "/app/applet/blender/resident404_assets.blend"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)


# =============================================================================
# SCENE & GEOMETRY HELPERS
# =============================================================================

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_uv_box(obj, scale=1.0):
    """Assign clean box-projected UVs using bmesh so PBR textures map evenly."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer[li].uv = (v.x * scale, v.y * scale)
            elif ax >= ay:
                uv_layer[li].uv = (v.y * scale, v.z * scale)
            else:
                uv_layer[li].uv = (v.x * scale, v.z * scale)


def set_smooth(obj, smooth=True):
    if obj.type != "MESH":
        return
    for p in obj.data.polygons:
        p.use_smooth = smooth


def add_bevel(obj, width=0.006, segments=2, angle_deg=30):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(angle_deg)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def add_subsurf(obj, levels=1):
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def apply_transforms(obj, loc=False, rot=True, scale=True):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=loc, rotation=rot, scale=scale)


def link_mesh(name, bm, mat=None, smooth=True, uv_scale=1.0, compute_uv=True):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if compute_uv:
        ensure_uv_box(obj, scale=uv_scale)
    if mat is not None:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    return obj


def make_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.003, segs=2, uv_scale=2.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    apply_transforms(obj, rot=True, scale=True)
    if bevel > 0:
        add_bevel(obj, bevel, segs)
    ensure_uv_box(obj, uv_scale)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, bevel > 0)
    return obj


def make_cyl(name, r1, r2, depth, verts=24, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.0, uv_scale=2.0, smooth=True):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    apply_transforms(obj, rot=True, scale=True)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    ensure_uv_box(obj, uv_scale)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    return obj


def make_torus(name, R, r, maj=32, min_s=12, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, uv_scale=2.0):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=R, minor_radius=r, major_segments=maj, minor_segments=min_s,
        location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    apply_transforms(obj, rot=True, scale=True)
    ensure_uv_box(obj, uv_scale)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, True)
    return obj


def make_tube_from_points(name, points, radius, mat=None, bevel_res=5, closed=False, radii=None, smooth=True):
    curve = bpy.data.curves.new(name + "_Curve", type="CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = bevel_res
    curve.use_fill_caps = not closed
    sp = curve.splines.new("POLY")
    sp.use_cyclic_u = closed
    sp.points.add(len(points) - 1)
    for i, p in enumerate(points):
        sp.points[i].co = (p[0], p[1], p[2], 1.0)
        if radii is not None:
            sp.points[i].radius = radii[i]
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object
    obj.name = name
    ensure_uv_box(obj, 3.0)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    return obj


def make_lathe(name, profile_rz, segments=36, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, uv_scale=1.5, close_caps=False):
    """Revolve a list of (r, z) points around the local Z axis."""
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        if r < 1e-5:
            v = bm.verts.new((0.0, 0.0, z))
            rings.append([v])
        else:
            ring = []
            for i in range(segments):
                a = (i / segments) * math.tau
                ring.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
            rings.append(ring)

    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        if len(r0) == 1 and len(r1) > 1:
            c = r0[0]
            for i in range(segments):
                bm.faces.new((c, r1[i], r1[(i + 1) % segments]))
        elif len(r0) > 1 and len(r1) == 1:
            c = r1[0]
            for i in range(segments):
                bm.faces.new((r0[i], r0[(i + 1) % segments], c))
        elif len(r0) > 1 and len(r1) > 1:
            for i in range(segments):
                inext = (i + 1) % segments
                bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))

    if close_caps and len(rings[0]) > 1:
        bm.faces.new(list(reversed(rings[0])))
    if close_caps and len(rings[-1]) > 1:
        bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = link_mesh(name, bm, mat=mat, smooth=True, uv_scale=uv_scale)
    obj.location = loc
    obj.rotation_euler = rot
    apply_transforms(obj, rot=True, scale=True)
    return obj


def make_empty_parent(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    bpy.context.collection.objects.link(e)
    return e


def parent_keep_world(child, parent):
    bpy.context.view_layer.update()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()


def export_glb(objs, filename):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        use_selection=True,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )
    print(f"[Blender 4.2] Exported {filename} ({os.path.getsize(path) // 1024} KB)")


# =============================================================================
# NUMPY PROCEDURAL PBR TEXTURE GENERATOR (embedded inside GLB!)
# =============================================================================

def _fbm(h, w, octaves=4, seed=1, stretch_x=1.0, stretch_y=1.0):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 0.5
    tot = 0.0
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    for o in range(octaves):
        freq = 2 ** (o + 2)
        gw = max(2, int(freq * stretch_x))
        gh = max(2, int(freq * stretch_y))
        grid = rng.random((gh, gw), dtype=np.float32)
        gx = (xx / w) * gw
        gy = (yy / h) * gh
        ix0 = np.floor(gx).astype(np.int32) % gw
        iy0 = np.floor(gy).astype(np.int32) % gh
        ix1 = (ix0 + 1) % gw
        iy1 = (iy0 + 1) % gh
        fx = gx - np.floor(gx)
        fy = gy - np.floor(gy)
        sx = fx * fx * (3 - 2 * fx)
        sy = fy * fy * (3 - 2 * fy)
        v00 = grid[iy0, ix0]
        v10 = grid[iy0, ix1]
        v01 = grid[iy1, ix0]
        v11 = grid[iy1, ix1]
        val = (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy
        acc += val * amp
        tot += amp
        amp *= 0.5
    return acc / tot


def _save_image_np(name, arr_rgba, colorspace="sRGB"):
    h, w, _ = arr_rgba.shape
    path = os.path.join(TEX_DIR, f"{name}.png")
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(np.clip(arr_rgba, 0.0, 1.0).astype(np.float32).ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


def make_pbr_tex_mat(
    name,
    color_a,
    color_b,
    rough_a=0.4,
    rough_b=0.7,
    metallic=0.0,
    seed=1,
    size=256,
    stretch_x=1.0,
    stretch_y=1.0,
    streak_weight=0.0,
    bump_strength=0.0,
    clearcoat=0.0,
    alpha=1.0,
):
    n = _fbm(size, size, octaves=4, seed=seed, stretch_x=stretch_x, stretch_y=stretch_y)
    if streak_weight > 0.0:
        streaks = _fbm(size, size, octaves=3, seed=seed + 77, stretch_x=6.0, stretch_y=0.5)
        n = np.clip(n * (1.0 - streak_weight) + streaks * streak_weight, 0.0, 1.0)

    # Albedo image (sRGB)
    ca = np.array(color_a, dtype=np.float32)
    cb = np.array(color_b, dtype=np.float32)
    rgb = ca[None, None, :] * (1.0 - n[:, :, None]) + cb[None, None, :] * n[:, :, None]
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = alpha
    alb_img = _save_image_np(f"{name}_alb", rgba, "sRGB")

    # Roughness image (Linear, green channel used by glTF ORM)
    r_val = np.clip(rough_a * (1.0 - n) + rough_b * n, 0.04, 1.0)
    orm = np.ones((size, size, 4), dtype=np.float32)
    orm[:, :, 0] = 1.0  # AO
    orm[:, :, 1] = r_val
    orm[:, :, 2] = metallic
    orm[:, :, 3] = 1.0
    orm_img = _save_image_np(f"{name}_orm", orm, "Non-Color")

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = alb_img
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    tex_orm = nt.nodes.new("ShaderNodeTexImage")
    tex_orm.image = orm_img
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tex_orm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    bsdf.inputs["Metallic"].default_value = metallic

    if alpha < 0.99:
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "HASHED"
        bsdf.inputs["Alpha"].default_value = alpha

    if clearcoat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.14

    if bump_strength > 0.0:
        # Bake true tangent-space normal map from heightfield so glTF exports it!
        gy, gx = np.gradient(n)
        nx = -gx * bump_strength * 14.0
        ny = -gy * bump_strength * 14.0
        nz = np.ones_like(n)
        norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
        nmap = np.ones((size, size, 4), dtype=np.float32)
        nmap[:, :, 0] = (nx / norm) * 0.5 + 0.5
        nmap[:, :, 1] = (ny / norm) * 0.5 + 0.5
        nmap[:, :, 2] = (nz / norm) * 0.5 + 0.5
        n_img = _save_image_np(f"{name}_nrm", nmap, "Non-Color")
        tex_nrm = nt.nodes.new("ShaderNodeTexImage")
        tex_nrm.image = n_img
        nnode = nt.nodes.new("ShaderNodeNormalMap")
        nnode.inputs["Strength"].default_value = 0.85
        nt.links.new(tex_nrm.outputs["Color"], nnode.inputs["Color"])
        nt.links.new(nnode.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_dial_face_texture(name="PhoneDialFace", size=512, red_tint=False):
    """Crisp aged vintage rotary phone dial paper with dots, numerals ring, and inner label."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    cx = cy = size * 0.5
    dx = (x - cx) / (size * 0.5)
    dy = (y - cy) / (size * 0.5)
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)

    noise = _fbm(size, size, octaves=4, seed=404)
    # Aged cream paper base
    base_col = np.array([0.84, 0.77, 0.62], dtype=np.float32) if not red_tint else np.array([0.80, 0.68, 0.56], dtype=np.float32)
    edge_col = np.array([0.52, 0.44, 0.31], dtype=np.float32)
    vign = np.clip((r - 0.35) * 1.15, 0.0, 1.0)
    rgb = base_col[None, None, :] * (1.0 - vign[:, :, None] * 0.45) + edge_col[None, None, :] * (vign[:, :, None] * 0.45)
    rgb *= (0.88 + noise[:, :, None] * 0.18)

    # Outer dark ring + inner divider ring
    ring_outer = (r > 0.90) & (r < 0.96)
    ring_mid = (r > 0.46) & (r < 0.49)
    rgb[ring_outer | ring_mid] = np.array([0.14, 0.11, 0.09])

    # 10 crisp printed dots & radial ticks matching finger wheel holes
    for i in range(10):
        a = math.radians(-135 + i * 27)
        px, py = math.cos(a) * 0.69, math.sin(a) * 0.69
        d = np.sqrt((dx - px) ** 2 + (dy - py) ** 2)
        rgb[d < 0.105] = np.array([0.92, 0.87, 0.76])
        rgb[(d > 0.092) & (d < 0.112)] = np.array([0.12, 0.10, 0.08])
        dot_c = np.array([0.62, 0.12, 0.10]) if (red_tint and i in (3, 9)) else np.array([0.10, 0.09, 0.08])
        rgb[d < 0.042] = dot_c
        # Small outer index tick
        tx, ty = math.cos(a) * 0.85, math.sin(a) * 0.85
        dt = np.sqrt((dx - tx) ** 2 + (dy - ty) ** 2)
        rgb[dt < 0.018] = np.array([0.22, 0.16, 0.12])

    # Center white phone-number card disc
    rgb[r < 0.34] = np.array([0.90, 0.85, 0.72])
    rgb[(r > 0.32) & (r < 0.35)] = np.array([0.24, 0.18, 0.14])
    # Horizontal simulated printed ink bars inside center card
    bar1 = (np.abs(dy + 0.06) < 0.022) & (np.abs(dx) < 0.22)
    bar2 = (np.abs(dy - 0.05) < 0.018) & (np.abs(dx) < 0.17)
    rgb[bar1 | bar2] = np.array([0.18, 0.14, 0.12]) if not red_tint else np.array([0.55, 0.09, 0.08])

    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb
    img = _save_image_np(name, rgba, "sRGB")

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.56
    return mat


def make_simple_mat(name, color, roughness=0.45, metallic=0.0, alpha=1.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 0.99:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# =============================================================================
# 1. ROTARY PHONE (Classic 1980s Taiwanese Bakelite Desk Phone) — Z-UP, -Y FRONT
# =============================================================================

def build_rotary_phone(body_a=(0.08, 0.07, 0.065), body_b=(0.15, 0.13, 0.115), suffix="", red_tint=False):
    objs = []
    bakelite = make_pbr_tex_mat(
        f"Bakelite{suffix}", body_a, body_b, rough_a=0.18, rough_b=0.34,
        metallic=0.08, seed=11 if not red_tint else 23, size=256, bump_strength=0.12, clearcoat=0.65
    )
    dial_face = make_dial_face_texture(f"DialPaper{suffix}", size=512, red_tint=red_tint)
    chrome = make_pbr_tex_mat(
        f"PhoneChrome{suffix}", (0.72, 0.75, 0.73), (0.88, 0.90, 0.87),
        rough_a=0.10, rough_b=0.22, metallic=0.96, seed=31, size=128
    )
    brass = make_pbr_tex_mat(
        f"PhoneBrass{suffix}", (0.58, 0.42, 0.18), (0.82, 0.64, 0.30),
        rough_a=0.20, rough_b=0.38, metallic=0.92, seed=41, size=128
    )
    rubber = make_pbr_tex_mat(
        f"PhoneRubber{suffix}", (0.04, 0.04, 0.042), (0.09, 0.085, 0.085),
        rough_a=0.68, rough_b=0.88, metallic=0.0, seed=51, size=128, bump_strength=0.18
    )
    acrylic = make_simple_mat(f"DialAcrylic{suffix}", (0.92, 0.94, 0.90), roughness=0.14, metallic=0.04, alpha=0.18)

    # Four rubber feet pads at Z = 0
    for fx in (-0.082, 0.082):
        for fy in (-0.092, 0.088):
            objs.append(make_cyl(f"Foot{suffix}", 0.014, 0.016, 0.008, 16, (fx, fy, 0.004), mat=rubber))

    # Sculpted sloped wedge main body (classic Model 500 profile via bmesh)
    bm = bmesh.new()
    # Bottom footprint ring (Z = 0.007)
    z0, z1, z2, z3 = 0.007, 0.055, 0.118, 0.132
    pts_bot = [(-0.104, -0.114, z0), (0.104, -0.114, z0), (0.104, 0.108, z0), (-0.104, 0.108, z0)]
    pts_mid = [(-0.100, -0.110, z1), (0.100, -0.110, z1), (0.100, 0.104, z1), (-0.100, 0.104, z1)]
    pts_top = [(-0.086, -0.025, z2), (0.086, -0.025, z2), (0.088, 0.092, z3), (-0.088, 0.092, z3)]
    rb = [bm.verts.new(p) for p in pts_bot]
    rm = [bm.verts.new(p) for p in pts_mid]
    rt = [bm.verts.new(p) for p in pts_top]
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((rb[i], rb[j], rm[j], rm[i]))
        bm.faces.new((rm[i], rm[j], rt[j], rt[i]))
    bm.faces.new(list(reversed(rb)))
    bm.faces.new(rt)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    body = link_mesh(f"PhoneBody{suffix}", bm, mat=bakelite, smooth=True, uv_scale=3.0)
    add_bevel(body, 0.014, 4, 25)
    ensure_uv_box(body, 3.0)
    objs.append(body)

    # Recessed front chrome skirt trim seam around waist
    objs.append(make_box(f"TrimFront{suffix}", (0.204, 0.006, 0.006), (0, -0.111, 0.028), mat=chrome, bevel=0.001, segs=1))

    # Molded rear cradle saddle towers (twin tapered ears on top back)
    for sx in (-0.056, 0.056):
        tower = make_box(f"CradleTower{suffix}", (0.024, 0.068, 0.048), (sx, 0.048, 0.146), mat=bakelite, bevel=0.006, segs=3)
        objs.append(tower)
        # Brass spring switch plunger poking through top of cradle
        objs.append(make_cyl(f"Plunger{suffix}", 0.0065, 0.0065, 0.022, 12, (sx, 0.048, 0.172), mat=chrome, bevel=0.001))

    # Small front nameplate badge (e.g. Tatung-style metallic strip)
    objs.append(make_box(f"Badge{suffix}", (0.068, 0.008, 0.014), (0, -0.111, 0.044), mat=brass, bevel=0.0015, segs=1))

    # Angled rotary dial assembly on front slope (facing -Y, tilted back)
    dial_pos = Vector((0.0, -0.062, 0.094))
    dial_euler = Euler((math.radians(47.0), 0.0, 0.0), "XYZ")
    rot_m = dial_euler.to_matrix()

    # Outer dark dial bezel well
    objs.append(make_cyl(
        f"DialWell{suffix}", 0.063, 0.060, 0.016, 40,
        dial_pos + rot_m @ Vector((0, 0, -0.003)), dial_euler, mat=bakelite, bevel=0.002
    ))
    # Printed dial paper face with planar UVs mapped 0..1!
    bm_d = bmesh.new()
    segs = 40
    vc = bm_d.verts.new((0, 0, 0))
    ring_v = [bm_d.verts.new((math.cos(i / segs * math.tau) * 0.056, math.sin(i / segs * math.tau) * 0.056, 0)) for i in range(segs)]
    for i in range(segs):
        bm_d.faces.new((vc, ring_v[i], ring_v[(i + 1) % segs]))
    mesh_d = bpy.data.meshes.new(f"DialPaperMesh{suffix}")
    bm_d.to_mesh(mesh_d)
    bm_d.free()
    uv_l = mesh_d.uv_layers.new(name="UVMap").data
    for poly in mesh_d.polygons:
        for li in poly.loop_indices:
            co = mesh_d.vertices[mesh_d.loops[li].vertex_index].co
            uv_l[li].uv = (co.x / 0.112 + 0.5, co.y / 0.112 + 0.5)
    paper = bpy.data.objects.new(f"DialPaper{suffix}", mesh_d)
    bpy.context.collection.objects.link(paper)
    paper.location = dial_pos + rot_m @ Vector((0, 0, 0.006))
    paper.rotation_euler = dial_euler
    paper.data.materials.append(dial_face)
    objs.append(paper)

    # Outer chrome retaining bezel ring
    objs.append(make_torus(
        f"DialRing{suffix}", 0.057, 0.0045, 40, 14,
        dial_pos + rot_m @ Vector((0, 0, 0.009)), dial_euler, mat=chrome
    ))
    # Clear acrylic finger wheel disc (very subtle so printed dots & label card stay razor sharp!)
    wheel = make_cyl(
        f"FingerWheel{suffix}", 0.053, 0.052, 0.0035, 40,
        dial_pos + rot_m @ Vector((0, 0, 0.011)), dial_euler, mat=acrylic
    )
    objs.append(wheel)
    for i in range(10):
        ang = math.radians(-135 + i * 27)
        lp = Vector((math.cos(ang) * 0.0385, math.sin(ang) * 0.0385, 0.0125))
        objs.append(make_torus(
            f"FingerRim{i}{suffix}", 0.0072, 0.0013, 16, 8,
            dial_pos + rot_m @ lp, dial_euler, mat=chrome
        ))
    # Center brass spindle cap + card bezel
    objs.append(make_cyl(
        f"DialHub{suffix}", 0.020, 0.0185, 0.0085, 28,
        dial_pos + rot_m @ Vector((0, 0, 0.0135)), dial_euler, mat=brass, bevel=0.0012
    ))
    objs.append(make_cyl(
        f"DialHubInner{suffix}", 0.015, 0.015, 0.0028, 24,
        dial_pos + rot_m @ Vector((0, 0, 0.0178)), dial_euler, mat=dial_face
    ))
    # Curved chrome finger stop bracket at lower-right (~ -50 deg)
    stop_pts = [
        dial_pos + rot_m @ Vector((0.038, -0.044, 0.005)),
        dial_pos + rot_m @ Vector((0.032, -0.036, 0.016)),
        dial_pos + rot_m @ Vector((0.025, -0.024, 0.015)),
    ]
    objs.append(make_tube_from_points(f"FingerStop{suffix}", stop_pts, 0.0028, mat=chrome, bevel_res=4))

    # Ergonomic sculpted classic handset resting snugly ON the cradle saddles & plungers!
    hs_pts = []
    hs_rad = []
    n_hs = 20
    for i in range(n_hs + 1):
        t = i / n_hs
        x = -0.118 + t * 0.236
        # Gentle ergonomic arch seated cleanly down on cradle towers (Z = 0.168..0.196)
        z = 0.168 + math.sin(t * math.pi) * 0.028
        y = 0.048 - math.sin(t * math.pi) * 0.008
        r = 1.0 - 0.18 * math.sin(t * math.pi) + 0.16 * (abs(t - 0.5) * 2.0) ** 3
        hs_pts.append((x, y, z))
        hs_rad.append(r)
    objs.append(make_tube_from_points(f"HandsetGrip{suffix}", hs_pts, 0.018, mat=bakelite, bevel_res=8, radii=hs_rad))

    # Receiver & Transmitter cups with screw rings and acoustic grille recesses
    for side in (-1, 1):
        cx = side * 0.122
        profile = [
            (0.0, -0.016), (0.018, -0.016), (0.024, -0.012),
            (0.032, -0.004), (0.034, 0.012), (0.030, 0.024),
            (0.022, 0.030), (0.0, 0.030),
        ]
        cup = make_lathe(f"Cup_{side}{suffix}", profile, 28, (cx, 0.048, 0.154), mat=bakelite)
        objs.append(cup)
        # Screw-on chrome accent collar
        objs.append(make_torus(f"CupCollar_{side}{suffix}", 0.0315, 0.0018, 28, 8, (cx, 0.048, 0.146), mat=chrome))
        # Dark recessed acoustic grille disc underneath
        objs.append(make_cyl(f"Grille_{side}{suffix}", 0.018, 0.018, 0.004, 18, (cx, 0.048, 0.137), mat=rubber))
        for gr in (0.007, 0.013):
            objs.append(make_torus(f"GrilleRing_{side}_{gr:.3f}{suffix}", gr, 0.0011, 20, 6, (cx, 0.048, 0.135), mat=bakelite))

    # Rear line-cord grommet & trailing wall cable stub
    objs.append(make_cyl(f"LineGrommet{suffix}", 0.009, 0.007, 0.016, 12, (0.03, 0.109, 0.024), (math.radians(90), 0, 0), mat=rubber))
    line_pts = [(0.03, 0.115, 0.024), (0.038, 0.148, 0.010), (0.062, 0.195, 0.005), (0.11, 0.24, 0.005)]
    objs.append(make_tube_from_points(f"LineCord{suffix}", line_pts, 0.004, mat=rubber, bevel_res=4))

    # Tightly coiled helical handset cord resting naturally on surface
    objs.append(make_cyl(f"CordGrommetBase{suffix}", 0.009, 0.007, 0.014, 12, (-0.104, 0.015, 0.026), (0, math.radians(90), 0), mat=rubber))
    objs.append(make_cyl(f"CordGrommetHS{suffix}", 0.008, 0.006, 0.016, 12, (-0.122, 0.024, 0.146), (math.radians(65), 0, 0), mat=rubber))
    coil_pts = []
    steps = 180
    turns = 22.0
    for i in range(steps + 1):
        t = i / steps
        bx = -0.118 - math.sin(t * math.pi) * 0.068
        by = 0.018 - math.sin(t * math.pi) * 0.065
        bz = (1 - t) * 0.136 + t * 0.026 - math.sin(t * math.pi) * 0.064
        bz = max(0.015, bz)
        ang = t * math.tau * turns
        cr = 0.0105 if (0.05 < t < 0.95) else 0.002
        coil_pts.append((bx + math.cos(ang) * cr, by + math.sin(ang) * cr * 0.7, bz + math.sin(ang) * cr * 0.5))
    objs.append(make_tube_from_points(f"CoiledCord{suffix}", coil_pts, 0.0036, mat=rubber, bevel_res=3))

    return objs


# =============================================================================
# 2. RED PLASTIC STOOL (Classic 紅塑膠圓凳) — FIXED Z-UP!
# =============================================================================

def build_red_stool():
    objs = []
    red_mat = make_pbr_tex_mat(
        "RedPlasticStool", (0.48, 0.085, 0.072), (0.64, 0.145, 0.118),
        rough_a=0.28, rough_b=0.52, metallic=0.02, seed=21, size=256, bump_strength=0.09, clearcoat=0.35
    )
    rubber = make_pbr_tex_mat(
        "StoolRubber", (0.05, 0.045, 0.045), (0.12, 0.10, 0.095),
        rough_a=0.72, rough_b=0.92, metallic=0.0, seed=22, size=128
    )

    # Lathed molded concave seat disc with rolled apron lip & recessed center carry hole
    profile = [
        (0.021, 0.432),
        (0.026, 0.432),
        (0.026, 0.448),
        (0.032, 0.453),
        (0.115, 0.454),
        (0.158, 0.456),
        (0.168, 0.452),
        (0.172, 0.442),
        (0.173, 0.414),
        (0.167, 0.412),
        (0.164, 0.440),
        (0.152, 0.444),
        (0.034, 0.442),
        (0.021, 0.432),
    ]
    objs.append(make_lathe("StoolSeat", profile, 44, mat=red_mat, uv_scale=2.5))

    # Molded anti-slip recessed concentric groove rings on seat top
    for rr in (0.068, 0.105, 0.138):
        objs.append(make_torus(f"SeatGroove_{rr:.3f}", rr, 0.002, 40, 8, (0, 0, 0.4545), mat=red_mat))

    # Dark inner hole shadow lining
    objs.append(make_cyl("CarryHoleInner", 0.022, 0.022, 0.022, 20, (0, 0, 0.441), mat=rubber))

    # Underside radial structural stiffening ribs (visible when stool is knocked over!)
    for i in range(8):
        a = i * math.tau / 8.0
        rib = make_box(
            f"UnderRib_{i}", (0.128, 0.009, 0.024),
            (math.cos(a) * 0.092, math.sin(a) * 0.092, 0.430),
            rot=(0, 0, a), mat=red_mat, bevel=0.002, segs=1
        )
        objs.append(rib)

    # 4 splayed tapered molded legs with corner gussets & rubber foot caps (Z = 0 -> 0.438)
    for i in range(4):
        a = math.radians(45 + i * 90)
        ca, sa = math.cos(a), math.sin(a)
        top_pt = Vector((ca * 0.118, sa * 0.118, 0.436))
        bot_pt = Vector((ca * 0.168, sa * 0.168, 0.014))
        # Outer main tubular leg spine + fluted outer fin
        objs.append(make_tube_from_points(f"Leg_{i}", [bot_pt, top_pt], 0.0185, mat=red_mat, bevel_res=6, radii=[0.82, 1.24]))
        mid = (top_pt + bot_pt) * 0.5
        axis_dir = (top_pt - bot_pt).normalized()
        quat = axis_dir.to_track_quat("Z", "Y")
        # Outer flat structural flange rib along each leg
        flange = make_box(f"LegFlange_{i}", (0.044, 0.010, 0.425), mid, rot=quat.to_euler(), mat=red_mat, bevel=0.002, segs=1)
        objs.append(flange)
        # Upper corner gusset connecting leg cleanly into skirt
        g_pt = Vector((ca * 0.132, sa * 0.132, 0.402))
        objs.append(make_box(f"Gusset_{i}", (0.048, 0.014, 0.056), g_pt, rot=(0, 0, a), mat=red_mat, bevel=0.003, segs=1))
        # Rubber non-slip foot cap flush on Z = 0
        objs.append(make_cyl(f"RubberFoot_{i}", 0.020, 0.017, 0.018, 16, (ca * 0.169, sa * 0.169, 0.009), mat=rubber, bevel=0.002))

    # Molded lower square-arched stretcher ring + inner X-cross brace
    objs.append(make_torus("StretcherRing", 0.146, 0.0115, 44, 12, (0, 0, 0.162), mat=red_mat))
    for i in range(4):
        a = math.radians(45 + i * 90)
        objs.append(make_box(
            f"CrossStrut_{i}", (0.145, 0.012, 0.020),
            (math.cos(a) * 0.072, math.sin(a) * 0.072, 0.162),
            rot=(0, 0, a), mat=red_mat, bevel=0.002, segs=1
        ))
    # Central molded cross boss
    objs.append(make_cyl("CrossHub", 0.026, 0.024, 0.022, 16, (0, 0, 0.162), mat=red_mat, bevel=0.003))

    return objs


# =============================================================================
# 3. ROOFTOP WATER TOWER (白鐵水塔) — FIXED Z-UP! Industrial Precision!
# =============================================================================

def build_water_tower():
    objs = []
    steel = make_pbr_tex_mat(
        "StainlessTank", (0.52, 0.56, 0.56), (0.76, 0.79, 0.78),
        rough_a=0.18, rough_b=0.46, metallic=0.92, seed=61, size=512,
        stretch_x=1.0, stretch_y=0.35, streak_weight=0.42, bump_strength=0.10
    )
    steel_weathered = make_pbr_tex_mat(
        "StainlessLid", (0.44, 0.48, 0.47), (0.64, 0.66, 0.65),
        rough_a=0.28, rough_b=0.58, metallic=0.86, seed=65, size=256,
        streak_weight=0.32, bump_strength=0.12
    )
    rust = make_pbr_tex_mat(
        "RustFrame", (0.16, 0.095, 0.075), (0.32, 0.16, 0.10),
        rough_a=0.62, rough_b=0.90, metallic=0.64, seed=71, size=256, bump_strength=0.22
    )
    pvc = make_pbr_tex_mat(
        "AgedPVC", (0.38, 0.42, 0.41), (0.56, 0.59, 0.57),
        rough_a=0.40, rough_b=0.66, metallic=0.04, seed=81, size=256, streak_weight=0.35
    )
    concrete = make_pbr_tex_mat(
        "PlinthConcrete", (0.28, 0.29, 0.27), (0.44, 0.45, 0.42),
        rough_a=0.85, rough_b=0.98, metallic=0.0, seed=86, size=256, bump_strength=0.25
    )
    red_valve = make_pbr_tex_mat(
        "ValveRed", (0.46, 0.09, 0.075), (0.62, 0.14, 0.11),
        rough_a=0.38, rough_b=0.62, metallic=0.25, seed=91, size=128
    )
    brass = make_pbr_tex_mat(
        "TowerBrass", (0.52, 0.39, 0.18), (0.76, 0.60, 0.30),
        rough_a=0.28, rough_b=0.48, metallic=0.90, seed=93, size=128
    )

    # 4 concrete footing pads + steel anchor baseplates + hex bolts at Z = 0
    leg_off = 0.68
    for sx in (-1, 1):
        for sy in (-1, 1):
            px, py = sx * leg_off, sy * leg_off
            objs.append(make_box(f"Footing_{sx}_{sy}", (0.28, 0.28, 0.09), (px, py, 0.045), mat=concrete, bevel=0.01, segs=2))
            objs.append(make_box(f"BasePlate_{sx}_{sy}", (0.19, 0.19, 0.018), (px, py, 0.099), mat=rust, bevel=0.002, segs=1))
            for bx in (-0.065, 0.065):
                for by in (-0.065, 0.065):
                    objs.append(make_cyl(f"AnchorBolt", 0.011, 0.011, 0.022, 6, (px + bx, py + by, 0.116), mat=steel_weathered))

            # True L-section angle-iron corner leg standing upright Z = 0.10 -> 1.18
            objs.append(make_box(f"LegA_{sx}_{sy}", (0.072, 0.016, 1.08), (px, py + sy * 0.028, 0.64), mat=rust, bevel=0.002, segs=1))
            objs.append(make_box(f"LegB_{sx}_{sy}", (0.016, 0.072, 1.08), (px + sx * 0.028, py, 0.64), mat=rust, bevel=0.002, segs=1))

    # Horizontal frame collar beams at Z = 0.36 and Z = 1.08
    for bz in (0.36, 1.08):
        for sy in (-leg_off, leg_off):
            objs.append(make_box(f"BeamX_{bz}_{sy}", (1.44, 0.056, 0.056), (0, sy, bz), mat=rust, bevel=0.003, segs=1))
        for sx in (-leg_off, leg_off):
            objs.append(make_box(f"BeamY_{bz}_{sx}", (0.056, 1.44, 0.056), (sx, 0, bz), mat=rust, bevel=0.003, segs=1))

    # Diagonal X-bracing tension rods on all 4 sides with central gusset plate
    for side_y in (-leg_off, leg_off):
        objs.append(make_tube_from_points("BraceX1", [(-leg_off, side_y, 0.36), (leg_off, side_y, 1.08)], 0.012, mat=rust, bevel_res=3))
        objs.append(make_tube_from_points("BraceX2", [(leg_off, side_y, 0.36), (-leg_off, side_y, 1.08)], 0.012, mat=rust, bevel_res=3))
        objs.append(make_cyl("Gusset", 0.042, 0.042, 0.016, 8, (0, side_y, 0.72), (math.radians(90), 0, 0), mat=rust))
    for side_x in (-leg_off, leg_off):
        objs.append(make_tube_from_points("BraceY1", [(side_x, -leg_off, 0.36), (side_x, leg_off, 1.08)], 0.012, mat=rust, bevel_res=3))
        objs.append(make_tube_from_points("BraceY2", [(side_x, leg_off, 0.36), (side_x, -leg_off, 1.08)], 0.012, mat=rust, bevel_res=3))
        objs.append(make_cyl("Gusset", 0.042, 0.042, 0.016, 8, (side_x, 0, 0.72), (0, math.radians(90), 0), mat=rust))

    # Radial steel cradle joists beneath tank bottom
    for a_deg in (0, 45, 90, 135):
        objs.append(make_box(f"Joist_{a_deg}", (1.68, 0.055, 0.065), (0, 0, 1.135), rot=(0, 0, math.radians(a_deg)), mat=rust, bevel=0.002, segs=1))

    # True lathed corrugated stainless-steel tank drum with bottom cone dish + rolled stiffener ribs
    prof = [(0.0, 0.94), (0.14, 0.95), (0.58, 1.06), (0.86, 1.16), (0.92, 1.22)]
    rib_zs = [1.38, 1.68, 1.98, 2.28, 2.58, 2.88, 3.16]
    for rz in rib_zs:
        prof.append((0.92, rz - 0.042))
        prof.append((0.952, rz - 0.016))
        prof.append((0.956, rz))
        prof.append((0.952, rz + 0.016))
        prof.append((0.92, rz + 0.042))
    # Upper lip flange + domed conical roof lid
    prof.extend([
        (0.925, 3.24),
        (0.978, 3.25),
        (0.985, 3.29),
        (0.945, 3.31),
        (0.72, 3.43),
        (0.42, 3.55),
        (0.16, 3.63),
        (0.0, 3.65),
    ])
    objs.append(make_lathe("StainlessDrum", prof, 48, mat=steel, uv_scale=0.65))

    # Radial standing seam ridges across the conical roof lid
    for i in range(8):
        a = i * math.tau / 8.0
        p0 = (math.cos(a) * 0.95, math.sin(a) * 0.95, 3.30)
        p1 = (math.cos(a) * 0.16, math.sin(a) * 0.16, 3.62)
        objs.append(make_tube_from_points(f"RoofSeam_{i}", [p0, p1], 0.012, mat=steel_weathered, bevel_res=2))

    # Vertical welded lap seam + rivets on front-side wall
    seam_a = math.radians(-58)
    sx, sy = math.cos(seam_a) * 0.926, math.sin(seam_a) * 0.926
    objs.append(make_box("WeldSeam", (0.045, 0.014, 2.02), (sx, sy, 2.24), rot=(0, 0, seam_a + math.pi / 2), mat=steel_weathered, bevel=0.002, segs=1))
    for rz in np.linspace(1.28, 3.18, 12):
        objs.append(make_cyl("Rivet", 0.008, 0.008, 0.018, 8, (math.cos(seam_a) * 0.934, math.sin(seam_a) * 0.934, float(rz)), (0, math.radians(90), seam_a), mat=rust))

    # Top inspection manway hatch with raised collar, hinge, handle & padlock latch
    hx, hy, hz = 0.42, -0.26, 3.44
    objs.append(make_cyl("HatchCollar", 0.24, 0.24, 0.14, 24, (hx, hy, hz), mat=steel_weathered, bevel=0.006))
    objs.append(make_cyl("HatchLid", 0.258, 0.258, 0.036, 24, (hx, hy, hz + 0.08), mat=steel, bevel=0.008))
    objs.append(make_box("HatchHasp", (0.04, 0.09, 0.025), (hx + 0.24, hy, hz + 0.06), mat=rust, bevel=0.003, segs=1))
    objs.append(make_box("HatchHandle", (0.03, 0.16, 0.022), (hx - 0.08, hy, hz + 0.115), mat=rust, bevel=0.003, segs=1))
    # Padlock hanging on latch
    objs.append(make_box("PadlockBody", (0.045, 0.026, 0.052), (hx + 0.275, hy, hz + 0.01), mat=brass, bevel=0.004, segs=1))

    # Center roof vent gooseneck breather cap
    objs.append(make_cyl("TopVentStem", 0.062, 0.068, 0.18, 18, (0, 0, 3.70), mat=steel_weathered))
    objs.append(make_cyl("TopVentCap", 0.115, 0.085, 0.055, 18, (0, 0, 3.80), mat=rust, bevel=0.006))

    # Industrial PVC riser, overflow gooseneck, wall clamps & brass gate valve with red wheel
    objs.append(make_cyl("RiserPipe", 0.046, 0.046, 3.12, 16, (1.03, -0.10, 1.56), mat=pvc))
    objs.append(make_torus("TopElbow", 0.11, 0.048, 20, 12, (0.92, -0.10, 3.06), (math.radians(90), 0, 0), mat=pvc))
    objs.append(make_cyl("InletStub", 0.046, 0.046, 0.26, 14, (0.88, -0.10, 3.08), (0, math.radians(90), 0), mat=pvc))
    # Pipe standoff clamps
    for cz in (1.42, 2.28, 2.94):
        objs.append(make_box(f"Clamp_{cz}", (0.14, 0.055, 0.036), (0.97, -0.10, cz), mat=rust, bevel=0.002, segs=1))
        objs.append(make_torus(f"ClampRing_{cz}", 0.050, 0.008, 16, 6, (1.03, -0.10, cz), mat=rust))

    # Secondary drain/outlet pipe from bottom dish + brass gate valve + red spoked handwheel
    objs.append(make_cyl("DrainStem", 0.052, 0.052, 0.34, 14, (0, 0, 0.78), mat=pvc))
    objs.append(make_cyl("DrainRun", 0.048, 0.048, 1.06, 14, (0.50, 0, 0.62), (0, math.radians(90), 0), mat=pvc))
    objs.append(make_cyl("ValveBody", 0.072, 0.072, 0.12, 14, (1.03, -0.10, 0.82), mat=brass, bevel=0.004))
    objs.append(make_cyl("ValveStem", 0.016, 0.016, 0.11, 10, (1.03, -0.20, 0.82), (math.radians(90), 0, 0), mat=brass))
    objs.append(make_torus("ValveWheel", 0.088, 0.012, 22, 8, (1.03, -0.25, 0.82), (math.radians(90), 0, 0), mat=red_valve))
    for i in range(4):
        objs.append(make_cyl(f"WheelSpoke_{i}", 0.008, 0.008, 0.165, 8, (1.03, -0.25, 0.82), (0, i * math.pi / 4, 0), mat=red_valve))

    # Overflow gooseneck curved pipe on opposite side
    ov_pts = [(-0.88, 0.25, 3.04), (-1.04, 0.25, 3.04), (-1.10, 0.25, 2.94), (-1.10, 0.25, 2.66)]
    objs.append(make_tube_from_points("OverflowPipe", ov_pts, 0.032, mat=pvc, bevel_res=5))

    # Side maintenance ladder facing -Y (front) with standoff brackets & curved safety grab rails
    ly = -1.04
    for lx in (-0.22, 0.22):
        rail_pts = [
            (lx, ly, 0.0), (lx, ly, 3.30),
            (lx, ly + 0.08, 3.55), (lx, ly + 0.34, 3.68), (lx, ly + 0.42, 3.52),
        ]
        objs.append(make_tube_from_points(f"LadderRail_{lx}", rail_pts, 0.018, mat=rust, bevel_res=4))
        for bz in (0.65, 1.50, 2.38, 3.12):
            objs.append(make_box(f"LadderBracket_{lx}_{bz}", (0.032, 0.20, 0.032), (lx, ly + 0.11, bz), mat=rust, bevel=0.002, segs=1))
    for i in range(11):
        rz = 0.28 + i * 0.295
        objs.append(make_cyl(f"Rung_{i}", 0.013, 0.013, 0.46, 12, (0, ly, rz), (0, math.radians(90), 0), mat=steel_weathered))

    return objs


# =============================================================================
# 4. MYSTERIOUS RESIDENT (神秘住戶 / 林秀蘭之影) — FIXED Z-UP, -Y FRONT!
# =============================================================================

def build_resident_figure():
    objs = []
    coat_mat = make_pbr_tex_mat(
        "WetTrenchCoat", (0.045, 0.056, 0.058), (0.098, 0.118, 0.116),
        rough_a=0.46, rough_b=0.86, metallic=0.04, seed=101, size=512,
        stretch_x=1.5, stretch_y=0.5, streak_weight=0.38, bump_strength=0.22
    )
    belt_mat = make_pbr_tex_mat(
        "CoatBelt", (0.03, 0.036, 0.038), (0.07, 0.08, 0.082),
        rough_a=0.52, rough_b=0.78, metallic=0.06, seed=102, size=128
    )
    skin_mat = make_pbr_tex_mat(
        "PaleShadowSkin", (0.48, 0.46, 0.41), (0.68, 0.65, 0.57),
        rough_a=0.56, rough_b=0.82, metallic=0.0, seed=103, size=256, bump_strength=0.14
    )
    hair_mat = make_pbr_tex_mat(
        "WetDarkHair", (0.015, 0.016, 0.018), (0.042, 0.044, 0.046),
        rough_a=0.32, rough_b=0.62, metallic=0.08, seed=104, size=256,
        stretch_x=4.0, stretch_y=0.4, bump_strength=0.16
    )
    boot_mat = make_pbr_tex_mat(
        "LeatherBoots", (0.03, 0.03, 0.032), (0.075, 0.068, 0.062),
        rough_a=0.34, rough_b=0.64, metallic=0.08, seed=105, size=128
    )
    buckle_mat = make_pbr_tex_mat(
        "TarnishedBrass", (0.42, 0.34, 0.18), (0.64, 0.52, 0.28),
        rough_a=0.36, rough_b=0.56, metallic=0.85, seed=106, size=128
    )
    void_mat = make_simple_mat("EyeVoid", (0.005, 0.005, 0.005), roughness=0.95)

    # 1. Weathered boots standing flat on Z = 0, facing -Y (front)
    for side in (-1, 1):
        bx = side * 0.092
        boot_pts = [(bx, 0.03, 0.035), (bx, -0.05, 0.032), (bx, -0.115, 0.025)]
        objs.append(make_tube_from_points(f"Boot_{side}", boot_pts, 0.046, mat=boot_mat, bevel_res=5, radii=[0.95, 1.0, 0.72]))
        objs.append(make_cyl(f"Ankle_{side}", 0.042, 0.046, 0.22, 14, (bx, 0.02, 0.13), mat=boot_mat))
        objs.append(make_box(f"Sole_{side}", (0.088, 0.21, 0.016), (bx, -0.04, 0.008), mat=void_mat, bevel=0.003, segs=1))

    # 2. Richly sculpted pleated wet trench coat (lofted multi-ring bmesh, Z = 0.16 -> 1.72!)
    bm = bmesh.new()
    segs = 36
    # (z, rx, ry, y_offset, fold_amp)
    slices = [
        (0.16, 0.32, 0.23, 0.01, 0.036),
        (0.32, 0.30, 0.215, 0.008, 0.032),
        (0.54, 0.275, 0.195, 0.004, 0.026),
        (0.78, 0.245, 0.175, 0.0, 0.020),
        (1.02, 0.212, 0.155, -0.004, 0.014),
        (1.16, 0.185, 0.138, -0.008, 0.008),  # cinched belt waist
        (1.28, 0.205, 0.148, -0.010, 0.010),
        (1.44, 0.238, 0.162, -0.012, 0.008),
        (1.58, 0.256, 0.156, -0.010, 0.006),
        (1.66, 0.220, 0.132, -0.006, 0.004),  # hunched shoulders
        (1.72, 0.115, 0.095, 0.0, 0.002),     # neck opening
    ]
    rings = []
    for si, (z, rx, ry, yoff, famp) in enumerate(slices):
        ring = []
        for i in range(segs):
            a = (i / segs) * math.tau
            fold = (
                math.sin(a * 7.0 + si * 0.18) * 0.65
                + math.cos(a * 11.0 - si * 0.22) * 0.35
            ) * famp
            # Slight ragged hem drop at bottom
            dz = (math.sin(a * 5.0) * 0.018 + math.cos(a * 9.0) * 0.009) if si == 0 else 0.0
            vx = math.cos(a) * (rx + fold)
            vy = math.sin(a) * (ry + fold * 0.85) + yoff
            ring.append(bm.verts.new((vx, vy, z + dz)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            inext = (i + 1) % segs
            bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))
    # Cap hem underside so looking up never reveals hollow void
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    coat = link_mesh("TrenchCoat", bm, mat=coat_mat, smooth=True, uv_scale=1.6)
    objs.append(coat)

    # Double-breasted front placket seam molded tightly along front torso/skirt
    objs.append(make_box("FrontPlacket", (0.088, 0.018, 1.32), (0.008, -0.162, 0.96), rot=(0.04, 0, 0), mat=coat_mat, bevel=0.006, segs=2))
    for bz in (1.42, 1.24, 1.04, 0.82):
        for bx in (-0.024, 0.038):
            by = -0.175 if bz > 1.15 else -0.184
            objs.append(make_cyl(f"Btn_{bx}_{bz}", 0.011, 0.011, 0.010, 12, (bx, by, bz), (math.radians(90), 0, 0), mat=void_mat))

    # Cinched waist belt, brass buckle, and drooping loose belt tail
    belt = make_torus("WaistBelt", 0.172, 0.017, 36, 10, (0, -0.008, 1.16), mat=belt_mat)
    belt.scale = (1.10, 0.84, 1.45)
    apply_transforms(belt, scale=True)
    objs.append(belt)
    objs.append(make_box("BeltBuckle", (0.054, 0.018, 0.048), (0.0, -0.160, 1.16), mat=buckle_mat, bevel=0.004, segs=1))
    sash_pts = [(0.035, -0.160, 1.145), (0.048, -0.180, 1.00), (0.056, -0.205, 0.82), (0.052, -0.215, 0.68)]
    objs.append(make_tube_from_points("BeltSash", sash_pts, 0.012, mat=belt_mat, bevel_res=3, radii=[1.0, 0.92, 0.82, 0.65]))

    # Shoulder storm-flap cape yoke & upturned vintage collar lapels
    yoke = make_cyl("StormYoke", 0.256, 0.182, 0.20, 28, (0, -0.004, 1.56), mat=coat_mat, bevel=0.018)
    yoke.scale = (1.02, 0.68, 1.0)
    apply_transforms(yoke, scale=True)
    objs.append(yoke)
    for side in (-1, 1):
        lapel = make_box(
            f"Lapel_{side}", (0.095, 0.026, 0.145),
            (side * 0.088, -0.105, 1.665),
            rot=(math.radians(24), math.radians(-side * 16), math.radians(side * 28)),
            mat=coat_mat, bevel=0.006, segs=2
        )
        objs.append(lapel)
    # High back upturned collar ring
    collar_pts = []
    for i in range(14):
        a = math.radians(-30 + i * (240 / 13))
        collar_pts.append((math.cos(a) * 0.122, math.sin(a) * 0.112 + 0.008, 1.728))
    objs.append(make_tube_from_points("HighCollar", collar_pts, 0.025, mat=coat_mat, bevel_res=5))

    # 3. Seamless rounded shoulder caps + draped sleeves with elbow bends & sculpted 5-finger pale hands!
    for side in (-1, 1):
        # Smooth deltoid shoulder dome eliminating cylinder flat cap seam
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=14, radius=0.084, location=(side * 0.215, -0.008, 1.565))
        sh = bpy.context.active_object
        sh.scale = (0.95, 0.88, 1.08)
        apply_transforms(sh, scale=True)
        ensure_uv_box(sh, 2.0)
        sh.data.materials.append(coat_mat)
        set_smooth(sh, True)
        objs.append(sh)

        arm_pts = [
            (side * 0.225, -0.008, 1.56),
            (side * 0.268, -0.015, 1.38),
            (side * 0.278, -0.048, 1.18),
            (side * 0.268, -0.072, 0.96),
        ]
        objs.append(make_tube_from_points(
            f"Sleeve_{side}", arm_pts, 0.064, mat=coat_mat, bevel_res=8,
            radii=[1.06, 0.92, 0.84, 0.72]
        ))
        # Cuffed wrist band
        objs.append(make_torus(f"Cuff_{side}", 0.050, 0.011, 18, 8, (side * 0.268, -0.072, 0.96), (math.radians(12), 0, 0), mat=belt_mat))
        # Slender sculpted pale palm
        palm = make_box(
            f"Palm_{side}", (0.042, 0.068, 0.088),
            (side * 0.266, -0.082, 0.895),
            rot=(math.radians(14), math.radians(side * 10), 0),
            mat=skin_mat, bevel=0.014, segs=3
        )
        objs.append(palm)
        # 4 elongated pale fingers hanging downward slightly curled inward
        for fi, fy in enumerate((-0.026, -0.008, 0.010, 0.027)):
            fl = (0.088, 0.098, 0.092, 0.076)[fi]
            fx = side * (0.262 - fi * 0.001)
            f_pts = [
                (fx, -0.082 + fy, 0.860),
                (fx - side * 0.008, -0.086 + fy, 0.860 - fl * 0.55),
                (fx - side * 0.018, -0.092 + fy, 0.860 - fl),
            ]
            objs.append(make_tube_from_points(f"Finger_{side}_{fi}", f_pts, 0.0075, mat=skin_mat, bevel_res=4, radii=[1.0, 0.85, 0.65]))
        # Thumb
        t_pts = [
            (side * 0.254, -0.112, 0.905),
            (side * 0.244, -0.128, 0.870),
        ]
        objs.append(make_tube_from_points(f"Thumb_{side}", t_pts, 0.0085, mat=skin_mat, bevel_res=4, radii=[1.0, 0.72]))

    # 4. Bowed slender neck + sculpted anatomical head (facing -Y!)
    neck_pts = [(0.0, 0.006, 1.69), (0.0, -0.018, 1.78), (0.0, -0.036, 1.84)]
    objs.append(make_tube_from_points("Neck", neck_pts, 0.054, mat=skin_mat, bevel_res=6, radii=[1.08, 0.92, 0.88]))

    # Sculpted cranium & jaw/cheekbone/brow/nose profile via bmesh sphere deformation
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=24, radius=0.118, location=(0.0, -0.042, 1.925))
    head = bpy.context.active_object
    head.name = "SculptedHead"
    bm_h = bmesh.new()
    bm_h.from_mesh(head.data)
    for v in bm_h.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        x *= 0.82
        y *= 0.96
        z *= 1.15
        if z < 0.0 and y < 0.0:
            taper = max(0.58, 1.0 + z * 2.5)
            x *= taper
            y -= (-z) * 0.14
        if 0.015 < z < 0.048 and y < -0.04:
            y -= 0.014 * math.exp(-((z - 0.032) / 0.016) ** 2)
        for ex in (-0.035, 0.035):
            ed = math.hypot((x - ex) / 0.023, (z - 0.008) / 0.018)
            if ed < 1.3 and y < -0.03:
                y += 0.024 * max(0.0, 1.0 - (ed / 1.3) ** 2)
        if abs(x) < 0.018 and -0.042 < z < 0.018 and y < -0.05:
            y -= 0.020 * math.exp(-((x) / 0.011) ** 2) * max(0.0, 1.0 - (z + 0.012) ** 2 / 0.0016)
        v.co = Vector((x, y, z))
    bm_h.to_mesh(head.data)
    bm_h.free()
    head.rotation_euler = (math.radians(-10), math.radians(5), math.radians(-3))
    apply_transforms(head, rot=True, scale=True)
    ensure_uv_box(head, 4.0)
    head.data.materials.append(skin_mat)
    set_smooth(head, True)
    objs.append(head)

    # Dark sunken eye void sockets inside brow hollows
    for ex in (-0.030, 0.032):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=10, radius=0.017, location=(ex, -0.147, 1.930))
        eye = bpy.context.active_object
        eye.scale = (0.95, 0.55, 1.22)
        apply_transforms(eye, scale=True)
        eye.data.materials.append(void_mat)
        objs.append(eye)

    # Dark parted lips slash shadow
    objs.append(make_box("LipsShadow", (0.038, 0.014, 0.008), (0.0, -0.145, 1.855), mat=void_mat, bevel=0.003, segs=1))

    # 5. Smooth sculpted crown cap + draped hair curtain shell (open face window on -Y) + wispy side locks
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.118, location=(0.0, -0.030, 1.978))
    crown = bpy.context.active_object
    crown.name = "HairCrown"
    crown.scale = (0.98, 1.08, 0.78)
    apply_transforms(crown, scale=True)
    ensure_uv_box(crown, 2.2)
    crown.data.materials.append(hair_mat)
    set_smooth(crown, True)
    objs.append(crown)

    bm_hair = bmesh.new()
    h_segs = 32
    h_slices = [
        (2.005, 0.116, 0.126, -0.028),
        (1.945, 0.124, 0.130, -0.022),
        (1.865, 0.134, 0.128, -0.008),
        (1.755, 0.155, 0.135, 0.016),
        (1.635, 0.188, 0.132, 0.044),
        (1.520, 0.212, 0.115, 0.068),
    ]
    h_rings = []
    for si, (hz, rx, ry, yoff) in enumerate(h_slices):
        ring = []
        for i in range(h_segs):
            t = i / (h_segs - 1)
            # Uniformly sweep from right temple (-46 deg) around back to left temple (226 deg)
            a = math.radians(-46 + t * 272)
            wave = math.sin(a * 6.0 + si * 0.45) * (0.004 + si * 0.0022)
            vx = math.cos(a) * (rx + wave)
            vy = math.sin(a) * (ry + wave) + yoff
            dz = math.sin(a * 9.0) * 0.022 if si == len(h_slices) - 1 else 0.0
            ring.append(bm_hair.verts.new((vx, vy, hz + dz)))
        h_rings.append(ring)
    for k in range(len(h_rings) - 1):
        r0, r1 = h_rings[k], h_rings[k + 1]
        for i in range(h_segs - 1):
            bm_hair.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i]))
    bmesh.ops.recalc_face_normals(bm_hair, faces=bm_hair.faces)
    hair_shell = link_mesh("HairDrape", bm_hair, mat=hair_mat, smooth=True, uv_scale=2.2)
    mod_s = hair_shell.modifiers.new("Solid", "SOLIDIFY")
    mod_s.thickness = 0.014
    bpy.context.view_layer.objects.active = hair_shell
    bpy.ops.object.modifier_apply(modifier=mod_s.name)
    objs.append(hair_shell)

    # Just 6 slender wispy wet locks framing the forehead/cheekbones cleanly outside skin
    for li, (sx, sy, ln, wave_dir) in enumerate([
        (-0.082, -0.105, 0.34, -1),
        (-0.056, -0.132, 0.16, 1),
        (0.080, -0.106, 0.38, 1),
        (0.052, -0.135, 0.20, -1),
        (0.098, -0.062, 0.44, 1),
        (-0.100, -0.060, 0.42, -1),
    ]):
        pts = [
            (sx, sy, 2.005),
            (sx + wave_dir * 0.010, sy - 0.012, 2.005 - ln * 0.35),
            (sx + wave_dir * 0.018, sy - 0.008, 2.005 - ln * 0.72),
            (sx + wave_dir * 0.014, sy + 0.008, 2.005 - ln),
        ]
        objs.append(make_tube_from_points(f"WispyLock_{li}", pts, 0.010, mat=hair_mat, bevel_res=3, radii=[1.15, 0.90, 0.56, 0.22]))

    return objs


# =============================================================================
# 5. 1980s WOODEN CRT TELEVISION (老式木殼電視機) — Z-UP, -Y FRONT!
# =============================================================================

def build_crt_tv():
    objs = []
    wood_dark = make_pbr_tex_mat(
        "TvWoodDark", (0.14, 0.085, 0.048), (0.26, 0.158, 0.092),
        rough_a=0.58, rough_b=0.82, metallic=0.02, seed=111, size=256,
        stretch_x=0.5, stretch_y=3.5, bump_strength=0.14
    )
    wood_light = make_pbr_tex_mat(
        "TvWoodShell", (0.22, 0.135, 0.075), (0.36, 0.23, 0.135),
        rough_a=0.52, rough_b=0.76, metallic=0.02, seed=112, size=256,
        stretch_x=3.5, stretch_y=0.5, bump_strength=0.14
    )
    bezel_mat = make_pbr_tex_mat(
        "TvBezel", (0.045, 0.045, 0.048), (0.095, 0.095, 0.098),
        rough_a=0.38, rough_b=0.62, metallic=0.14, seed=113, size=128
    )
    chrome = make_pbr_tex_mat(
        "TvChrome", (0.68, 0.72, 0.70), (0.88, 0.90, 0.88),
        rough_a=0.14, rough_b=0.28, metallic=0.95, seed=114, size=128
    )
    brass = make_pbr_tex_mat(
        "TvBrass", (0.58, 0.43, 0.20), (0.82, 0.65, 0.32),
        rough_a=0.26, rough_b=0.44, metallic=0.90, seed=115, size=128
    )

    # Low tapered-leg wooden TV stand (total top height = 0.56)
    for sx in (-0.38, 0.38):
        for sy in (-0.18, 0.18):
            objs.append(make_tube_from_points(
                f"StandLeg_{sx}_{sy}",
                [(sx * 1.05, sy * 1.05, 0.0), (sx, sy, 0.18)],
                0.024, mat=wood_dark, bevel_res=4, radii=[0.65, 1.0]
            ))
            objs.append(make_cyl("LegCap", 0.017, 0.019, 0.036, 12, (sx * 1.045, sy * 1.045, 0.018), mat=brass))
    objs.append(make_box("StandBody", (0.94, 0.48, 0.35), (0, 0, 0.355), mat=wood_dark, bevel=0.008, segs=2))
    objs.append(make_box("StandTop", (0.98, 0.52, 0.036), (0, 0, 0.548), mat=wood_light, bevel=0.006, segs=2))
    # Twin sliding cabinet doors with brass recessed pulls
    for sx in (-0.23, 0.23):
        objs.append(make_box(f"CabDoor_{sx}", (0.43, 0.024, 0.28), (sx, -0.242, 0.355), mat=wood_light, bevel=0.004, segs=2))
        objs.append(make_box(f"DoorPull_{sx}", (0.018, 0.022, 0.072), (sx + (-0.14 if sx > 0 else 0.14), -0.26, 0.355), mat=brass, bevel=0.003, segs=1))

    # Main 1980s CRT TV wood shell resting flush on Z = 0.566 -> 1.16
    objs.append(make_box("TvShell", (0.78, 0.44, 0.58), (0, 0, 0.858), mat=wood_light, bevel=0.014, segs=3))
    # Rear ventilated cathode-ray hump
    objs.append(make_box("TvBackHump", (0.56, 0.18, 0.42), (0, 0.26, 0.86), mat=bezel_mat, bevel=0.018, segs=3))
    # Clean dark recessed CRT glass backing + flush mitered black bezel frame (front at -Y = -0.228)
    objs.append(make_box("BezelBacking", (0.56, 0.022, 0.49), (-0.06, -0.222, 0.85), mat=bezel_mat))
    objs.append(make_box("BezelTop", (0.605, 0.055, 0.055), (-0.06, -0.232, 1.092), mat=bezel_mat, bevel=0.006, segs=2))
    objs.append(make_box("BezelBot", (0.605, 0.055, 0.055), (-0.06, -0.232, 0.608), mat=bezel_mat, bevel=0.006, segs=2))
    objs.append(make_box("BezelLeft", (0.055, 0.055, 0.431), (-0.335, -0.232, 0.85), mat=bezel_mat, bevel=0.006, segs=2))
    objs.append(make_box("BezelRight", (0.055, 0.055, 0.431), (0.215, -0.232, 0.85), mat=bezel_mat, bevel=0.006, segs=2))
    # Control panel strip on right side (x = 0.295)
    objs.append(make_box("CtrlPanel", (0.145, 0.04, 0.52), (0.298, -0.212, 0.855), mat=bezel_mat, bevel=0.005, segs=2))
    objs.append(make_box("CtrlTrim", (0.132, 0.014, 0.008), (0.298, -0.232, 1.045), mat=chrome))
    # Twin rotary VHF / UHF knurled tuner dials
    for kz in (0.985, 0.875):
        objs.append(make_cyl(f"DialBase_{kz}", 0.034, 0.036, 0.016, 20, (0.298, -0.234, kz), (math.radians(90), 0, 0), mat=chrome))
        objs.append(make_cyl(f"DialKnob_{kz}", 0.024, 0.026, 0.030, 16, (0.298, -0.248, kz), (math.radians(90), 0, 0), mat=bezel_mat, bevel=0.003))
        objs.append(make_box(f"DialBar_{kz}", (0.008, 0.016, 0.044), (0.298, -0.264, kz), rot=(0, 0.55 if kz > 0.9 else -0.35, 0), mat=chrome, bevel=0.001, segs=1))
    # Speaker louver slats below tuner dials
    for i in range(7):
        objs.append(make_box(f"Grill_{i}", (0.11, 0.016, 0.008), (0.298, -0.232, 0.77 - i * 0.022), mat=wood_dark))
    # Small red power button & chrome headphone jack
    objs.append(make_box("PowerBtn", (0.022, 0.020, 0.022), (0.27, -0.236, 1.075), mat=make_simple_mat("TvPwr", (0.55, 0.12, 0.10), 0.4), bevel=0.002, segs=1))
    objs.append(make_cyl("AudioJack", 0.009, 0.009, 0.014, 12, (0.33, -0.234, 1.075), (math.radians(90), 0, 0), mat=brass))

    # Telescoping rabbit-ear V-antenna on top
    objs.append(make_cyl("AntBase", 0.056, 0.068, 0.036, 18, (0, 0.06, 1.162), mat=bezel_mat, bevel=0.005))
    for side in (-1, 1):
        p0 = (side * 0.032, 0.06, 1.18)
        p1 = (side * 0.30, 0.10, 1.66)
        objs.append(make_tube_from_points(f"AntRod_{side}", [p0, p1], 0.0055, mat=chrome, bevel_res=3, radii=[1.2, 0.65]))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.011, location=p1)
        tip = bpy.context.active_object
        tip.data.materials.append(chrome)
        objs.append(tip)

    return objs


# =============================================================================
# 6. STANDING ELECTRIC FAN (老式立扇) — Named Pivots for Live Animation!
# =============================================================================

def build_standing_fan():
    objs = []
    sea_green = make_pbr_tex_mat(
        "FanGreen", (0.14, 0.34, 0.29), (0.22, 0.44, 0.38),
        rough_a=0.24, rough_b=0.44, metallic=0.14, seed=121, size=256, clearcoat=0.55
    )
    enamel_cream = make_pbr_tex_mat(
        "FanCream", (0.64, 0.66, 0.58), (0.78, 0.78, 0.70),
        rough_a=0.26, rough_b=0.46, metallic=0.10, seed=122, size=256, clearcoat=0.4
    )
    chrome = make_pbr_tex_mat(
        "FanChrome", (0.70, 0.74, 0.73), (0.90, 0.92, 0.90),
        rough_a=0.12, rough_b=0.26, metallic=0.96, seed=123, size=128
    )
    dark_btn = make_simple_mat("FanBtnOff", (0.58, 0.14, 0.12), roughness=0.4)
    blade_mat = make_pbr_tex_mat(
        "FanBlade", (0.18, 0.44, 0.38), (0.28, 0.56, 0.49),
        rough_a=0.22, rough_b=0.38, metallic=0.18, seed=124, size=128
    )

    # Stepped cast-iron enamel base + 4-key speed piano buttons at front (-Y)
    prof = [(0.0, 0.0), (0.215, 0.0), (0.218, 0.022), (0.195, 0.044), (0.145, 0.058), (0.062, 0.072), (0.044, 0.135), (0.0, 0.135)]
    objs.append(make_lathe("FanBase", prof, 36, mat=sea_green, uv_scale=2.0))
    objs.append(make_box("BtnConsole", (0.125, 0.075, 0.038), (0, -0.142, 0.054), rot=(math.radians(18), 0, 0), mat=enamel_cream, bevel=0.004, segs=2))
    for i in range(4):
        bm = dark_btn if i == 0 else enamel_cream
        objs.append(make_box(f"SpeedKey_{i}", (0.019, 0.036, 0.018), (-0.036 + i * 0.024, -0.148, 0.076), rot=(math.radians(18), 0, 0), mat=bm, bevel=0.002, segs=1))

    # Telescoping support column + height locking collar
    objs.append(make_cyl("PoleOuter", 0.026, 0.030, 0.52, 20, (0, 0, 0.36), mat=sea_green))
    objs.append(make_cyl("LockCollar", 0.033, 0.033, 0.048, 20, (0, 0, 0.62), mat=chrome, bevel=0.004))
    objs.append(make_cyl("PoleInner", 0.018, 0.018, 0.44, 18, (0, 0, 0.84), mat=chrome))

    # Named pivot hierarchy for live oscillation & blade spin in Three.js!
    head_pivot = make_empty_parent("Fan_Head", (0, 0, 1.06))
    objs.append(head_pivot)

    # Neck bracket + rear motor bullet shell + oscillation clutch pin
    neck = make_box("NeckBracket", (0.048, 0.072, 0.082), (0, 0.01, 1.055), mat=enamel_cream, bevel=0.006, segs=2)
    parent_keep_world(neck, head_pivot); objs.append(neck)
    motor_prof = [(0.0, -0.02), (0.072, -0.02), (0.082, 0.04), (0.076, 0.14), (0.048, 0.195), (0.0, 0.21)]
    motor = make_lathe("MotorShell", motor_prof, 28, (0, 0.01, 1.08), (math.radians(-90), 0, 0), mat=sea_green)
    parent_keep_world(motor, head_pivot); objs.append(motor)
    clutch = make_cyl("OscKnob", 0.014, 0.012, 0.048, 12, (0, 0.14, 1.155), mat=enamel_cream, bevel=0.002)
    parent_keep_world(clutch, head_pivot); objs.append(clutch)

    # Multi-ring radial safety wire guard cage facing -Y (front)
    cage_y = -0.085
    for r_ring, ry in ((0.228, cage_y), (0.165, cage_y - 0.032), (0.105, cage_y - 0.046), (0.165, cage_y + 0.030)):
        ring = make_torus(f"CageRing_{r_ring:.3f}_{ry:.3f}", r_ring, 0.0042, 36, 8, (0, ry, 1.08), (math.radians(90), 0, 0), mat=chrome)
        parent_keep_world(ring, head_pivot); objs.append(ring)
    # 16 radial wire ribs wrapping front & back
    for i in range(16):
        a = i * math.tau / 16.0
        ca, sa = math.cos(a), math.sin(a)
        pts = [
            (ca * 0.042, cage_y - 0.052, 1.08 + sa * 0.042),
            (ca * 0.145, cage_y - 0.042, 1.08 + sa * 0.145),
            (ca * 0.228, cage_y, 1.08 + sa * 0.228),
            (ca * 0.155, cage_y + 0.034, 1.08 + sa * 0.155),
        ]
        spoke = make_tube_from_points(f"CageSpoke_{i}", pts, 0.0025, mat=chrome, bevel_res=2)
        parent_keep_world(spoke, head_pivot); objs.append(spoke)
    # Center front emblem medallion
    med = make_cyl("CageMedallion", 0.046, 0.046, 0.014, 20, (0, cage_y - 0.052, 1.08), (math.radians(90), 0, 0), mat=sea_green, bevel=0.003)
    parent_keep_world(med, head_pivot); objs.append(med)
    med_rim = make_torus("CageMedRim", 0.046, 0.004, 24, 8, (0, cage_y - 0.056, 1.08), (math.radians(90), 0, 0), mat=chrome)
    parent_keep_world(med_rim, head_pivot); objs.append(med_rim)

    # Spinning blades pivot
    blade_pivot = make_empty_parent("Fan_Blades", (0, -0.072, 1.08))
    parent_keep_world(blade_pivot, head_pivot)
    objs.append(blade_pivot)
    spinner = make_cyl("BladeSpinner", 0.036, 0.022, 0.046, 18, (0, -0.078, 1.08), (math.radians(90), 0, 0), mat=enamel_cream, bevel=0.006)
    parent_keep_world(spinner, blade_pivot); objs.append(spinner)
    for i in range(3):
        a = i * math.tau / 3.0
        # Sculpted pitched fan blade paddle
        b = make_box(f"Blade_{i}", (0.115, 0.008, 0.175), (0, -0.072, 1.08), mat=blade_mat, bevel=0.026, segs=3)
        b.location = (math.cos(a) * 0.105, -0.072, 1.08 + math.sin(a) * 0.105)
        b.rotation_euler = (0, -a + math.pi / 2, math.radians(24))
        parent_keep_world(b, blade_pivot); objs.append(b)

    return objs


# =============================================================================
# 7. OLD COMMUTER BICYCLE (舊腳踏車) — Z-UP, Length Along Y!
# =============================================================================

def build_old_bicycle():
    objs = []
    frame_mat = make_pbr_tex_mat(
        "BikeRustGreen", (0.14, 0.19, 0.16), (0.30, 0.16, 0.11),
        rough_a=0.48, rough_b=0.82, metallic=0.68, seed=131, size=256, bump_strength=0.18
    )
    tire_mat = make_pbr_tex_mat(
        "BikeTire", (0.045, 0.045, 0.048), (0.095, 0.088, 0.082),
        rough_a=0.72, rough_b=0.92, metallic=0.0, seed=132, size=128, bump_strength=0.20
    )
    chrome = make_pbr_tex_mat(
        "BikeChrome", (0.64, 0.68, 0.67), (0.86, 0.88, 0.86),
        rough_a=0.18, rough_b=0.38, metallic=0.92, seed=133, size=128
    )
    leather = make_pbr_tex_mat(
        "BikeLeather", (0.16, 0.095, 0.062), (0.28, 0.17, 0.11),
        rough_a=0.58, rough_b=0.82, metallic=0.0, seed=134, size=128
    )
    rust = make_pbr_tex_mat(
        "BikeBasketRust", (0.18, 0.12, 0.095), (0.34, 0.19, 0.13),
        rough_a=0.68, rough_b=0.88, metallic=0.62, seed=135, size=128
    )

    # Wheels at y = -0.54 (front) and y = 0.54 (rear), radius = 0.325, touching Z = 0
    wz = 0.335
    for wy, is_front in ((-0.54, True), (0.54, False)):
        objs.append(make_torus(f"Tire_{wy}", 0.312, 0.024, 36, 12, (0, wy, wz), (0, math.radians(90), 0), mat=tire_mat))
        objs.append(make_torus(f"Rim_{wy}", 0.288, 0.011, 36, 8, (0, wy, wz), (0, math.radians(90), 0), mat=chrome))
        objs.append(make_cyl(f"Hub_{wy}", 0.024, 0.024, 0.105, 14, (0, wy, wz), (0, math.radians(90), 0), mat=chrome))
        # 12 real steel wire spokes per wheel
        for s in range(12):
            a = s * math.tau / 12.0
            p0 = (0.024 if s % 2 == 0 else -0.024, wy, wz)
            p1 = (0.0, wy + math.cos(a) * 0.286, wz + math.sin(a) * 0.286)
            objs.append(make_tube_from_points(f"Spoke_{wy}_{s}", [p0, p1], 0.0028, mat=chrome, bevel_res=1))
        # Curved mudguard fender arch
        fend_pts = []
        a_start, a_end = (math.radians(-10), math.radians(170)) if not is_front else (math.radians(10), math.radians(190))
        for k in range(14):
            a = a_start + (k / 13.0) * (a_end - a_start)
            fend_pts.append((0.0, wy + math.cos(a) * 0.348, wz + math.sin(a) * 0.348))
        objs.append(make_tube_from_points(f"Fender_{wy}", fend_pts, 0.022, mat=frame_mat, bevel_res=3))

    # Tubular classic commuter frame
    p_bb = (0, 0.08, 0.30)
    p_seat = (0, 0.20, 0.78)
    p_head_b = (0, -0.34, 0.72)
    p_head_t = (0, -0.32, 0.84)
    p_rear = (0, 0.54, wz)
    p_front = (0, -0.54, wz)
    for nm, a, b, r in (
        ("SeatTube", p_bb, p_seat, 0.017),
        ("DownTube", p_bb, p_head_b, 0.017),
        ("TopTube", p_seat, (0, -0.32, 0.77), 0.016),
        ("HeadTube", p_head_b, p_head_t, 0.021),
    ):
        objs.append(make_tube_from_points(nm, [a, b], r, mat=frame_mat, bevel_res=4))
    for sx in (-0.052, 0.052):
        objs.append(make_tube_from_points(f"ChainStay_{sx}", [(sx * 0.6, p_bb[1], p_bb[2]), (sx, p_rear[1], p_rear[2])], 0.011, mat=frame_mat, bevel_res=3))
        objs.append(make_tube_from_points(f"SeatStay_{sx}", [(sx * 0.5, p_seat[1], p_seat[2]), (sx, p_rear[1], p_rear[2])], 0.010, mat=frame_mat, bevel_res=3))
        objs.append(make_tube_from_points(f"Fork_{sx}", [(sx * 0.55, p_head_b[1], p_head_b[2]), (sx, p_front[1], p_front[2])], 0.013, mat=frame_mat, bevel_res=3))

    # Seat post + spring leather saddle
    objs.append(make_tube_from_points("SeatPost", [p_seat, (0, 0.22, 0.90)], 0.013, mat=chrome, bevel_res=3))
    objs.append(make_box("Saddle", (0.145, 0.245, 0.044), (0, 0.225, 0.915), mat=leather, bevel=0.016, segs=3))
    for sx in (-0.042, 0.042):
        objs.append(make_cyl(f"SaddleSpring_{sx}", 0.014, 0.014, 0.045, 10, (sx, 0.295, 0.875), mat=chrome))

    # Curved swept chrome handlebars + rubber grips + brass bell
    objs.append(make_tube_from_points("Stem", [p_head_t, (0, -0.30, 0.99)], 0.013, mat=chrome, bevel_res=3))
    hb_pts = [(-0.24, -0.20, 0.99), (-0.18, -0.28, 1.00), (0, -0.30, 0.99), (0.18, -0.28, 1.00), (0.24, -0.20, 0.99)]
    objs.append(make_tube_from_points("Handlebar", hb_pts, 0.012, mat=chrome, bevel_res=4))
    for sx in (-1, 1):
        objs.append(make_tube_from_points(f"Grip_{sx}", [(sx * 0.21, -0.24, 0.995), (sx * 0.245, -0.195, 0.99)], 0.017, mat=tire_mat, bevel_res=3))
    objs.append(make_cyl("Bell", 0.022, 0.016, 0.022, 14, (0.13, -0.28, 1.022), mat=chrome, bevel=0.004))

    # Front wire basket with horizontal bars
    bx, by, bz = 0.0, -0.52, 0.82
    bw, bd, bh = 0.28, 0.22, 0.22
    for z_off in (-bh / 2, 0.0, bh / 2):
        pts = [(-bw/2, by-bd/2, bz+z_off), (bw/2, by-bd/2, bz+z_off), (bw/2, by+bd/2, bz+z_off), (-bw/2, by+bd/2, bz+z_off)]
        objs.append(make_tube_from_points(f"BasketRing_{z_off}", pts, 0.005, mat=rust, bevel_res=2, closed=True))
    for sx in (-bw/2, -bw/6, bw/6, bw/2):
        for sy in (by-bd/2, by+bd/2):
            objs.append(make_tube_from_points("BasketV", [(sx, sy, bz-bh/2), (sx, sy, bz+bh/2)], 0.004, mat=rust, bevel_res=1))
    objs.append(make_box("BasketBase", (bw, bd, 0.010), (0, by, bz - bh / 2), mat=rust, bevel=0.002, segs=1))

    # Rear cargo rack + chain guard + crankset + kickstand
    for sx in (-0.075, 0.075):
        objs.append(make_tube_from_points(f"RackLeg_{sx}", [(sx, 0.54, wz), (sx, 0.50, 0.72)], 0.007, mat=rust, bevel_res=2))
    objs.append(make_box("RearRack", (0.16, 0.34, 0.016), (0, 0.52, 0.72), mat=rust, bevel=0.003, segs=1))
    objs.append(make_cyl("ChainRing", 0.088, 0.088, 0.012, 24, (0.048, p_bb[1], p_bb[2]), (0, math.radians(90), 0), mat=chrome))
    objs.append(make_box("ChainGuard", (0.022, 0.44, 0.095), (0.056, 0.30, 0.315), mat=frame_mat, bevel=0.008, segs=2))
    # Pedals
    for side, dz in ((-1, -0.14), (1, 0.14)):
        objs.append(make_tube_from_points(f"Crank_{side}", [(side * 0.055, p_bb[1], p_bb[2]), (side * 0.075, p_bb[1], p_bb[2] + dz)], 0.009, mat=chrome, bevel_res=2))
        objs.append(make_box(f"Pedal_{side}", (0.085, 0.068, 0.022), (side * 0.125, p_bb[1], p_bb[2] + dz), mat=tire_mat, bevel=0.003, segs=1))
    # Kickstand leaning down to Z = 0
    objs.append(make_tube_from_points("Kickstand", [(-0.04, 0.24, 0.29), (-0.18, 0.32, 0.01)], 0.008, mat=chrome, bevel_res=2))

    return objs


# =============================================================================
# 8. CARETAKER CHEN (管理員陳伯) — Z-UP, -Y FRONT!
# =============================================================================

def build_caretaker_chen():
    objs = []
    uniform = make_pbr_tex_mat(
        "ChenUniform", (0.14, 0.22, 0.28), (0.21, 0.31, 0.38),
        rough_a=0.72, rough_b=0.92, metallic=0.0, seed=141, size=256, bump_strength=0.14
    )
    trousers = make_pbr_tex_mat(
        "ChenTrousers", (0.07, 0.08, 0.09), (0.12, 0.13, 0.14),
        rough_a=0.78, rough_b=0.94, metallic=0.0, seed=142, size=128
    )
    skin = make_pbr_tex_mat(
        "ChenSkin", (0.58, 0.42, 0.31), (0.72, 0.54, 0.42),
        rough_a=0.58, rough_b=0.80, metallic=0.0, seed=143, size=256, bump_strength=0.10
    )
    gray_hair = make_pbr_tex_mat(
        "ChenGrayHair", (0.34, 0.35, 0.34), (0.62, 0.63, 0.61),
        rough_a=0.68, rough_b=0.88, metallic=0.0, seed=144, size=128
    )
    brass = make_pbr_tex_mat(
        "ChenBrass", (0.62, 0.46, 0.20), (0.86, 0.68, 0.32),
        rough_a=0.25, rough_b=0.45, metallic=0.92, seed=145, size=128
    )
    shoes = make_pbr_tex_mat(
        "ChenShoes", (0.05, 0.045, 0.042), (0.10, 0.09, 0.085),
        rough_a=0.42, rough_b=0.68, metallic=0.05, seed=146, size=128
    )

    # Shoes & pleated trousers resting on Z = 0
    for sx in (-0.11, 0.11):
        objs.append(make_tube_from_points(f"Shoe_{sx}", [(sx, 0.02, 0.036), (sx, -0.09, 0.03)], 0.046, mat=shoes, bevel_res=4, radii=[0.95, 0.78]))
        objs.append(make_cyl(f"Trouser_{sx}", 0.072, 0.088, 0.78, 16, (sx, 0.0, 0.44), mat=trousers))

    # Belt & brass buckle
    objs.append(make_box("HipBlock", (0.35, 0.22, 0.14), (0, 0, 0.84), mat=trousers, bevel=0.04, segs=2))
    belt = make_torus("ChenBelt", 0.165, 0.017, 28, 8, (0, 0, 0.88), mat=shoes)
    belt.scale = (1.12, 0.72, 1.4)
    apply_transforms(belt, scale=True)
    objs.append(belt)
    objs.append(make_box("ChenBuckle", (0.048, 0.016, 0.042), (0, -0.125, 0.88), mat=brass, bevel=0.003, segs=1))

    # Slightly hunched security uniform torso shirt (tapered natural ribcage/shoulders!)
    torso = make_cyl("ChenTorso", 0.175, 0.215, 0.56, 26, (0, -0.012, 1.15), (math.radians(5), 0, 0), mat=uniform, bevel=0.048)
    torso.scale = (1.14, 0.72, 1.0)
    apply_transforms(torso, scale=True)
    objs.append(torso)
    # Collar, buttons, breast pockets & brass caretaker name badge
    objs.append(make_torus("ShirtCollar", 0.088, 0.020, 20, 8, (0, -0.028, 1.425), mat=uniform))
    for bz in (1.35, 1.24, 1.12, 1.00):
        objs.append(make_cyl(f"Btn_{bz}", 0.009, 0.009, 0.008, 10, (0, -0.168, bz), (math.radians(90), 0, 0), mat=brass))
    for sx in (-0.095, 0.095):
        objs.append(make_box(f"Pocket_{sx}", (0.092, 0.016, 0.092), (sx, -0.155, 1.26), rot=(math.radians(5), 0, 0), mat=uniform, bevel=0.004, segs=1))
        objs.append(make_box(f"Epaulet_{sx}", (0.084, 0.044, 0.015), (sx * 1.8, -0.02, 1.412), rot=(0, math.radians(sx * 105), 0), mat=uniform, bevel=0.003, segs=1))
    objs.append(make_box("NameBadge", (0.068, 0.008, 0.024), (0.095, -0.168, 1.335), rot=(math.radians(5), 0, 0), mat=brass, bevel=0.002, segs=1))

    # Seamless rounded shoulders + bent arms resting casually forward near desk edge
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.072, location=(side * 0.215, -0.012, 1.355))
        sh = bpy.context.active_object
        sh.scale = (0.98, 0.92, 1.06)
        apply_transforms(sh, scale=True)
        ensure_uv_box(sh, 2.5)
        sh.data.materials.append(uniform)
        set_smooth(sh, True)
        objs.append(sh)

        arm_pts = [(side * 0.228, -0.012, 1.35), (side * 0.270, -0.02, 1.12), (side * 0.215, -0.14, 0.96)]
        objs.append(make_tube_from_points(f"ChenArm_{side}", arm_pts, 0.054, mat=uniform, bevel_res=6, radii=[1.06, 0.88, 0.78]))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.040, location=(side * 0.205, -0.185, 0.94))
        hand = bpy.context.active_object
        hand.scale = (0.78, 1.15, 0.85)
        apply_transforms(hand, scale=True)
        hand.data.materials.append(skin)
        set_smooth(hand, True)
        objs.append(hand)

    # Neck, sculpted elderly head, ears, nose, glasses & graying hair cap
    objs.append(make_cyl("ChenNeck", 0.058, 0.066, 0.11, 16, (0, -0.036, 1.46), mat=skin))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=26, ring_count=20, radius=0.118, location=(0, -0.045, 1.59))
    head = bpy.context.active_object
    head.scale = (0.88, 0.96, 1.10)
    apply_transforms(head, scale=True)
    ensure_uv_box(head, 4.0)
    head.data.materials.append(skin)
    set_smooth(head, True)
    objs.append(head)
    # Ears & nose
    for sx in (-0.104, 0.104):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.024, location=(sx, -0.04, 1.585))
        ear = bpy.context.active_object
        ear.scale = (0.45, 0.82, 1.25)
        apply_transforms(ear, scale=True)
        ear.data.materials.append(skin)
        objs.append(ear)
    objs.append(make_box("Nose", (0.028, 0.036, 0.044), (0, -0.155, 1.585), mat=skin, bevel=0.010, segs=2))
    # Eyebrows & dark eyes
    for sx in (-0.036, 0.036):
        objs.append(make_box(f"Brow_{sx}", (0.038, 0.012, 0.010), (sx, -0.146, 1.622), mat=gray_hair, bevel=0.002, segs=1))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.011, location=(sx, -0.145, 1.598))
        eye = bpy.context.active_object
        eye.data.materials.append(trousers)
        objs.append(eye)
        # Round vintage wire-rimmed glasses frame
        objs.append(make_torus(f"GlassRim_{sx}", 0.026, 0.0032, 20, 8, (sx, -0.162, 1.598), (math.radians(90), 0, 0), mat=brass))
    objs.append(make_tube_from_points("GlassBridge", [(-0.012, -0.164, 1.602), (0.012, -0.164, 1.602)], 0.003, mat=brass, bevel_res=2))
    # Short combed graying hair cap
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.123, location=(0, -0.028, 1.615))
    hair = bpy.context.active_object
    bm = bmesh.new()
    bm.from_mesh(hair.data)
    for v in list(bm.verts):
        if v.co.z < -0.025 and v.co.y < -0.01:
            bm.verts.remove(v)
    bm.to_mesh(hair.data)
    bm.free()
    hair.scale = (0.90, 0.96, 0.98)
    apply_transforms(hair, scale=True)
    hair.data.materials.append(gray_hair)
    set_smooth(hair, True)
    objs.append(hair)

    return objs


# =============================================================================
# 9. EMERALD BANKER'S DESK LAMP (復古墨綠玻璃銀行燈) — Z-UP!
# =============================================================================

def build_desk_lamp():
    objs = []
    brass = make_pbr_tex_mat(
        "LampBrass", (0.58, 0.42, 0.18), (0.86, 0.68, 0.34),
        rough_a=0.18, rough_b=0.34, metallic=0.94, seed=151, size=128
    )
    emerald = make_pbr_tex_mat(
        "BankerGlass", (0.06, 0.34, 0.22), (0.14, 0.48, 0.32),
        rough_a=0.10, rough_b=0.20, metallic=0.06, seed=152, size=128, clearcoat=0.9
    )
    bulb_mat = make_simple_mat("LampBulb", (1.0, 0.92, 0.72), roughness=0.25, emission=(1.0, 0.86, 0.58), emission_strength=3.6)

    # Stepped weighted brass base (Z = 0 -> 0.045)
    base_prof = [(0.0, 0.0), (0.098, 0.0), (0.098, 0.012), (0.088, 0.016), (0.082, 0.028), (0.046, 0.036), (0.024, 0.052), (0.0, 0.052)]
    objs.append(make_lathe("LampBase", base_prof, 32, mat=brass))
    # Turned ornate column + curved arm
    stem_pts = [(0, 0, 0.048), (0, 0, 0.22), (0.01, -0.02, 0.30), (0.055, -0.04, 0.365)]
    objs.append(make_tube_from_points("LampStem", stem_pts, 0.010, mat=brass, bevel_res=5, radii=[1.4, 1.0, 0.95, 0.9]))
    objs.append(make_cyl("StemCollar", 0.022, 0.022, 0.028, 16, (0, 0, 0.14), mat=brass, bevel=0.004))
    # Classic rectangular curved cased-glass shade (open bottom)
    bm = bmesh.new()
    segs = 14
    w_half = 0.115
    rings = []
    for x in (-w_half, w_half):
        r = []
        for i in range(segs + 1):
            a = math.radians(-10 + i * (200 / segs))
            ry = math.cos(a) * 0.072 - 0.045
            rz = math.sin(a) * 0.072 + 0.345
            r.append(bm.verts.new((x, ry, rz)))
        rings.append(r)
    for i in range(segs):
        bm.faces.new((rings[0][i], rings[0][i + 1], rings[1][i + 1], rings[1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shade = link_mesh("EmeraldShade", bm, mat=emerald, smooth=True, uv_scale=3.0)
    mod = shade.modifiers.new("Solid", "SOLIDIFY")
    mod.thickness = 0.008
    bpy.context.view_layer.objects.active = shade
    bpy.ops.object.modifier_apply(modifier=mod.name)
    objs.append(shade)
    # Brass side end-caps centered precisely on emerald shade arc
    for sx in (-w_half - 0.004, w_half + 0.004):
        objs.append(make_cyl(f"ShadeCap_{sx}", 0.016, 0.016, 0.014, 14, (sx, -0.045, 0.348), (0, math.radians(90), 0), mat=brass))
    # Glowing frosted glass bulb tucked cleanly inside emerald glass hood
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=12, radius=0.026, location=(0, -0.045, 0.358))
    bulb = bpy.context.active_object
    bulb.data.materials.append(bulb_mat)
    objs.append(bulb)
    chain_pts = [(0.04, -0.03, 0.33), (0.04, -0.03, 0.25), (0.04, -0.03, 0.20)]
    objs.append(make_tube_from_points("PullChain", chain_pts, 0.0022, mat=brass, bevel_res=2))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.008, location=(0.04, -0.03, 0.195))
    acorn = bpy.context.active_object
    acorn.data.materials.append(brass)
    objs.append(acorn)

    return objs


# =============================================================================
# MAIN EXPORT PIPELINE
# =============================================================================

def main():
    assets = [
        ("rotary_phone.glb", lambda: build_rotary_phone((0.08, 0.072, 0.068), (0.15, 0.135, 0.12), "_402", False)),
        ("rotary_phone_404.glb", lambda: build_rotary_phone((0.28, 0.048, 0.042), (0.48, 0.105, 0.088), "_404", True)),
        ("red_stool.glb", build_red_stool),
        ("water_tower.glb", build_water_tower),
        ("resident_figure.glb", build_resident_figure),
        ("crt_tv.glb", build_crt_tv),
        ("standing_fan.glb", build_standing_fan),
        ("old_bicycle.glb", build_old_bicycle),
        ("caretaker_chen.glb", build_caretaker_chen),
        ("desk_lamp.glb", build_desk_lamp),
    ]

    for filename, builder in assets:
        clear_scene()
        objs = builder()
        export_glb(objs, filename)

    # Save master editable showcase .blend file containing all assets side by side
    clear_scene()
    placements = [
        (lambda: build_rotary_phone((0.08, 0.072, 0.068), (0.15, 0.135, 0.12), "_M1", False), (-3.2, 0, 0)),
        (lambda: build_rotary_phone((0.28, 0.048, 0.042), (0.48, 0.105, 0.088), "_M2", True), (-2.5, 0, 0)),
        (build_desk_lamp, (-1.9, 0, 0)),
        (build_red_stool, (-1.2, 0, 0)),
        (build_standing_fan, (-0.3, 0, 0)),
        (build_crt_tv, (0.9, 0, 0)),
        (build_old_bicycle, (2.2, 0, 0)),
        (build_caretaker_chen, (3.2, 0, 0)),
        (build_resident_figure, (4.3, 0, 0)),
        (build_water_tower, (6.5, 0, 0)),
    ]
    for fn, (ox, oy, oz) in placements:
        grp = fn()
        parent = make_empty_parent("AssetRoot", (0, 0, 0))
        for o in grp:
            if o.parent is None:
                o.parent = parent
        parent.location = (ox, oy, oz)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print(f"[Blender 4.2] Saved master showcase scene -> {BLEND_PATH}")


if __name__ == "__main__":
    main()
