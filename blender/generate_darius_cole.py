"""
generate_darius_cole.py

Builds Darius Cole (original adult male, 1.85 m, athletic build, short black
hair, short beard, medium-brown skin, plain white T-shirt, black athletic
trousers, white sneakers, no logos), rigs him with a 17-bone humanoid
armature, skins him with automatic weights, authors the ten animation clips
and exports models/character.glb with every clip embedded.

Run from the project root (Blender 4.2 or newer):
    blender --background --python blender/generate_darius_cole.py

Notes
- The body is one metaball-based surface, decimated for mobile. It is
  anatomically proportioned but stylised. For a photographic face, sculpt the
  exported mesh in Blender and re-run the rig/animation steps on it; bone
  names are kept stable for that reason.
- Materials are flat colours. No texture files are embedded, which keeps the
  GLB small and fast to load on entry-level phones.
- Rotations are authored as "positive = swing/bend backward". The script
  checks each bone's local axis and corrects the sign automatically.
"""

import bpy
import math
import os
from mathutils import Quaternion, Vector

FPS = 30
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_PATH = os.path.normpath(os.path.join(HERE, "..", "models", "character.glb"))

SKIN, SHIRT, TROUSERS, SHOES, HAIR = range(5)
MATERIAL_SPECS = [
    ("Skin_MediumBrown", (0.42, 0.26, 0.17), 0.55),
    ("Shirt_WhiteCotton", (0.90, 0.90, 0.88), 0.85),
    ("Trousers_BlackAthletic", (0.035, 0.035, 0.04), 0.70),
    ("Sneakers_White", (0.86, 0.86, 0.84), 0.45),
    ("Hair_Black", (0.02, 0.018, 0.018), 0.60),
]

# Metaball body. Centre balls: (x, y, z, radius)
CENTRE_BALLS = [
    (0.00, 0.00, 1.30, 0.150),   # chest
    (0.00, 0.00, 1.04, 0.140),   # abdomen
    (0.00, 0.00, 1.48, 0.100),   # upper chest
    (0.00, 0.00, 1.50, 0.070),   # neck
    (0.00, 0.00, 1.64, 0.125),   # head
    (0.00, 0.01, 1.72, 0.110),   # hair mass
    (0.00, -0.08, 1.56, 0.060),  # beard
]
# Side balls, mirrored to the other side of the body (x > 0 given here)
SIDE_BALLS = [
    (0.09, 0.00, 1.22, 0.120),
    (0.10, 0.00, 0.98, 0.110),
    (0.12, 0.00, 1.44, 0.070),
    (0.19, 0.00, 1.41, 0.070),
    (0.23, 0.00, 1.28, 0.062),
    (0.27, 0.00, 1.16, 0.050),
    (0.29, 0.00, 1.03, 0.050),
    (0.31, 0.00, 0.91, 0.040),
    (0.315, 0.00, 0.83, 0.050),
    (0.32, -0.02, 0.78, 0.045),
    (0.10, 0.00, 0.94, 0.100),
    (0.11, 0.00, 0.74, 0.085),
    (0.11, 0.00, 0.52, 0.060),
    (0.11, 0.012, 0.34, 0.066),
    (0.11, 0.00, 0.12, 0.045),
    (0.11, -0.08, 0.07, 0.050),
    (0.11, -0.16, 0.05, 0.040),
]

