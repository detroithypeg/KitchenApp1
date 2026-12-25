// ===== app3.js: столешницы с текстурами =====
const CT_BASE = ['door1', 'door2', 'drawers2', 'drawers3', 'drawers3s', 'corner', 'bottle', 'sink', 'sink1', 'drawerDoor1', 'drawerDoor2', 'oven', 'open', 'dishwasher', 'hob2', 'hob3', 'hobDoor'];
const SINK = { w: 450, d: 450, cutPad: 40, front: 90 };
const HOB = { w: 590, d: 520, cutW: 560, cutD: 490, front: 50 };

const CT_TYPES = {
  post: {
    name: 'Постформинг', thicks: [38, 28, 26], thick: 38, rough: 0.65,
    note: 'ДСП с облицовкой HPL, стандартная толщина 38 мм (бывает 28 и 26), глубина 600 мм, торец с радиусом.',
    decors: [
      { n: 'Белый', base: '#f3f3f1', pat: 'solid' }, { n: 'Светло-серый', base: '#c9c9c6', pat: 'solid' },
      { n: 'Графит', base: '#3b3b3d', pat: 'solid' }, { n: 'Бетон', base: '#9d9c98', pat: 'speckle', acc: '#6f6e6a' },
      { n: 'Дуб', base: '#b8946a', pat: 'wood', acc: '#8a6a46' }, { n: 'Мрамор', base: '#ecebe7', pat: 'veins', acc: '#8a8a8a' },
      { n: 'Чёрный матовый', base: '#1d1d1f', pat: 'solid' }, { n: 'Орех', base: '#5a4332', pat: 'wood', acc: '#3a2a1e' }
    ]
  },
  compact: {
    name: 'Компакт-плита', thicks: [12], thick: 12, rough: 0.65,
    note: 'Компакт-плита HPL 12 мм, тёмный сердечник виден на торце, глубина обычно 600 мм.',
    decors: [
      { n: 'Белый', base: '#f2f2f0', pat: 'solid' }, { n: 'Серый', base: '#8d8f91', pat: 'solid' },
      { n: 'Антрацит', base: '#3a3d40', pat: 'solid' }, { n: 'Чёрный', base: '#17181a', pat: 'solid' },
      { n: 'Бетон', base: '#a2a19d', pat: 'speckle', acc: '#706f6b' }, { n: 'Дуб', base: '#b39065', pat: 'wood', acc: '#85663f' },
      { n: 'Мрамор', base: '#eceae6', pat: 'veins', acc: '#858585' }
    ]
  },
  stone: {
    name: 'Искусственный камень', thicks: [12, 20, 30, 40], thick: 30, rough: 0.6,
    note: 'Акриловый камень: плита 12 мм; для 20, 30 и 40 мм видимая кромка набирается подклейкой полосы.',
    decors: [
      { n: 'Белый', base: '#f1efe9', pat: 'speckle', acc: '#dcd8cf' }, { n: 'Бежевый', base: '#d9cdb6', pat: 'speckle', acc: '#b8a98c' },
      { n: 'Серый', base: '#b3b3b0', pat: 'speckle', acc: '#85857f' }, { n: 'Чёрный', base: '#202022', pat: 'speckle', acc: '#3a3a3d' },
      { n: 'Мрамор', base: '#efeeea', pat: 'veins', acc: '#9b9b9b' }, { n: 'Графит', base: '#55575a', pat: 'speckle', acc: '#7a7c80' }
    ]
  },
  quartz: {
    name: 'Кварц', thicks: [12, 20, 30, 40], thick: 20, rough: 0.62,
    note: 'Кварцевый агломерат: слэбы 12, 20, 30 и 40 мм, кромка со снятой фаской.',
    decors: [
      { n: 'Белый кварц', base: '#eeeeec', pat: 'speckle', acc: '#cfcfcb' }, { n: 'Серый', base: '#9b9c9d', pat: 'speckle', acc: '#c7c8c9' },
      { n: 'Бежевый', base: '#d6c9b0', pat: 'speckle', acc: '#a89a7d' }, { n: 'Чёрный Галакси', base: '#19191b', pat: 'speckle', acc: '#8a8a92' },
      { n: 'Карра', base: '#efefed', pat: 'veins', acc: '#7d7d80' }, { n: 'Бетон', base: '#8a8985', pat: 'speckle', acc: '#b5b4b0' }
    ]
  }
};

