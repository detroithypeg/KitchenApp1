// ===== app5.js: шкафы (отдельный режим от кухни) =====
const WD_T = 16;
const WD_VAR = {
  swing: { name: 'Распашной', note: 'Двери на петлях, каждая не шире 600 мм', minW: 600, maxW: 4800, minD: 350, maxD: 700, defW: 2000, defD: 600 },
  coupe: { name: 'Купе', note: 'Раздвижные двери на рельсах, глубина от 550 мм', minW: 1000, maxW: 4000, minD: 550, maxD: 800, defW: 2000, defD: 600 },
  mezz:  { name: 'С антресолью', note: 'Распашные двери и верхний ярус', minW: 800, maxW: 4800, minD: 350, maxD: 700, defW: 2000, defD: 600 },
  combo: { name: 'С открытой секцией', note: 'Открытые полки сбоку и распашные двери', minW: 1000, maxW: 4800, minD: 350, maxD: 700, defW: 2400, defD: 550 },
  open:  { name: 'Гардеробная', note: 'Открытая система без дверей', minW: 800, maxW: 5000, minD: 350, maxD: 700, defW: 2400, defD: 500 }
};
const WD_ITEMS = {
  shelf:    { name: 'Полка', min: 150, max: 700, def: 320 },
  rod_long: { name: 'Штанга длинная', min: 1400, max: 1900, def: 1500 },
  rod_short:{ name: 'Штанга короткая', min: 900, max: 1300, def: 1000 },
  drawers:  { name: 'Ящики', min: 130, max: 300, def: 210 },
  pant:     { name: 'Пантограф AKS LIFT', min: 1000, max: 1500, def: 1100 },
  trouser:  { name: 'Брючница', min: 150, max: 300, def: 180 },
  shoes:    { name: 'Обувница', min: 150, max: 300, def: 200 }
};

const WD = { on: false, variant: 'swing', W: 2000, H: 2400, D: 600, plinth: 80, mezzH: 450, openSide: 'left', openW: 450, sections: [], sel: 0, group: null, model: null, saved: [], msg: '' };

// ==WDPURE==
function wdItemMin(it) { return it.t === 'drawers' ? it.n * 130 : WD_ITEMS[it.t].min; }
function wdItemMax(it) { return it.t === 'drawers' ? it.n * 300 : WD_ITEMS[it.t].max; }

function wdWidthMsg(t, sw) {
  sw = Math.round(sw);
  if (t === 'pant' && (sw < 540 || sw > 1210)) return 'Пантограф AKS LIFT подходит для секции шириной 540–1210 мм, сейчас ' + sw + ' мм.';
  if (t === 'trouser' && sw < 350) return 'Брючница: секция должна быть не уже 350 мм, сейчас ' + sw + ' мм.';
  if (t === 'shoes' && sw < 400) return 'Обувница: секция должна быть не уже 400 мм, сейчас ' + sw + ' мм.';
  if (t === 'drawers' && (sw < 300 || sw > 1200)) return 'Ящики: секция должна быть 300–1200 мм, сейчас ' + sw + ' мм.';
  if ((t === 'rod_long' || t === 'rod_short') && sw > 1200) return 'Штанга длиннее 1200 мм провисает: сделайте секцию уже или добавьте перегородку (сейчас ' + sw + ' мм).';
  return '';
}

