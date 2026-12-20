import os, json

folder = os.path.join("textures", "ldsp")
exts = (".jpg", ".jpeg", ".png")
items = []
for f in sorted(os.listdir(folder)):
    if f.lower().endswith(exts):
        name = os.path.splitext(f)[0]
        items.append({"name": name, "file": f, "scaleMm": 1000})

with open(os.path.join("textures", "decors.js"), "w", encoding="utf-8") as out:
    out.write("const LDSP_DECORS = " + json.dumps(items, ensure_ascii=False, indent=2) + ";\n")

print("Готово, декоров:", len(items))