const CT = { on: true, type: 'post', thick: 38, decor: 0, overhang: 20, splash: false, texScale: 800, custom: null, apronSame: true, apronColor: '#d8d8d4', apronH: 600, apronMode: 'upper' };
const apronMat = new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.45 });
const ctMat = new THREE.MeshStandardMaterial({ envMapIntensity: 0.82, color: 0xffffff, roughness: 0.4 });
const ctCoreMat = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: 0.7 });
const ctGroup = new THREE.Group();
scene.add(ctGroup);

// ---- список декоров: встроенные + файлы из папки + своё фото ----
function ctDecorList() {
  const T = CT_TYPES[CT.type];
  const files = (typeof CT_DECORS !== 'undefined') ? CT_DECORS.filter(d => d.type === CT.type) : [];
  const list = T.decors.concat(files.map(d => ({ n: d.name, base: d.color || '#cccccc', pat: 'file', file: d.file, tex: d.tex, asp: d.w && d.h ? d.h / d.w : 0, scaleMm: d.w || d.scaleMm || 1000 })));
  if (CT.custom) list.push(CT.custom);
  return list;
}
function ctCurrentDecor() {
  const list = ctDecorList();
  return list[Math.min(CT.decor, list.length - 1)];
}

// ---- процедурные текстуры ----
const ctTexCache = {};
function ctMakeTexture(d) {
  const key = d.base + d.pat + (d.acc || '');
  if (ctTexCache[key]) return ctTexCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = d.base; g.fillRect(0, 0, 512, 512);
  if (d.pat === 'speckle') {
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = (i % 3) ? d.acc : '#ffffff';
      g.globalAlpha = 0.18 + Math.random() * 0.35;
      const s = 1 + Math.random() * 2.4;
      g.fillRect(Math.random() * 512, Math.random() * 512, s, s);
    }
  } else if (d.pat === 'veins') {
    g.strokeStyle = d.acc;
    for (let k = 0; k < 9; k++) {
      g.globalAlpha = 0.18 + Math.random() * 0.3;
      g.lineWidth = 0.8 + Math.random() * 2.2;
      g.beginPath();
      let x = Math.random() * 512;
      g.moveTo(x, 0);
      for (let y = 0; y < 512; y += 64) { x += (Math.random() - 0.5) * 90; g.lineTo(x, y + 64); }
      g.stroke();
    }
  } else if (d.pat === 'wood') {
    g.strokeStyle = d.acc;
    for (let k = 0; k < 70; k++) {
      g.globalAlpha = 0.12 + Math.random() * 0.25;
      g.lineWidth = 0.6 + Math.random() * 1.6;
      const y = Math.random() * 512;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(170, y + (Math.random() - 0.5) * 14, 340, y + (Math.random() - 0.5) * 14, 512, y + (Math.random() - 0.5) * 8);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  ctTexCache[key] = tex;
  return tex;
}

// ---- применение внешнего вида ----
let ctApplyId = 0;
function ctSetRepeat(tex) { tex.repeat.set(1 / CT.texScale, 1 / (CT.texScale * (tex.__asp || 1))); }
// плоские координаты в мм: рисунок идёт вдоль столешницы, переходит на торец и фартук без растяжения
function ctUV(mesh, shift) {
  const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, o = mesh.position, swap = ctCurrentDecor().pat === 'wood';
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + o.x + (shift || 0), y = p.getY(i) + o.y, z = p.getZ(i) + o.z;
    const a = Math.abs(n.getX(i)) > 0.6 ? z : x, b = Math.abs(n.getX(i)) > 0.6 ? y : (Math.abs(n.getY(i)) > 0.6 ? -z : y - z);
    if (swap) uv.setXY(i, b, a); else uv.setXY(i, a, b);
  }
}