function wdCompute() {
  const T = WD_T, W = WD.W, H = WD.H, D = WD.D, P = WD.plinth, v = WD.variant, mezz = (v === 'mezz');
  const iw = W - 2 * T, n = WD.sections.length;
  const yIn0 = P + T, yMezzB = mezz ? H - WD.mezzH - T : 0, yTop = mezz ? yMezzB : H - T, ih = yTop - yIn0;
  const avail = iw - (n - 1) * T;
  let fixed = 0, auto = 0;
  WD.sections.forEach(s => { if (s.w) fixed += s.w; else auto++; });
  const aw = auto ? Math.max(100, (avail - fixed) / auto) : 0;
  const secs = [];
  let x = T;
  WD.sections.forEach((s, i) => {
    let w = s.w ? s.w : aw;
    if (!auto && i === n - 1) w = avail - fixed + s.w;
    w = Math.max(100, w);
    secs.push({ x, w, y0: yIn0, y1: yTop, items: [], over: 0, free: 0, topOpen: false });
    x += w + T;
  });
  const warn = [];
  secs.forEach((sc, i) => {
    const its = WD.sections[i].items, k = its.length, span = sc.y1 - sc.y0;
    if (!k) { sc.free = span; return; }
    const sumH = its.reduce((a, b) => a + b.h, 0), availH = span - (k - 1) * T;
    let scale = 1;
    if (sumH > availH) { scale = Math.max(0.05, availH / sumH); sc.over = Math.ceil(sumH - availH); }
    let y = sc.y0;
    its.forEach(it => { const h = it.h * scale; sc.items.push({ t: it.t, n: it.n, h, y }); y += h + T; });
    sc.free = span - (sumH * scale + (k - 1) * T);
    if (sc.free >= 150 + T) sc.topOpen = true;
    else if (sc.free > 0) { sc.items[k - 1].h += sc.free; sc.free = 0; }
    if (sc.over) warn.push('Секция ' + (i + 1) + ': наполнение не помещается по высоте, не хватает ' + sc.over + ' мм.');
    its.forEach(it => { const m = wdWidthMsg(it.t, sc.w); if (m) warn.push('Секция ' + (i + 1) + ': ' + m); });
    if (sc.w > 800 && its.some(it => it.t === 'shelf')) warn.push('Секция ' + (i + 1) + ': полки ЛДСП 16 мм шире 800 мм могут прогибаться.');
  });
  if (avail - fixed < 100 * auto) warn.push('Секции слишком широкие для размера шкафа.');

  const doors = [];
  let slide = null;
  if (v === 'swing' || v === 'mezz' || v === 'combo') {
    let xa = 0, xb = W;
    if (v === 'combo' && n > 1) {
      if (WD.openSide === 'left') xa = secs[0].x + secs[0].w + T / 2;
      else xb = secs[n - 1].x - T / 2;
    }
    const rw = xb - xa;
    let N = rw <= 620 ? 1 : Math.ceil(rw / 600);
    if (N > 1 && N % 2) N++;
    const gap = 3, lw = (rw - 4 - gap * (N - 1)) / N;
    const bands = mezz
      ? [{ y: P + 2, h: H - WD.mezzH - P - 4, up: false }, { y: H - WD.mezzH + 1, h: WD.mezzH - 3, up: true }]
      : [{ y: P + 2, h: H - P - 4, up: false }];
    bands.forEach(b => {
      for (let i = 0; i < N; i++) {
        const left = (N === 1) ? !(v === 'combo' && WD.openSide === 'left') : (i % 2 === 0);
        doors.push({ x: xa + 2 + i * (lw + gap), w: lw, y: b.y, h: b.h, left, up: b.up });
      }
    });
  }
  if (v === 'coupe') {
    const N = Math.max(2, Math.min(5, Math.round(W / 900))), ov = 40;
    slide = { N, ov, tracks: N >= 5 ? 3 : 2, dw: (W - 4 + (N - 1) * ov) / N, y: P + 10, h: H - P - 20 };
  }

  const ds = (typeof HARDWARE !== 'undefined') ? (HARDWARE.drawer.find(q => q.id === currentDrawer) || HARDWARE.drawer[0]) : { style: 'wood' };
  const a = (w, h) => w * h / 1e6;
  const cnt = { body: 0, hdf: 0, front: 0, hinges: 0, handles: 0, drawers: 0, rodLen: 0, rods: 0, pant: 0, trouser: 0, shoes: 0, legs: 0, boards: 0, slideDoors: 0, hingeNote: '' };
  cnt.body += a(W, D) + a(iw, D) + 2 * a(H - P - T, D);
  cnt.boards += 2;
  cnt.hdf += a(W - 4, H - P - 4);
  if (n > 1) { cnt.body += (n - 1) * a(ih + (mezz ? (H - T) - (yMezzB + T) : 0), D); cnt.boards += n - 1; }
  if (mezz) { cnt.body += a(iw, D); cnt.boards += 1; }
  const Dd = D - 20;
  secs.forEach(sc => {
    const k = sc.items.length;
    const nb = k ? (k - 1) + (sc.topOpen ? 1 : 0) : 0;
    cnt.body += nb * a(sc.w, D - 20); cnt.boards += nb;
    sc.items.forEach(it => {
      if (it.t === 'drawers') {
        const fh = (it.h - (it.n + 1) * 3) / it.n, boxW = sc.w - 40, boxD = Dd - 50, boxH = Math.max(80, fh - 50);
        for (let j = 0; j < it.n; j++) {
          cnt.drawers++; cnt.handles++;
          cnt.body += a(boxW, boxD);
          if (ds.style === 'metal') cnt.body += a(boxW - 2 * ds.thk, Math.min(ds.sideH, fh - 30) - 10);
          else cnt.body += 2 * a(boxD, boxH) + a(boxW - 2 * T, boxH);
        }
        cnt.front += a(sc.w - 4, it.h - 6);
      } else if (it.t === 'rod_long' || it.t === 'rod_short') { cnt.rods++; cnt.rodLen += sc.w / 1000; }
      else if (it.t === 'pant') cnt.pant++;
      else if (it.t === 'trouser') cnt.trouser++;
      else if (it.t === 'shoes') cnt.shoes++;
    });
  });
  doors.forEach(d => { cnt.front += a(d.w, d.h); cnt.hinges += (typeof costHingeCount === 'function' ? costHingeCount(d.h) : 2); cnt.handles++; });
  if (slide) { cnt.front += slide.N * a(slide.dw, slide.h); cnt.handles += slide.N; cnt.slideDoors = slide.N; }
  if (P > 0) { cnt.front += a(W, P); cnt.legs = 2 * (2 + Math.max(0, Math.ceil(W / 800) - 1)); }
  return { secs, doors, slide, cnt, warn, yIn0, yTop, yMezzB, ih, mezz };
}

