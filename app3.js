// ===== app3.js: столешницы с текстурами =====
const CT_BASE = ['door1', 'door2', 'drawers2', 'drawers3', 'corner', 'sink', 'sink1', 'drawerDoor1', 'drawerDoor2', 'oven', 'open', 'bottle', 'hob'];

const CT_TYPES = {
  post: {
    name: 'Постформинг', thicks: [38, 28, 26], thick: 38, rough: 0.4,
    note: 'ДСП с облицовкой HPL, стандартная толщина 38 мм (бывает 28 и 26), глубина 600 мм, торец с радиусом.',
    decors: [
      { n: 'Белый', base: '#f3f3f1', pat: 'solid' }, { n: 'Светло-серый', base: '#c9c9c6', pat: 'solid' },
      { n: 'Графит', base: '#3b3b3d', pat: 'solid' }, { n: 'Бетон', base: '#9d9c98', pat: 'speckle', acc: '#6f6e6a' },
      { n: 'Дуб', base: '#b8946a', pat: 'wood', acc: '#8a6a46' }, { n: 'Мрамор', base: '#ecebe7', pat: 'veins', acc: '#8a8a8a' },
      { n: 'Чёрный матовый', base: '#1d1d1f', pat: 'solid' }, { n: 'Орех', base: '#5a4332', pat: 'wood', acc: '#3a2a1e' }
    ]
  },
  compact: {
    name: 'Компакт-плита', thicks: [12], thick: 12, rough: 0.5,
    note: 'Компакт-плита HPL 12 мм, тёмный сердечник виден на торце, глубина обычно 600 мм.',
    decors: [
      { n: 'Белый', base: '#f2f2f0', pat: 'solid' }, { n: 'Серый', base: '#8d8f91', pat: 'solid' },
      { n: 'Антрацит', base: '#3a3d40', pat: 'solid' }, { n: 'Чёрный', base: '#17181a', pat: 'solid' },
      { n: 'Бетон', base: '#a2a19d', pat: 'speckle', acc: '#706f6b' }, { n: 'Дуб', base: '#b39065', pat: 'wood', acc: '#85663f' },
      { n: 'Мрамор', base: '#eceae6', pat: 'veins', acc: '#858585' }
    ]
  },
  stone: {
    name: 'Искусственный камень', thicks: [20, 30, 40], thick: 30, rough: 0.3,
    note: 'Акриловый камень: плита 12 мм, видимая кромка набирается подклейкой полосы до 20, 30 или 40 мм.',
    decors: [
      { n: 'Белый', base: '#f1efe9', pat: 'speckle', acc: '#dcd8cf' }, { n: 'Бежевый', base: '#d9cdb6', pat: 'speckle', acc: '#b8a98c' },
      { n: 'Серый', base: '#b3b3b0', pat: 'speckle', acc: '#85857f' }, { n: 'Чёрный', base: '#202022', pat: 'speckle', acc: '#3a3a3d' },
      { n: 'Мрамор', base: '#efeeea', pat: 'veins', acc: '#9b9b9b' }, { n: 'Графит', base: '#55575a', pat: 'speckle', acc: '#7a7c80' }
    ]
  },
  quartz: {
    name: 'Кварц', thicks: [12, 20, 30], thick: 20, rough: 0.2,
    note: 'Кварцевый агломерат: слэбы 12, 20 и 30 мм, кромка со снятой фаской.',
    decors: [
      { n: 'Белый кварц', base: '#eeeeec', pat: 'speckle', acc: '#cfcfcb' }, { n: 'Серый', base: '#9b9c9d', pat: 'speckle', acc: '#c7c8c9' },
      { n: 'Бежевый', base: '#d6c9b0', pat: 'speckle', acc: '#a89a7d' }, { n: 'Чёрный Галакси', base: '#19191b', pat: 'speckle', acc: '#8a8a92' },
      { n: 'Карра', base: '#efefed', pat: 'veins', acc: '#7d7d80' }, { n: 'Бетон', base: '#8a8985', pat: 'speckle', acc: '#b5b4b0' }
    ]
  }
};

const CT = { on: true, type: 'post', thick: 38, decor: 0, overhang: 20, splash: false, texScale: 800, custom: null };
const ctMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
const ctCoreMat = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: 0.7 });
const ctGroup = new THREE.Group();
scene.add(ctGroup);