function ctApplyLook() {
  const d = ctCurrentDecor();
  ctMat.roughness = CT_TYPES[CT.type].rough;
  CT.texScale = d.scaleMm || 800;
  const id = ++ctApplyId;

  if (d.pat === 'solid') {
    setSurface(ctMat, d.base);
  } else if (d.pat === 'file' || d.pat === 'custom') {
    setSurface(ctMat, d.base);
    const url = (d.pat === 'custom') ? d.url : d.tex ? 'textures/lib/' + d.tex + '.webp' : 'textures/countertops/' + encodeURI(d.file);
    const useTex = (tex) => {
      if (id !== ctApplyId) return;
      tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
      tex.__asp = d.asp || (tex.image ? tex.image.height / tex.image.width : 1);
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      ctSetRepeat(tex);
      setSurface(ctMat, 0xffffff, tex);
    };
    if (ctTexCache[url]) useTex(ctTexCache[url]);
    else new THREE.TextureLoader().load(url, (tex) => { ctTexCache[url] = tex; useTex(tex); }, undefined, () => {});
  } else if (d.pat === 'wood') {
    setSurface(ctMat, d.base); CT.texScale = 1170;
    const key = 'wood', use = (tex) => {
      if (id !== ctApplyId) return;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.__asp = 2520 / 1170; tex.__gain = 255 / 210; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      ctSetRepeat(tex); setSurface(ctMat, d.base, tex);
    };
    if (ctTexCache[key]) use(ctTexCache[key]); else new THREE.TextureLoader().load('textures/lib/wood-oak.webp', (tex) => { ctTexCache[key] = tex; use(tex); });
  } else {
    const tex = ctMakeTexture(d);
    ctSetRepeat(tex);
    setSurface(ctMat, 0xffffff, tex);
  }
  const ts = document.getElementById('ct-ts');
  if (ts) { ts.value = CT.texScale; document.getElementById('ct-ts-val').textContent = CT.texScale; }
}

// ---- раскладка по стенам ----
function ctComputeRuns() {
  const runs = [];
  ['back', 'left', 'right'].forEach(wall => {
    const mods = modules.filter(m => m.userData.wall === wall && CT_BASE.includes(m.userData.type))
      .sort((a, b) => a.userData.s - b.userData.s);
    let cur = null;
    mods.forEach(m => {
      const u = m.userData, a = u.s, b = u.s + footW(u);
      if (cur && a <= cur.end + 10) { cur.end = Math.max(cur.end, b); cur.mods.push(m); }
      else { cur = { wall, start: a, end: b, mods: [m] }; runs.push(cur); }
    });
  });
  return runs;
}

function ctLayout() {
  const runs = ctComputeRuns();
  runs.forEach(r => {
    r.depth = Math.max(...r.mods.map(m => frontDepth(m.userData))) + CT.overhang;
    r.baseY = Math.max(...r.mods.map(m => m.userData.Legs_H + m.userData.H));
  });
  runs.forEach(r => {
    if (r.wall === 'back') {
      if (r.start <= 100) r.start = 0;
      if (wallLength - r.end <= 100) r.end = wallLength;
    } else {
      const near = runs.filter(b => b.wall === 'back' && (r.wall === 'left' ? b.start < 700 : b.end > wallLength - 700));
      if (near.length) {
        const bd = Math.max(...near.map(b => b.depth));
        if (r.start <= bd + 100) r.start = bd;
      } else if (r.start <= 100) r.start = 0;
      if (roomDepth - r.end <= 100) r.end = roomDepth;
    }
  });
  runs.forEach(r => {
    const L = r.end - r.start;
    r.cuts = []; r.aprons = []; r.uppers = [];
    const toX = (a0, a1) => (r.wall === 'left') ? [r.end - a1, r.end - a0] : [a0 - r.start, a1 - r.start];
    modules.forEach(m => {
      const u = m.userData;
      if (u.wall !== r.wall || layerOf(u) !== 'up' || u.type === 'mezz' || u.type === 'wallBoiler') return;
      const xs = toX(u.s, u.s + footW(u));
      r.uppers.push({ x0: Math.min(xs[0], xs[1]), x1: Math.max(xs[0], xs[1]), bottom: mountYOf(u) });
    });
    r.mods.forEach(m => {
      const u = m.userData, a0 = u.s + fpOffset(u), a1 = a0 + u.W, k = topOf(u);
      const xs = toX(a0, a1), cx = (xs[0] + xs[1]) / 2;
      if (u.apron) { const fx = toX(u.s, u.s + footW(u)); r.aprons.push({ x0: Math.min(fx[0], fx[1]), x1: Math.max(fx[0], fx[1]), mod: u }); }
      if (k === 'sink') {
        const ow = Math.min(SINK.w, u.W - 20), cw = ow - SINK.cutPad, cd = SINK.d - SINK.cutPad;
        const zc = frontDepth(u) + CT.overhang - SINK.front - SINK.d / 2;
        r.cuts.push({ kind: 'sink', mod: u, x0: cx - cw / 2, x1: cx + cw / 2, z0: zc - cd / 2, z1: zc + cd / 2, ow, od: SINK.d, zc, cx, cw, cd });
      } else if (k === 'hob') {
        const cw = Math.min(HOB.cutW, u.W - 20), ow = Math.min(HOB.w, u.W - 10);
        const zc = frontDepth(u) + CT.overhang - HOB.front - HOB.d / 2;
        r.cuts.push({ kind: 'hob', mod: u, x0: cx - cw / 2, x1: cx + cw / 2, z0: zc - HOB.cutD / 2, z1: zc + HOB.cutD / 2, ow, od: HOB.d, zc, cx, cw, cd: HOB.cutD });
      }
    });
    r.cuts.sort((p, q) => p.x0 - q.x0);
  });
  return runs;
}