function wdCostCalc(Pr, keys, L) {
  const w = 1 + Pr.waste / 100, c = L.cnt;
  const cutF = keys.frontKey.indexOf('front_panel') === 0;
  const rows = [];
  const add = (group, name, qty, unit, price, note) => { if (qty > 0.0001) rows.push({ group, name, qty, unit, price, sum: qty * price, note: note || '' }); };
  add('Материалы', 'ЛДСП 16 мм (корпус), с отходами', c.body * w, 'м²', Pr.ldsp_body);
  add('Материалы', 'Распил и кромление корпуса', c.body, 'м²', Pr.cut_body);
  add('Материалы', 'ЛХДФ 3 мм (задняя стенка), с отходами', c.hdf * w, 'м²', Pr.hdf);
  add('Материалы', 'Фасады и цоколь, с отходами', c.front * w, 'м²', Pr[keys.frontKey]);
  if (cutF) add('Материалы', 'Распил и кромка фасадов', c.front, 'м²', Pr.cut_front);
  add('Фурнитура', 'Петли' + (keys.hingeName ? ': ' + keys.hingeName : ''), c.hinges, 'шт.', Pr[keys.hingeKey]);
  add('Фурнитура', 'Ручки', c.handles, 'шт.', Pr.handle);
  add('Фурнитура', 'Ящики: ' + (keys.drawerName || ''), c.drawers, 'шт.', Pr[keys.drawerKey]);
  add('Фурнитура', 'Ножки', c.legs, 'шт.', Pr.leg);
  add('Фурнитура', 'Евровинты', c.boards * 4, 'шт.', Pr.confirm);
  add('Фурнитура', 'Раздвижная система (комплект на дверь)', c.slideDoors, 'шт.', Pr.slide_door, Pr.slide_door ? '' : 'цена не задана');
  add('Наполнение AKS', 'Штанга AKS', c.rodLen, 'м.п.', Pr.rod_m);
  add('Наполнение AKS', 'Штангодержатели AKS', c.rods * 2, 'шт.', Pr.rod_holder);
  add('Наполнение AKS', 'Пантограф AKS LIFT', c.pant, 'шт.', Pr.pantograph);
  add('Наполнение AKS', 'Брючница выдвижная', c.trouser, 'шт.', Pr.trouser, Pr.trouser ? '' : 'цена не задана');
  add('Наполнение AKS', 'Обувница выдвижная', c.shoes, 'шт.', Pr.shoes, Pr.shoes ? '' : 'цена не задана');
  const cost = rows.reduce((s, x) => s + x.sum, 0);
  const markupSum = cost * Pr.markup / 100;
  return { rows, cost, markupSum, delivery: Pr.delivery, price: cost + markupSum + Pr.delivery };
}
// ==/WDPURE==

// ---- секции и наполнение по умолчанию ----
function wdSectionPreset(i, open) {
  if (open) return [{ t: 'shelf', h: 320 }, { t: 'shelf', h: 320 }, { t: 'shelf', h: 320 }, { t: 'shelf', h: 320 }, { t: 'shelf', h: 320 }];
  const k = i % 3;
  if (k === 0) return [{ t: 'rod_long', h: 1500 }];
  if (k === 1) return [{ t: 'drawers', n: 3, h: 630 }, { t: 'rod_short', h: 1000 }];
  return [{ t: 'shelf', h: 320 }, { t: 'shelf', h: 320 }, { t: 'shelf', h: 320 }, { t: 'shelf', h: 320 }];
}
function wdFitSection(sec, span) {
  while (sec.items.length) {
    const sum = sec.items.reduce((a, b) => a + b.h, 0) + (sec.items.length - 1) * WD_T;
    if (sum <= span) break;
    sec.items.pop();
  }
}
function wdInitSections() {
  const T = WD_T, iw = WD.W - 2 * T;
  const v = WD.variant;
  let n = Math.max(1, Math.round(iw / 800));
  if (v === 'combo') n = Math.max(2, Math.round((iw - WD.openW) / 800) + 1);
  n = Math.min(8, n);
  WD.sections = [];
  for (let i = 0; i < n; i++) {
    const isOpen = (v === 'combo') && ((WD.openSide === 'left' && i === 0) || (WD.openSide === 'right' && i === n - 1));
    const sec = { w: isOpen ? WD.openW : null, open: isOpen, items: [] };
    sec.items = wdSectionPreset(isOpen ? 0 : (i - ((v === 'combo' && WD.openSide === 'left') ? 1 : 0)), isOpen);
    WD.sections.push(sec);
  }
  WD.sel = 0;
  const L = wdCompute();
  WD.sections.forEach((s, i) => wdFitSection(s, L.secs[i].y1 - L.secs[i].y0));
}

// ---- построение 3D ----
function wdRod(g, x, w, y, D) {
  const r = cyl(12, Math.max(10, w - 8), railMat);
  r.rotation.z = Math.PI / 2;
  r.position.set(x + w / 2, y, D / 2);
  g.add(r);
  [x + 8, x + w - 30].forEach(hx => makeBox(22, 30, 34, railMat, hx, y + 2, D / 2 - 17, g));
}

