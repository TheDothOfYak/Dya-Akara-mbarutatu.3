# © 2026 Isaac Flake. All Rights Reserved.
"""Scanned props for the full game, from Poly Haven models (CC0).
   python pack.py <folder of <asset>/<asset>.gltf> <out.glb>
   Each is cut down to a sensible number of faces, stood on the ground at its middle, and its pictures shrunk."""
import os, sys
import bpy
SRC, OUT = sys.argv[-2:]
#        asset: (name in the game, faces, picture size)
WANT = {'food_apple_01': ('apple', 500, 256), 'food_pomegranate_01': ('pomegranate', 700, 256), 'food_pears_asian_01': ('pear', 700, 256), 'food_lime_01': ('lime', 400, 256),
        'wooden_crate_01': ('crate', 1500, 512), 'wicker_basket_01': ('basket', 4500, 512), 'wooden_barrels_01': ('barrel', 3500, 512), 'wooden_bucket_01': ('bucket', 1500, 512),
        'dead_tree_trunk': ('log', 3000, 1024), 'tree_stump_01': ('stump', 3000, 1024), 'wooden_lantern_01': ('lantern', 2500, 512), 'stone_fire_pit': ('firepit', 4000, 1024),
        'wooden_bowl_01': ('bowl', 900, 256), 'jug_01': ('jug', 1500, 512), 'wooden_stool_01': ('stool', 1200, 512)}
bpy.ops.wm.read_factory_settings(use_empty=True)
for a, (name, faces, px) in WANT.items():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{SRC}/{a}/{a}.gltf')
    new = [o for o in bpy.data.objects if o not in before]
    ms = [o for o in new if o.type == 'MESH']
    print(name, [(o.name, len(o.data.polygons)) for o in ms][:8])
    if a in ('wooden_barrels_01', 'food_pears_asian_01', 'food_pomegranate_01', 'food_apple_01', 'food_lime_01'):   # a set: the first whole one
        ms = ms[:1]
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    if len(ms) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for q in list(bpy.data.objects):
        if q not in before and q != o: bpy.data.objects.remove(q)
    n = len(o.data.polygons)
    if n > faces:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = faces / n; bpy.ops.object.modifier_apply(modifier='d')
    v = o.data.vertices; xs = [p.co.x for p in v]; ys = [p.co.y for p in v]; z0 = min(p.co.z for p in v); cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    for p in v: p.co.x -= cx; p.co.y -= cy; p.co.z -= z0
    o.name = o.data.name = name
    print('   ', name, len(o.data.polygons), [round(d, 3) for d in o.dimensions])
    for s in o.material_slots:
        for nd in s.material.node_tree.nodes:
            if nd.type == 'TEX_IMAGE' and nd.image and nd.image.size[0] > px: nd.image.scale(px, px)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_yup=True, export_animations=False)
print(os.path.getsize(OUT) / 1e6, 'MB')