// ---- геометрия ----
function ctTopT() { return CT.thick; }

function ctShape(depth, t) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (CT.type === 'post') {
    const r = Math.min(10, t - 2);
    s.lineTo(depth, 0); s.lineTo(depth, t - r); s.quadraticCurveTo(depth, t, depth - r, t);
  } else {
    const c = (CT.type === 'quartz') ? 2 : 1;
    s.lineTo(depth, 0); s.lineTo(depth, t - c); s.lineTo(depth - c, t);
  }
  s.lineTo(0, t); s.lineTo(0, 0);
  return s;
}

function ctSlab(depthP, x0, x1, zOff, t) {
  const L = x1 - x0;
  if (L < 0.5 || depthP < 0.5) return null;
  const geo = new THREE.ExtrudeGeometry(ctShape(depthP, t), { depth: L, bevelEnabled: false, curveSegments: 5 });
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, ctMat);
  mesh.position.set(x1, 0, zOff);
  return mesh;
}

const ctHobMat = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.6 }), ctZoneMat = new THREE.MeshStandardMaterial({ color: 0x4a4c50, roughness: 0.65 });
function ctAppliance(holder, c, t) {
  const b = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); holder.add(m); return m; };
  if (c.kind === 'sink') {
    b(c.ow, 14, c.od, applSteelMat, c.cx, t + 7, c.zc);
    const bw = c.cw, bd = c.cd, bh = 170;
    b(bw, 3, bd, applSteelMat, c.cx, t - bh, c.zc);
    b(bw, bh, 3, applSteelMat, c.cx, t - bh / 2, c.zc - bd / 2);
    b(bw, bh, 3, applSteelMat, c.cx, t - bh / 2, c.zc + bd / 2);
    b(3, bh, bd, applSteelMat, c.cx - bw / 2, t - bh / 2, c.zc);
    b(3, bh, bd, applSteelMat, c.cx + bw / 2, t - bh / 2, c.zc);
    const zb = c.zc - c.od / 2 - 25;
    const base = cyl(18, 20, applSteelMat); base.position.set(c.cx, t + 10, zb); holder.add(base);
    const post = cyl(10, 240, applSteelMat); post.position.set(c.cx, t + 130, zb); holder.add(post);
    const spout = cyl(9, 170, applSteelMat); spout.rotation.x = Math.PI / 2; spout.position.set(c.cx, t + 250, zb + 85); holder.add(spout);
  } else {
    b(c.ow, 6, c.od, ctHobMat, c.cx, t + 3, c.zc);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
      const r = (i === 1 || i === 2) ? 80 : 65;
      const d = cyl(r, 1, ctZoneMat); d.position.set(c.cx + sx * c.ow * 0.22, t + 6.6, c.zc + sz * c.od * 0.22); holder.add(d);
    });
  }
}

