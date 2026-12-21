# -*- coding: utf-8 -*-
# Запуск из корня проекта: python make_ct_decors.py
# Раскладка: textures/countertops/<тип>/[любые подпапки]/файл.jpg
# <тип>: post (постформинг), compact (компакт-плита), stone (камень), quartz (кварц)
# Пример: textures/countertops/quartz/avant/Calacatta Gold.jpg
import os, json

ROOT = os.path.join("textures", "countertops")
TYPES = ("post", "compact", "stone", "quartz")
EXTS = (".jpg", ".jpeg", ".png", ".webp")
SCALE = {"post": 1000, "compact": 1000, "stone": 1000, "quartz": 1000}  # сколько мм столешницы закрывает одна картинка

try:
    from PIL import Image
except Exception:
    Image = None


def avg_color(path):
    if Image is None:
        return "#cccccc"
    try:
        im = Image.open(path).convert("RGB").resize((1, 1))
        r, g, b = im.getpixel((0, 0))
        return "#%02x%02x%02x" % (r, g, b)
    except Exception:
        return "#cccccc"


items = []
for t in TYPES:
    base = os.path.join(ROOT, t)
    if not os.path.isdir(base):
        continue
    for dirpath, _, files in os.walk(base):
        for f in sorted(files):
            if f.lower().endswith(EXTS):
                full = os.path.join(dirpath, f)
                rel = os.path.relpath(full, ROOT).replace(os.sep, "/")
                items.append({"name": os.path.splitext(f)[0], "type": t, "file": rel,
                              "color": avg_color(full), "scaleMm": SCALE[t]})

items.sort(key=lambda d: (d["type"], d["name"].lower()))
out = os.path.join(ROOT, "decors.js")
with open(out, "w", encoding="utf-8") as fh:
    fh.write("const CT_DECORS = " + json.dumps(items, ensure_ascii=False, indent=1) + ";\n")
print("Готово, декоров:", len(items), "->", out)