# name, head, tail, parent, roll target (keeps local X as the flexion axis)
BONES = [
    ("Hips",  (0.0, 0.0, 0.94), (0.0, 0.0, 1.08), None,    (0, 1, 0)),
    ("Spine", (0.0, 0.0, 1.08), (0.0, 0.0, 1.28), "Hips",  (0, 1, 0)),
    ("Chest", (0.0, 0.0, 1.28), (0.0, 0.0, 1.46), "Spine", (0, 1, 0)),
    ("Neck",  (0.0, 0.0, 1.46), (0.0, 0.0, 1.56), "Chest", (0, 1, 0)),
    ("Head",  (0.0, 0.0, 1.56), (0.0, 0.0, 1.80), "Neck",  (0, 1, 0)),
]
for _side, _s in (("L", 1.0), ("R", -1.0)):
    BONES += [
        (f"UpperArm.{_side}", (0.19 * _s, 0.0, 1.41), (0.27 * _s, 0.0, 1.15), "Chest", (0, 1, 0)),
        (f"ForeArm.{_side}", (0.27 * _s, 0.0, 1.15), (0.31 * _s, 0.0, 0.90), f"UpperArm.{_side}", (0, 1, 0)),
        (f"Hand.{_side}", (0.31 * _s, 0.0, 0.90), (0.32 * _s, 0.0, 0.79), f"ForeArm.{_side}", (0, 1, 0)),
        (f"UpperLeg.{_side}", (0.10 * _s, 0.0, 0.94), (0.11 * _s, 0.0, 0.52), "Hips", (0, 1, 0)),
        (f"LowerLeg.{_side}", (0.11 * _s, 0.0, 0.52), (0.11 * _s, 0.0, 0.12), f"UpperLeg.{_side}", (0, 1, 0)),
        (f"Foot.{_side}", (0.11 * _s, 0.0, 0.12), (0.11 * _s, -0.16, 0.05), f"LowerLeg.{_side}", (0, 0, 1)),
    ]
BONE_NAMES = [b[0] for b in BONES]

# ---------------------------------------------------------------- poses ----
# Values are X-rotations in radians. Positive = backward swing or bend.
# "dz" is the Hips vertical offset in metres.
REST = {}
CROUCH = {"UpperLeg.L": -0.35, "UpperLeg.R": -0.35, "LowerLeg.L": 0.9, "LowerLeg.R": 0.9,
          "Spine": -0.25, "UpperArm.L": 0.7, "UpperArm.R": 0.7, "ForeArm.L": -0.2, "ForeArm.R": -0.2,
          "dz": -0.18}
AIR = {"UpperLeg.L": -1.0, "UpperLeg.R": -0.7, "LowerLeg.L": 1.2, "LowerLeg.R": 1.2,
       "Spine": -0.1, "UpperArm.L": -2.3, "UpperArm.R": -2.3, "ForeArm.L": -0.3, "ForeArm.R": -0.3,
       "dz": 0.06}
SIT = {"UpperLeg.L": -1.5, "UpperLeg.R": -1.5, "LowerLeg.L": 1.5, "LowerLeg.R": 1.5,
       "UpperArm.L": -0.75, "UpperArm.R": -0.75, "ForeArm.L": -0.9, "ForeArm.R": -0.9,
       "Spine": -0.05, "dz": -0.42}
STAND_MID_A = {"UpperLeg.L": -0.9, "UpperLeg.R": -0.9, "LowerLeg.L": 1.0, "LowerLeg.R": 1.0,
               "Spine": -0.35, "UpperArm.L": -1.0, "UpperArm.R": -1.0, "ForeArm.L": -0.8,
               "ForeArm.R": -0.8, "dz": -0.2}
STAND_MID_B = {"UpperLeg.L": -0.2, "UpperLeg.R": -0.2, "LowerLeg.L": 0.25, "LowerLeg.R": 0.25,
               "Spine": -0.15, "UpperArm.L": -0.4, "UpperArm.R": -0.4, "ForeArm.L": -0.5,
               "ForeArm.R": -0.5, "dz": -0.02}
GUARD = {"UpperArm.L": -0.9, "UpperArm.R": -0.9, "ForeArm.L": -1.6, "ForeArm.R": -1.6, "Spine": -0.05}
WIND = {"UpperArm.L": -0.9, "ForeArm.L": -1.6, "UpperArm.R": 0.5, "ForeArm.R": -1.2, "Spine": 0.15}
STRIKE = {"UpperArm.L": -0.9, "ForeArm.L": -1.6, "UpperArm.R": -1.45, "ForeArm.R": -0.1,
          "Spine": -0.14, "UpperLeg.L": 0.15, "UpperLeg.R": -0.15}