function ctMakeRun(depth, L, cuts) {
  const t = ctTopT();
  const holder = new THREE.Group();
  const add = m => { if (m) holder.add(m); };
  if (!cuts || !cuts.length) {
    add(ctSlab(depth, 0, L, 0, t));
  } else {
    let xs = 0;
    cuts.forEach(c => {
      const x0 = Math.max(xs, c.x0), x1 = Math.min(L, c.x1);
      if (x1 - x0 < 1) return;
      add(ctSlab(depth, xs, x0, 0, t));
      add(ctSlab(depth - c.z1, x0, x1, c.z1, t));
      if (c.z0 > 0.5) {
        const bk = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, t, c.z0), ctMat);
        bk.position.set((x0 + x1) / 2, t / 2, c.z0 / 2);
        holder.add(bk);
      }
      xs = x1;
    });
    add(ctSlab(depth, xs, L, 0, t));
    cuts.forEach(c => ctAppliance(holder, c, t));
  }
  if (CT.type === 'compact') {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(L, t, 1.5), ctCoreMat);
    strip.position.set(L / 2, t / 2, depth + 0.75);
    holder.add(strip);
  }
  if (CT.splash) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(L, 50, 10), ctMat);
    sp.position.set(L / 2, t + 25, 5);
    holder.add(sp);
  }
  holder.traverse(o => { if (o.isMesh && o.material === ctMat) ctUV(o, L * 0.37); if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.raycast = () => {}; } });
  return holder;
}

function ctApronSegments(r, tOff) {
  const out = [], top = r.baseY + tOff, upper = (CT.apronMode || 'upper') === 'upper';
  r.aprons.forEach(a => {
    if (!upper) { out.push({ x0: a.x0, x1: a.x1, h: CT.apronH }); return; }
    const cuts = [a.x0, a.x1];
    r.uppers.forEach(p => { if (p.x1 > a.x0 + 0.5 && p.x0 < a.x1 - 0.5) cuts.push(Math.max(a.x0, p.x0), Math.min(a.x1, p.x1)); });
    cuts.sort((x, y) => x - y);
    for (let i = 0; i < cuts.length - 1; i++) {
      const x0 = cuts[i], x1 = cuts[i + 1];
      if (x1 - x0 < 0.5) continue;
      const mid = (x0 + x1) / 2, p = r.uppers.find(q => mid >= q.x0 && mid <= q.x1);
      out.push({ x0, x1, h: p ? Math.max(10, p.bottom - top) : CT.apronH });
    }
  });
  return out;
}

function ctMakeApron(r, tOff) {
  const holder = new THREE.Group();
  const mat = CT.apronSame ? ctMat : apronMat;
  ctApronSegments(r, tOff).forEach(a => {
    const w = a.x1 - a.x0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, a.h, 10), mat);
    m.position.set((a.x0 + a.x1) / 2, tOff + a.h / 2, 5);
    m.castShadow = true; m.receiveShadow = true; m.raycast = () => {};
    if (mat === ctMat) ctUV(m, (r.end - r.start) * 0.37);
    holder.add(m);
  });
  return holder;
}

function ctPlace(holder, r) {
  if (r.wall === 'left') { holder.rotation.y = Math.PI / 2; holder.position.set(0, r.baseY, r.end); }
  else if (r.wall === 'right') { holder.rotation.y = -Math.PI / 2; holder.position.set(wallLength, r.baseY, r.start); }
  else holder.position.set(r.start, r.baseY, 0);
}
function ctSideApron() {
  const holder = new THREE.Group();
  const mat = CT.apronSame ? ctMat : apronMat;
  modules.forEach(m => {
    const u = m.userData;
    if (!u.apron || !isCorner(u.type) || u.wall !== 'back') return;
    const a0 = u.s + fpOffset(u), a1 = a0 + u.W;
    const left = (u.side === 'left'), touches = left ? (a0 <= 20) : (a1 >= wallLength - 20);
    if (!touches) return;
    const depth = frontDepth(u) + CT.overhang, y = m.userData.Legs_H + m.userData.H + (CT.on ? ctTopT() : 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(10, CT.apronH, depth), mat);
    b.position.set(left ? 5 : wallLength - 5, y + CT.apronH / 2, depth / 2);
    b.castShadow = true; b.receiveShadow = true; b.raycast = () => {};
    if (mat === ctMat) ctUV(b);
    holder.add(b);
  });
  return holder;
}
function ctRebuild() {
  modules.forEach(m => { if (m.userData.type === 'wallBoiler') placeModule(m); });
  while (ctGroup.children.length) {
    const g = ctGroup.children[0];
    g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    ctGroup.remove(g);
  }
  let total = 0, area = 0, topH = 0, count = 0, cutN = 0;
  ctLayout().forEach(r => {
    const L = r.end - r.start;
    if (CT.on && L >= 20) {
      const holder = ctMakeRun(r.depth, L, r.cuts);
      ctPlace(holder, r);
      ctGroup.add(holder);
      total += L; area += L * r.depth / 1e6; count++; cutN += r.cuts.length;
      topH = Math.max(topH, r.baseY + ctTopT());
    }
    if (r.aprons.length) {
      const ap = ctMakeApron(r, CT.on ? ctTopT() : 0);
      ctPlace(ap, r);
      ctGroup.add(ap);
    }
  });
  ctGroup.add(ctSideApron());
  const info = document.getElementById('ct-info');
  if (info) {
    info.textContent = (CT.on && count)
      ? 'Секций: ' + count + ', длина ' + Math.round(total) + ' мм, площадь ≈ ' + area.toFixed(2) + ' м², верх от пола ' + Math.round(topH) + ' мм' + (cutN ? ', вырезов: ' + cutN : '')
      : (CT.on ? 'Нет подходящих тумб' : '');
  }
}