function wdBuild() {
  if (WD.group) { scene.remove(WD.group); WD.group = null; }
  const L = wdCompute();
  WD.model = L;
  const T = WD_T, W = WD.W, H = WD.H, D = WD.D, P = WD.plinth, n = WD.sections.length;
  const g = new THREE.Group();
  g.userData.interactiveObjects = [];
  makeBox(W - 4, H - P - 4, 3, hdfMat, 2, P + 2, 0, g);
  makeBox(W, T, D, bodyMat, 0, P, 0, g);
  makeBox(T, H - P - T, D, bodyMat, 0, P + T, 0, g);
  makeBox(T, H - P - T, D, bodyMat, W - T, P + T, 0, g);
  makeBox(W - 2 * T, T, D, bodyMat, T, H - T, 0, g);
  if (P > 0) {
    const legGeo = new THREE.CylinderGeometry(20, 20, P, 16);
    const mids = Math.max(0, Math.ceil(W / 800) - 1);
    const xs = [50, W - 50];
    for (let i = 1; i <= mids; i++) xs.push(50 + (W - 100) * i / (mids + 1));
    xs.forEach(lx => [50, D - 70].forEach(lz => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.castShadow = true; leg.position.set(lx, P / 2, lz);
      g.add(leg);
    }));
    makeBox(W, P, T, doorMat, 0, 0, D - 50, g);
  }
  if (L.mezz) makeBox(W - 2 * T, T, D, bodyMat, T, L.yMezzB, 0, g);
  for (let i = 0; i < n - 1; i++) {
    const px = L.secs[i].x + L.secs[i].w;
    makeBox(T, L.yTop - L.yIn0, D, bodyMat, px, L.yIn0, 0, g);
    if (L.mezz) makeBox(T, (H - T) - (L.yMezzB + T), D, bodyMat, px, L.yMezzB + T, 0, g);
  }
  const ds = HARDWARE.drawer.find(q => q.id === currentDrawer) || HARDWARE.drawer[0];
  const Dd = D - 20;
  L.secs.forEach(sc => {
    const k = sc.items.length;
    sc.items.forEach((it, j) => {
      const yTopZone = it.y + it.h;
      if (j < k - 1 || sc.topOpen) makeBox(sc.w, T, D - 20, bodyMat, sc.x, yTopZone, 0, g);
      if (it.t === 'rod_long' || it.t === 'rod_short') wdRod(g, sc.x, sc.w, yTopZone - 50, D);
      else if (it.t === 'drawers') {
        const fh = (it.h - (it.n + 1) * 3) / it.n;
        for (let q = 0; q < it.n; q++) {
          const sg = new THREE.Group();
          sg.position.set(sc.x - T, 0, 0);
          sg.userData.interactiveObjects = [];
          addDrawerUnit(sg, sc.w + 2 * T, Dd, T, it.y + 3 + q * (fh + 3), fh, sc.w - 4, ds);
          const dg = sg.children[sg.children.length - 1];
          if (dg && dg.userData) dg.userData.openZ = Math.min(380, Dd - 120);
          sg.userData.interactiveObjects.forEach(o => g.userData.interactiveObjects.push(o));
          g.add(sg);
        }
      } else if (it.t === 'pant') {
        makeBox(12, 380, D - 140, railMat, sc.x + 6, yTopZone - 380, 70, g);
        makeBox(12, 380, D - 140, railMat, sc.x + sc.w - 18, yTopZone - 380, 70, g);
        wdRod(g, sc.x + 6, sc.w - 12, yTopZone - 380, D);
      } else if (it.t === 'trouser') {
        makeBox(sc.w - 40, 40, D - 100, railMat, sc.x + 20, it.y + 10, 40, g);
        makeBox(sc.w - 40, 60, 12, railMat, sc.x + 20, it.y + 10, D - 60, g);
      } else if (it.t === 'shoes') {
        makeBox(sc.w - 40, 30, D - 100, railMat, sc.x + 20, it.y + 10, 40, g);
        makeBox(sc.w - 40, 80, 12, railMat, sc.x + 20, it.y + 10, D - 60, g);
      }
    });
  });
  L.doors.forEach(d => {
    const hy = d.up ? 110 : Math.min(1050 - d.y, d.h - 110);
    if (d.left) addDoorLeaf(g, d.x, d.y, 0, d.w, d.h, T, D, 1, d.w - 18, hy, -Math.PI / 2);
    else addDoorLeaf(g, d.x + d.w, d.y, -d.w, d.w, d.h, T, D, -1, -d.w + 18, hy, Math.PI / 2);
  });
  if (L.slide) {
    const S = L.slide;
    makeBox(W - 4, 12, S.tracks * 20 + 10, railMat, 2, S.y + S.h, D, g);
    makeBox(W - 4, 8, S.tracks * 20 + 10, railMat, 2, S.y - 8, D, g);
    for (let i = 0; i < S.N; i++) {
      const sg = new THREE.Group(), t = i % S.tracks;
      sg.position.set(2 + i * (S.dw - S.ov), S.y, D + 4 + t * 20);
      const panel = makeBox(S.dw, S.h, T, doorMat, 0, 0, 0, sg);
      makeBox(S.dw, 22, T + 4, railMat, 0, 0, -2, sg);
      makeBox(S.dw, 22, T + 4, railMat, 0, S.h - 22, -2, sg);
      makeBox(22, S.h, T + 4, railMat, 0, 0, -2, sg);
      makeBox(22, S.h, T + 4, railMat, S.dw - 22, 0, -2, sg);
      makeHandle(sg, 'v', (i % 2 === 0) ? S.dw - 40 : 40, 1000 - S.y, 140);
      sg.userData = { type: 'slide', isOpen: false, targetX: 0, baseX: sg.position.x, openX: ((i < S.N / 2) ? 1 : -1) * (S.dw - S.ov) };
      panel.userData = { parentPivot: sg };
      g.userData.interactiveObjects.push(panel);
      g.add(sg);
    }
  }
  g.position.set((wallLength - W) / 2, 0, 0);
  scene.add(g);
  WD.group = g;
}

function wdAnim() {
  requestAnimationFrame(wdAnim);
  if (!WD.on || !WD.group) return;
  WD.group.traverse(o => {
    const d = o.userData;
    if (!d) return;
    if (d.type === 'door') o.rotation.y += (d.targetAngle - o.rotation.y) * 0.1;
    else if (d.type === 'drawer') o.position.z += (((d.baseZ || 500) + d.targetZ) - o.position.z) * 0.1;
    else if (d.type === 'slide') o.position.x += ((d.baseX + d.targetX) - o.position.x) * 0.1;
  });
}
wdAnim();

let wdDown = null;
renderer.domElement.addEventListener('pointerdown', (e) => { wdDown = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!WD.on || !WD.group || !wdDown) return;
  const moved = Math.hypot(e.clientX - wdDown.x, e.clientY - wdDown.y) > 6;
  wdDown = null;
  if (moved) return;
  setRay(e);
  const hits = raycaster.intersectObjects(WD.group.userData.interactiveObjects, false);
  if (!hits.length) return;
  const pv = hits[0].object.userData.parentPivot;
  if (!pv) return;
  const d = pv.userData;
  d.isOpen = !d.isOpen;
  if (d.type === 'door') d.targetAngle = d.isOpen ? (d.openAngle || -Math.PI / 2) : 0;
  else if (d.type === 'drawer') d.targetZ = d.isOpen ? d.openZ : 0;
  else if (d.type === 'slide') d.targetX = d.isOpen ? d.openX : 0;
});

