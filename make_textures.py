# Готовит текстуры для приложения: лёгкие файлы, миниатюры, настоящий размер в мм, средний цвет и тип.
# Исходники: textures/ldsp, textures/mdf_agt, textures/countertops/quartz/... (в приложение они не загружаются).
# Запуск из папки проекта:  pip install pillow numpy  и  python make_textures.py
# Уже готовые файлы пропускаются. Чтобы пересобрать всё: python make_textures.py --all
import os, sys, json, re, unicodedata, hashlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
OUT = os.path.join('textures', 'lib'); TH = os.path.join(OUT, 't')
EXT = ('.jpg', '.jpeg', '.png', '.tif', '.tiff', '.webp')
FORCE = '--all' in sys.argv
nfc = lambda s: unicodedata.normalize('NFC', s)

def size_mm(kind, name, w, h):
    """Настоящий размер изображения. Лист Egger 1300x2800, плита кварца 3050x1440, у AGT размер бывает в имени файла."""
    m = re.search(r'(\d{3,4})\s*[xх×]\s*(\d{3,4})\s*mm', name, re.I)
    if m: return int(m[1]), int(m[2])
    r = w / h
    if kind == 'quartz': return 3050, round(3050 / r)
    if kind == 'ldsp' and abs(r - 1300 / 2800) < 0.012: return 1300, 2800
    if kind == 'agt': return (1000, round(1000 / r)) if r >= 1 else (round(1000 * r), 1000)
    return (1000, round(1000 / r)) if r >= .5 else (round(2800 * r), 2800)

def seamless(a, part=.1):
    """Плавно сводит края, чтобы на больших деталях не было видно стыка."""
    for ax in (1, 0):
        n = a.shape[ax]; k = max(8, int(n * part))
        a = np.moveaxis(a, ax, 0)
        t = np.linspace(0, 1, k).reshape((k,) + (1,) * (a.ndim - 1)); t = t * t * (3 - 2 * t)
        head = a[:k] * t + a[n - k:] * (1 - t)
        a = np.moveaxis(np.concatenate([head, a[k:n - k]], 0), 0, ax)
    return a, 1 - part

def work(job):
    kind, path, key = job
    name = nfc(os.path.splitext(os.path.basename(path))[0])
    tid = kind[0] + hashlib.md5(nfc(key).encode()).hexdigest()[:9]
    meta = os.path.join('.texcache', tid + '.json')
    if not FORCE and os.path.exists(meta): return json.load(open(meta, encoding='utf-8'))
    im = Image.open(path)
    if im.mode == 'RGBA': bg = Image.new('RGB', im.size, 'white'); bg.paste(im, mask=im.split()[3]); im = bg
    im = im.convert('RGB')
    W, H = im.size; mw, mh = size_mm(kind, name, W, H)
    lim = 2048 if kind == 'quartz' else 1536
    k = min(1, lim / max(W, H)); 
    if kind != 'quartz': k = min(k, 1024 / min(W, H))
    im = im.resize((max(8, round(W * k)), max(8, round(H * k))), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    g = np.asarray(im.convert('L').resize((256, 256), Image.BOX)).astype(np.float32)
    mean = a.reshape(-1, 3).mean(0); std = float(g.std())
    fine = np.asarray(im.convert('L')).astype(np.float32); fine = float((fine - fine.mean()).std())
    gx = float(np.abs(np.diff(g, axis=1)).mean()); gy = float(np.abs(np.diff(g, axis=0)).mean())
    ratio = gx / max(gy, 1e-3)
    col = '#%02x%02x%02x' % tuple(min(255, int(round(v))) for v in mean)
    grain = max(ratio, 1 / max(ratio, 1e-3)) > 1.45 and std > 1.2
    r = {'id': tid, 'key': nfc(key), 'name': re.sub(r'\s+', ' ', name).strip(), 'color': col}
    if kind == 'quartz': cls = 'stone'
    elif fine < 2.2 or (std < 1.2 and fine < 3.2 and not grain): cls = 'solid'
    elif grain: cls = 'wood'
    else: cls = 'stone'
    r['kind'] = cls; r['std'] = round(std, 2); r['fine'] = round(fine, 2); r['ratio'] = round(ratio, 2)
    if cls != 'solid':
        if cls == 'wood' and ratio < 1:      # волокна всегда вдоль высоты
            a = np.rot90(a).copy(); mw, mh = mh, mw
        if kind != 'quartz':
            a, f = seamless(a); mw, mh = round(mw * f), round(mh * f)
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        im.save(os.path.join(OUT, tid + '.webp'), quality=82, method=4)
        w, h = im.size; s = min(w, h); s = int(s * (.6 if kind == 'ldsp' and s > 500 else 1))
        im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2)).resize((112, 112), Image.LANCZOS).save(os.path.join(TH, tid + '.webp'), quality=78)
        r['w'], r['h'] = mw, mh
    json.dump(r, open(meta, 'w', encoding='utf-8'), ensure_ascii=False)
    return r