let ctLastSig = '', ctLastBuild = 0;
function ctSignature() {
  return JSON.stringify([ctCurrentDecor().pat === 'wood', CT.on, CT.type, CT.thick, CT.overhang, CT.splash, wallLength, roomDepth,
    CT.apronSame, CT.apronColor, CT.apronH, CT.apronMode,
    modules.map(m => { const u = m.userData; return [u.type, u.wall, u.s, u.W, u.fp, u.fpW, u.D, u.T, u.H, u.Legs_H, u.apron, u.side, u.mountY]; })]);
}
function ctLoop() {
  requestAnimationFrame(ctLoop);
  const dragging = (typeof drag !== 'undefined') && drag && drag.moved && !drag.pivotOnly;
  ctGroup.visible = !dragging;
  if (dragging) return;
  const sig = ctSignature();
  if (sig === ctLastSig) return;
  const now = performance.now();
  if (now - ctLastBuild < 120) return;
  ctLastSig = sig;
  ctLastBuild = now;
  try { ctRebuild(); } catch (err) { console.error(err); }
}

// ---- интерфейс ----
function ctSetOn(v) { CT.on = v; ctRenderUI(); }
function ctSetType(id) {
  CT.type = id; CT.thick = CT_TYPES[id].thick; CT.decor = 0;
  ctApplyLook(); ctRenderUI();
}
function ctSetThick(v) { CT.thick = v; ctRenderUI(); }
function ctSetDecor(i) { const p = document.getElementById('right-panel'), y = p.scrollTop; CT.decor = i; ctApplyLook(); ctRenderUI(); p.scrollTop = y; }
function ctSetSplash(v) { CT.splash = v; ctRenderUI(); }
function ctLoadCustom(input) {
  if (!input.files || !input.files[0]) return;
  CT.custom = { n: 'Своё фото', base: '#cccccc', pat: 'custom', url: URL.createObjectURL(input.files[0]), scaleMm: 1000 };
  CT.decor = ctDecorList().length - 1;
  ctApplyLook(); ctRenderUI();
}