// ---- список декоров: встроенные + файлы из папки + своё фото ----
function ctDecorList() {
  const T = CT_TYPES[CT.type];
  const files = (typeof CT_DECORS !== 'undefined') ? CT_DECORS.filter(d => d.type === CT.type) : [];
  const list = T.decors.concat(files.map(d => ({ n: d.name, base: d.color || '#cccccc', pat: 'file', file: d.file, scaleMm: d.scaleMm })));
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
function ctSetRepeat(tex) { tex.repeat.set(1 / CT.texScale, 1 / CT.texScale); }

function ctApplyLook() {
  const d = ctCurrentDecor();
  ctMat.roughness = CT_TYPES[CT.type].rough;
  CT.texScale = d.scaleMm || 800;
  const id = ++ctApplyId;

  if (d.pat === 'solid') {
    setSurface(ctMat, d.base);
  } else if (d.pat === 'file' || d.pat === 'custom') {
    setSurface(ctMat, d.base);
    const url = (d.pat === 'custom') ? d.url : 'textures/countertops/' + encodeURI(d.file);
    new THREE.TextureLoader().load(url, (tex) => {
      if (id !== ctApplyId) return;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      ctSetRepeat(tex);
      setSurface(ctMat, 0xffffff, tex);
    }, undefined, () => {});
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
    r.depth = Math.max(...r.mods.map(m => modGap(m.userData) + m.userData.D + m.userData.T)) + CT.overhang;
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
  return runs;
}

// ---- геометрия ----
function ctTopT() { return CT.type === 'stone' ? 12 : CT.thick; }

function ctShape(depth, t) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (CT.type === 'stone') {
    const h = CT.thick - 12, w = Math.max(10, Math.min(CT.overhang, 30)), r = 3;
    s.lineTo(depth - w, 0); s.lineTo(depth - w, -h); s.lineTo(depth, -h); s.lineTo(depth, t - r);
    s.quadraticCurveTo(depth, t, depth - r, t);
  } else if (CT.type === 'post') {
    const r = Math.min(10, t - 2);
    s.lineTo(depth, 0); s.lineTo(depth, t - r); s.quadraticCurveTo(depth, t, depth - r, t);
  } else {
    const c = (CT.type === 'quartz') ? 2 : 1;
    s.lineTo(depth, 0); s.lineTo(depth, t - c); s.lineTo(depth - c, t);
  }
  s.lineTo(0, t); s.lineTo(0, 0);
  return s;
}

function ctMakeRun(depth, L) {
  const t = ctTopT();
  const geo = new THREE.ExtrudeGeometry(ctShape(depth, t), { depth: L, bevelEnabled: false, curveSegments: 5 });
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, ctMat);
  mesh.position.x = L;
  const holder = new THREE.Group();
  holder.add(mesh);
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
  holder.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.raycast = () => {}; } });
  return holder;
}

function ctRebuild() {
  while (ctGroup.children.length) {
    const g = ctGroup.children[0];
    g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    ctGroup.remove(g);
  }
  let total = 0, area = 0, topH = 0, count = 0;
  if (CT.on) {
    ctLayout().forEach(r => {
      const L = r.end - r.start;
      if (L < 20) return;
      const holder = ctMakeRun(r.depth, L);
      if (r.wall === 'left') { holder.rotation.y = Math.PI / 2; holder.position.set(0, r.baseY, r.start + L); }
      else if (r.wall === 'right') { holder.rotation.y = -Math.PI / 2; holder.position.set(wallLength, r.baseY, r.start); }
      else holder.position.set(r.start, r.baseY, 0);
      ctGroup.add(holder);
      total += L; area += L * r.depth / 1e6; count++;
      topH = Math.max(topH, r.baseY + ctTopT());
    });
  }
  const info = document.getElementById('ct-info');
  if (info) {
    info.textContent = (CT.on && count)
      ? 'Секций: ' + count + ', длина ' + Math.round(total) + ' мм, площадь ≈ ' + area.toFixed(2) + ' м², верх от пола ' + Math.round(topH) + ' мм'
      : (CT.on ? 'Нет подходящих тумб' : '');
  }
}

let ctLastSig = '', ctLastBuild = 0;
function ctSignature() {
  return JSON.stringify([CT.on, CT.type, CT.thick, CT.overhang, CT.splash, wallLength, roomDepth,
    modules.map(m => { const u = m.userData; return [u.type, u.wall, u.s, u.W, u.fp, u.D, u.T, u.H, u.Legs_H]; })]);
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
function ctSetDecor(i) { CT.decor = i; ctApplyLook(); ctRenderUI(); }
function ctSetSplash(v) { CT.splash = v; ctRenderUI(); }
function ctLoadCustom(input) {
  if (!input.files || !input.files[0]) return;
  CT.custom = { n: 'Своё фото', base: '#cccccc', pat: 'custom', url: URL.createObjectURL(input.files[0]), scaleMm: 1000 };
  CT.decor = ctDecorList().length - 1;
  ctApplyLook(); ctRenderUI();
}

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
  list.forEach((d, i) => {
    const s = document.createElement('div');
    s.className = 'color-circle' + (i === Math.min(CT.decor, list.length - 1) ? ' active' : '');
    s.title = d.n;
    if (d.pat === 'file') s.style.background = `${d.base} url("textures/countertops/${encodeURI(d.file)}") center/cover`;
    else if (d.pat === 'custom') s.style.background = `url("${d.url}") center/cover`;
    else s.style.background = d.base;
    s.onclick = () => ctSetDecor(i);
    grid.appendChild(s);
  });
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
        <div id="ct-decor-name" style="font-size:12px;color:#444;margin:-6px 0 10px;"></div>
        <label style="display:block;margin-bottom:10px;"><span style="display:block;margin-bottom:4px;">Своя текстура (фото):</span>
          <input type="file" accept="image/*" onchange="ctLoadCustom(this)" style="font-size:11px;width:100%;"></label>
        <div id="ct-ts-box">
          <label>Масштаб рисунка: <span id="ct-ts-val">800</span> мм</label>
          <input type="range" id="ct-ts" min="200" max="2000" step="50" value="800">
        </div>
        <label style="margin-top:10px;">Свес спереди: <span id="ct-ov-val">20</span> мм</label>
        <input type="range" id="ct-ov" min="0" max="50" step="5" value="20">
        <label style="margin-top:10px;">Бортик 50 мм у стены</label>
        <div class="mat-tabs">
          <div class="mat-tab" id="ct-sp-off" onclick="ctSetSplash(false)">Нет</div>
          <div class="mat-tab" id="ct-sp-on" onclick="ctSetSplash(true)">Есть</div>
        </div>
        <div id="ct-info" style="font-size:12px;color:#444;"></div>
        <div id="ct-note" style="font-size:11px;color:#888;line-height:1.4;margin-top:6px;"></div>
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
