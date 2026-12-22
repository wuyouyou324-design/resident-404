"""
Resident 404 — High-Detail Blender 4.2 Taiwanese Apartment Environment Assets
Builds 8 authentic 1980s-1990s Taiwanese residential architecture GLBs using our
seamless 1024x1024 v2 PBR textures (albedo + roughness + normal + AO):

  1. taiwan_iron_door.glb         (double-layer security iron door, 鐵花, 壓花玻璃, closer, lockset)
  2. taiwan_mailbox_bank.glb      (12-slot stainless/aluminum lobby mailbox bank, hinged 402/404)
  3. taiwan_meter_box.glb         (Taipower kWh disc meter box w/ glass window & conduit glands)
  4. taiwan_fluorescent_fixture.glb (dual T8 batten fixture w/ starter, tombstones, glass tubes)
  5. taiwan_window_grille.glb     (protruding Taiwanese rusted 鐵窗 cage + sliding aluminum sash)
  6. taiwan_hydrant_cabinet.glb   (red enamel 消防栓 cabinet w/ coiled hose, brass nozzle & bell)
  7. taiwan_wall_switch.glb       (yellowed bakelite dual rocker switch + Type-A 2-prong outlet)
  8. taiwan_shoe_cabinet.glb      (retro louvered teak corridor shoe cabinet w/ brass knobs)

Coordinate convention:
  Blender (X, Y, Z) -> glTF export_yup=True -> Three.js (X, Z, -Y)
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = "/app/applet/public/models"
TEX_DIR = "/app/applet/public/textures/pbr"
os.makedirs(OUT_DIR, exist_ok=True)


# =============================================================================
# HELPERS & PBR MATERIAL BUILDER
# =============================================================================

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_image(path, is_srgb=False):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = "sRGB" if is_srgb else "Non-Color"
    return img


def make_pbr_tex_mat(name, tex_prefix, metalness=0.0, rough_mult=1.0, normal_str=1.0, ao_str=0.65):
    """Create a glTF-compatible Principled BSDF material wired to our PBR PNG maps."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (200, 0)
    out.location = (520, 0)
    bsdf.inputs["Metallic"].default_value = metalness
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    alb_path = os.path.join(TEX_DIR, f"{tex_prefix}_albedo.png")
    rgh_path = os.path.join(TEX_DIR, f"{tex_prefix}_rough.png")
    nrm_path = os.path.join(TEX_DIR, f"{tex_prefix}_normal.png")

    if os.path.exists(alb_path):
        n_alb = nt.nodes.new("ShaderNodeTexImage")
        n_alb.image = load_image(alb_path, is_srgb=True)
        n_alb.location = (-360, 260)
        nt.links.new(n_alb.outputs["Color"], bsdf.inputs["Base Color"])

    if os.path.exists(rgh_path):
        n_rgh = nt.nodes.new("ShaderNodeTexImage")
        n_rgh.image = load_image(rgh_path, is_srgb=False)
        n_rgh.location = (-360, 0)
        if abs(rough_mult - 1.0) > 1e-3:
            mul = nt.nodes.new("ShaderNodeMath")
            mul.operation = "MULTIPLY"
            mul.use_clamp = True
            mul.inputs[1].default_value = rough_mult
            mul.location = (-80, 0)
            nt.links.new(n_rgh.outputs["Color"], mul.inputs[0])
            nt.links.new(mul.outputs["Value"], bsdf.inputs["Roughness"])
        else:
            nt.links.new(n_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    if os.path.exists(nrm_path):
        n_nrm = nt.nodes.new("ShaderNodeTexImage")
        n_nrm.image = load_image(nrm_path, is_srgb=False)
        n_nrm.location = (-360, -280)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_str
        nmap.location = (-80, -280)
        nt.links.new(n_nrm.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_solid_mat(name, rgba, rough=0.5, metal=0.0, alpha=1.0, emission=None, emission_str=0.0, coat=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.99:
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "HASHED"
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_str
    return mat


def ensure_uv_box(obj, scale=1.0):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv = mesh.uv_layers.active.data
    for p in mesh.polygons:
        n = p.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in p.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv[li].uv = (v.x * scale, v.y * scale)
            elif ax >= ay:
                uv[li].uv = (v.y * scale, v.z * scale)
            else:
                uv[li].uv = (v.x * scale, v.z * scale)


def apply_tf(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


def add_bevel(obj, width=0.004, segs=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segs
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.003, segs=2, uv_scale=1.2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    apply_tf(o)
    if bevel > 0:
        add_bevel(o, bevel, segs)
    ensure_uv_box(o, uv_scale)
    if mat:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = bevel > 0
    return o


def cyl(name, r1, r2, depth, verts=20, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, uv_scale=1.5, smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    apply_tf(o)
    ensure_uv_box(o, uv_scale)
    if mat:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = smooth
    return o


def tube(name, pts, radius, mat=None, res=4):
    crv = bpy.data.curves.new(name + "_Crv", type="CURVE")
    crv.dimensions = "3D"
    crv.bevel_depth = radius
    crv.bevel_resolution = res
    crv.use_fill_caps = True
    sp = crv.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (p[0], p[1], p[2], 1.0)
    o = bpy.data.objects.new(name, crv)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.active_object
    o.name = name
    ensure_uv_box(o, 2.0)
    if mat:
        o.data.materials.append(mat)
    return o


def empty_node(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    bpy.context.collection.objects.link(e)
    return e


def parent_keep(child, parent):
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
    kb = os.path.getsize(path) / 1024.0
    print(f"  ✓ Exported {filename} ({kb:.1f} KB)")


# =============================================================================
# 1. TAIWANESE DOUBLE-LAYER SECURITY IRON DOOR (硫化銅/鐵花防盜門)
#    Faces +X (corridor). Hinge pivot 'Door_Leaf' at (0, +0.525, 0) -> Three.js (0, 0, -0.525)
# =============================================================================

def build_taiwan_iron_door():
    clear_scene()
    m_iron = make_pbr_tex_mat("DoorIron", "rust_iron", metalness=0.38, rough_mult=1.0, normal_str=0.95)
    m_frame = make_solid_mat("DoorFrameDark", (0.09, 0.11, 0.10, 1.0), rough=0.52, metal=0.62)
    m_grille = make_solid_mat("DoorGrilleIron", (0.07, 0.08, 0.08, 1.0), rough=0.46, metal=0.72)
    m_brass = make_solid_mat("DoorBrass", (0.64, 0.50, 0.24, 1.0), rough=0.32, metal=0.90)
    m_chrome = make_solid_mat("DoorChrome", (0.68, 0.70, 0.70, 1.0), rough=0.26, metal=0.92)
    m_glass = make_solid_mat("FrostedGlass", (0.46, 0.52, 0.50, 1.0), rough=0.38, metal=0.05, alpha=0.68)
    m_wood = make_pbr_tex_mat("DoorInnerWood", "wood_dark", metalness=0.0, rough_mult=1.0, normal_str=0.8)

    W, H = 1.05, 2.15
    objs = []

    # Outer molded steel doorframe + threshold sill
    frame = empty_node("Door_Frame")
    objs.append(frame)
    for sy in (-W / 2 - 0.045, W / 2 + 0.045):
        jamb = box(f"Jamb_{'L' if sy > 0 else 'R'}", (0.16, 0.09, H + 0.10), (0, sy, (H + 0.10) / 2), mat=m_frame, bevel=0.006)
        trim = box(f"JambTrim_{'L' if sy > 0 else 'R'}", (0.03, 0.04, H + 0.12), (0.075, sy + (0.025 if sy > 0 else -0.025), (H + 0.12) / 2), mat=m_frame, bevel=0.004)
        for o in (jamb, trim):
            parent_keep(o, frame)
            objs.append(o)

    lintel = box("Lintel", (0.18, W + 0.20, 0.11), (0, 0, H + 0.055), mat=m_frame, bevel=0.007)
    lintel_lip = box("LintelLip", (0.045, W + 0.22, 0.035), (0.08, 0, H + 0.105), mat=m_frame, bevel=0.004)
    sill = box("ThresholdSill", (0.20, W + 0.16, 0.032), (0.01, 0, 0.016), mat=m_brass, bevel=0.004)
    for o in (lintel, lintel_lip, sill):
        parent_keep(o, frame)
        objs.append(o)

    # Visible barrel hinges along +Y jamb (x=+0.055, y=+W/2)
    for hz in (0.34, 1.08, 1.82):
        knuckle = cyl(f"Hinge_{hz:.2f}", 0.013, 0.013, 0.11, verts=12, loc=(0.042, W / 2 - 0.005, hz), mat=m_chrome)
        parent_keep(knuckle, frame)
        objs.append(knuckle)

    # Hinged Leaf group pivoted at hinge (0, +W/2, 0)
    hinge = empty_node("Door_Leaf", loc=(0, W / 2, 0))
    objs.append(hinge)

    def add_leaf(o):
        parent_keep(o, hinge)
        objs.append(o)

    # Inner solid leaf (lower + sides + top around recessed frosted glass window)
    add_leaf(box("Leaf_Lower", (0.058, W - 0.02, 1.24), (0, 0, 0.63), mat=m_iron, bevel=0.004))
    add_leaf(box("Leaf_Top", (0.058, W - 0.02, 0.24), (0, 0, H - 0.12), mat=m_iron, bevel=0.004))
    for sy in (-W / 2 + 0.11, W / 2 - 0.11):
        add_leaf(box(f"Leaf_Stile_{sy:.2f}", (0.058, 0.20, 0.72), (0, sy, 1.60), mat=m_iron, bevel=0.004))

    # Recessed wood backing rim on interior face (-X)
    add_leaf(box("Leaf_InnerWood", (0.016, W - 0.10, H - 0.08), (-0.032, 0, H / 2), mat=m_wood, bevel=0.002))

    # Decorative stamped recessed panel molding on lower half (+X face)
    for pz, ph in ((0.35, 0.44), (0.91, 0.42)):
        for dy in (-0.34, 0.34):
            add_leaf(box(f"PanV_{pz}_{dy}", (0.016, 0.032, ph), (0.034, dy, pz), mat=m_frame, bevel=0.004))
        for dz in (-ph / 2, ph / 2):
            add_leaf(box(f"PanH_{pz}_{dz}", (0.016, 0.70, 0.032), (0.034, 0, pz + dz), mat=m_frame, bevel=0.004))
        add_leaf(box(f"PanCenter_{pz}", (0.014, 0.54, ph - 0.14), (0.032, 0, pz), mat=m_iron, bevel=0.006))

    # Frosted patterned obscure glass (壓花玻璃) recessed in upper window opening
    add_leaf(box("FrostedGlassPane", (0.012, 0.65, 0.68), (0.004, 0, 1.59), mat=m_glass, bevel=0.0))
    # Window inner beading frame
    for sy in (-0.33, 0.33):
        add_leaf(box(f"WinBeadV_{sy}", (0.032, 0.028, 0.70), (0.028, sy, 1.59), mat=m_frame, bevel=0.003))
    for sz in (1.25, 1.93):
        add_leaf(box(f"WinBeadH_{sz}", (0.032, 0.68, 0.028), (0.028, 0, sz), mat=m_frame, bevel=0.003))

    # Classic Taiwanese wrought-iron geometric security grille (鐵花)
    for iy in range(-2, 3):
        add_leaf(cyl(f"GrilleBar_{iy}", 0.0075, 0.0075, 0.66, verts=8, loc=(0.044, iy * 0.13, 1.59), mat=m_grille))
    for sz in (1.41, 1.59, 1.77):
        add_leaf(box(f"GrilleCross_{sz}", (0.012, 0.64, 0.012), (0.044, 0, sz), mat=m_grille, bevel=0.001))
    # Central Taiwanese diamond iron motif
    for dy in (-0.13, 0.13):
        diamond = box(f"GrilleDiamond_{dy}", (0.011, 0.11, 0.11), (0.048, dy, 1.59), rot=(math.pi / 4, 0, 0), mat=m_grille, bevel=0.002)
        add_leaf(diamond)

    # Mail slot with brass hinged flap
    add_leaf(box("MailSlotPlate", (0.018, 0.24, 0.068), (0.036, 0, 0.63), mat=m_brass, bevel=0.003))
    add_leaf(box("MailSlotFlap", (0.012, 0.20, 0.042), (0.045, 0, 0.634), rot=(0, -0.06, 0), mat=m_brass, bevel=0.002))

    # Brass peephole (貓眼) mounted cleanly on upper crossbar
    add_leaf(cyl("PeepBezel", 0.018, 0.018, 0.022, verts=16, loc=(0.048, 0, 1.59), rot=(0, math.pi / 2, 0), mat=m_brass))
    add_leaf(cyl("PeepLens", 0.009, 0.009, 0.026, verts=12, loc=(0.050, 0, 1.59), rot=(0, math.pi / 2, 0), mat=m_grille))

    # Lockset escutcheon plate, deadbolt & vintage cylindrical lever/knob (near -Y edge)
    ly = -W / 2 + 0.125
    add_leaf(box("LockPlate", (0.014, 0.068, 0.24), (0.036, ly, 1.02), mat=m_brass, bevel=0.003))
    for sz in (0.915, 1.125):
        add_leaf(cyl(f"LockScrew_{sz}", 0.0045, 0.0045, 0.01, verts=8, loc=(0.044, ly, sz), rot=(0, math.pi / 2, 0), mat=m_chrome))
    # Deadbolt cylinder
    add_leaf(cyl("Deadbolt", 0.022, 0.022, 0.024, verts=16, loc=(0.046, ly, 1.09), rot=(0, math.pi / 2, 0), mat=m_brass))
    # Lever neck + curved brass knob
    add_leaf(cyl("KnobRose", 0.028, 0.024, 0.014, verts=18, loc=(0.044, ly, 0.96), rot=(0, math.pi / 2, 0), mat=m_brass))
    add_leaf(cyl("KnobNeck", 0.012, 0.014, 0.048, verts=12, loc=(0.068, ly, 0.96), rot=(0, math.pi / 2, 0), mat=m_brass))
    add_leaf(cyl("KnobHead", 0.028, 0.024, 0.030, verts=18, loc=(0.095, ly, 0.96), rot=(0, math.pi / 2, 0), mat=m_brass))

    # Top overhead hydraulic door closer arm (閉門器)
    add_leaf(box("CloserBody", (0.045, 0.20, 0.055), (0.048, 0.26, H - 0.08), mat=m_chrome, bevel=0.004))
    add_leaf(tube("CloserArm", [(0.065, 0.17, H - 0.08), (0.11, 0.02, H - 0.01), (0.05, -0.02, H + 0.03)], 0.007, mat=m_frame))

    # Empty plate backing bracket above door lintel for enamel plate
    plate_back = box("PlateBracket", (0.012, 0.31, 0.16), (0.072, 0, H + 0.22), mat=m_frame, bevel=0.002)
    parent_keep(plate_back, frame)
    objs.append(plate_back)

    export_glb(objs, "taiwan_iron_door.glb")


# =============================================================================
# 2. TAIWANESE 12-SLOT STAINLESS/ALUMINUM MAILBOX BANK (公寓信箱組)
#    Faces +X into 1F Lobby. Hinged 'Door_402' & 'Door_404' pivots preserved!
# =============================================================================

def build_taiwan_mailbox_bank():
    clear_scene()
    m_alum = make_solid_mat("MbAluminum", (0.58, 0.61, 0.60, 1.0), rough=0.34, metal=0.86)
    m_frame = make_pbr_tex_mat("MbSteelDark", "rust_iron", metalness=0.45, rough_mult=1.0, normal_str=0.8)
    m_brass = make_solid_mat("MbBrass", (0.64, 0.50, 0.24, 1.0), rough=0.34, metal=0.88)
    m_dark = make_solid_mat("MbInteriorDark", (0.04, 0.04, 0.04, 1.0), rough=0.90, metal=0.1)
    m_rust = make_solid_mat("MbRust404", (0.30, 0.19, 0.14, 1.0), rough=0.78, metal=0.45)

    objs = []
    # Main steel cabinet (0.32 deep along X, 2.50 wide along Y, 1.28 tall along Z, center Z=1.38)
    objs.append(box("Mb_Cabinet", (0.32, 2.52, 1.28), (0.16, 0, 1.38), mat=m_frame, bevel=0.006))
    objs.append(box("Mb_TopHood", (0.40, 2.60, 0.042), (0.20, 0, 2.04), rot=(0, 0.08, 0), mat=m_alum, bevel=0.004))
    objs.append(box("Mb_Ledge", (0.39, 2.58, 0.036), (0.195, 0, 0.74), mat=m_alum, bevel=0.004))
    # Support legs down to floor Z=0
    for ly in (-1.08, 1.08):
        objs.append(box(f"Mb_Leg_{ly}", (0.07, 0.07, 0.74), (0.16, ly, 0.37), mat=m_frame, bevel=0.004))
        objs.append(box(f"Mb_Foot_{ly}", (0.14, 0.14, 0.02), (0.16, ly, 0.01), mat=m_frame, bevel=0.003))

    # 4 cols x 3 rows individual beveled aluminum mail doors (3D recessed slots & cam locks!)
    cols, rows = 4, 3
    cw, ch = 2.40 / cols, 1.18 / rows
    for r in range(rows):
        for c in range(cols):
            # Blender +Y maps to Three.js -Z!
            # Three.js Mailbox 402 is around +Z (+0.02..+0.56 => Blender Y=-0.56..-0.02)
            # Three.js Mailbox 404 is around -Z (-1.16..-0.62 => Blender Y=+0.62..+1.16)
            y_c = -1.20 + (c + 0.5) * cw
            z_c = 0.79 + (r + 0.5) * ch
            is_402 = (r == 0 and c == 1)
            is_404 = (r == 0 and c == 3)
            # Dark interior recess behind hinged doors
            objs.append(box(f"Mb_SlotIn_{r}_{c}", (0.03, cw - 0.05, ch - 0.05), (0.312, y_c, z_c), mat=m_dark, bevel=0.0))

            if is_402 or is_404:
                pivot = empty_node("Door_402" if is_402 else "Door_404", loc=(0.33, y_c - cw * 0.46, z_c))
                objs.append(pivot)
                dmat = m_rust if is_404 else m_alum
                leaf = box(f"Mb_Leaf_{'402' if is_402 else '404'}", (0.018, cw - 0.03, ch - 0.03), (0, y_c, z_c), mat=dmat, bevel=0.003)
                slot = box(f"Mb_Lip_{r}_{c}", (0.026, cw - 0.14, 0.038), (0.014, y_c, z_c + 0.08), mat=m_frame, bevel=0.002)
                lock = cyl(f"Mb_Lock_{r}_{c}", 0.016, 0.016, 0.022, verts=12, loc=(0.014, y_c + cw * 0.30, z_c - 0.08), rot=(0, math.pi / 2, 0), mat=m_brass)
                for p in (leaf, slot, lock):
                    parent_keep(p, pivot)
                    objs.append(p)
            else:
                objs.append(box(f"Mb_Door_{r}_{c}", (0.022, cw - 0.03, ch - 0.03), (0.326, y_c, z_c), mat=m_alum, bevel=0.003))
                objs.append(box(f"Mb_SlotHood_{r}_{c}", (0.026, cw - 0.14, 0.036), (0.340, y_c, z_c + 0.085), rot=(0, -0.25, 0), mat=m_alum, bevel=0.002))
                objs.append(box(f"Mb_Tag_{r}_{c}", (0.012, 0.16, 0.065), (0.340, y_c, z_c - 0.025), mat=m_frame, bevel=0.002))
                objs.append(cyl(f"Mb_Lock_{r}_{c}", 0.015, 0.015, 0.020, verts=12, loc=(0.340, y_c + cw * 0.30, z_c - 0.08), rot=(0, math.pi / 2, 0), mat=m_brass))

    export_glb(objs, "taiwan_mailbox_bank.glb")


# =============================================================================
# 3. TAIPOWER ELECTRIC METER BOX (台電電表箱 + 3D 轉盤式電表)
#    Faces -Y in Blender (+Z in Three.js)
# =============================================================================

def build_taiwan_meter_box():
    clear_scene()
    m_body = make_solid_mat("MeterGray", (0.36, 0.40, 0.38, 1.0), rough=0.46, metal=0.68)
    m_dark = make_solid_mat("MeterDark", (0.09, 0.10, 0.10, 1.0), rough=0.62, metal=0.35)
    m_glass = make_solid_mat("MeterGlass", (0.62, 0.68, 0.66, 1.0), rough=0.14, metal=0.05, alpha=0.42)
    m_disc = make_solid_mat("MeterDisc", (0.72, 0.72, 0.70, 1.0), rough=0.28, metal=0.88)
    m_warn = make_solid_mat("MeterYellow", (0.72, 0.56, 0.16, 1.0), rough=0.52, metal=0.05)
    m_pvc = make_solid_mat("MeterPvc", (0.42, 0.45, 0.44, 1.0), rough=0.56, metal=0.05)
    m_brass = make_solid_mat("MeterBrass", (0.62, 0.48, 0.24, 1.0), rough=0.38, metal=0.85)

    objs = [
        box("Meter_Body", (0.28, 0.16, 0.40), (0, 0, 0), mat=m_body, bevel=0.009),
        box("Meter_DoorRim", (0.295, 0.024, 0.415), (0, -0.075, 0), mat=m_body, bevel=0.005),
        # Recessed inner dial chamber
        box("Meter_Recess", (0.19, 0.04, 0.20), (0, -0.072, 0.055), mat=m_dark, bevel=0.002),
        # Mechanical roller display window
        box("Meter_Register", (0.13, 0.015, 0.042), (0, -0.088, 0.105), mat=make_solid_mat("RegWhite", (0.82, 0.80, 0.73, 1.0), rough=0.6), bevel=0.001),
        # Aluminum spinning kWh disc
        cyl("Meter_Disc", 0.064, 0.064, 0.006, verts=24, loc=(0, -0.086, 0.032), mat=m_disc),
        box("Meter_DiscStripe", (0.02, 0.008, 0.012), (0, -0.148, 0.032), mat=m_dark, bevel=0.0),
        # Glass cover dome
        box("Meter_Glass", (0.18, 0.008, 0.185), (0, -0.094, 0.055), mat=m_glass, bevel=0.0),
        # Bottom yellow warning plate & padlock clasp
        box("Meter_WarnPlate", (0.16, 0.008, 0.052), (0, -0.090, -0.115), mat=m_warn, bevel=0.001),
        box("Meter_LockClasp", (0.028, 0.026, 0.042), (0.148, -0.072, -0.02), mat=m_brass, bevel=0.002),
        # Top & bottom PVC conduit glands + short pipe stubs
        cyl("Meter_ConduitTop", 0.017, 0.017, 0.16, verts=12, loc=(-0.065, 0.01, 0.27), mat=m_pvc),
        cyl("Meter_GlandTop", 0.026, 0.026, 0.028, verts=8, loc=(-0.065, 0.01, 0.205), mat=m_brass),
        cyl("Meter_ConduitBot1", 0.016, 0.016, 0.18, verts=12, loc=(-0.06, 0.01, -0.28), mat=m_pvc),
        cyl("Meter_ConduitBot2", 0.016, 0.016, 0.18, verts=12, loc=(0.06, 0.01, -0.28), mat=m_pvc),
    ]
    for sx in (-0.16, 0.16):
        for sz in (-0.15, 0.15):
            objs.append(box(f"Ear_{sx}_{sz}", (0.045, 0.012, 0.042), (sx, 0.072, sz), mat=m_body, bevel=0.002))
            objs.append(cyl(f"Bolt_{sx}_{sz}", 0.008, 0.008, 0.016, verts=6, loc=(sx, 0.060, sz), rot=(math.pi / 2, 0, 0), mat=m_brass))

    export_glb(objs, "taiwan_meter_box.glb")


# =============================================================================
# 4. DUAL T8 FLUORESCENT CEILING FIXTURE (老式雙管日光燈具)
#    Aligned along Y in Blender (Z in Three.js), mounted flush at Z=0 ceiling down to Z=-0.105
# =============================================================================

def build_taiwan_fluorescent_fixture():
    clear_scene()
    m_enamel = make_solid_mat("FixEnamel", (0.76, 0.75, 0.70, 1.0), rough=0.40, metal=0.25)
    m_dark = make_solid_mat("FixIron", (0.16, 0.17, 0.17, 1.0), rough=0.58, metal=0.65)
    m_socket = make_solid_mat("FixSocketYellowed", (0.72, 0.67, 0.56, 1.0), rough=0.62, metal=0.02)
    m_cap = make_solid_mat("FixFerrule", (0.64, 0.66, 0.65, 1.0), rough=0.32, metal=0.88)
    m_tube = make_solid_mat("FixTubeGlass", (0.90, 0.94, 0.90, 1.0), rough=0.18, metal=0.0, emission=(0.82, 0.93, 0.86, 1.0), emission_str=2.2)

    objs = [
        # Folded sheet-metal mounting channel & angled reflector wings
        box("Fix_Channel", (0.16, 1.28, 0.042), (0, 0, -0.021), mat=m_enamel, bevel=0.004),
        box("Fix_WingL", (0.065, 1.28, 0.008), (-0.105, 0, -0.042), rot=(0, 0.34, 0), mat=m_enamel, bevel=0.001),
        box("Fix_WingR", (0.065, 1.28, 0.008), (0.105, 0, -0.042), rot=(0, -0.34, 0), mat=m_enamel, bevel=0.001),
        # Starter canister peeking from side
        cyl("Fix_Starter", 0.014, 0.014, 0.042, verts=12, loc=(0.088, -0.44, -0.032), rot=(0, math.pi / 2, 0), mat=m_cap),
    ]
    for sy in (-0.635, 0.635):
        objs.append(box(f"Fix_EndCap_{sy}", (0.19, 0.028, 0.086), (0, sy, -0.048), mat=m_dark, bevel=0.003))
        for tx in (-0.048, 0.048):
            objs.append(box(f"Fix_Socket_{sy}_{tx}", (0.034, 0.028, 0.048), (tx, sy * 0.96, -0.068), mat=m_socket, bevel=0.002))

    # Twin glass tubes + aluminum end ferrules
    for idx, tx in enumerate((-0.048, 0.048)):
        t_obj = cyl(f"Tube_{'A' if idx == 0 else 'B'}", 0.018, 0.018, 1.18, verts=16, loc=(tx, 0, -0.082), rot=(math.pi / 2, 0, 0), mat=m_tube)
        objs.append(t_obj)
        for sy in (-0.59, 0.59):
            objs.append(cyl(f"Ferrule_{idx}_{sy}", 0.0195, 0.0195, 0.028, verts=14, loc=(tx, sy, -0.082), rot=(math.pi / 2, 0, 0), mat=m_cap))

    export_glb(objs, "taiwan_fluorescent_fixture.glb")


# =============================================================================
# 5. TAIWANESE OLD IRON WINDOW GRILLE (舊鐵窗 + 鋁窗框 + 壓花玻璃)
#    Width 1.8m (X), Height 1.35m (Z), facing -Y in Blender (+Z in Three.js)
# =============================================================================

def build_taiwan_window_grille(width=1.8, height=1.35):
    clear_scene()
    m_iron = make_pbr_tex_mat("WinIronRust", "rust_iron", metalness=0.45, rough_mult=1.0, normal_str=0.95)
    m_alum = make_solid_mat("WinAlum", (0.56, 0.58, 0.57, 1.0), rough=0.36, metal=0.82)
    m_glass = make_solid_mat("WinFrosted", (0.20, 0.28, 0.30, 1.0), rough=0.22, metal=0.08, alpha=0.58)
    m_sill = make_pbr_tex_mat("WinSillConc", "concrete", metalness=0.0, rough_mult=1.0, normal_str=0.9)

    objs = [
        # Exterior night-sky frosted sliding glass pane + aluminum frame
        box("Win_Glass", (width - 0.14, 0.014, height - 0.14), (0, 0.04, 0), mat=m_glass, bevel=0.0),
        box("Win_SashMid", (0.045, 0.045, height - 0.08), (0, 0.02, 0), mat=m_alum, bevel=0.003),
        box("Win_Sill", (width + 0.16, 0.24, 0.075), (0, -0.04, -height / 2 - 0.02), mat=m_sill, bevel=0.006),
    ]
    # Aluminum perimeter frame
    for sx in (-width / 2, width / 2):
        objs.append(box(f"Win_AlumV_{sx}", (0.06, 0.09, height), (sx, 0.02, 0), mat=m_alum, bevel=0.003))
    for sz in (-height / 2, height / 2):
        objs.append(box(f"Win_AlumH_{sz}", (width + 0.06, 0.09, 0.06), (0, 0.02, sz), mat=m_alum, bevel=0.003))

    # Protruding square-bar Taiwanese security iron grille (舊鐵窗)
    gy = -0.105
    for sz in (-height / 2 + 0.04, 0, height / 2 - 0.04):
        objs.append(box(f"GrilleH_{sz}", (width + 0.04, 0.022, 0.022), (0, gy, sz), mat=m_iron, bevel=0.002))
    for i in range(9):
        bx = -width / 2 + 0.08 + i * ((width - 0.16) / 8)
        objs.append(box(f"GrilleV_{i}", (0.018, 0.018, height - 0.04), (bx, gy, 0), mat=m_iron, bevel=0.002))
        # Side return anchoring bars back into wall
        if i in (0, 8):
            for sz in (-height / 2 + 0.12, 0, height / 2 - 0.12):
                objs.append(box(f"GrilleTie_{i}_{sz}", (0.022, 0.16, 0.022), (bx, -0.025, sz), mat=m_iron, bevel=0.002))

    # Classic geometric diamond motif centered across grille
    for dx in (-0.42, 0.0, 0.42):
        objs.append(box(f"GrilleDia_{dx}", (0.24, 0.018, 0.24), (dx, gy - 0.008, 0), rot=(0, math.pi / 4, 0), mat=m_iron, bevel=0.002))

    export_glb(objs, "taiwan_window_grille.glb")


# =============================================================================
# 6. TAIWANESE RED FIRE HYDRANT CABINET (消防栓箱 + 警鈴)
#    Faces -Y in Blender (+Z in Three.js)
# =============================================================================

def build_taiwan_hydrant_cabinet():
    clear_scene()
    m_red = make_solid_mat("HydrantRed", (0.52, 0.10, 0.08, 1.0), rough=0.38, metal=0.42, coat=0.25)
    m_dark = make_solid_mat("HydrantDark", (0.14, 0.04, 0.04, 1.0), rough=0.72, metal=0.25)
    m_hose = make_solid_mat("HydrantCanvas", (0.70, 0.65, 0.56, 1.0), rough=0.92, metal=0.0)
    m_brass = make_solid_mat("HydrantBrass", (0.66, 0.52, 0.24, 1.0), rough=0.30, metal=0.90)
    m_glass = make_solid_mat("HydrantGlass", (0.72, 0.78, 0.76, 1.0), rough=0.14, metal=0.05, alpha=0.36)

    objs = [
        box("Hyd_Body", (0.62, 0.15, 0.90), (0, 0, 0), mat=m_red, bevel=0.008),
        box("Hyd_Inside", (0.48, 0.06, 0.56), (0, -0.052, -0.08), mat=m_dark, bevel=0.002),
        # Coiled canvas fire hose reel inside cabinet
        cyl("Hyd_HoseReel", 0.16, 0.16, 0.06, verts=20, loc=(0, -0.055, -0.10), rot=(math.pi / 2, 0, 0), mat=m_hose),
        cyl("Hyd_Valve", 0.045, 0.045, 0.05, verts=12, loc=(-0.14, -0.055, 0.08), rot=(math.pi / 2, 0, 0), mat=m_brass),
        # Glass viewing window + outer beveled red frame
        box("Hyd_Glass", (0.48, 0.008, 0.54), (0, -0.082, -0.08), mat=m_glass, bevel=0.0),
        box("Hyd_Handle", (0.025, 0.032, 0.10), (0.265, -0.088, -0.06), mat=m_brass, bevel=0.003),
        # Upper round red fire alarm bell & push button
        cyl("Hyd_Bell", 0.072, 0.064, 0.042, verts=18, loc=(0.14, -0.095, 0.30), rot=(math.pi / 2, 0, 0), mat=m_red),
        box("Hyd_CallBox", (0.14, 0.028, 0.14), (-0.14, -0.086, 0.30), mat=m_red, bevel=0.003),
        cyl("Hyd_CallBtn", 0.032, 0.032, 0.018, verts=14, loc=(-0.14, -0.102, 0.30), rot=(math.pi / 2, 0, 0), mat=make_solid_mat("BtnWhite", (0.85, 0.82, 0.76, 1.0), rough=0.45)),
    ]
    export_glb(objs, "taiwan_hydrant_cabinet.glb")


# =============================================================================
# 7. RETRO TAIWANESE BAKELITE WALL SWITCH & 2-PRONG OUTLET (老式開關插座)
#    Faces -Y in Blender (+Z in Three.js)
# =============================================================================

def build_taiwan_wall_switch():
    clear_scene()
    m_bak = make_solid_mat("SwitchIvory", (0.76, 0.72, 0.60, 1.0), rough=0.48, metal=0.02)
    m_slot = make_solid_mat("SwitchDark", (0.08, 0.08, 0.07, 1.0), rough=0.82, metal=0.1)
    m_screw = make_solid_mat("SwitchBrass", (0.58, 0.48, 0.32, 1.0), rough=0.38, metal=0.85)
    m_pvc = make_solid_mat("SwitchPvc", (0.46, 0.48, 0.46, 1.0), rough=0.58, metal=0.05)

    objs = [
        box("Sw_Plate", (0.085, 0.016, 0.132), (0, -0.008, 0), mat=m_bak, bevel=0.004),
        # Dual rocker switches
        box("Sw_Rocker1", (0.038, 0.014, 0.022), (0, -0.018, 0.028), rot=(0.12, 0, 0), mat=m_bak, bevel=0.002),
        box("Sw_Rocker2", (0.038, 0.014, 0.022), (0, -0.018, -0.002), rot=(-0.10, 0, 0), mat=m_bak, bevel=0.002),
        # Taiwan Type-A 2-prong outlet below switches
        box("Sw_SlotL", (0.004, 0.010, 0.016), (-0.011, -0.015, -0.036), mat=m_slot, bevel=0.0),
        box("Sw_SlotR", (0.004, 0.010, 0.016), (0.011, -0.015, -0.036), mat=m_slot, bevel=0.0),
        # Tiny top/bottom screws
        cyl("Sw_ScrewT", 0.0035, 0.0035, 0.006, verts=8, loc=(0, -0.016, 0.053), rot=(math.pi / 2, 0, 0), mat=m_screw),
        cyl("Sw_ScrewB", 0.0035, 0.0035, 0.006, verts=8, loc=(0, -0.016, -0.054), rot=(math.pi / 2, 0, 0), mat=m_screw),
        # Exposed PVC surface conduit stub rising from top edge
        cyl("Sw_Conduit", 0.009, 0.009, 0.65, verts=10, loc=(0, -0.008, 0.39), mat=m_pvc),
        box("Sw_Clamp", (0.036, 0.020, 0.018), (0, -0.010, 0.42), mat=m_screw, bevel=0.002),
    ]
    export_glb(objs, "taiwan_wall_switch.glb")


# =============================================================================
# 8. TAIWANESE CORRIDOR LOUVERED TEAK SHOE CABINET (老式百葉木鞋櫃)
#    Faces -Y in Blender (+Z in Three.js)
# =============================================================================

def build_taiwan_shoe_cabinet():
    clear_scene()
    m_wood = make_pbr_tex_mat("ShoeWoodDark", "wood_dark", metalness=0.0, rough_mult=1.0, normal_str=0.85)
    m_top = make_pbr_tex_mat("ShoeWoodTop", "wood_floor", metalness=0.0, rough_mult=1.05, normal_str=0.8)
    m_brass = make_solid_mat("ShoeBrass", (0.64, 0.50, 0.24, 1.0), rough=0.34, metal=0.88)

    W, D, H = 0.78, 0.28, 0.72
    objs = [
        box("Sh_Body", (W, D, H - 0.08), (0, 0, 0.06 + (H - 0.08) / 2), mat=m_wood, bevel=0.005),
        box("Sh_Top", (W + 0.04, D + 0.03, 0.028), (0, -0.01, H - 0.014), mat=m_top, bevel=0.005),
    ]
    for fx in (-W / 2 + 0.05, W / 2 - 0.05):
        for fy in (-D / 2 + 0.04, D / 2 - 0.04):
            objs.append(box(f"Sh_Foot_{fx}_{fy}", (0.045, 0.045, 0.06), (fx, fy, 0.03), mat=m_wood, bevel=0.002))

    # Double louvered doors on -Y face
    for side in (-1, 1):
        cx = side * 0.185
        objs.append(box(f"Sh_DoorFrame_{side}", (0.35, 0.022, 0.56), (cx, -D / 2 - 0.008, 0.37), mat=m_wood, bevel=0.003))
        for i in range(9):
            lz = 0.16 + i * 0.052
            objs.append(box(f"Sh_Slat_{side}_{i}", (0.28, 0.014, 0.026), (cx, -D / 2 - 0.020, lz), rot=(-0.45, 0, 0), mat=m_top, bevel=0.001))
        objs.append(cyl(f"Sh_Knob_{side}", 0.012, 0.010, 0.024, verts=12, loc=(side * 0.042, -D / 2 - 0.030, 0.42), rot=(math.pi / 2, 0, 0), mat=m_brass))

    export_glb(objs, "taiwan_shoe_cabinet.glb")


if __name__ == "__main__":
    print("=== Building 8 Taiwanese Apartment Environment GLBs in Blender 4.2 ===")
    build_taiwan_iron_door()
    build_taiwan_mailbox_bank()
    build_taiwan_meter_box()
    build_taiwan_fluorescent_fixture()
    build_taiwan_window_grille()
    build_taiwan_hydrant_cabinet()
    build_taiwan_wall_switch()
    build_taiwan_shoe_cabinet()
    print("=== ALL 8 ENVIRONMENT GLBs EXPORTED ===")
