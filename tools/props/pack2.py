# © 2026 Isaac Flake. All Rights Reserved.
"""The full game's bigger collection, from Poly Haven models (CC0).
   python pack2.py <pack> <folder of <asset>/<asset>.gltf> <out.glb>
   As pack.py does it: cut down to a sensible number of faces, stood on the ground at its middle, pictures shrunk.
   A set of things (three goblets, five ferns) comes apart: goblets_0, goblets_1, … (the faces are for the whole set)."""
import os, sys
import bpy
PACK, SRC, OUT = sys.argv[-3:]
#  asset: (name in the game, faces, picture size)
PACKS = {
'house': {
  'WoodenTable_01': ('table', 950, 1024), 'WoodenChair_01': ('chair', 3500, 512), 'painted_wooden_bench': ('bench', 700, 512),
  'ArmChair_01': ('armchair', 4000, 1024), 'GothicBed_01': ('bed', 9000, 1024), 'GothicCabinet_01': ('cabinet', 6000, 1024), 'GothicCommode_01': ('commode', 3900, 1024),
  'wooden_bookshelf_worn': ('bookshelf', 4000, 1024), 'round_wooden_table_01': ('roundtable', 4000, 512), 'Rockingchair_01': ('rocker', 5000, 512),
  'spinning_wheel_01': ('spinning', 12000, 1024), 'vintage_wooden_drawer_01': ('drawers', 4000, 512), 'fancy_picture_frame_02': ('frame2', 6000, 512), 'treasure_chest': ('chest', 12000, 1024),
  'chess_set': ('chess', 14000, 512), 'wine_barrel_01': ('cask', 4000, 1024), 'wicker_basket_02': ('basket2', 5000, 512), 'wooden_crate_02': ('crate2', 2600, 512),
  'potted_plant_01': ('plant1', 16000, 1024), 'potted_plant_02': ('plant2', 14000, 1024), 'potted_plant_04': ('plant4', 5000, 512), 'calathea_orbifolia_01': ('calathea', 9000, 1024), 'planter_pot_clay': ('claypot', 1500, 512)},
'things': {
  'book_encyclopedia_set_01': ('books', 9000, 1024), 'vintage_oil_lamp': ('oillamp', 4000, 512), 'brass_goblets': ('goblets', 4000, 512), 'tea_set_01': ('teaset', 9000, 512), 'wooden_bowl_02': ('bowl2', 1200, 256),
  'wooden_spoon': ('spoon', 800, 256), 'wooden_cutting_board': ('board', 700, 512), 'brass_pan_01': ('pan', 1500, 512), 'brass_pot_01': ('pot1', 1800, 512), 'brass_pot_02': ('pot2', 1700, 512), 'ceramic_pot': ('pot3', 1700, 512),
  'ceramic_vase_01': ('vase1', 1300, 512), 'ceramic_vase_02': ('vase2', 1300, 512), 'ceramic_vase_04': ('vase4', 1300, 512), 'antique_ceramic_vase_01': ('vase5', 3000, 512), 'brass_vase_01': ('vase6', 3000, 512), 'brass_vase_02': ('vase7', 3000, 512),
  'seadogs_compass': ('compass', 4000, 512), 'magnifying_glass_01': ('lens', 2500, 256), 'hand_plane_no4': ('plane', 3000, 512), 'wooden_axe': ('axe1', 1600, 512), 'wooden_axe_03': ('axe3', 1600, 512), 'cross_pein_hammer': ('hammer', 1000, 256), 'rusted_hacksaw': ('saw', 2500, 256),
  'rusted_spade_01': ('spade', 2500, 512), 'picke_dirty_01': ('pick', 2500, 512), 'trowel_01': ('trowel', 1500, 256), 'wooden_broom': ('broom', 5000, 512), 'hatchet': ('hatchet', 1500, 256), 'wooden_ladder_02': ('ladder', 3000, 512), 'watering_can_metal_01': ('can', 3500, 512),
  'carrot_cake': ('cake', 3500, 512), 'croissant': ('bun', 1000, 256), 'yellow_onion': ('onion', 900, 256), 'sweet_potato': ('potato', 700, 256), 'lemon': ('lemon', 700, 256), 'Ukulele_01': ('lute', 3500, 512), 'carved_wooden_plate': ('plate', 1000, 512), 'antique_estoc': ('estoc', 3500, 512), 'ornate_medieval_mace': ('mace', 4500, 512), 'ornate_war_hammer': ('warhammer', 3500, 512), 'ornate_medieval_dagger': ('dagger', 3000, 512), 'brass_candleholders': ('candlebrass', 6000, 512), 'wooden_candlestick': ('candlestick', 1500, 256), 'lambis_shell': ('conch', 2500, 512)},
'more': {
  'gallinera_chair': ('chair3', 3500, 512), 'gallinera_table': ('table3', 3000, 512), 'painted_wooden_cabinet': ('press', 2227, 512), 'painted_wooden_cabinet_02': ('press2', 966, 512), 'painted_wooden_shelves': ('rack', 524, 512), 'painted_wooden_table': ('table4', 600, 512),
  'painted_wooden_stool': ('stool3', 676, 512), 'painted_wooden_nightstand': ('nightstand', 470, 512), 'painted_wooden_sofa': ('settle', 4000, 512), 'painted_wooden_chair_01': ('chair4', 724, 512), 'side_table_tall_01': ('side2', 3000, 512),
  'small_wooden_table_01': ('table5', 2500, 512), 'gothic_coffee_table': ('lowtable', 6000, 512), 'wooden_stool_02': ('stool2', 2500, 512), 'bar_chair_round_01': ('stool4', 3000, 512), 'ClassicConsole_01': ('console', 4000, 512), 'ClassicNightstand_01': ('nightstand2', 2002, 512),
  'vintage_cabinet_01': ('cabinet2', 9000, 1024), 'WoodenTable_02': ('table6', 1514, 512), 'WoodenTable_03': ('table7', 2298, 512), 'throw_pillows_01': ('pillows', 3000, 512), 'Lantern_01': ('lantern2', 5000, 512), 'brass_diya_lantern': ('lamp3', 4000, 512), 'sungka_board': ('sungka', 2500, 512), 'planter_box_01': ('planter1', 7000, 512), 'planter_box_02': ('planter2', 7000, 512), 'planter_box_03': ('planter3', 7000, 512),
  'scandinavian_masonry_heater': ('stove', 5000, 1024), 'folding_wooden_stool': ('stool5', 2000, 512), 'sofa_02': ('sofa', 2728, 1024),},
'lean': {   # the same plants with a tenth of the faces, for further off (they wear the near ones' pictures, so theirs are stamps)
  'fern_02': ('fern', 1000, 16), 'rock_moss_set_02': ('mossrock2', 1300, 16), 'dead_tree_trunk_02': ('log2', 700, 16), 'tree_stump_02': ('stump2', 500, 16), 'shrub_02': ('shrub2', 1500, 16), 'shrub_03': ('shrub3', 1300, 16), 'nettle_plant': ('nettle', 1200, 16),
  'periwinkle_plant': ('periwinkle', 1700, 16), 'weed_plant_02': ('weed', 700, 16), 'flower_gazania': ('gazania', 1400, 16), 'flower_empodium': ('empodium', 1300, 16), 'flower_ursinia': ('ursinia', 1500, 16), 'dry_branches_medium_01': ('twigs', 400, 16), 'anthurium_botany_01': ('anthurium', 1200, 16)},
'wild': {
  'fern_02': ('fern', 6300, 1024), 'rock_moss_set_02': ('mossrock2', 9000, 1024), 'dead_tree_trunk_02': ('log2', 9000, 1024), 'tree_stump_02': ('stump2', 6000, 1024),
  'shrub_02': ('shrub2', 12000, 1024), 'shrub_03': ('shrub3', 9000, 1024), 'nettle_plant': ('nettle', 9000, 1024), 'periwinkle_plant': ('periwinkle', 12000, 1024), 'weed_plant_02': ('weed', 8000, 1024),
  'flower_gazania': ('gazania', 9000, 1024), 'flower_empodium': ('empodium', 5800, 512), 'flower_ursinia': ('ursinia', 10000, 1024), 'dry_branches_medium_01': ('twigs', 6000, 1024), 'anthurium_botany_01': ('anthurium', 4134, 1024)},
'big': {
  'mountainside': ('mountain', 24000, 1024), 'namaqualand_cliff_01': ('cliff2', 16000, 1024), 'rock_face_01': ('face1', 9000, 1024), 'rock_face_02': ('face2', 9000, 1024),},
}
APART = set('books goblets bottles teaset sacks calathea fern mossrock mossrock2 shrub2 shrub3 nettle periwinkle weed gazania empodium ursinia twigs anthurium iceplant pineroots pier candlebrass pillows'.split())
bpy.ops.wm.read_factory_settings(use_empty=True)
def finish(o, name, faces):
    if o.data.shape_keys: o.shape_key_clear()
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    n = len(o.data.polygons)
    if n > faces:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = faces / n; bpy.ops.object.modifier_apply(modifier='d')
    v = o.data.vertices; xs = [p.co.x for p in v]; ys = [p.co.y for p in v]; z0 = min(p.co.z for p in v); cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    for p in v: p.co.x -= cx; p.co.y -= cy; p.co.z -= z0
    o.name = o.data.name = name
    print('   ', name, len(o.data.polygons), len(o.material_slots), [round(d, 3) for d in o.dimensions], flush=True)

for a, (name, faces, px) in PACKS[PACK].items():
    before = set(bpy.data.objects); imgs = set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=f'{SRC}/{a}/{a}.gltf')
    ms = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    print('#', name, len(ms))
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    for o in ms:
        if o.data.shape_keys: bpy.context.view_layer.objects.active = o; o.shape_key_clear()
    if name not in APART and len(ms) > 1: bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join(); ms = [bpy.context.view_layer.objects.active]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for q in list(bpy.data.objects):
        if q not in before and q not in ms: bpy.data.objects.remove(q)
    whole = sum(len(o.data.polygons) for o in ms)
    for i, o in enumerate(sorted(ms, key=lambda o: o.name)): finish(o, name if name not in APART else f'{name}_{i}', max(12, round(faces * len(o.data.polygons) / whole)) if whole > faces else 10 ** 9)
    for im in list(bpy.data.images):
        if im in imgs: continue
        if '_sss' in im.name: bpy.data.images.remove(im); continue
        if im.size[0] > px: im.scale(px, max(1, round(px * im.size[1] / im.size[0])))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_yup=True, export_animations=False)
print(os.path.getsize(OUT) / 1e6, 'MB')
