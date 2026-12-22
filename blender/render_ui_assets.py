import math
import os
import bpy
from mathutils import Vector, Euler

OUT_DIR = "/app/applet/public/ui"
BLEND_OUT = "/app/applet/blender/resident404_ui_assets.blend"
os.makedirs(OUT_DIR, exist_ok=True)


def reset_cycles(res_x=640, res_y=400, samples=28, transparent=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = False
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.film_transparent = transparent
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.25

    world = bpy.data.worlds.new("UIWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.015, 0.022, 0.020, 1.0)
    bg.inputs["Strength"].default_value = 0.6 if transparent else 0.35
    return scene


def make_mat(name, color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_noisy_metal(name, base_a, base_b, roughness=0.36, metallic=0.82, scale=14.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.65
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.32
    ramp.color_ramp.elements[0].color = (*base_a, 1.0)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (*base_b, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.008
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def add_area_light(name, loc, rot_deg, energy, color=(1, 1, 1), size=2.0):
    data = bpy.data.lights.new(name=name, type="AREA")
    data.energy = energy
    data.color = color
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    return obj


def add_camera(loc, target, lens=52):
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = lens
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = loc
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    return cam


def add_bevel(obj, width=0.015, segments=3):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in obj.data.polygons:
        p.use_smooth = True


def render_doorplate_404():
    scene = reset_cycles(768, 384, samples=30, transparent=True)

    enamel = make_noisy_metal(
        "Enamel404", (0.06, 0.14, 0.10), (0.14, 0.24, 0.18), roughness=0.34, metallic=0.22, scale=9.0
    )
    rust_rim = make_noisy_metal(
        "RustRim", (0.19, 0.08, 0.05), (0.36, 0.14, 0.08), roughness=0.68, metallic=0.58, scale=18.0
    )
    cream = make_noisy_metal(
        "EnamelCream", (0.82, 0.78, 0.68), (0.94, 0.90, 0.80), roughness=0.30, metallic=0.12, scale=12.0
    )
    brass = make_noisy_metal(
        "AgedBrass", (0.52, 0.39, 0.18), (0.76, 0.60, 0.30), roughness=0.32, metallic=0.92, scale=20.0
    )

    # Outer beveled steel plate
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
    plate = bpy.context.active_object
    plate.scale = (2.68, 1.24, 0.09)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(plate, 0.032, 3)
    plate.data.materials.append(rust_rim)

    # Inner recessed dark green enamel plate
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.028))
    inner = bpy.context.active_object
    inner.scale = (2.46, 1.04, 0.065)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(inner, 0.022, 3)
    inner.data.materials.append(enamel)

    # Subtle inner raised border frame (4 slim rails)
    for sy in (-0.43, 0.43):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, sy, 0.066))
        rail = bpy.context.active_object
        rail.scale = (2.22, 0.032, 0.025)
        bpy.ops.object.transform_apply(scale=True)
        add_bevel(rail, 0.008, 2)
        rail.data.materials.append(cream)
    for sx in (-1.10, 1.10):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sx, 0, 0.066))
        rail = bpy.context.active_object
        rail.scale = (0.032, 0.89, 0.025)
        bpy.ops.object.transform_apply(scale=True)
        add_bevel(rail, 0.008, 2)
        rail.data.materials.append(cream)

    # 3D extruded "404" numerals
    bpy.ops.object.text_add(location=(0, -0.02, 0.062))
    txt = bpy.context.active_object
    txt.data.body = "404"
    txt.data.align_x = "CENTER"
    txt.data.align_y = "CENTER"
    txt.data.size = 0.72
    txt.data.space_character = 1.14
    txt.data.extrude = 0.032
    txt.data.bevel_depth = 0.012
    txt.data.bevel_resolution = 2
    txt.data.materials.append(cream)

    # Four weathered corner brass slotted screws
    for sx in (-1.02, 1.02):
        for sy in (-0.36, 0.36):
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.052, depth=0.04, location=(sx, sy, 0.065))
            sc = bpy.context.active_object
            add_bevel(sc, 0.01, 2)
            sc.data.materials.append(brass)
            bpy.ops.mesh.primitive_cube_add(size=1, location=(sx, sy, 0.088), rotation=(0, 0, 0.5))
            slot = bpy.context.active_object
            slot.scale = (0.075, 0.014, 0.012)
            bpy.ops.object.transform_apply(scale=True)
            slot.data.materials.append(rust_rim)

    add_area_light("Key", (2.4, 2.2, 3.0), (42, 0, 32), 185, (1.0, 0.89, 0.74), 2.4)
    add_area_light("FillGreen", (-2.6, 0.6, 2.2), (65, 0, -45), 95, (0.55, 0.86, 0.74), 2.8)
    add_area_light("RimRed", (-0.8, -1.8, 1.4), (118, 0, -18), 65, (0.95, 0.36, 0.28), 2.0)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 50
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, -0.22, 4.15)
    cam.rotation_euler = (math.radians(3.2), 0.0, 0.0)
    scene.camera = cam
    scene.render.filepath = os.path.join(OUT_DIR, "doorplate_404_hero.png")
    bpy.ops.render.render(write_still=True)
    print("[Blender UI] Rendered doorplate_404_hero.png")


