#!/usr/bin/env python3
"""Make or update a creature folder for every 2D creature.
   python3 make_folders.py SPECIES2D_JSON EXPORT_DIR
SPECIES2D_JSON: the 2D species table dumped from js/data/species.js.
EXPORT_DIR: the output of export.mjs (one model.glb per creature and _report.json).
Existing creature.json files keep their VR fields; the model, life size and source are refreshed."""
import json, os, sys, shutil
sp2 = json.load(open(sys.argv[1]))
EXP = sys.argv[2]
rep = json.load(open(f"{EXP}/_report.json"))
# true size: footprint radius in metres at the largest size class (Torcain's Run's LIFE_R), with Yak's corrections below
LIFE_R = { "kofi": 0.3, "big_momma_kofi": 0.35, "kipsu": 0.8, "rodak": 0.85, "wild_punk": 0.9, "domestic_punk": 2.2, "malsti_punk": 0.1, "tyndael": 0.9, "albali_byrd": 0.5, "albali_villtur": 0.5, "kuni_byrd": 4.5, "kuni_byrd_ridden": 4.5, "sru_vorn": 2.0, "ular_naga": 6, "su_naga": 9, "hvaleia": 4.5, "lutut": 3.2, "stryx": 1.6, "gynge": 2.6, "sword_eikar": 0.45, "spear_eikar": 0.45, "archer_eikar": 0.45, "chemist_eikar": 0.45, "sword_keilia": 0.6, "spear_keilia": 0.6, "archer_keilia": 0.6, "builder_keilia": 0.62, "karnen": 0.35, "uff": 0.25, "raf_krabbi": 0.25, "harkal": 1.2, "ular_grothyn": 0.5, "su_grothyn": 0.5, "eldi_grothyn": 0.5, "tonguatjis": 1.3, "makari_swarm": 0.9, "mikolo_moko": 0.3, "rubbermcfly": 0.15, "albali_aagac": 4, "albali_bud": 0.08, "albali_fruit": 0.15, "ju_field": 0.6, "sprengju": 0.25, "sprengju_shaving": 0.15, "skith_grass": 0.2 }
SOURCE = {"su_naga": "Yak: the body is bigger than a blue whale (about 32 m long)", "lutut": "Yak: the size of a woolly mammoth (body about 5.5 m)"}
nat = {k: max(v["size"][0], v["size"][2]) / 2 for k, v in rep.items()}
LIFE_R["su_naga"] = 16.0
LIFE_R["lutut"] = 3.9
for e in ["sword_eikar", "spear_eikar", "archer_eikar", "chemist_eikar"]:
    h = rep["sword_eikar"]["size"][1]  # body height, without a raised spear
    LIFE_R[e] = round(nat[e] * 2.0 / h, 3)
    SOURCE[e] = "Yak: an average Eikar is about 2 m tall"
ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "data", "creatures")
alias = {"kuni_byrd": "kuni_byrd_wild"}
ids = [("kuni_byrd" if i == "kuni_byrd_wild" else i) for i in sp2 if not sp2[i].get("retired")]
made = []
for cid in ids:
    s = sp2[alias.get(cid, cid)]
    folder = os.path.join(ROOT, cid)
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, "creature.json")
    d = json.load(open(path)) if os.path.exists(path) else {}
    if not d:
        flyer = "flyer" in s.get("tags", [])
        d = {"id": cid, "name": s["name"], "family": s.get("family", "Creature"), "element": s["element"], "element2": s.get("element2"),
             "rarity": s["rarity"], "size": s["size"], "stat_mul": s.get("statMul", {"hp": 1, "dmg": 1, "speed": 1}), "attack_range": s.get("attackRange", 20),
             "behavior": s.get("behavior", ""), "tags": s.get("tags", []), "vars": s.get("vars", {}), "picks": s.get("picks", {}),
             "desc": s.get("desc", ""), "temperament": s.get("temperament", ""), "special": s.get("special", ""),
             "tether": 400 if flyer else 120, "throw_reach": 700, "habitat": "", "wild": False, "pieces": [],
             "song": {"placeholder": True, "notes": [], "file": ""},
             "placeholder": {"body": "biped" if s.get("rig") == "biped" else ("bird" if flyer else "quad"), "color": s.get("color", "#888888"), "color2": s.get("color2", "#444444"), "features": []},
             "model": {"file": "", "scale": 1.0, "animations": {}}, "attachments": {}}
        for k in ("features", "riddenBehavior", "riderlessBehavior", "eikarLayer", "keiliaLayer", "costRange"):
            if k in s: d["2d_" + k] = s[k]
        made.append(cid)
    d["life"] = {"radius_m": LIFE_R.get(cid, 0.6), "source": SOURCE.get(cid, "Torcain's Run true size (rpg/js/dya3d.js LIFE_R)")}
    if cid in rep and cid != "lutut":
        shutil.copy(os.path.join(EXP, cid, "model.glb"), os.path.join(folder, "model.glb"))
        flyer = "fly" in [c.split(":")[0] for c in rep[cid]["clips"]]
        anims = {"idle": "idle", "walk": "walk", "run": "run", "attack": "attack", "hurt": "hurt"}
        if flyer: anims.update({"fly": "fly", "dive": "dive"})
        d["model"] = {"file": "model.glb", "scale": round(1.0 / nat[cid], 4), "rotate_y": 180,
                      "source": "Torcain's Run procedural model (rpg/js on main), baked by vr/tools/torcain_export/export.mjs",
                      "animations": anims, "loop": ["idle", "walk", "run"] + (["fly", "dive"] if flyer else [])}
    json.dump(d, open(path, "w"), indent=1, ensure_ascii=False); open(path, "a").write("\n")
print("new folders:", len(made), " ".join(made))
print("Eikar life radius (m):", LIFE_R["sword_eikar"])