LIE_PART = {"Hips": 0.85, "dz": -0.3, "UpperArm.L": -0.5, "UpperArm.R": -0.5}
LIE_FULL = {"Hips": math.pi / 2, "dz": -0.83, "UpperArm.L": 0.1, "UpperArm.R": 0.1,
            "ForeArm.L": -0.1, "ForeArm.R": -0.1}
GETUP_A = {"Hips": 0.9, "dz": -0.5, "UpperLeg.L": -0.7, "UpperLeg.R": -0.7, "LowerLeg.L": 0.9,
           "LowerLeg.R": 0.9, "UpperArm.L": -0.9, "UpperArm.R": -0.9, "ForeArm.L": -0.9, "ForeArm.R": -0.9}
GETUP_B = {"Hips": 0.15, **{k: v for k, v in SIT.items()}}
GETUP_C = {"dz": -0.12, "UpperLeg.L": -0.6, "UpperLeg.R": -0.6, "LowerLeg.L": 0.8,
           "LowerLeg.R": 0.8, "Spine": -0.2}


def _wave(t):
    return math.sin(2 * math.pi * t)


def idle_pose(t):
    b = _wave(t)
    return {"Chest": 0.02 * b, "Spine": 0.01 * b, "UpperArm.L": 0.06, "UpperArm.R": 0.06,
            "ForeArm.L": -0.25, "ForeArm.R": -0.25, "dz": 0.004 * b}


def walk_pose(t):
    s = _wave(t)
    return {"UpperLeg.L": 0.38 * s, "UpperLeg.R": -0.38 * s,
            "LowerLeg.L": 0.55 * max(0.0, -s), "LowerLeg.R": 0.55 * max(0.0, s),
            "UpperArm.L": -0.32 * s, "UpperArm.R": 0.32 * s,
            "ForeArm.L": -0.35, "ForeArm.R": -0.35,
            "Spine": -0.03, "dz": 0.012 * math.cos(4 * math.pi * t)}


def run_pose(t):
    s = _wave(t)
    return {"UpperLeg.L": 0.75 * s, "UpperLeg.R": -0.75 * s,
            "LowerLeg.L": 0.25 + 1.0 * max(0.0, s), "LowerLeg.R": 0.25 + 1.0 * max(0.0, -s),
            "UpperArm.L": -0.75 * s, "UpperArm.R": 0.75 * s,
            "ForeArm.L": -1.45, "ForeArm.R": -1.45,
            "Spine": -0.14, "Chest": -0.05, "dz": 0.03 * math.cos(4 * math.pi * t)}


def sit_pose(t):
    b = _wave(t)
    return {**SIT, "Chest": 0.015 * b, "dz": -0.42 + 0.004 * b}


def cycle(fn, frames):
    """Sample a looping function; the last key repeats the first."""
    return [(1 + i, fn(i / frames)) for i in range(frames + 1)]


# ------------------------------------------------------------- body mesh ---
def build_body_metaball():
    data = bpy.data.metaballs.new("DariusBodyMB")
    data.resolution = 0.025
    data.render_resolution = 0.025
    obj = bpy.data.objects.new("DariusBodyMB", data)
    bpy.context.collection.objects.link(obj)

    def add_ball(x, y, z, r):
        e = data.elements.new(type="BALL")
        e.co = Vector((x, y, z))
        e.radius = r
        e.stiffness = 2.0

    for x, y, z, r in CENTRE_BALLS:
        add_ball(x, y, z, r)
    for x, y, z, r in SIDE_BALLS:
        add_ball(x, y, z, r)
        add_ball(-x, y, z, r)
    return obj