def render_brass_key_icon():
    scene = reset_cycles(384, 384, samples=28, transparent=True)
    brass = make_noisy_metal(
        "KeyBrass", (0.56, 0.40, 0.16), (0.86, 0.68, 0.32), roughness=0.26, metallic=0.95, scale=22.0
    )

    # Ornate bow ring
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.34, minor_radius=0.075, major_segments=32, minor_segments=14,
        location=(-0.55, 0.0, 0.0)
    )
    bow = bpy.context.active_object
    bow.data.materials.append(brass)
    for p in bow.data.polygons:
        p.use_smooth = True

    # Collar ridge
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=20, radius=0.11, depth=0.12, location=(-0.18, 0, 0), rotation=(0, math.radians(90), 0)
    )
    col = bpy.context.active_object
    add_bevel(col, 0.015, 2)
    col.data.materials.append(brass)

    # Key shaft
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=20, radius=0.062, depth=1.18, location=(0.38, 0, 0), rotation=(0, math.radians(90), 0)
    )
    shaft = bpy.context.active_object
    shaft.data.materials.append(brass)
    for p in shaft.data.polygons:
        p.use_smooth = True

    # Notched vintage teeth
    for tx, th in ((0.64, 0.24), (0.79, 0.16), (0.91, 0.28)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(tx, -th / 2 - 0.02, 0))
        tooth = bpy.context.active_object
        tooth.scale = (0.09, th, 0.075)
        bpy.ops.object.transform_apply(scale=True)
        add_bevel(tooth, 0.012, 2)
        tooth.data.materials.append(brass)

    # Join all key parts into one cohesive object before rotating diagonally
    bpy.ops.object.select_all(action="DESELECT")
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    key = bpy.context.active_object
    key.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    key.location = (0, 0, 0)
    key.rotation_euler = (0, 0, math.radians(32))

    add_area_light("Key", (1.6, 2.0, 2.5), (38, 0, 32), 155, (1.0, 0.9, 0.72), 2.2)
    add_area_light("CoolRim", (-1.8, -1.2, 2.0), (112, 0, -40), 80, (0.62, 0.82, 0.86), 2.4)
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 52
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, 0.0, 3.15)
    cam.rotation_euler = (0.0, 0.0, 0.0)
    scene.camera = cam
    scene.render.filepath = os.path.join(OUT_DIR, "brass_key_icon.png")
    bpy.ops.render.render(write_still=True)
    print("[Blender UI] Rendered brass_key_icon.png")


def render_rotary_phone_card():
    scene = reset_cycles(640, 400, samples=32, transparent=False)

    # Dark moody wood surface + back wall
    table_mat = make_noisy_metal("DarkTable", (0.045, 0.032, 0.022), (0.09, 0.062, 0.042), roughness=0.72, metallic=0.05, scale=8.0)
    bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.data.materials.append(table_mat)

    # Append our rebuilt sculpted rotary_phone_404.glb from Blender assets!
    bpy.ops.import_scene.gltf(filepath="/app/applet/public/models/rotary_phone_404.glb")
    imported = list(bpy.context.selected_objects)
    root_empty = bpy.data.objects.new("PhoneRoot", None)
    bpy.context.collection.objects.link(root_empty)
    for obj in imported:
        if obj.parent is None:
            obj.parent = root_empty
    root_empty.scale = (2.1, 2.1, 2.1)
    add_area_light("SpotWarm", (0.78, -1.12, 1.18), (48, 0, 34), 95, (1.0, 0.80, 0.62), 1.05)
    add_area_light("RimGreen", (-1.2, 0.9, 0.88), (56, 0, -135), 54, (0.48, 0.92, 0.76), 1.35)
    add_camera((0.54, -1.08, 0.80), (-0.03, 0.0, 0.21), lens=48)
    scene.render.filepath = os.path.join(OUT_DIR, "rotary_phone_card.png")
    bpy.ops.render.render(write_still=True)
    print("[Blender UI] Rendered rotary_phone_card.png")


def render_seal_crest():
    scene = reset_cycles(320, 320, samples=26, transparent=True)
    wax_red = make_noisy_metal(
        "SealVermilion", (0.42, 0.06, 0.05), (0.64, 0.11, 0.08), roughness=0.52, metallic=0.05, scale=18.0
    )
    gold = make_noisy_metal(
        "SealGold", (0.62, 0.46, 0.22), (0.86, 0.70, 0.36), roughness=0.32, metallic=0.9, scale=16.0
    )

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.92, depth=0.14, location=(0, 0, 0))
    disc = bpy.context.active_object
    add_bevel(disc, 0.04, 3)
    disc.data.materials.append(wax_red)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.76, minor_radius=0.06, major_segments=48, minor_segments=16,
        location=(0, 0, 0.065)
    )
    rim = bpy.context.active_object
    rim.data.materials.append(gold)
    for p in rim.data.polygons:
        p.use_smooth = True

    bpy.ops.object.text_add(location=(0, 0.02, 0.068))
    t = bpy.context.active_object
    t.data.body = "404"
    t.data.align_x = "CENTER"
    t.data.align_y = "CENTER"
    t.data.size = 0.56
    t.data.extrude = 0.04
    t.data.bevel_depth = 0.014
    t.data.materials.append(gold)

    add_area_light("Key", (1.2, 1.5, 2.2), (34, 0, 28), 115, (1.0, 0.9, 0.75), 2.0)
    add_area_light("Fill", (-1.5, -1.0, 1.8), (112, 0, -40), 52, (0.95, 0.55, 0.46), 1.8)
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 50
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, 0.0, 3.15)
    cam.rotation_euler = (0.0, 0.0, 0.0)
    scene.camera = cam
    scene.render.filepath = os.path.join(OUT_DIR, "seal_crest_404.png")
    bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print("[Blender UI] Rendered seal_crest_404.png & saved resident404_ui_assets.blend")


def main():
    render_doorplate_404()
    render_brass_key_icon()
    render_rotary_phone_card()
    render_seal_crest()


if __name__ == "__main__":
    main()
