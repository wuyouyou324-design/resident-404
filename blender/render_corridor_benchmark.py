"""
Resident 404 — 4F Taiwanese Apartment Corridor Benchmark Scene (Blender 4.2)
Assembles the real 4F corridor geometry with our v2 1024x1024 PBR maps and
newly exported Taiwanese GLBs, then renders a Cycles CPU verification shot.
"""

import math
import os
import bpy

TEX_DIR = "/app/applet/public/textures/pbr"
MOD_DIR = "/app/applet/public/models"
OUT_PNG = "/app/applet/blender/_corridor_benchmark.png"
BLEND_OUT = "/app/applet/blender/corridor_benchmark.blend"

bpy.ops.wm.read_factory_settings(use_empty=True)


def load_img(path, is_srgb):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = "sRGB" if is_srgb else "Non-Color"
    return img


def make_pbr_mat(name, prefix, metal=0.0, normal_str=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metal
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    alb = nt.nodes.new("ShaderNodeTexImage")
    alb.image = load_img(os.path.join(TEX_DIR, f"{prefix}_albedo.png"), True)
    ao = nt.nodes.new("ShaderNodeTexImage")
    ao.image = load_img(os.path.join(TEX_DIR, f"{prefix}_ao.png"), False)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.72
    nt.links.new(alb.outputs["Color"], mix.inputs[6])
    nt.links.new(ao.outputs["Color"], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    rgh = nt.nodes.new("ShaderNodeTexImage")
    rgh.image = load_img(os.path.join(TEX_DIR, f"{prefix}_rough.png"), False)
    nt.links.new(rgh.outputs["Color"], bsdf.inputs["Roughness"])

    nrm = nt.nodes.new("ShaderNodeTexImage")
    nrm.image = load_img(os.path.join(TEX_DIR, f"{prefix}_normal.png"), False)
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = normal_str
    nt.links.new(nrm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_uv_box(name, size, loc, mat, tile_m=1.6):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    uv = o.data.uv_layers.active.data
    for p in o.data.polygons:
        n = p.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in p.loop_indices:
            v = o.data.vertices[o.data.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv[li].uv = (v.x / tile_m, v.y / tile_m)
            elif ax >= ay:
                uv[li].uv = (v.y / tile_m, v.z / tile_m)
            else:
                uv[li].uv = (v.x / tile_m, v.z / tile_m)
    o.data.materials.append(mat)
    return o


def import_glb(filename, loc=(0, 0, 0), rot_z=0.0):
    bpy.ops.import_scene.gltf(filepath=os.path.join(MOD_DIR, filename))
    root = bpy.data.objects.new(filename + "_Root", None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    for o in bpy.context.selected_objects:
        if o.parent is None:
            o.parent = root
    return root


m_plaster = make_pbr_mat("Plaster", "plaster", normal_str=0.85)
m_tile = make_pbr_mat("GreenTile", "green_tile", normal_str=0.95)
m_terr = make_pbr_mat("Terrazzo", "terrazzo", normal_str=0.65)
m_conc = make_pbr_mat("Concrete", "concrete", normal_str=0.75)
m_rail = bpy.data.materials.new("DarkRail")
m_rail.use_nodes = True
m_rail.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.08, 0.10, 0.09, 1.0)
m_rail.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.55

# Corridor dimensions: X in [-1.3, 1.3] (2.6m wide), Y in [0, 12], Z in [0, 2.95]
make_uv_box("Floor_Terrazzo", (2.8, 12.6, 0.15), (0, 6.0, -0.075), m_terr, tile_m=1.55)
make_uv_box("Ceiling_Concrete", (2.8, 12.6, 0.18), (0, 6.0, 3.04), m_conc, tile_m=1.9)
make_uv_box("EndWall_Plaster", (2.8, 0.2, 3.05), (0, 12.1, 1.525), m_plaster, tile_m=2.1)

for side in (-1, 1):
    wx = side * 1.4
    make_uv_box(f"Dado_{side}", (0.2, 12.4, 1.30), (wx, 6.0, 0.65), m_tile, tile_m=1.0)
    make_uv_box(f"Upper_{side}", (0.2, 12.4, 1.65), (wx, 6.0, 2.125), m_plaster, tile_m=2.1)
    make_uv_box(f"CapRail_{side}", (0.24, 12.4, 0.045), (wx, 6.0, 1.30), m_rail)
    make_uv_box(f"Baseboard_{side}", (0.23, 12.4, 0.095), (wx, 6.0, 0.0475), m_conc, tile_m=1.5)

for by in (2.2, 5.5, 8.8):
    make_uv_box(f"Beam_{by}", (2.65, 0.24, 0.18), (0, by, 2.86), m_conc, tile_m=1.8)

# Place newly built Blender 4.2 Taiwanese corridor GLBs!
# Note: glTF import converts back to Blender Z-up where our door faces +X
import_glb("taiwan_iron_door.glb", loc=(-1.28, 3.2, 0), rot_z=0.0)
import_glb("taiwan_iron_door.glb", loc=(-1.28, 7.2, 0), rot_z=0.0)
import_glb("taiwan_iron_door.glb", loc=(-1.28, 10.6, 0), rot_z=0.0)
import_glb("taiwan_shoe_cabinet.glb", loc=(-1.12, 1.9, 0), rot_z=math.pi / 2)
import_glb("taiwan_wall_switch.glb", loc=(-1.28, 4.1, 1.28), rot_z=math.pi / 2)
import_glb("taiwan_hydrant_cabinet.glb", loc=(1.22, 6.2, 1.05), rot_z=-math.pi / 2)
for i in range(3):
    import_glb("taiwan_meter_box.glb", loc=(1.22, 3.6 + i * 0.44, 1.68), rot_z=-math.pi / 2)

for fy in (2.6, 6.8, 10.2):
    import_glb("taiwan_fluorescent_fixture.glb", loc=(0.0, fy, 2.94), rot_z=0.0)
    ldata = bpy.data.lights.new(f"FluoroLight_{fy}", type="AREA")
    ldata.shape = "RECTANGLE"
    ldata.size = 0.18
    ldata.size_y = 1.22
    ldata.energy = 75.0
    ldata.color = (0.86, 0.96, 0.89)
    lobj = bpy.data.objects.new(f"FluoroLight_{fy}", ldata)
    lobj.location = (0.0, fy, 2.82)
    bpy.context.collection.objects.link(lobj)

# Warm subtle accent by 402 doorway
warm = bpy.data.lights.new("WarmDoor402", type="POINT")
warm.energy = 28.0
warm.color = (1.0, 0.80, 0.52)
wobj = bpy.data.objects.new("WarmDoor402", warm)
wobj.location = (-0.65, 7.2, 2.25)
bpy.context.collection.objects.link(wobj)

# Overhead conduits along ceiling corners
m_pvc = bpy.data.materials.new("PVC")
m_pvc.use_nodes = True
m_pvc.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.44, 0.46, 0.45, 1.0)
m_pvc.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.58
for px, pz, pr in ((1.12, 2.74, 0.025), (1.03, 2.69, 0.017), (-1.14, 2.72, 0.021)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=pr, depth=12.4, location=(px, 6.0, pz), rotation=(math.pi / 2, 0, 0))
    bpy.context.active_object.data.materials.append(m_pvc)

# Camera looking straight down the 4F Taiwanese corridor
cam_data = bpy.data.cameras.new("BenchCam")
cam_data.lens = 24.0
cam_obj = bpy.data.objects.new("BenchCam", cam_data)
cam_obj.location = (0.28, 0.55, 1.58)
cam_obj.rotation_euler = (math.radians(88.5), 0.0, math.radians(4.0))
bpy.context.collection.objects.link(cam_obj)
bpy.context.scene.camera = cam_obj

scene = bpy.context.scene
scene.world = bpy.data.worlds.new("NightWorld")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.04, 0.05, 0.055, 1.0)
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.5

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 40
scene.cycles.use_denoising = False
scene.render.resolution_x = 960
scene.render.resolution_y = 540
scene.render.filepath = OUT_PNG
scene.view_settings.view_transform = "AgX"

bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
bpy.ops.render.render(write_still=True)
print(f"Saved {BLEND_OUT} and rendered {OUT_PNG}")