// ---- размеры комнаты под шкаф ----
function wdFitRoom() {
  let ch = false;
  if (WD.W > wallLength) { document.getElementById('room-w').value = WD.W; ch = true; }
  if (WD.H + 100 > roomHeight) { document.getElementById('room-h').value = WD.H + 100; ch = true; }
  if (ch) applyRoom();
  controls.target.set(wallLength / 2, WD.H / 2, 250);
}

// ---- смета шкафа ----
function wdCostNow() {
  const L = WD.model || wdCompute();
  return wdCostCalc(costPrices, costGetKeys(), L);
}

// ---- интерфейс ----
const wdPanel = document.createElement('div');
wdPanel.className = 'sidebar-left';
wdPanel.style.display = 'none';
document.body.appendChild(wdPanel);

function wdEl(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; }
function wdBtn(text, fn, active, css) {
  const b = wdEl('div', 'padding:10px 12px;border-radius:14px;text-align:center;font-size:13px;font-weight:600;cursor:pointer;' + (css || ''), text);
  b.className = 'mat-tab' + (active ? ' active' : '');
  b.onclick = fn;
  return b;
}
function wdNum(label, val, min, max, step, fn) {
  const wrap = wdEl('div', 'margin-bottom:10px;');
  const lb = wdEl('label', '', label + ' (' + min + '–' + max + ')');
  const inp = wdEl('input', 'width:100%;padding:12px 14px;border:1px solid rgba(255,255,255,.8);border-radius:14px;box-sizing:border-box;font-size:15px;background:rgba(255,255,255,.6);');
  inp.type = 'number'; inp.value = Math.round(val); inp.min = min; inp.max = max; inp.step = step || 10;
  inp.onchange = () => {
    let v = parseFloat(inp.value);
    if (!isFinite(v)) v = val;
    v = Math.max(min, Math.min(max, v));
    inp.value = v;
    fn(v);
  };
  wrap.appendChild(lb); wrap.appendChild(inp);
  return wrap;
}

function wdSay(t) { WD.msg = t; const e = document.getElementById('wd-msg'); if (e) e.textContent = t; }

function wdItemUsed(sec) { return sec.items.reduce((a, b) => a + b.h, 0) + Math.max(0, sec.items.length - 1) * WD_T; }

function wdAddItem(t) {
  const L = WD.model || wdCompute(), sc = L.secs[WD.sel], sec = WD.sections[WD.sel];
  const wm = wdWidthMsg(t, sc.w);
  if (wm) { wdSay(wm); return; }
  const span = sc.y1 - sc.y0;
  const room = span - wdItemUsed(sec) - (sec.items.length ? WD_T : 0);
  const it = { t };
  if (t === 'drawers') {
    it.n = Math.max(1, Math.min(5, Math.floor(room / 130)));
    if (room < 130) { wdSay('Ящики не помещаются: нужно от 130 мм, свободно ' + Math.max(0, Math.floor(room)) + ' мм.'); return; }
    it.n = Math.min(3, it.n);
    it.h = Math.min(it.n * 210, Math.floor(room));
  } else {
    const def = WD_ITEMS[t];
    if (room < def.min) { wdSay(def.name + ' не помещается: нужно от ' + def.min + ' мм, свободно ' + Math.max(0, Math.floor(room)) + ' мм.'); return; }
    it.h = Math.min(def.def, Math.floor(room));
  }
  sec.items.push(it);
  wdSay('');
  wdRefresh();
}

function wdRefresh() { wdBuild(); wdRender(); }

function wdSetVariant(v) {
  const V = WD_VAR[v];
  WD.variant = v;
  WD.W = Math.max(V.minW, Math.min(V.maxW, WD.W));
  WD.D = Math.max(V.minD, Math.min(V.maxD, WD.D));
  if (v === 'coupe' && WD.W === 2000 && WD.D < 600) WD.D = 600;
  wdInitSections();
  wdFitRoom();
  wdSay('');
  wdRefresh();
}