let ctQuery = '';
function ctRenderUI() {
  const T = CT_TYPES[CT.type];
  document.getElementById('ct-on').classList.toggle('active', CT.on);
  document.getElementById('ct-off').classList.toggle('active', !CT.on);
  document.getElementById('ct-box').style.display = CT.on ? 'block' : 'none';

  const types = document.getElementById('ct-types');
  types.innerHTML = '';
  Object.keys(CT_TYPES).forEach(id => {
    const d = document.createElement('div');
    d.className = 'mat-tab' + (id === CT.type ? ' active' : '');
    d.textContent = CT_TYPES[id].name;
    d.onclick = () => ctSetType(id);
    types.appendChild(d);
  });

  const th = document.getElementById('ct-thick');
  th.innerHTML = '';
  T.thicks.forEach(v => {
    const d = document.createElement('div');
    d.className = 'mat-tab' + (v === CT.thick ? ' active' : '');
    d.textContent = v + ' мм';
    d.onclick = () => ctSetThick(v);
    th.appendChild(d);
  });

  const list = ctDecorList();
  const grid = document.getElementById('ct-decors');
  grid.innerHTML = '';
  grid.classList.add('decor-grid');
  const woodThumb = thumbUrl(woodDecor('Дуб'));
  list.forEach((d, i) => {
    const o = { name: d.n, color: d.base, kind: 'stone', tex: d.tex };
    if (d.pat === 'custom') o.url = d.url;
    else if (d.pat === 'wood') { o.url = woodThumb; o.tint = d.base; }
    else if (d.pat === 'speckle' || d.pat === 'veins') { const c = ctMakeTexture(d).image; o.url = c.__url || (c.__url = c.toDataURL('image/jpeg', 0.7)); }
    addSwatch(grid, o, () => ctSetDecor(i), i === Math.min(CT.decor, list.length - 1));
  });
  const oldF = grid.parentElement.querySelector('.decor-filter'); if (oldF) ctQuery = oldF.querySelector('input').value; 
  if (oldF) oldF.remove();
  if (list.length > 14) { const f = decorFilter(grid, grid), inp = f.querySelector('input'); f.querySelector('.decor-chips').remove(); inp.value = ctQuery; if (ctQuery) inp.oninput(); }
  const cur = ctCurrentDecor();
  document.getElementById('ct-decor-name').textContent = cur.n;
  document.getElementById('ct-ts-box').style.display = (cur.pat === 'solid') ? 'none' : 'block';

  document.getElementById('ct-ov').value = CT.overhang;
  document.getElementById('ct-ov-val').textContent = CT.overhang;
  document.getElementById('ct-sp-on').classList.toggle('active', CT.splash);
  document.getElementById('ct-sp-off').classList.toggle('active', !CT.splash);
  document.getElementById('ct-note').textContent = T.note;
}

(function injectCountertopUI() {
  const panel = document.getElementById('right-panel');
  const det = document.createElement('details');
  det.className = 'acc';
  det.innerHTML = `
    <summary>Столешница</summary>
    <div class="acc-body">
      <div class="mat-tabs">
        <div class="mat-tab" id="ct-off" onclick="ctSetOn(false)">Нет</div>
        <div class="mat-tab" id="ct-on" onclick="ctSetOn(true)">Есть</div>
      </div>
      <div id="ct-box">
        <h3 style="margin-top:0;">Материал</h3>
        <div class="mat-tabs" id="ct-types"></div>
        <h3>Толщина (видимая кромка)</h3>
        <div class="mat-tabs three" id="ct-thick"></div>
        <h3>Декор и текстура</h3>
        <div class="color-palette" id="ct-decors"></div>
        <div id="ct-decor-name" style="font-size:12px;color:var(--ink2);margin:-6px 0 10px;"></div>
        <label style="display:block;margin-bottom:10px;"><span style="display:block;margin-bottom:4px;">Своя текстура (фото):</span>
          <input type="file" accept="image/*" onchange="ctLoadCustom(this)" style="font-size:11px;width:100%;"></label>
        <div id="ct-ts-box">
          <label>Масштаб рисунка: <span id="ct-ts-val">800</span> мм</label>
          <input type="range" id="ct-ts" min="200" max="3200" step="10" value="800">
        </div>
        <label style="margin-top:10px;">Свес спереди: <span id="ct-ov-val">20</span> мм</label>
        <input type="range" id="ct-ov" min="0" max="50" step="5" value="20">
        <label style="margin-top:10px;">Бортик 50 мм у стены</label>
        <div class="mat-tabs">
          <div class="mat-tab" id="ct-sp-off" onclick="ctSetSplash(false)">Нет</div>
          <div class="mat-tab" id="ct-sp-on" onclick="ctSetSplash(true)">Есть</div>
        </div>
        <div id="ct-info" style="font-size:12px;color:var(--ink2);"></div>
        <div id="ct-note" style="font-size:11px;color:var(--ink2);line-height:1.4;margin-top:6px;"></div>
      </div>
    </div>`;
  const interior = [...panel.querySelectorAll('details.acc')].find(d => d.textContent.includes('Интерьер'));
  panel.insertBefore(det, interior || null);

  document.getElementById('ct-ov').addEventListener('input', (e) => {
    CT.overhang = parseInt(e.target.value);
    document.getElementById('ct-ov-val').textContent = CT.overhang;
  });
  document.getElementById('ct-ts').addEventListener('input', (e) => {
    CT.texScale = parseInt(e.target.value);
    document.getElementById('ct-ts-val').textContent = CT.texScale;
    if (ctMat.map) ctSetRepeat(ctMat.map);
  });
})();

ctApplyLook();
ctRenderUI();
ctLoop();