def main():
    os.makedirs(TH, exist_ok=True); os.makedirs('.texcache', exist_ok=True)
    jobs = []
    for kind, folder, pre in (('ldsp', 'textures/ldsp', ''), ('agt', 'textures/mdf_agt', '../mdf_agt/')):
        if os.path.isdir(folder): jobs += [(kind, os.path.join(folder, f), pre + f) for f in sorted(os.listdir(folder)) if f.lower().endswith(EXT)]
    root = 'textures/countertops'
    for d, _, fs in os.walk(os.path.join(root, 'quartz')):
        jobs += [('quartz', os.path.join(d, f), os.path.relpath(os.path.join(d, f), root).replace(os.sep, '/')) for f in sorted(fs) if f.lower().endswith(EXT) and '_ZOOM' not in f.upper()]
    with ProcessPoolExecutor(2) as ex: res = list(ex.map(work, jobs, chunksize=4))
    lists = {'ldsp': [], 'agt': [], 'quartz': []}
    for (kind, _, _), r in zip(jobs, res):
        n = r['name']
        if kind == 'quartz': n = re.sub(r'(_sl|_2025|_М(?=_|$))', '', n).replace('_', ' ').strip()
        if kind == 'agt': n = re.sub(r'\s*\([^)]*(mm|pix)[^)]*\)?', '', n, flags=re.I).strip()
        o = {'name': n, 'file': r['key'], 'kind': r['kind'], 'color': r['color']}
        if kind == 'ldsp' and r['kind'] != 'solid': o['kind'] = 'wood' if re.match(r'H\d', n) else 'stone' if re.match(r'(F|U|W)[\d.]', n) else r['kind']
        if 'w' in r: o.update(tex=r['id'], w=r['w'], h=r['h'])
        if kind == 'quartz': o['type'] = 'quartz'
        lists[kind].append(o)
    def dump(path, var, items):
        with open(path, 'w', encoding='utf-8') as f:
            f.write('// Файл создаёт make_textures.py. w и h — настоящий размер рисунка в мм.\nconst %s = [\n' % var + ',\n'.join(json.dumps(i, ensure_ascii=False) for i in items) + '\n];\n')
    dump('textures/decors.js', 'LDSP_DECORS', lists['ldsp']); dump('textures/mdf_agt.js', 'MDF_AGT', lists['agt'])
    dump('textures/countertops/decors.js', 'CT_DECORS', lists['quartz'])
    print('Готово:', {k: len(v) for k, v in lists.items()})

def extras():
    """Карты волокон массива (красятся цветом морилки) и паркет."""
    src = lambda n: np.asarray(Image.open('textures/ldsp/%s.jpg' % n).convert('RGB').resize((1024, 2205), Image.LANCZOS)).astype(np.float32)
    for wid, code, boost in (('ash', 'H1250', 2.6), ('oak', 'H3170', 2.0), ('beech', 'H1511', 1.5)):
        g = src(code).mean(2)
        low = np.asarray(Image.fromarray(g.astype(np.uint8)).filter(ImageFilter.GaussianBlur(120))).astype(np.float32)
        d = (g / low - 1) * boost
        a = np.clip(210 * (1 + d), 0, 255)[..., None].repeat(3, 2)
        a, f = seamless(a)
        im = Image.fromarray(a.astype(np.uint8)); im.save('textures/lib/wood-%s.webp' % wid, quality=84)
        im.crop((200, 400, 700, 900)).resize((160, 160), Image.LANCZOS).save('textures/lib/t/wood-%s.webp' % wid, quality=80)
        print(wid, 'mean', a.mean(), 'size', round(1300 * f), round(2800 * f))
    rng = np.random.default_rng(7)
    for fid, code, tone in (('oakLight', 'H3170', (212, 184, 146)), ('oakMid', 'H3730', (186, 154, 116)), ('oakDark', 'H1181', (104, 74, 52))):
        t = src(code); t = t.transpose(1, 0, 2); t = t / t.reshape(-1, 3).mean(0) * np.array(tone)   # доски вдоль X, 2205 px = 2800 мм
        N = 1536; px = N / 2000; out = np.zeros((N, N, 3), np.float32); rows = 12; rh = N // rows
        t = np.asarray(Image.fromarray(np.clip(t, 0, 255).astype(np.uint8)).resize((round(2800 * px), round(1300 * px)), Image.LANCZOS)).astype(np.float32)
        for r in range(rows):
            row = np.zeros((rh, N, 3), np.float32); L = N // 2; off = int(rng.integers(0, N))
            for k in range(2):
                y0 = int(rng.integers(0, t.shape[0] - rh)); x0 = int(rng.integers(0, t.shape[1] - L))
                p = t[y0:y0 + rh, x0:x0 + L] * rng.uniform(.9, 1.08)
                p = p.copy(); p[:, :1] *= .55; row[:, k * L:(k + 1) * L] = p
            row[:1] *= .55; out[r * rh:(r + 1) * rh] = np.roll(row, off, 1)
        Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save('textures/lib/floor-%s.webp' % fid, quality=82)
if __name__ == '__main__': main(); extras()