function wdRender() {
  const p = wdPanel;
  const scrollTop = p.scrollTop;
  p.innerHTML = '';
  const head = wdEl('div', 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;');
  head.appendChild(wdEl('h2', 'margin:0;', 'Конструктор шкафов'));
  const hb = wdEl('button', '', 'Скрыть ✕'); hb.className = 'btn-small'; hb.onclick = () => { wdPanel.style.display = 'none'; wdShowBtn.style.display = 'block'; };
  head.appendChild(hb);
  p.appendChild(head);

  p.appendChild(wdEl('h3', '', 'Вариант'));
  Object.keys(WD_VAR).forEach(k => {
    const row = wdBtn(WD_VAR[k].name, () => wdSetVariant(k), WD.variant === k, 'text-align:left;margin-bottom:6px;');
    p.appendChild(row);
  });
  p.appendChild(wdEl('div', 'font-size:12px;color:var(--ink2);margin:2px 0 8px;', WD_VAR[WD.variant].note));

  const V = WD_VAR[WD.variant];
  p.appendChild(wdEl('h3', '', 'Размеры, мм'));
  p.appendChild(wdNum('Ширина', WD.W, V.minW, V.maxW, 10, v => { WD.W = v; wdFitRoom(); wdRefresh(); }));
  p.appendChild(wdNum('Высота', WD.H, 1800, 3000, 10, v => { WD.H = v; wdFitRoom(); wdRefresh(); }));
  p.appendChild(wdNum('Глубина', WD.D, V.minD, V.maxD, 10, v => { WD.D = v; wdRefresh(); }));
  p.appendChild(wdNum('Цоколь', WD.plinth, 0, 150, 10, v => { WD.plinth = v; wdRefresh(); }));
  if (WD.variant === 'mezz') p.appendChild(wdNum('Высота антресоли', WD.mezzH, 300, 700, 10, v => { WD.mezzH = v; wdRefresh(); }));
  if (WD.variant === 'combo') {
    p.appendChild(wdNum('Ширина открытой секции', WD.openW, 300, 700, 10, v => {
      WD.openW = v;
      const s = WD.sections.find(q => q.open); if (s) s.w = v;
      wdRefresh();
    }));
    const tabs = wdEl('div', 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;');
    [['left', 'Открытая слева'], ['right', 'Открытая справа']].forEach(([id, t]) => tabs.appendChild(wdBtn(t, () => { WD.openSide = id; wdInitSections(); wdRefresh(); }, WD.openSide === id)));
    p.appendChild(tabs);
  }

  const L = WD.model || wdCompute();
  const n = WD.sections.length;
  p.appendChild(wdEl('h3', '', 'Секции и перегородки'));
  const cr = wdEl('div', 'display:flex;gap:8px;align-items:center;margin-bottom:8px;');
  cr.appendChild(wdBtn('−', () => {
    if (n <= 1) return;
    const i = WD.sections.length - 1;
    if (WD.sections[i].open) WD.sections.splice(i - 1, 1); else WD.sections.splice(i, 1);
    WD.sel = Math.min(WD.sel, WD.sections.length - 1); wdRefresh();
  }, false, 'width:44px;'));
  cr.appendChild(wdEl('div', 'flex:1;text-align:center;font-weight:700;', n + ' секц. (' + (n - 1) + ' перегор.)'));
  cr.appendChild(wdBtn('+', () => {
    const minW = 300, avail = (WD.W - 2 * WD_T) - n * WD_T;
    if (avail / (n + 1) < minW) { wdSay('Ещё одна секция будет уже 300 мм.'); return; }
    const sec = { w: null, open: false, items: [] };
    const at = (WD.variant === 'combo' && WD.openSide === 'right') ? n - 1 : n;
    WD.sections.splice(at, 0, sec);
    sec.items = wdSectionPreset(at, false);
    WD.sections.forEach(s => { if (!s.open) s.w = null; });
    wdRefresh();
    const L2 = WD.model; wdFitSection(sec, L2.secs[at].y1 - L2.secs[at].y0); wdRefresh();
  }, false, 'width:44px;'));
  p.appendChild(cr);
  p.appendChild(wdBtn('Авторазбивка по ширине', () => { wdInitSections(); wdSay(''); wdRefresh(); }, false, 'margin-bottom:8px;'));

  const chips = wdEl('div', 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;');
  L.secs.forEach((sc, i) => chips.appendChild(wdBtn((i + 1) + ' · ' + Math.round(sc.w), () => { WD.sel = i; wdRender(); }, WD.sel === i, 'padding:8px 10px;')));
  p.appendChild(chips);

  const sec = WD.sections[WD.sel], sc = L.secs[WD.sel];
  if (sec && sc) {
    const box = wdEl('div', 'background:rgba(255,255,255,.3);border:1px solid rgba(255,255,255,.75);padding:12px;border-radius:18px;margin-bottom:10px;');
    box.appendChild(wdEl('div', 'font-size:13px;font-weight:700;color:var(--accent);margin-bottom:8px;', 'Секция ' + (WD.sel + 1) + (sec.open ? ' (открытая)' : '')));
    box.appendChild(wdNum('Ширина секции (внутри)', sc.w, 200, 1400, 10, v => { sec.w = v; wdRefresh(); }));
    const auto = wdBtn('Ширина по умолчанию', () => { if (!sec.open) { sec.w = null; wdRefresh(); } }, false, 'margin:-4px 0 10px;font-size:12px;');
    box.appendChild(auto);
    sec.items.forEach((it, j) => {
      const def = WD_ITEMS[it.t];
      const row = wdEl('div', 'border-top:1px solid rgba(255,255,255,.6);padding:8px 0;');
      row.appendChild(wdEl('div', 'font-size:13px;font-weight:600;margin-bottom:6px;', (j + 1) + '. ' + def.name + (it.t === 'drawers' ? ' ×' + it.n : '')));
      const ctr = wdEl('div', 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;');
      const hin = wdEl('input', 'width:84px;padding:8px;border:1px solid rgba(255,255,255,.8);border-radius:12px;font-size:14px;background:rgba(255,255,255,.6);box-sizing:border-box;');
      hin.type = 'number'; hin.value = Math.round(it.h); hin.step = 10;
      hin.onchange = () => {
        let v = parseFloat(hin.value); if (!isFinite(v)) v = it.h;
        v = Math.max(wdItemMin(it), Math.min(wdItemMax(it), v));
        const rest = wdItemUsed(sec) - it.h;
        if (rest + v > sc.y1 - sc.y0) { wdSay('Не помещается: максимум ' + Math.floor(sc.y1 - sc.y0 - rest) + ' мм.'); hin.value = Math.round(it.h); return; }
        it.h = v; wdSay(''); wdRefresh();
      };
      ctr.appendChild(hin); ctr.appendChild(wdEl('span', 'font-size:12px;color:var(--ink2);', 'мм'));
      if (it.t === 'drawers') {
        ctr.appendChild(wdBtn('−', () => { if (it.n > 1) { it.n--; it.h = Math.max(wdItemMin(it), it.n * 210); wdRefresh(); } }, false, 'width:36px;padding:8px 0;'));
        ctr.appendChild(wdBtn('+', () => {
          const nh = Math.min((it.n + 1) * 210, wdItemMax({ t: 'drawers', n: it.n + 1 }));
          if (it.n >= 5 || wdItemUsed(sec) - it.h + nh > sc.y1 - sc.y0) { wdSay('Ещё один ящик не помещается.'); return; }
          it.n++; it.h = nh; wdSay(''); wdRefresh();
        }, false, 'width:36px;padding:8px 0;'));
      }
      ctr.appendChild(wdBtn('↑', () => { if (j > 0) { [sec.items[j - 1], sec.items[j]] = [sec.items[j], sec.items[j - 1]]; wdRefresh(); } }, false, 'width:36px;padding:8px 0;'));
      ctr.appendChild(wdBtn('↓', () => { if (j < sec.items.length - 1) { [sec.items[j + 1], sec.items[j]] = [sec.items[j], sec.items[j + 1]]; wdRefresh(); } }, false, 'width:36px;padding:8px 0;'));
      ctr.appendChild(wdBtn('✕', () => { sec.items.splice(j, 1); wdRefresh(); }, false, 'width:36px;padding:8px 0;'));
      row.appendChild(ctr);
      box.appendChild(row);
    });
    const free = Math.max(0, Math.floor(sc.free));
    box.appendChild(wdEl('div', 'font-size:12px;color:' + (sc.over ? '#c0392b' : 'var(--ink2)') + ';margin:8px 0;', sc.over ? ('Не хватает по высоте: ' + sc.over + ' мм') : ('Свободно сверху: ' + free + ' мм (внутри ' + Math.round(sc.y1 - sc.y0) + ' мм)')));
    box.appendChild(wdEl('div', 'font-size:12px;font-weight:700;color:var(--ink2);margin:8px 0 6px;', 'Добавить в секцию'));
    const add = wdEl('div', 'display:grid;grid-template-columns:1fr 1fr;gap:6px;');
    [['shelf', 'Полка'], ['rod_long', 'Штанга длинная'], ['rod_short', 'Штанга короткая'], ['drawers', 'Ящики'], ['pant', 'Пантограф AKS'], ['trouser', 'Брючница'], ['shoes', 'Обувница']].forEach(([t, nme]) => {
      add.appendChild(wdBtn('+ ' + nme, () => wdAddItem(t), false, 'font-size:12px;padding:10px 6px;'));
    });
    box.appendChild(add);
    p.appendChild(box);
  }
  const msg = wdEl('div', 'font-size:12px;color:#c0392b;min-height:16px;margin-bottom:6px;', WD.msg);
  msg.id = 'wd-msg';
  p.appendChild(msg);
  L.warn.forEach(t => p.appendChild(wdEl('div', 'font-size:12px;color:#b9770e;margin-bottom:4px;', '⚠ ' + t)));

  p.appendChild(wdEl('h3', '', 'Стоимость'));
  const c = wdCostNow();
  const cb = wdEl('div', 'padding:12px;border-radius:18px;background:rgba(255,255,255,.45);font-size:14px;');
  const line = (a, b, css) => { const r = wdEl('div', 'display:flex;justify-content:space-between;' + (css || '')); r.appendChild(wdEl('span', '', a)); r.appendChild(wdEl('b', '', b)); cb.appendChild(r); };
  line('Себестоимость', costFmt(c.cost));
  line('Наценка ' + costPrices.markup + '%', costFmt(c.markupSum), 'margin-top:4px;color:var(--ink2);');
  line('Доставка', costFmt(c.delivery), 'margin-top:4px;color:var(--ink2);');
  line('Цена для клиента', costFmt(c.price), 'margin-top:8px;font-size:17px;color:var(--accent);');
  p.appendChild(cb);
  p.appendChild(wdBtn('Подробная смета', wdOpenCost, false, 'margin-top:8px;'));
  p.scrollTop = scrollTop;
}

// ---- подробная смета шкафа ----
const wdCostModal = document.createElement('div');
wdCostModal.style.cssText = costModal.style.cssText;
wdCostModal.style.width = 'min(700px,94vw)';
wdCostModal.style.zIndex = '62';
wdCostModal.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;"><h2 style="margin:0;">Смета шкафа</h2><div style="display:flex;gap:8px;"><button class="btn-small" id="wd-csv">Скачать CSV</button><button class="btn-small" id="wd-cost-close">Закрыть ✕</button></div></div><div id="wd-cost-body" style="overflow:auto;flex:1;min-height:0;"></div>';
document.body.appendChild(wdCostModal);
function wdOpenCost() {
  const c = wdCostNow();
  let h = '<table style="width:100%;border-collapse:collapse;font-size:13px;">', g = '';
  c.rows.forEach(x => {
    if (x.group !== g) { g = x.group; h += '<tr><td colspan="4" style="padding:12px 8px 4px;font-size:11px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.8px;">' + g + '</td></tr>'; }
    h += '<tr style="border-top:1px solid rgba(255,255,255,.6);">' + costTd(x.name + (x.note ? ' <span style="color:#c0392b;">(' + x.note + ')</span>' : '')) + costTd(costQty(x.qty) + ' ' + x.unit, true) + costTd(costFmt(x.price), true) + costTd(costFmt(x.sum), true, true) + '</tr>';
  });
  h += '</table><div style="margin-top:14px;padding:14px;border-radius:18px;background:rgba(255,255,255,.45);font-size:14px;">' +
    '<div style="display:flex;justify-content:space-between;"><span>Себестоимость</span><b>' + costFmt(c.cost) + '</b></div>' +
    '<div style="display:flex;justify-content:space-between;margin-top:4px;color:var(--ink2);"><span>Наценка ' + costPrices.markup + '%</span><span>' + costFmt(c.markupSum) + '</span></div>' +
    '<div style="display:flex;justify-content:space-between;margin-top:4px;color:var(--ink2);"><span>Доставка</span><span>' + costFmt(c.delivery) + '</span></div>' +
    '<div style="display:flex;justify-content:space-between;margin-top:8px;font-size:18px;color:var(--accent);"><b>Цена для клиента</b><b>' + costFmt(c.price) + '</b></div></div>' +
    '<div style="font-size:11px;color:var(--ink2);margin-top:10px;line-height:1.4;">Цены меняются в окне «💰 Смета» → «Цены» (в режиме кухни). Количество петель, ручек и ящиков совпадает с нарисованным.</div>';
  document.getElementById('wd-cost-body').innerHTML = h;
  wdCostModal.style.display = 'flex';
}
document.getElementById('wd-cost-close').onclick = () => { wdCostModal.style.display = 'none'; };
document.getElementById('wd-csv').onclick = () => {
  const c = wdCostNow();
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  let csv = '\ufeff' + ['Группа', 'Позиция', 'Количество', 'Ед.', 'Цена', 'Сумма'].map(q).join(';') + '\n';
  c.rows.forEach(x => { csv += [x.group, x.name, costQty(x.qty), x.unit, Math.round(x.price), Math.round(x.sum)].map(q).join(';') + '\n'; });
  csv += ['', 'Себестоимость', '', '', '', Math.round(c.cost)].map(q).join(';') + '\n';
  csv += ['', 'Наценка %', '', '', '', costPrices.markup].map(q).join(';') + '\n';
  csv += ['', 'Доставка', '', '', '', Math.round(c.delivery)].map(q).join(';') + '\n';
  csv += ['', 'Цена для клиента', '', '', '', Math.round(c.price)].map(q).join(';') + '\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'smeta-shkaf.csv';
  a.click();
};

// ---- переключатель режимов ----
const wdModeBtn = document.createElement('button');
wdModeBtn.className = 'btn-small';
wdModeBtn.textContent = '🚪 Шкафы';
wdModeBtn.style.cssText = 'position:absolute;top:128px;left:calc(50% + 110px);z-index:11;font-weight:700;min-height:48px;padding:0 20px;';
document.body.appendChild(wdModeBtn);
const wdShowBtn = document.createElement('button');
wdShowBtn.className = 'btn-small';
wdShowBtn.textContent = 'Шкаф ▸';
wdShowBtn.style.cssText = 'position:absolute;top:16px;left:16px;z-index:11;display:none;font-weight:700;min-height:48px;padding:0 20px;';
wdShowBtn.onclick = () => { wdPanel.style.display = 'flex'; wdShowBtn.style.display = 'none'; };
document.body.appendChild(wdShowBtn);

function wdKitchenSidebar() { return document.querySelector('.sidebar-left'); }
function wdEnter() {
  if (WD.on) return;
  WD.on = true;
  WD.saved = modules.splice(0);
  WD.saved.forEach(m => scene.remove(m));
  selectModule(null);
  ctGroup.visible = false;
  wdKitchenSidebar().style.display = 'none';
  document.getElementById('show-left').style.display = 'none';
  costBtn.style.display = 'none';
  wdModeBtn.textContent = '🍳 Кухня';
  if (!WD.sections.length) wdInitSections();
  wdPanel.style.display = 'flex';
  wdShowBtn.style.display = 'none';
  wdFitRoom();
  wdRefresh();
}
function wdExit() {
  if (!WD.on) return;
  WD.on = false;
  if (WD.group) { scene.remove(WD.group); WD.group = null; }
  WD.saved.forEach(m => { scene.add(m); modules.push(m); });
  WD.saved = [];
  ctGroup.visible = true;
  wdPanel.style.display = 'none';
  wdShowBtn.style.display = 'none';
  wdKitchenSidebar().style.display = 'flex';
  costBtn.style.display = 'block';
  wdModeBtn.textContent = '🚪 Шкафы';
  controls.target.set(wallLength / 2, 450, 250);
}
wdModeBtn.onclick = () => { if (WD.on) wdExit(); else wdEnter(); };

(function wdHooks() {
  const prev = window.setPresent;
  if (typeof prev === 'function') {
    window.setPresent = function (on) {
      const r = prev(on);
      wdModeBtn.style.display = on ? 'none' : 'block';
      if (WD.on) {
        wdKitchenSidebar().style.display = 'none';
        document.getElementById('show-left').style.display = 'none';
        costBtn.style.display = 'none';
        if (on) { wdPanel.style.display = 'none'; wdShowBtn.style.display = 'none'; }
        else wdPanel.style.display = 'flex';
      }
      return r;
    };
  }
})();

// ---- связь с проектами ----
window.wdActive = () => WD.on || WD.sections.length > 0;
window.wdKitchenModules = () => (WD.on ? WD.saved : modules);
window.wdExitMode = () => wdExit();
window.wdEnterMode = () => wdEnter();
window.wdExport = () => JSON.parse(JSON.stringify({ variant: WD.variant, W: WD.W, H: WD.H, D: WD.D, plinth: WD.plinth, mezzH: WD.mezzH, openSide: WD.openSide, openW: WD.openW, sections: WD.sections, sel: WD.sel, on: WD.on }));
window.wdImport = (c) => {
  if (!c) return;
  ['variant', 'W', 'H', 'D', 'plinth', 'mezzH', 'openSide', 'openW', 'sections', 'sel'].forEach(k => { if (c[k] !== undefined) WD[k] = c[k]; });
  if (c.on) wdEnter();
};
