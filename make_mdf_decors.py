import os, json
here = os.path.dirname(os.path.abspath(__file__))
folder = "mdf_agt"
exts = (".jpg", ".jpeg", ".png", ".webp")
path = os.path.join(here, "textures", folder)
items = []
if os.path.isdir(path):
    for f in sorted(os.listdir(path)):
        if f.lower().endswith(exts):
            items.append({"name": os.path.splitext(f)[0], "file": "../" + folder + "/" + f, "scaleMm": 1000})
print("AGT:", len(items))
with open(os.path.join(here, "textures", "mdf_agt.js"), "w", encoding="utf-8") as fh:
    fh.write("const MDF_AGT = " + json.dumps(items, ensure_ascii=False, indent=1) + ";\n")
print("Готово: textures/mdf_agt.js")