def metaball_to_mesh(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.view_layer.objects.active
    mesh_obj.name = "DariusCole_Body"
    mesh_obj.data.name = "DariusCole_BodyMesh"
    return mesh_obj


def decimate_and_smooth(obj, ratio):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new(name="Decimate", type="DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()


def make_material(name, rgb, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def assign_clothing(obj):
    for name, rgb, rough in MATERIAL_SPECS:
        obj.data.materials.append(make_material(name, rgb, rough))
    for poly in obj.data.polygons:
        x, y, z = poly.center
        ax = abs(x)
        if z < 0.17:
            idx = SHOES
        elif z > 1.74 or (1.50 < z < 1.63 and y < -0.04 and ax < 0.10):
            idx = HAIR
        elif (0.98 < z <= 1.50 and ax < 0.24) or (1.12 < z <= 1.50 and ax < 0.34):
            idx = SHIRT
        elif z <= 0.98 and ax < 0.22:
            idx = TROUSERS
        else:
            idx = SKIN
        poly.material_index = idx


# --------------------------------------------------------------- rig -------
def build_armature():
    bpy.ops.object.armature_add(enter_editmode=True, align="WORLD", location=(0, 0, 0))
    arm = bpy.context.active_object
    arm.name = "DariusRig"
    arm.data.name = "DariusRig"
    ebones = arm.data.edit_bones
    for eb in list(ebones):
        ebones.remove(eb)
    for name, head, tail, parent, roll_target in BONES:
        eb = ebones.new(name)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        if parent:
            eb.parent = ebones[parent]
        eb.align_roll(Vector(roll_target))
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def compute_signs(arm):
    """+1 if a positive local X-rotation swings the bone's tail backward (+Y)."""
    signs = {}
    for bone in arm.data.bones:
        axis = (bone.matrix_local.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()
        direction = (bone.tail_local - bone.head_local).normalized()
        rotated = Quaternion(axis, 0.2) @ direction
        signs[bone.name] = 1.0 if rotated.y > direction.y else -1.0
    return signs


def key_pose(arm, frame, pose, signs):
    pbones = arm.pose.bones
    for name in BONE_NAMES:
        pb = pbones[name]
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (pose.get(name, 0.0) * signs[name], 0.0, 0.0)
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
    hips = pbones["Hips"]
    hips.location = (0.0, 0.0, pose.get("dz", 0.0))
    hips.keyframe_insert(data_path="location", frame=frame)


def build_actions(arm, signs):
    arm.animation_data_create()
    ad = arm.animation_data
    specs = [
        ("Idle", cycle(idle_pose, 60), True),
        ("Walking", cycle(walk_pose, 30), True),
        ("Running", cycle(run_pose, 24), True),
        ("Jumping", [(1, REST), (7, CROUCH), (14, AIR), (24, AIR)], False),
        ("Landing", [(1, {**CROUCH, "dz": -0.26}), (8, CROUCH), (16, REST)], False),
        ("Sitting", cycle(sit_pose, 60), True),
        ("StandingUp", [(1, SIT), (14, STAND_MID_A), (27, STAND_MID_B), (38, REST)], False),
        ("Punching", [(1, GUARD), (7, WIND), (12, STRIKE), (18, STRIKE), (26, GUARD), (34, REST)], False),
        ("LyingDown", [(1, REST), (14, LIE_PART), (40, LIE_FULL)], False),
        ("GettingUp", [(1, LIE_FULL), (18, GETUP_A), (34, GETUP_B), (50, GETUP_C), (62, REST)], False),
    ]
    for name, keys, loop in specs:
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        act.use_cyclic = loop
        ad.action = act
        for frame, pose in keys:
            key_pose(arm, frame, pose, signs)
        ad.action = None
        print(f"  clip: {name} ({len(keys)} keys)")


def export_glb(arm, mesh):
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    mesh.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_skins=True,
        export_yup=True,
        export_apply=False,
        export_materials="EXPORT",
    )


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS

    print("Building body...")
    body = metaball_to_mesh(build_body_metaball())
    decimate_and_smooth(body, ratio=0.5)
    assign_clothing(body)

    print("Building rig...")
    arm = build_armature()
    signs = compute_signs(arm)

    print("Skinning...")
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    print("Authoring animations...")
    build_actions(arm, signs)

    print("Exporting", OUT_PATH)
    export_glb(arm, body)

    zs = [v.co.z for v in body.data.vertices]
    body.data.calc_loop_triangles()
    print(f"Height: {max(zs) - min(zs):.3f} m   Triangles: {len(body.data.loop_triangles)}")
    print("Done.")


if __name__ == "__main__":
    main()
