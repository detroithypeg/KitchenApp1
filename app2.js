// ===== app2.js: интерфейс, перетаскивание, палитры, экспорт, запуск =====
const $ = id => document.getElementById(id);
const r1 = v => Math.round(v * 10) / 10;

function clearActive(el) {
  el.parentElement.querySelectorAll('.color-circle').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
}

const MODNAMES = { door1: '1 дверь', door2: '2 двери', drawers2: '2 ящика', drawers3: '3 ящика', bottle: 'бутылочница', sink: 'под мойку', sink1: 'под мойку, 1 фасад', hob2: 'под варочную, 2 ящика', hob3: 'под варочную, 3 ящика', hobDoor: 'под варочную, распашной', drawerDoor1: 'ящик + 1 дверь', drawerDoor2: 'ящик + 2 двери', oven: 'под духовку', open: 'открытая секция', corner: 'угловой', tower: 'пенал: духовка + СВЧ', tallFridge: 'пенал под холодильник', cargo: 'пенал-карго', pantry: 'пенал-кладовая', tallUtility: 'пенал хозяйственный', tallDrawers: 'пенал с ящиками', towerOven: 'пенал под духовку', tallOpen: 'пенал открытый', wall1: 'верх, 1 дверь', wall2: 'верх, 2 двери', wallLift: 'верх с подъёмником', wallFold: 'верх складной фасад', wallParallel: 'верх параллельный подъём', wallPull: 'верх выдвижной (iMove)', wallDry: 'верх с сушкой', wallGlass: 'верх витрина', wallOpen: 'верх открытый', wallBoiler: 'верх на столешнице (под котёл)', wallHood: 'верх со встроенной вытяжкой', dishwasher: 'посудомоечная машина', wallCorner: 'верх угловой', wallCorner2: 'верх угловой с двумя дверями', mezz: 'антресоль' };
const MODRNG = { door1: [300, 600], door2: [600, 1000], bottle: [150, 300], sink: [600, 1200], sink1: [400, 600], hob2: [600, 900], hob3: [600, 900], hobDoor: [600, 900], drawerDoor1: [300, 600], drawerDoor2: [600, 1000], oven: [600, 600], open: [150, 600], corner: [1000, 1230], tower: [600, 600], tallFridge: [600, 600], cargo: [150, 600], pantry: [400, 900], tallUtility: [400, 600], tallDrawers: [300, 900], towerOven: [600, 600], tallOpen: [300, 900], wall1: [300, 600], wall2: [600, 1000], wallLift: [300, 1200], wallFold: [300, 1200], wallParallel: [300, 1200], wallPull: [300, 900], wallDry: [400, 1000], wallGlass: [300, 1000], wallOpen: [150, 1200], wallBoiler: [300, 800], wallHood: [500, 900], dishwasher: [450, 600], wallCorner: [670, 900], wallCorner2: [900, 1200], mezz: [600, 1200] };
function canFlip(u) {
  const gt = geoType(u.type, u.W);
  return gt === 'door1' || u.type === 'wall1' || u.type === 'sink1' || u.type === 'drawerDoor1' || u.type === 'tallFridge' || u.type === 'tallUtility' || u.type === 'towerOven' || (isCorner(u.type) && u.type !== 'wallCorner2') || (u.type === 'tower' && u.upper !== 'double') || (u.type === 'wallBoiler' && boilerN(u) === 1) || (u.type === 'wallHood' && u.W <= 600);
}
function findSpot(m) {
  const u = m.userData, F = footW(u), layer = layerOf(u);
  for (const wall of ['back', 'left', 'right']) {
    const [lo, hi] = wallRange(m, wall);
    if (hi - lo < 0 || (wall !== 'back' && hi < lo + 0)) continue;
    const occ = modules.filter(o => o !== m && o.userData.wall === wall && layerOf(o.userData) === layer);
    const cands = [lo];
    occ.forEach(o => cands.push(o.userData.s + footW(o.userData)));
    cands.sort((a, b) => a - b);
    for (const c of cands) {
      if (c < lo - 0.5 || c > hi + 0.5) continue;
      if (occ.every(o => !(c < o.userData.s + footW(o.userData) - 0.5 && c + F > o.userData.s + 0.5))) return { wall, s: Math.round(c) };
    }
  }
  return null;
}

// ---- модули ----
const UPCFG = { wall1: { D: 300, H: 720, Y: 1400 }, wall2: { D: 300, H: 720, Y: 1400 }, wallLift: { D: 300, H: 720, Y: 1400 }, wallFold: { D: 300, H: 720, Y: 1400 }, wallParallel: { D: 300, H: 480, Y: 1400 }, wallPull: { D: 300, H: 720, Y: 1400 }, wallDry: { D: 300, H: 720, Y: 1400 }, wallGlass: { D: 300, H: 720, Y: 1400 }, wallOpen: { D: 300, H: 720, Y: 1400 }, wallHood: { D: 300, H: 570, Y: 1550 }, wallCorner: { D: 300, H: 720, Y: 1400 }, wallCorner2: { D: 300, H: 720, Y: 1400 }, mezz: { D: 560, H: 400, Y: 2100 } };
function addModule(type, defaultW, side) {
  const up = (layerOf({ type }) === 'up');
  const group = new THREE.Group();
  let c = UPCFG[type];
  if (c && (type === 'wallCorner' || type === 'wallCorner2' || type === 'wallHood' || type === 'wallDry')) {
    const ref = modules.find(o => /^(wall1|wall2|wallOpen|wallGlass|wallLift|wallFold)$/.test(o.userData.type));
    if (ref) c = Object.assign({}, c, { D: ref.userData.D });
  }
  if (type === 'wallBoiler') {
    const ups = modules.filter(o => layerOf(o.userData) === 'up' && o.userData.type !== 'wallBoiler' && o.userData.type !== 'mezz');
    const topLine = ups.length ? Math.max(...ups.map(o => o.userData.mountY + o.userData.H)) : 2120;
    const dRef = ups.length ? ups[0].userData.D : 300;
    c = { D: dRef, H: Math.max(300, Math.min(1300, Math.round((topLine - boilerY()) / 10) * 10)), Y: 0 };
  }
  Object.assign(group.userData, { side: side || 'left', wall: 'back', s: 0, fp: 'none', liftMech: ({ wallFold: 'blum_hf', wallParallel: 'blum_hl' })[type] || 'none', mountY: c ? Math.min(c.Y, roomHeight - c.H) : 0 });
  if (c) {
    buildModuleGeometry(group, type, defaultW, c.H, c.D, 16, 0);
  } else {
    const depth = isTall(type) ? 560 : 500;
    buildModuleGeometry(group, type, defaultW, type === 'tower' ? 2100 : (isTall(type) ? Math.min(2100, roomHeight - 150) : 760), depth);
  }
  const spot = findSpot(group);
  if (spot) { group.userData.wall = spot.wall; group.userData.s = spot.s; }
  else {
    group.userData.s = Math.max(0, firstFreeAlong(group, 'back'));
    setTimeout(() => alert('Свободного места нужной ширины нет. Модуль поставлен в конец, сдвиньте или уменьшите соседние.'), 50);
  }
  placeModule(group);
  scene.add(group);
  modules.push(group);
  selectModule(group);
}

function showCat(c) {
  ['low', 'up', 'tall'].forEach(k => {
    $('catg-' + k).style.display = (k === c) ? 'block' : 'none';
    $('cat-' + k).classList.toggle('active', k === c);
  });
}

function fillGlassUI() {
  const gt = document.getElementById('glass-type'), gf = document.getElementById('glass-frame');
  if (!gt || !gf || gt.options.length) return;
  GLASS_TYPES.forEach(g => { const o = document.createElement('option'); o.value = g.id; o.textContent = g.name; gt.appendChild(o); });
  ARISTO_FRAMES.forEach(f => { const o = document.createElement('option'); o.value = f.id; o.textContent = f.name; gf.appendChild(o); });
}
fillGlassUI();
function rebuildSel() {
  const m = selectedModule; if (!m) return;
  const u = m.userData;
  buildModuleGeometry(m, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
  placeModule(m);
  selectModule(m);
}
function setGlass(id) { if (!selectedModule || selectedModule.userData.type !== 'wallGlass') return; selectedModule.userData.glass = id; rebuildSel(); }
function setGlassFrame(id) { if (!selectedModule || selectedModule.userData.type !== 'wallGlass') return; selectedModule.userData.frame = id; rebuildSel(); }
const WALL_MECH_KIND = { wallLift: 1, wallFold: 1, wallParallel: 1 };
const MOTION_NAMES = { flap: 'откидывается вверх', upover: 'откидывается вверх над шкафом', parallel: 'поднимается параллельно шкафу', fold: 'складывается пополам вверх' };
function fillWallMech(type, cur) {
  const sel = $('wall-mech');
  sel.innerHTML = '';
  fillSelect(sel, LIFT_OPTIONS);
  sel.value = cur || 'none';
  if (sel.value !== (cur || 'none')) sel.value = 'none';
}
function setWallMech(id) {
  const m = selectedModule;
  if (!m || !WALL_MECH_KIND[m.userData.type]) return;
  m.userData.liftMech = id;
  const u = m.userData;
  buildModuleGeometry(m, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
  placeModule(m);
  selectModule(m);
}
function updateWallMechInfo(m) {
  const u = m.userData, opt = LIFT_OPTIONS.find(o => o.id === u.liftMech) || LIFT_OPTIONS[0];
  const el = $('wall-mech-info');
  if (opt.id === 'none') { el.textContent = 'Механизм не выбран. Выберите модель, чтобы проверить высоту корпуса и вес фасада.'; return; }
  const hIn = u.H - 2 * u.T, w = (u.W - 4) * (u.H - 4) * u.T * 1e-9 * 700 + 0.3;
  const okH = hIn >= opt.hMin && hIn <= opt.hMax;
  const okW = opt.wMax >= 99 || (w >= opt.wMin && w <= opt.wMax);
  let t = opt.brand + ' ' + opt.name + ': фасад ' + MOTION_NAMES[opt.motion || 'flap'] + '. Высота корпуса ' + opt.hMin + '–' + opt.hMax + ' мм' + (opt.wMax < 99 ? ', вес фасада ' + String(opt.wMin).replace('.', ',') + '–' + String(opt.wMax).replace('.', ',') + ' кг' : '') + '. ';
  t += 'У вас: внутренняя высота ' + Math.round(hIn) + ' мм, фасад ≈ ' + w.toFixed(1).replace('.', ',') + ' кг. ';
  t += (okH && okW) ? 'Подходит.' : (!okH ? 'Высота вне диапазона.' : 'Вес вне диапазона.');
  el.textContent = t;
}

function setCornerSide(side) {
  if (!selectedModule || !isCorner(selectedModule.userData.type)) return;
  const u = selectedModule.userData;
  u.side = side;
  buildModuleGeometry(selectedModule, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
  selectModule(selectedModule);
}

const FP_ORDER = ['none', 'left', 'right'];
const FP_NAMES = { none: 'нет', left: 'слева', right: 'справа' };
function cycleFalsePanel() {
  if (!selectedModule || isCorner(selectedModule.userData.type)) return;
  const cur = selectedModule.userData.fp || 'none';
  setFalsePanel(FP_ORDER[(FP_ORDER.indexOf(cur) + 1) % FP_ORDER.length]);
}
function setFalsePanel(v) {
  if (!selectedModule || isCorner(selectedModule.userData.type)) return;
  const m = selectedModule, u = m.userData;
  u.fp = v;
  if (v !== 'none' && typeof CT_BASE !== 'undefined' && CT_BASE.indexOf(u.type) >= 0) u.apron = true;
  buildModuleGeometry(m, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
  const [lo, hi] = wallRange(m, m.userData.wall);
  m.userData.s = Math.max(lo, Math.min(hi, m.userData.s));
  placeModule(m);
  selectModule(m);
  clampSides();
}

function toggleHandleSide() {
  const m = selectedModule;
  if (!m) return;
  const u = m.userData;
  if (!canFlip(u)) return;
  u.upperHandle = (u.upperHandle === 'left') ? 'right' : 'left';
  buildModuleGeometry(m, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
  placeModule(m);
  selectModule(m);
}

function deleteSelectedModule() {
  if (!selectedModule) return;
  scene.remove(selectedModule);
  const i = modules.indexOf(selectedModule);
  if (i > -1) modules.splice(i, 1);
  selectModule(null);
}

function selectModule(mod) {
  selectedModule = mod;
  const panel = $('selected-panel');
  if (!mod) { panel.style.display = 'none'; return; }
  panel.style.display = 'block';
  const u = mod.userData, type = u.type;
  const names = MODNAMES;
  $('sel-title').innerText = 'Модуль: ' + (names[type] || '');

  const iw = $('input-mod-w');
  const RNG = MODRNG[type] || [300, 1200];
  iw.min = RNG[0]; iw.max = RNG[1]; iw.step = 10; iw.value = u.W; $('val-mod-w').innerText = u.W;
  const upLayer = (layerOf(u) === 'up');
  $('wall-box').style.display = upLayer ? 'block' : 'none';
  if (upLayer) {
    const ihw = $('input-wall-h'), iy = $('input-wall-y');
    ihw.min = 300; ihw.max = (type === 'mezz') ? 600 : 1000; ihw.value = u.H; $('val-wall-h').innerText = u.H;
    iy.min = 1000; iy.max = Math.max(1000, Math.floor((roomHeight - u.H) / 10) * 10); iy.value = u.mountY; $('val-wall-y').innerText = u.mountY;
  }

  $('glass-box').style.display = (type === 'wallGlass') ? 'block' : 'none';
  if (type === 'wallGlass') { $('glass-type').value = u.glass || 'clear'; $('glass-frame').value = u.frame || 'mdf'; }
  const wk = WALL_MECH_KIND[type];
  $('wall-mech-box').style.display = wk ? 'block' : 'none';
  if (wk) { fillWallMech(type, u.liftMech); updateWallMechInfo(mod); }

  const fwSel = facadeWidths(u);
  $('facade-info').innerText = 'Ширина фасада: ' + fwSel.map(r1).join(' + ') + ' мм';
  $('corner-side').style.display = isCorner(type) ? 'block' : 'none';
  $('side-left').classList.toggle('active', u.side === 'left');
  $('side-right').classList.toggle('active', u.side === 'right');
  const fpVisible = !isCorner(type);
  const canHand = canFlip(u);
  $('fp-btn').style.display = fpVisible ? 'block' : 'none';
  $('hand-btn').style.display = canHand ? 'block' : 'none';
  $('opt-row').style.display = (fpVisible || canHand) ? 'flex' : 'none';
  $('fp-btn').textContent = 'Вставка ' + fpw(u) + ' мм' + { none: '', left: ' ←', right: ' →' }[u.fp || 'none'];
  $('fp-btn').classList.toggle('on', (u.fp || 'none') !== 'none');
  $('hand-btn').textContent = 'Ручка ' + (u.upperHandle === 'left' ? '←' : '→');

  $('tower-box').style.display = (type === 'tower') ? 'block' : 'none';
  if (type === 'tower') {
    towerClamp(u);
    const ih = $('input-mod-h');
    ih.min = u.lift ? 2100 : 2000; ih.value = u.H + u.Legs_H;
    $('val-mod-h').innerText = u.H + u.Legs_H;
    $('up-single').classList.toggle('active', u.upper !== 'double');
    $('up-double').classList.toggle('active', u.upper === 'double');

    $('lift-check').checked = !!u.lift;
    $('lift-box').style.display = u.lift ? 'block' : 'none';
    const il = $('input-lift-h');
    il.max = Math.min(600, Math.floor((u.H - 1404.5 - 300) / 10) * 10);
    il.value = u.liftH; $('val-lift-h').innerText = u.liftH;
    $('lift-mech').value = u.liftMech || 'none';
    $('lo-handle').classList.toggle('active', u.liftOpen !== 'push');
    $('lo-push').classList.toggle('active', u.liftOpen === 'push');
    updateLiftInfo(mod);

    $('shelf-on').classList.toggle('active', !!u.shelves);
    $('shelf-off').classList.toggle('active', !u.shelves);
    $('shelf-box').style.display = u.shelves ? 'block' : 'none';
    $('input-shelf-gap').value = u.shelfGap;
    $('input-shelf-gap').step = (u.shelfStep === 1) ? 1 : 10;
    $('val-shelf-gap').innerText = u.shelfGap;
    [1, 10, 32].forEach(v => $('step-' + v).classList.toggle('active', (u.shelfStep || 10) === v));
    const lay = towerShelfLayout(u);
    const same = Math.abs(lay.maxGap - lay.minGap) < 0.5;
    $('shelf-info').textContent = (lay.n > 0)
      ? 'Полок: ' + lay.n + ', просвет ' + (same ? Math.round(lay.gap) : Math.round(lay.minGap) + '–' + Math.round(lay.maxGap)) + ' мм' + (lay.outOfRange ? ' ⚠ вне диапазона 280–400 мм' : '')
      : 'Секция ≈ ' + Math.round(lay.Hi) + ' мм' + (lay.Hi > 400 ? ' ⚠ нет раскладки с просветом 280–400 мм' : ' — полки не нужны');

    $('facade-info').innerText = 'Глубина 560 + зазор 1 + фасад 16 = 577 мм. Ящик 567 × 357 мм. Верхний фасад: ' + fwSel.map(r1).join(' + ') +
      ' × ' + r1(towerFacadeH(u)) + ' мм' + (u.lift ? '. Подъёмный: ' + (u.W - 4) + ' × ' + u.liftH + ' мм' : '');
  }
}

$('input-mod-w').addEventListener('input', (e) => {
  if (!selectedModule) return;
  const m = selectedModule, u = m.userData;
  $('val-mod-w').innerText = e.target.value;
  buildModuleGeometry(m, u.type, parseInt(e.target.value), u.H, u.D, u.T, u.Legs_H);
  const [lo, hi] = wallRange(m, m.userData.wall);
  m.userData.s = Math.max(lo, Math.min(hi, m.userData.s));
  placeModule(m);
  clampSides();
  $('facade-info').innerText = 'Ширина фасада: ' + facadeWidths(m.userData).map(r1).join(' + ') + ' мм';
});

function rebuildWall(m) {
  const u = m.userData;
  buildModuleGeometry(m, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
  placeModule(m);
  selectModule(m);
}
$('input-wall-h').addEventListener('input', (e) => {
  const m = selectedModule;
  if (!m || layerOf(m.userData) !== 'up') return;
  const u = m.userData;
  u.H = parseInt(e.target.value);
  u.mountY = Math.min(u.mountY, roomHeight - u.H);
  rebuildWall(m);
});
$('input-wall-y').addEventListener('input', (e) => {
  const m = selectedModule;
  if (!m || layerOf(m.userData) !== 'up') return;
  m.userData.mountY = parseInt(e.target.value);
  placeModule(m);
  $('val-wall-y').innerText = e.target.value;
});

function applyRoom() {
  wallLength = Math.max(1500, parseInt($('room-w').value) || 3000);
  roomDepth = Math.max(1000, parseInt($('room-d').value) || 2500);
  roomHeight = Math.max(2000, parseInt($('room-h').value) || 2600);
  buildRoom();
  modules.forEach(m => {
    const [lo, hi] = wallRange(m, m.userData.wall);
    m.userData.s = Math.max(lo, Math.min(hi, m.userData.s));
    placeModule(m);
  });
  if (selectedModule) selectModule(selectedModule);
}
['room-w', 'room-d', 'room-h'].forEach(id => $(id).addEventListener('change', applyRoom));

// ---- пенал ----
function rebuildTower(m) {
  const u = m.userData;
  buildModuleGeometry(m, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
  placeModule(m);
  if (u.H + u.Legs_H > roomHeight) {
    roomHeight = u.H + u.Legs_H + 50;
    $('room-h').value = roomHeight;
    buildRoom();
  }
  selectModule(m);
}
const isTower = () => selectedModule && selectedModule.userData.type === 'tower';

function setTowerUpper(v) {
  if (!isTower()) return;
  const u = selectedModule.userData;
  u.upper = v;
  rebuildTower(selectedModule);
}
function setShelves(v) { if (!isTower()) return; selectedModule.userData.shelves = v; rebuildTower(selectedModule); }
function setShelfStep(v) { if (!isTower()) return; selectedModule.userData.shelfStep = v; rebuildTower(selectedModule); }
function setLift(on) { if (!isTower()) return; const u = selectedModule.userData; u.lift = on; towerClamp(u); rebuildTower(selectedModule); }
function setLiftMech(id) { if (!isTower()) return; selectedModule.userData.liftMech = id; rebuildTower(selectedModule); }
function setLiftOpen(v) { if (!isTower()) return; selectedModule.userData.liftOpen = v; rebuildTower(selectedModule); }

$('input-mod-h').addEventListener('input', (e) => {
  if (!isTower()) return;
  const u = selectedModule.userData;
  u.H = parseInt(e.target.value) - u.Legs_H;
  towerClamp(u);
  rebuildTower(selectedModule);
});
$('input-lift-h').addEventListener('input', (e) => {
  if (!isTower()) return;
  const u = selectedModule.userData;
  u.liftH = parseInt(e.target.value);
  towerClamp(u);
  rebuildTower(selectedModule);
});
$('input-shelf-gap').addEventListener('input', (e) => {
  if (!isTower()) return;
  selectedModule.userData.shelfGap = parseInt(e.target.value);
  rebuildTower(selectedModule);
});

function toggleLiftFacade() {
  if (!selectedModule || !selectedModule.liftPivot) return;
  const pv = selectedModule.liftPivot;
  pv.userData.isOpen = !pv.userData.isOpen;
  pv.userData.targetAngle = pv.userData.isOpen ? pv.userData.openAngle : 0;
}

function updateLiftInfo(m) {
  const u = m.userData;
  const opt = LIFT_OPTIONS.find(o => o.id === u.liftMech) || LIFT_OPTIONS[0];
  const w = liftFacadeWeight(u);
  let t = 'Вес фасада ≈ ' + w.toFixed(1) + ' кг (оценка).';
  if (opt.id !== 'none') {
    const okH = u.liftH >= opt.hMin && u.liftH <= opt.hMax, okW = w >= opt.wMin && w <= opt.wMax;
    t += ' ' + opt.store + ': фасад ' + opt.hMin + '–' + opt.hMax + ' мм, ' + opt.wMin + '–' + opt.wMax + ' кг. ';
    t += (okH && okW) ? '✔ Подходит.' : ('⚠ ' + (!okH ? 'Высота вне диапазона. ' : '') + (!okW ? 'Вес вне диапазона.' : ''));
    if (opt.price) t += ' Цена ' + opt.price + ' ₽.';
  }
  $('lift-mech-info').textContent = t;
}

function hideLiftInfo() { $('lift-card').style.display = 'none'; }

function showLiftInfo(m) {
  if (!m || m.userData.type !== 'tower' || !m.userData.lift) return;
  const u = m.userData;
  const opt = LIFT_OPTIONS.find(o => o.id === u.liftMech) || LIFT_OPTIONS[0];
  $('lift-card-title').textContent = opt.name;
  $('lift-card-store').textContent = opt.store ? opt.store + (opt.price ? ' · ' + opt.price + ' ₽' : '') : 'Без привязки к магазину';
  $('lift-card-desc').textContent = opt.desc;
  $('lift-card-fact').textContent = 'Ваш фасад: ' + (u.W - 4) + ' × ' + u.liftH + ' мм, вес ≈ ' + liftFacadeWeight(u).toFixed(1) +
    ' кг. Открывание: ' + (u.liftOpen === 'push' ? 'Push to open' : 'ручка') + '.';
  const img = $('lift-card-photo'), np = $('lift-card-nophoto');
  img.style.display = 'none';
  np.style.display = 'block';
  np.textContent = opt.photo ? 'Фото не найдено: положите файл models/lifts/' + opt.photo : 'Фото не добавлено';
  if (opt.photo) {
    img.onload = () => { img.style.display = 'block'; np.style.display = 'none'; };
    img.onerror = () => {};
    img.src = 'models/lifts/' + opt.photo;
  }
  const a = $('lift-card-link');
  a.style.display = opt.url ? 'inline' : 'none';
  a.href = opt.url || '#';
  $('lift-card').style.display = 'block';
}

// ---- панели и режим показа ----
function updateViewOffset() {
  const wide = window.innerWidth >= 1200;
  const leftOpen = document.querySelector('.sidebar-left').style.display !== 'none';
  const rightOpen = $('right-panel').style.display !== 'none';
  const left = leftOpen ? (wide ? 340 : 260) : 0, right = rightOpen ? (wide ? 300 : 250) : 0;
  camera.setViewOffset(window.innerWidth, window.innerHeight, -(left - right) / 2, 0, window.innerWidth, window.innerHeight);
}
function toggleLeft(show) {
  document.body.classList.toggle('cat-open', !!show);
  document.querySelector('.sidebar-left').style.display = show ? 'flex' : 'none';
  $('show-left').style.display = show ? 'none' : 'block';
  updateViewOffset();
}
function toggleRight(show) {
  $('right-panel').style.display = show ? 'flex' : 'none';
  $('show-right').style.display = show ? 'none' : 'block';
  updateViewOffset();
}
function setPresent(on) {
  presentMode = on;
  if (on) {
    selectModule(null); hideLiftInfo();
    toggleLeft(false); toggleRight(false);
    $('show-left').style.display = 'none'; $('show-right').style.display = 'none';
    $('present-btn').style.display = 'none'; $('exit-present').style.display = 'block';
    document.querySelector('.hint-bar').style.display = 'none';
  } else {
    toggleLeft(false);
    if (window.innerWidth >= 1200) toggleRight(true); else $('show-right').style.display = 'block';
    $('present-btn').style.display = 'flex'; $('exit-present').style.display = 'none';
    document.querySelector('.hint-bar').style.display = '';
  }
  modules.forEach(m => m.traverse(o => { if (o.isSprite) o.visible = !on; }));
}

// ---- отделка ----
const FRONT_DEFAULT_HTML = $('front-palette').innerHTML;
const RAL_GROUPS = [
  { name: 'Белые', items: [['9016', 'Транспортный белый', '#F6F6F6'], ['9010', 'Белый', '#FFFFFF'], ['9003', 'Сигнальный белый', '#F4F4F4'], ['9001', 'Кремово-белый', '#E9E0D2'], ['9002', 'Серо-белый', '#D7D5CB'], ['1013', 'Жемчужно-белый', '#EAE6CA'], ['1015', 'Светлая слоновая кость', '#E6D2B5']] },
  { name: 'Серые', items: [['7035', 'Светло-серый', '#D7D7D7'], ['7047', 'Телегрей 4', '#D0D0D0'], ['7044', 'Шелково-серый', '#CAC4B0'], ['7038', 'Агатовый серый', '#B4B8B0'], ['7040', 'Серое окно', '#9DA3A6'], ['7037', 'Пыльно-серый', '#7D7F7D'], ['7036', 'Платиново-серый', '#7F7679'], ['7039', 'Кварцево-серый', '#6C6960'], ['7033', 'Цементно-серый', '#7D8471'], ['7015', 'Сланцево-серый', '#51565C']] },
  { name: 'Графит и чёрные', items: [['7016', 'Антрацитово-серый', '#373F43'], ['7024', 'Графитовый серый', '#474A51'], ['7021', 'Чёрно-серый', '#2F3234'], ['7022', 'Умбра серый', '#4C4A44'], ['9011', 'Графитовый чёрный', '#1C1C1C'], ['9005', 'Насыщенно-чёрный', '#0E0E10']] },
  { name: 'Бежевые и коричневые', items: [['1019', 'Серо-бежевый', '#A48F7A'], ['1001', 'Бежевый', '#C2B078'], ['1035', 'Жемчужно-бежевый', '#A29985'], ['8025', 'Бледно-коричневый', '#755847'], ['8024', 'Бежево-коричневый', '#795038'], ['8017', 'Шоколадно-коричневый', '#45322E'], ['8019', 'Серо-коричневый', '#403A3A']] },
  { name: 'Зелёные', items: [['6021', 'Бледно-зелёный', '#89AC76'], ['6019', 'Пастельно-зелёный', '#B7D9B1'], ['6011', 'Резедово-зелёный', '#587246'], ['6005', 'Зелёный мох', '#2F4538'], ['6009', 'Пихтовый зелёный', '#27352A'], ['6028', 'Сосновый зелёный', '#2C5545']] },
  { name: 'Синие', items: [['5024', 'Пастельно-синий', '#5D9B9B'], ['5014', 'Голубино-синий', '#6C7C98'], ['5023', 'Дальний синий', '#49678D'], ['5011', 'Стально-синий', '#1A2B3C'], ['5002', 'Ультрамариновый', '#20214F'], ['5013', 'Кобальтовый синий', '#1E213D']] },
  { name: 'Красные и тёплые', items: [['3015', 'Светло-розовый', '#E1A6AD'], ['3005', 'Винно-красный', '#59191F'], ['3011', 'Коричнево-красный', '#792423'], ['3009', 'Оксид красный', '#6D342D'], ['3020', 'Транспортный красный', '#CC0605'], ['2004', 'Чисто-оранжевый', '#E75B12'], ['1003', 'Сигнально-жёлтый', '#F9A800']] }
];

function buildRalPalette() {
  const box = $('front-palette');
  box.innerHTML = ''; box.classList.add('decor-grid');
  RAL_GROUPS.forEach(g => {
    const h = document.createElement('div');
    h.textContent = g.name;
    h.style.cssText = 'grid-column:1/-1;font-size:12px;font-weight:700;color:var(--ink2);text-transform:uppercase;margin-top:6px;';
    box.appendChild(h);
    g.items.forEach(([code, name, hex]) => {
      const full = 'RAL ' + code + ' — ' + name;
      const c = addSwatch(box, { name: full, label: code + ' ' + name, color: hex, kind: 'solid' }, (d, el) => { clearActive(el); surfaceColor(doorMat, hex); $('front-name').textContent = full; });
      c.dataset.tint = hex.toLowerCase();
    });
  });
}

function setMaterialType(tab, type) {
  tab.parentElement.querySelectorAll('.mat-tab').forEach(t => t.classList.remove('active'));
  tab.classList.add('active');
  doorMat.roughness = { 'МДФ Эмаль': 0.35, 'МДФ Пленка': 0.45, 'Дерево': 0.6 }[type] || 0.5;
  if (type === 'МДФ Эмаль') buildRalPalette(); else if (type === 'Дерево') buildWoodPalette(); else buildFilmPalette();
  $('front-name').textContent = '';
}
const FILM_COLORS = [['Дуб Натуральный', '#c49a62', 'Дуб'], ['Белый Матовый', '#fcfcfc'], ['Графит Soft', '#2f3640'], ['Кашемир', '#dcdde1'], ['Тёмный Орех', '#4b382a', 'Дуб'], ['Синий Глубокий', '#192a56'], ['Антрацит Серый', '#57606f'], ['Оливковый', '#556b2f']];
function tintTile(box, name, hex, wood) {
  const w = wood && woodDecor(wood), d = { name, color: hex, kind: w ? 'wood' : 'solid' };
  if (w) Object.assign(d, { url: thumbUrl(w), tint: hex });
  const el = addSwatch(box, d, (x, el) => {
    clearActive(el); $('front-name').textContent = name;
    if (w) surfaceDecor(doorMat, w, parseInt(hex.slice(1), 16)); else surfaceColor(doorMat, hex);
  });
  el.dataset.tint = hex.toLowerCase();
  return el;
}
function buildFilmPalette() { const b = $('front-palette'); b.innerHTML = ''; b.classList.add('decor-grid'); FILM_COLORS.forEach(c => tintTile(b, c[0], c[1], c[2])); }
let woodPick = 'Дуб';
function buildWoodPalette() {
  const b = $('front-palette'); b.innerHTML = ''; b.classList.add('decor-grid');
  const open = document.createElement('button'); open.type = 'button'; open.className = 'mat-tab active wood-open'; open.textContent = 'Подобрать фасад из массива'; open.onclick = () => boraOpen(); b.append(open);
  const t = document.createElement('div'); t.className = 'mat-tabs three'; t.style.gridColumn = '1/-1';
  Object.keys(WOOD_MAPS).forEach(w => { const x = document.createElement('button'); x.type = 'button'; x.className = 'mat-tab' + (w === woodPick ? ' active' : ''); x.textContent = w; x.onclick = () => { woodPick = w; buildWoodPalette(); }; t.append(x); });
  b.append(t);
  BORA_STAINS.forEach(s => tintTile(b, s[0], s[1], woodPick));
}
function setFrontColor(hex, el) { clearActive(el); surfaceColor(doorMat, hex); $('front-name').textContent = el.title || ''; }
function setBodyColor(hex, el) { clearActive(el); setSurface(bodyMat, hex); }
function setHandleColor(hex, roughness, metalness, el) {
  clearActive(el);
  handleMat.color.setHex(hex); handleMat.roughness = roughness; handleMat.metalness = metalness;
}

function setHandleModel(id, el) {
  el.parentElement.querySelectorAll('.mat-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  currentHandle = id;
  const t = HANDLE_TYPES.find(x => x.id === id);
  if (t && t.glb) loadGLB('models/handles/' + t.glb.file, rebuildAll);
  rebuildAll();
}
HANDLE_TYPES.forEach((t, i) => {
  const d = document.createElement('div');
  d.className = 'mat-tab' + (i === 0 ? ' active' : '');
  d.textContent = t.name;
  d.onclick = () => setHandleModel(t.id, d);
  $('handle-models').appendChild(d);
});

let ldspTarget = 'front';
function setLdspTarget(t, el) {
  el.parentElement.querySelectorAll('.mat-tab').forEach(x => x.classList.remove('active'));
  el.classList.add('active');
  ldspTarget = t;
}
// ---- библиотека декоров: лёгкие текстуры в настоящем размере (textures/lib, готовит make_textures.py) ----
const texCache = {}, nfc = (s) => String(s || '').normalize('NFC');
const WOOD_MAPS = { 'Дуб': 'oak', 'Ясень': 'ash', 'Бук': 'beech' };
const woodDecor = (wood) => ({ name: wood, file: 'wood/' + WOOD_MAPS[wood], kind: 'wood', tex: 'wood-' + WOOD_MAPS[wood], w: 1170, h: 2520, gain: 255 / 210, color: '#c49a62' });
const DECOR_INDEX = {};
[typeof LAMARTY_DECORS !== 'undefined' ? LAMARTY_DECORS : [], typeof LDSP_DECORS !== 'undefined' ? LDSP_DECORS : [], typeof MDF_AGT !== 'undefined' ? MDF_AGT : [], Object.keys(WOOD_MAPS).map(woodDecor)]
  .forEach(l => l.forEach(d => { DECOR_INDEX[nfc(d.file)] = d; }));
function decorMeta(d) { return DECOR_INDEX[nfc(d.file)] || d; }
function thumbUrl(d) { return d.tex ? 'textures/lib/t/' + d.tex + '.webp' : ''; }
function loadDecorTexture(d0, done) {
  const d = decorMeta(d0), key = d.tex || nfc(d.file);
  const apply = (tex) => {
    const w = d.w || d.scaleMm || 1000, h = d.h || w * (tex.image ? tex.image.height / tex.image.width : 1);
    tex.wrapS = tex.wrapT = d.mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    tex.repeat.set(1000 / w, 1000 / h);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tex.__gain = d.gain || 1;
    done(tex);
  };
  if (d.kind === 'solid' && !d.tex) { done(null); return; }
  if (texCache[key]) { apply(texCache[key]); return; }
  // декор, для которого ещё не запускали make_textures.py, берём из исходной папки
  const url = d.tex ? 'textures/lib/' + d.tex + '.webp' : 'textures/ldsp/' + encodeURI(d.file);
  new THREE.TextureLoader().load(url, (tex) => { texCache[key] = tex; apply(tex); }, undefined, () => done(null));
}
// декор на материал; tint — цвет морилки для карт массива. Побеждает последний выбор, даже если картинка пришла позже.
const surfTicket = new Map();
function surfaceDecor(mat, d0, tint) {
  const d = decorMeta(d0), id = (surfTicket.get(mat) || 0) + 1;
  surfTicket.set(mat, id);
  const flat = (d.kind === 'solid' && !d.tex) || !d.file;
  if (flat) { setSurface(mat, d.color || '#ffffff'); return; }
  loadDecorTexture(d, (tex) => {
    if (surfTicket.get(mat) !== id) return;
    setSurface(mat, tint !== undefined && d.gain ? tint : (tex ? 0xffffff : (d.color || '#cccccc')), tex);
  });
}
function surfaceColor(mat, color) { surfTicket.set(mat, (surfTicket.get(mat) || 0) + 1); setSurface(mat, color); }
function finishRough(d, def) { const n = d.name + ' ' + (d.finish || ''); return /\bHG\b|глян/i.test(n) ? 0.07 : /\bST\b|матов|matt/i.test(n) ? 0.62 : /порист|поры|рустик|дуб/i.test(d.finish || '') ? 0.6 : def; }
function decorCaption(d) {
  return d.name + (d.finish ? ' · ' + d.finish : '') + (d.price ? ' · лист 16 мм ' + d.price.toLocaleString('ru-RU') + ' ₽' : '') + (d.old ? ' · выводится' : '');
}
function applyDecor(d, el) {
  clearActive(el);
  $('decor-name').textContent = decorCaption(d);
  const mat = (ldspTarget === 'body') ? bodyMat : doorMat;
  mat.roughness = finishRough(d, 0.5);
  surfaceDecor(mat, d);
}
function applyHdf(d, el) {
  clearActive(el);
  $('hdf-name').textContent = d.name;
  surfaceDecor(hdfMat, d);
}
function isHdfDecor(d) { return /^(ЛХДФ|ХДФ|ЛМДФ)/i.test(nfc(d.name)); }
function addSwatch(grid, d, handler, active) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'color-circle decor-tile' + (active ? ' active' : '');
  b.title = d.name; b.dataset.file = nfc(d.file); b.dataset.kind = d.kind || 'solid'; b.dataset.q = nfc(d.name).toLowerCase();
  const pic = document.createElement('span'); pic.className = 'dt-pic'; pic.style.background = d.color || '#dddddd';
  if (d.tex || d.url) {
    const im = document.createElement('img');
    im.loading = 'lazy'; im.decoding = 'async'; im.alt = ''; im.src = d.url || thumbUrl(d); pic.append(im);
    if (d.tint) { im.style.mixBlendMode = 'multiply'; pic.style.background = d.tint; }
  }
  const t = document.createElement('span'); t.className = 'dt-name'; t.textContent = d.label || d.name.replace(/^Lamarty /, '');
  b.append(pic, t);
  b.onclick = () => handler(d, b);
  grid.appendChild(b);
  return b;
}
// поиск и группы над сеткой декоров
const DECOR_KINDS = [['', 'Все'], ['wood', 'Дерево'], ['solid', 'Однотонные'], ['stone', 'Камень, ткань']];
function decorFilter(host, grid) {
  const box = document.createElement('div'); box.className = 'decor-filter';
  const inp = document.createElement('input'); inp.type = 'search'; inp.placeholder = 'Код или название'; inp.setAttribute('aria-label', 'Поиск декора');
  const chips = document.createElement('div'); chips.className = 'decor-chips';
  const empty = document.createElement('div'); empty.className = 'milling-note'; empty.textContent = 'Ничего не найдено'; empty.hidden = true;
  let kind = '';
  const draw = () => {
    const q = nfc(inp.value).trim().toLowerCase(); let n = 0;
    grid.querySelectorAll('.decor-tile').forEach(t => { const ok = (!kind || t.dataset.kind === kind) && (!q || t.dataset.q.includes(q)); t.hidden = !ok; if (ok) n++; });
    empty.hidden = n > 0;
  };
  DECOR_KINDS.forEach(([k, n]) => {
    if (k && !grid.querySelector('[data-kind="' + k + '"]')) return;
    const c = document.createElement('button'); c.type = 'button'; c.className = 'mat-tab' + (k ? '' : ' active'); c.textContent = n;
    c.onclick = () => { kind = k; chips.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === c)); draw(); };
    chips.append(c);
  });
  inp.oninput = draw;
  box.append(inp, chips, empty); host.before(box);
  return box;
}
let ldspBrand = 'lamarty';
function ldspBuild() {
  const grid = $('ldsp-grid'); grid.innerHTML = ''; grid.classList.add('decor-grid');
  const wrap = grid.parentElement;
  wrap.querySelectorAll('.decor-filter,.ldsp-brands').forEach(x => x.remove());
  const cur = (typeof projSurf !== 'undefined' && projSurf.body.decor) ? nfc(projSurf.body.decor.file) : '';
  const egger = (typeof LDSP_DECORS !== 'undefined' ? LDSP_DECORS : []).filter(d => !isHdfDecor(d)), lam = typeof LAMARTY_DECORS !== 'undefined' ? LAMARTY_DECORS : [];
  const tabs = document.createElement('div'); tabs.className = 'mat-tabs ldsp-brands';
  [['lamarty', 'Lamarty', lam], ['egger', 'Egger и другие', egger]].forEach(([id, n, l]) => {
    const t = document.createElement('button'); t.type = 'button'; t.className = 'mat-tab' + (ldspBrand === id ? ' active' : ''); t.textContent = n + ' · ' + l.length;
    t.onclick = () => { ldspBrand = id; ldspBuild(); }; tabs.append(t);
  });
  wrap.insertBefore(tabs, wrap.firstChild);
  (ldspBrand === 'lamarty' ? lam : egger).forEach(d => addSwatch(grid, d, applyDecor, !!cur && nfc(d.file) === cur));
  wrap.insertBefore($('decor-name'), grid);
  decorFilter(grid, grid);
}
(function buildLdspPalette() {
  const hdfGrid = $('hdf-grid'); hdfGrid.classList.add('decor-grid');
  addSwatch(hdfGrid, { name: 'Белый', color: '#f4f2ee' }, applyHdf);
  addSwatch(hdfGrid, { name: 'Бежевый', color: '#c9b79a' }, applyHdf);
  if (typeof LDSP_DECORS !== 'undefined') LDSP_DECORS.forEach(d => { if (isHdfDecor(d)) addSwatch(hdfGrid, d, applyHdf); });
  ldspBuild();
})();

// ---- выбор, открывание, перетаскивание ----
const raycaster = new THREE.Raycaster(), mouse = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -400), planePt = new THREE.Vector3();
let drag = null, emptyTap = null;

function setRay(e) {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
}
function pickModule() {
  let best = null;
  for (const m of modules) {
    const hits = raycaster.intersectObjects(m.children, true);
    if (hits.length > 0 && (!best || hits[0].distance < best.hit.distance)) best = { m, hit: hits[0] };
  }
  return best;
}
function findPivot(p) {
  let o = p.hit.object;
  while (o && o !== p.m) {
    if (o.userData && (o.userData.type === 'door' || o.userData.type === 'flap' || o.userData.type === 'drawer' || o.userData.type === 'slide')) return o;
    o = o.parent;
  }
  return null;
}
function alongOf(wall, pt) { return wall === 'back' ? pt.x : pt.z; }
function pickWall(pt, cur) {
  if (cur === 'back') {
    if (pt.z > 800) { if (pt.x < 700) return 'left'; if (pt.x > wallLength - 700) return 'right'; }
    return 'back';
  }
  if (pt.z < 520) return 'back';
  return (pt.x < wallLength / 2) ? 'left' : 'right';
}

window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.sidebar-left') || e.target.closest('.sidebar-right') || e.target.closest('button') || e.target.closest('#lift-card') || e.target.closest('#module-panel') || e.target.closest('input, select, label, textarea, summary') || e.target.closest('#fab-group') || e.target.closest('#cost-modal') || e.target.closest('#cut-modal') || e.target.closest('#proj-modal')) return;
  setRay(e);
  const p = pickModule();

  if (presentMode) {
    drag = null;
    if (p) {
      const pivot = findPivot(p);
      if (pivot) drag = { pivotOnly: true, pivot, sx: e.clientX, sy: e.clientY, moved: false };
    }
    return;
  }

  if (!p) { emptyTap = { x: e.clientX, y: e.clientY }; return; }
  emptyTap = null;
  e.stopPropagation();
  controls.enabled = false;
  dragPlane.constant = -((p.m.userData.mountY || 0) + (layerOf(p.m.userData) === 'up' ? p.m.userData.H / 2 : 400));
  drag = null;
  if (raycaster.ray.intersectPlane(dragPlane, planePt)) {
    drag = { m: p.m, grab: alongOf(p.m.userData.wall, planePt) - p.m.userData.s, sx: e.clientX, sy: e.clientY, moved: false };
    try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) {}
  }
  try { selectModule(p.m); } catch (err) { setTimeout(() => { throw err; }); }
  if (p.hit.object.userData && p.hit.object.userData.isLiftPart) { try { showLiftInfo(p.m); } catch (err) {} drag = null; }
}, true);

['touchstart', 'touchmove'].forEach(n => {
  renderer.domElement.addEventListener(n, (ev) => { if (drag && !drag.pivotOnly) ev.preventDefault(); }, { passive: false });
});

window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
  if (drag.pivotOnly || !drag.moved) return;
  setRay(e);
  if (!raycaster.ray.intersectPlane(dragPlane, planePt)) return;
  const m = drag.m, u = m.userData;
  const wall = pickWall(planePt, u.wall);
  if (wall !== u.wall) drag.grab = u.W / 2;
  u.wall = wall;
  u.s = snapAlong(m, wall, alongOf(wall, planePt) - drag.grab);
  placeModule(m);
});

window.addEventListener('pointerup', (e) => {
  controls.enabled = true;
  if (emptyTap) {
    if (Math.hypot(e.clientX - emptyTap.x, e.clientY - emptyTap.y) < 6) { selectModule(null); hideLiftInfo(); }
    emptyTap = null;
  }
  const wasMoved = drag && drag.moved;
  if (presentMode && drag && drag.pivotOnly && !drag.moved && drag.pivot) {
    let d = drag.pivot.userData;
    if (d.master) d = d.master;
    const setT = (x) => {
      if (x.type === 'door' || x.type === 'flap') x.targetAngle = x.isOpen ? (x.openAngle || -Math.PI / 2) : 0;
      else if (x.type === 'drawer') x.targetZ = x.isOpen ? x.openZ : 0;
      else if (x.type === 'slide') { x.targetY = x.isOpen ? x.openY : 0; x.targetZ = x.isOpen ? x.openZ : 0; }
    };
    d.isOpen = !d.isOpen;
    setT(d);
    if (d.inner) { d.inner.isOpen = false; setT(d.inner); }
    if (d.linked) d.linked.forEach(l => { l.isOpen = d.isOpen; setT(l); });
  }
  drag = null;
  if (wasMoved && !presentMode) clampSides();
});
window.addEventListener('pointercancel', () => { drag = null; emptyTap = null; controls.enabled = true; });

// ---- рамка выбранного модуля ----
let selOutline = null;
function updateSelOutline() {
  const m = selectedModule;
  if (!m || presentMode) {
    if (selOutline && selOutline.parent) selOutline.parent.remove(selOutline);
    selOutline = null;
    return;
  }
  const u = m.userData;
  const key = [u.type, u.W, u.H, u.D, u.T, u.Legs_H, u.fp, u.fpW].join();
  if (selOutline && selOutline.parent === m && selOutline.userData.key === key) return;
  if (selOutline && selOutline.parent) selOutline.parent.remove(selOutline);
  const fpL = (u.fp === 'left') ? fpw(u) : 0, fpR = (u.fp === 'right') ? fpw(u) : 0;
  const w = u.W + fpL + fpR, h = u.H + u.Legs_H, d = u.D + u.T;
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 10, h + 10, d + 10));
  selOutline = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xff7a1a, depthTest: false }));
  selOutline.position.set(u.W / 2 + (fpR - fpL) / 2, h / 2, d / 2);
  selOutline.renderOrder = 999;
  selOutline.raycast = () => {};
  selOutline.userData.key = key;
  m.add(selOutline);
}

// ---- экспорт в Базис (команды не проверены в самом Базисе) ----
function exportFullKitchenToBazis() {
  if (modules.length === 0) { alert('Сначала добавьте модуль в комнату!'); return; }

  let script = `// Экспорт всей кухни из онлайн-конструктора
// Модули на левой и правой стенах помечены комментарием; их размещение в Базисе не реализовано
DeleteNewObjects();

var T = 16;
var T_front = 16;
var Legs_H = 100;
var Gola = 0;
var GL = [];

function buildModule(type, W, H, D, posX, side) {
  var plinth = AddFrontPanel(posX, 5, posX + W, Legs_H, D - 50);
  plinth.Name = "Цоколь (" + W + "x" + (Legs_H - 5) + " мм)";
  var bottom = AddHorizPanel(posX, 0, posX + W, D, Legs_H);
  bottom.Name = "Дно (" + W + "мм)";
  var leftSide = AddVertPanel(0, Legs_H + T, D, Legs_H + H, posX);
  leftSide.Name = "Боковина левая";
  var rightSide = AddVertPanel(0, Legs_H + T, D, Legs_H + H, posX + W - T);
  rightSide.Name = "Боковина правая";
  var topY = Legs_H + H - T;
  var tallTypes = ["tower", "tallFridge", "cargo", "pantry", "tallUtility", "tallDrawers", "towerOven", "tallOpen"];
  var gd = (Gola && tallTypes.indexOf(type) < 0) ? 30 : 0;
  if (tallTypes.indexOf(type) >= 0) {
    var topPanel = AddHorizPanel(posX + T, 0, posX + W - T, D, topY);
    topPanel.Name = "Крышка";
  } else {
    var backTsarga = AddHorizPanel(posX + T, 0, posX + W - T, 100, topY);
    backTsarga.Name = "Царга задняя (" + (W - 2 * T) + "x100)";
    if (!(Gola && type !== "open")) {
      var frontTsarga = AddHorizPanel(posX + T, D - 100, posX + W - T, D, topY);
      frontTsarga.Name = "Царга передняя (" + (W - 2 * T) + "x100)";
    }
  }

  if (type === "door1") {
    var shelfY = Legs_H + T + (H - 2 * T) / 2;
    var shelf = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, shelfY);
    shelf.Name = "Полка вкладная";
    var door = AddFrontPanel(posX + 2, Legs_H + 2, posX + W - 2, Legs_H + H - 2 - gd, D);
    door.Name = "Фасад 1 дверь";
  } else if (type === "door2") {
    var shelfY = Legs_H + T + (H - 2 * T) / 2;
    var shelf = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, shelfY);
    shelf.Name = "Полка вкладная";
    var midX = posX + W / 2;
    var d1 = AddFrontPanel(posX + 2, Legs_H + 2, midX - 1, Legs_H + H - 2 - gd, D);
    d1.Name = "Створка левая";
    var d2 = AddFrontPanel(midX + 1, Legs_H + 2, posX + W - 2, Legs_H + H - 2 - gd, D);
    d2.Name = "Створка правая";
  } else if (type === "corner") {
    var shelfY = Legs_H + T + (H - 2 * T) / 2;
    var shelf = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, shelfY);
    shelf.Name = "Полка вкладная";
    var doorW = Math.min(600, Math.max(350, W - 650));
    var blindW = W - doorW - 6;
    var cd, cb;
    if (side === "left") {
      cb = AddFrontPanel(posX + 2, Legs_H + 2, posX + 2 + blindW, Legs_H + H - 2 - gd, D);
      cd = AddFrontPanel(posX + W - 2 - doorW, Legs_H + 2, posX + W - 2, Legs_H + H - 2 - gd, D);
    } else {
      cd = AddFrontPanel(posX + 2, Legs_H + 2, posX + 2 + doorW, Legs_H + H - 2 - gd, D);
      cb = AddFrontPanel(posX + doorW + 4, Legs_H + 2, posX + W - 2, Legs_H + H - 2 - gd, D);
    }
    cd.Name = "Фасад угловой (дверь)";
    cb.Name = "Фасад угловой (глухой)";
  } else if (type === "tower") {
    var parts = side.split(":");
    var upperMode = parts[0];
    var liftH = parseFloat(parts[1]) || 0;
    var yD = Legs_H + T;
    var s1 = yD + 360;
    var s2 = s1 + T + 600;
    var s3 = s2 + T + 390;
    var p1 = AddHorizPanel(posX + T, 0, posX + W - T, D, s1);
    p1.Name = "Полка под духовку";
    var p2 = AddHorizPanel(posX + T, 0, posX + W - T, D, s2);
    p2.Name = "Полка под СВЧ";
    var p3 = AddHorizPanel(posX + T, 0, posX + W - T, D, s3);
    p3.Name = "Полка над СВЧ";
    var fx = posX + 2;
    var drw = AddFrontPanel(fx, yD + 1.5, fx + (W - 4), yD + 1.5 + 357, D);
    drw.Name = "Фасад ящика " + (W - 4) + "x357";
    var yF = s3 + 1.5;
    var yT = Legs_H + H - 2 - (liftH ? liftH + 3 : 0);
    if (upperMode === "double") {
      var mid2 = posX + W / 2;
      var u1 = AddFrontPanel(posX + 2, yF, mid2 - 1, yT, D);
      u1.Name = "Створка верх левая";
      var u2 = AddFrontPanel(mid2 + 1, yF, posX + W - 2, yT, D);
      u2.Name = "Створка верх правая";
    } else {
      var u0 = AddFrontPanel(posX + 2, yF, posX + W - 2, yT, D);
      u0.Name = "Фасад верхний";
    }
    if (liftH) {
      var ls = AddHorizPanel(posX + T, 0, posX + W - T, D, Legs_H + H - 2 - liftH - 1.5 - T / 2);
      ls.Name = "Полка под подъёмным фасадом";
      var lf = AddFrontPanel(posX + 2, Legs_H + H - 2 - liftH, posX + W - 2, Legs_H + H - 2, D);
      lf.Name = "Фасад подъёмный";
    }
  } else if (type === "drawers2" || type === "drawers3") {
    var count = (type === "drawers2") ? 2 : 3;
    var gap = 3;
    var frontH = (H - (count + 1) * gap) / count;
    if (GL.length) count = GL.length;
    for (var i = 0; i < count; i++) {
      var y1 = Legs_H + gap + i * (frontH + gap), fh = frontH;
      if (GL.length) { y1 = Legs_H + GL[i][0]; fh = GL[i][1]; }
      var front = AddFrontPanel(posX + 2, y1, posX + W - 2, y1 + fh, D);
      front.Name = "Фасад ящика " + (i + 1) + " из " + count + " (" + Math.round(fh * 10) / 10 + " мм)";
    }
  } else if (type === "sink1") {
    var s1f = AddFrontPanel(posX + 2, Legs_H + 2, posX + W - 2, Legs_H + H - 2 - gd, D);
    s1f.Name = "Фасад 1 дверь (под мойку)";
  } else if (type === "sink") {
    var sm = posX + W / 2;
    var sk1 = AddFrontPanel(posX + 2, Legs_H + 2, sm - 1, Legs_H + H - 2 - gd, D);
    sk1.Name = "Створка левая (под мойку)";
    var sk2 = AddFrontPanel(sm + 1, Legs_H + 2, posX + W - 2, Legs_H + H - 2 - gd, D);
    sk2.Name = "Створка правая (под мойку)";
  } else if (type === "drawerDoor1" || type === "drawerDoor2") {
    var dfH = 180;
    var yDr = Legs_H + H - 3 - dfH;
    var doorTop = yDr - 3;
    var dShelf = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, Legs_H + T + (doorTop - Legs_H - 2) / 2);
    dShelf.Name = "Полка вкладная";
    var dFr = AddFrontPanel(posX + 2, yDr, posX + W - 2, yDr + dfH - gd, D);
    dFr.Name = "Фасад ящика";
    if (type === "drawerDoor1") {
      var dd = AddFrontPanel(posX + 2, Legs_H + 2, posX + W - 2, doorTop - gd, D);
      dd.Name = "Фасад 1 дверь";
    } else {
      var dm = posX + W / 2;
      var dl = AddFrontPanel(posX + 2, Legs_H + 2, dm - 1, doorTop - gd, D);
      dl.Name = "Створка левая";
      var dr = AddFrontPanel(dm + 1, Legs_H + 2, posX + W - 2, doorTop - gd, D);
      dr.Name = "Створка правая";
    }
  } else if (type === "bottle" || type === "cargo") {
    var bf = AddFrontPanel(posX + 2, Legs_H + 3, posX + W - 2, Legs_H + H - 3, D);
    bf.Name = (type === "cargo") ? "Фасад пенала-карго" : "Фасад бутылочницы";
  } else if (type === "tallFridge") {
    var shF = Legs_H + T + 1780;
    var shFp = AddHorizPanel(posX + T, 0, posX + W - T, D, shF);
    shFp.Name = "Полка над нишей холодильника";
    var fLow = AddFrontPanel(posX + 2, Legs_H + 2, posX + W - 2, shF + T / 2 - 1.5, D);
    fLow.Name = "Фасад холодильника (на дверь техники)";
    var fUp = AddFrontPanel(posX + 2, shF + T / 2 + 1.5, posX + W - 2, Legs_H + H - 2, D);
    fUp.Name = "Фасад антресоли";
  } else if (type === "pantry") {
    for (var pk = 1; pk <= 5; pk++) {
      var ps = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, Legs_H + T + pk * (H - 2 * T) / 6 - T / 2);
      ps.Name = "Полка " + pk;
    }
    var yS = Legs_H + 1100;
    if (W <= 600) {
      var pl = AddFrontPanel(posX + 2, Legs_H + 2, posX + W - 2, yS, D);
      pl.Name = "Фасад нижний";
      var pu = AddFrontPanel(posX + 2, yS + 3, posX + W - 2, Legs_H + H - 2, D);
      pu.Name = "Фасад верхний";
    } else {
      var pm = posX + W / 2;
      var pl1 = AddFrontPanel(posX + 2, Legs_H + 2, pm - 1, yS, D);
      pl1.Name = "Створка нижняя левая";
      var pl2 = AddFrontPanel(pm + 1, Legs_H + 2, posX + W - 2, yS, D);
      pl2.Name = "Створка нижняя правая";
      var pu1 = AddFrontPanel(posX + 2, yS + 3, pm - 1, Legs_H + H - 2, D);
      pu1.Name = "Створка верхняя левая";
      var pu2 = AddFrontPanel(pm + 1, yS + 3, posX + W - 2, Legs_H + H - 2, D);
      pu2.Name = "Створка верхняя правая";
    }
  } else if (type === "tallUtility") {
    var yU0 = Legs_H + 1500;
    var us0 = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, yU0 - T / 2);
    us0.Name = "Полка разделительная";
    for (var uk = 1; uk <= 2; uk++) {
      var us = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, yU0 + uk * (Legs_H + H - T - yU0) / 3);
      us.Name = "Полка " + uk;
    }
    var ul = AddFrontPanel(posX + 2, Legs_H + 2, posX + W - 2, yU0, D);
    ul.Name = "Фасад нижний";
    var uu = AddFrontPanel(posX + 2, yU0 + 3, posX + W - 2, Legs_H + H - 2, D);
    uu.Name = "Фасад верхний";
  } else if (type === "tallDrawers") {
    var tn = 4, tg = 3;
    var tfh = (H - (tn + 1) * tg) / tn;
    for (var ti = 0; ti < tn; ti++) {
      var ty = Legs_H + tg + ti * (tfh + tg);
      var tf = AddFrontPanel(posX + 2, ty, posX + W - 2, ty + tfh, D);
      tf.Name = "Фасад ящика " + (ti + 1) + " из " + tn;
    }
  } else if (type === "towerOven") {
    var yD2 = Legs_H + T;
    var o1 = yD2 + 720;
    var o2 = o1 + T + 600;
    var oa = AddHorizPanel(posX + T, 0, posX + W - T, D, o1);
    oa.Name = "Полка под духовку";
    var ob2 = AddHorizPanel(posX + T, 0, posX + W - T, D, o2);
    ob2.Name = "Полка над духовкой";
    var od1 = AddFrontPanel(posX + 2, yD2 + 1.5, posX + W - 2, yD2 + 358.5, D);
    od1.Name = "Фасад ящика 1";
    var od2 = AddFrontPanel(posX + 2, yD2 + 361.5, posX + W - 2, yD2 + 718.5, D);
    od2.Name = "Фасад ящика 2";
    var yU2 = o2 + T;
    for (var ok = 1; ok <= 2; ok++) {
      var osh = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, yU2 + ok * (Legs_H + H - T - yU2) / 3);
      osh.Name = "Полка " + ok;
    }
    var oup = AddFrontPanel(posX + 2, yU2 + 1.5, posX + W - 2, Legs_H + H - 2, D);
    oup.Name = "Фасад верхний";
  } else if (type === "tallOpen") {
    for (var tk = 1; tk <= 6; tk++) {
      var tsh = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, Legs_H + T + tk * (H - 2 * T) / 7 - T / 2);
      tsh.Name = "Полка " + tk;
    }
  } else if (type === "dishwasher") {
    var dwf = AddFrontPanel(posX + 2, Legs_H + 2, posX + W - 2, Legs_H + H - 2 - gd, D);
    dwf.Name = "Фасад посудомоечной машины (открывание на себя)";
  } else if (type === "oven") {
    var shTop = Legs_H + H - 600;
    var ovShelf = AddHorizPanel(posX + T, 0, posX + W - T, D, shTop - T);
    ovShelf.Name = "Полка под духовку";
    var ovFr = AddFrontPanel(posX + 1.5, Legs_H + 2, posX + W - 1.5, Legs_H + 157, D);
    ovFr.Name = "Фасад ящика под духовкой " + (W - 3) + "x155";
  } else if (type === "open") {
    for (var k = 1; k <= 2; k++) {
      var os = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, Legs_H + T + k * (H - 2 * T) / 3 - T / 2);
      os.Name = "Полка " + k;
    }
  }
}
`;

  script += `
function buildWall(type, W, H, D, posX, Y, motion, info) {
  if (type !== "wallDry") {
    var bottom = AddHorizPanel(posX + T, 0, posX + W - T, D, Y);
    bottom.Name = "Дно (верхний модуль)";
  } else {
    var rb = AddHorizPanel(posX + T, 0, posX + W - T, 80, Y);
    rb.Name = "Планка нижняя задняя (сушка)";
    var rf = AddHorizPanel(posX + T, D - 80, posX + W - T, D, Y);
    rf.Name = "Планка нижняя передняя (сушка)";
  }
  var top = AddHorizPanel(posX + T, 0, posX + W - T, D, Y + H - T);
  top.Name = "Крышка (верхний модуль)";
  var ls = AddVertPanel(0, Y, D, Y + H, posX);
  ls.Name = "Боковина левая";
  var rs = AddVertPanel(0, Y, D, Y + H, posX + W - T);
  rs.Name = "Боковина правая";
  if (!(type === "mezz" || type === "wallDry" || type === "wallPull" || type === "wallOpen" || type === "wallBoiler" || type === "wallHood")) {
    var sh = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, Y + T + (H - 2 * T) / 2);
    sh.Name = "Полка вкладная";
  }
  var lf = (type === "wallLift" || type === "wallFold" || type === "wallParallel");
  if (lf && motion === "fold") {
    var hf = (H - 4 - 3) / 2;
    var fl = AddFrontPanel(posX + 2, Y + 2, posX + W - 2, Y + 2 + hf, D);
    fl.Name = "Фасад складной нижний";
    var fu = AddFrontPanel(posX + 2, Y + 2 + hf + 3, posX + W - 2, Y + H - 2, D);
    fu.Name = "Фасад складной верхний";
  } else if (lf) {
    var fp1 = AddFrontPanel(posX + 2, Y + 2, posX + W - 2, Y + H - 2, D);
    fp1.Name = (motion === "parallel") ? "Фасад подъёмный (параллельный)" : (motion === "upover" ? "Фасад подъёмный (вверх и назад)" : "Фасад подъёмный (откидной)");
  } else if (type === "wallPull") {
    var fi = AddFrontPanel(posX + 2, Y + 2, posX + W - 2, Y + H - 2, D);
    fi.Name = "Фасад выдвижной (iMove)";
  } else if (type === "wallDry" || type === "wallGlass") {
    var nm = (type === "wallDry") ? "Фасад (шкаф с сушкой)" : "Витрина: " + info;
    if (W <= 600) {
      var g0 = AddFrontPanel(posX + 2, Y + 2, posX + W - 2, Y + H - 2, D);
      g0.Name = nm;
    } else {
      var gm = posX + W / 2;
      var g1 = AddFrontPanel(posX + 2, Y + 2, gm - 1, Y + H - 2, D);
      g1.Name = nm + " левая";
      var g2 = AddFrontPanel(gm + 1, Y + 2, posX + W - 2, Y + H - 2, D);
      g2.Name = nm + " правая";
    }
  } else if (type === "wallCorner2") {
    var c2r = W - 370, c2d = (c2r - 2) / 2, c2b, c2x;
    if (info === "left") {
      c2b = AddFrontPanel(posX + 2, Y + 2, posX + 366, Y + H - 2, D);
      c2x = posX + 368;
    } else {
      c2b = AddFrontPanel(posX + c2r + 4, Y + 2, posX + W - 2, Y + H - 2, D);
      c2x = posX + 2;
    }
    c2b.Name = "Фасад верхнего углового (вставка 370)";
    var c21 = AddFrontPanel(c2x, Y + 2, c2x + c2d, Y + H - 2, D);
    c21.Name = "Створка верхнего углового левая";
    var c22 = AddFrontPanel(c2x + c2d + 2, Y + 2, c2x + c2r, Y + H - 2, D);
    c22.Name = "Створка верхнего углового правая";
  } else if (type === "wallCorner") {
    var cdw = W - 370, cbw = 364, cdr, cbl;
    if (info === "left") {
      cbl = AddFrontPanel(posX + 2, Y + 2, posX + 2 + cbw, Y + H - 2, D);
      cdr = AddFrontPanel(posX + W - 2 - cdw, Y + 2, posX + W - 2, Y + H - 2, D);
    } else {
      cdr = AddFrontPanel(posX + 2, Y + 2, posX + 2 + cdw, Y + H - 2, D);
      cbl = AddFrontPanel(posX + cdw + 4, Y + 2, posX + W - 2, Y + H - 2, D);
    }
    cdr.Name = "Фасад верхнего углового (дверь)";
    cbl.Name = "Фасад верхнего углового (вставка 370)";
  } else if (type === "wallHood") {
    var htele = (info === "telescopic");
    var hy0 = htele ? Y + 62 : Y + 2;
    // Встроенная вытяжка (телескопическая или врезная), корпус внутри шкафа высотой около 170 мм, сама вытяжка в раскрой не входит
    if (W <= 600) {
      var hd0 = AddFrontPanel(posX + 2, hy0, posX + W - 2, Y + H - 2, D);
      hd0.Name = "Фасад шкафа с вытяжкой";
    } else {
      var hm = posX + W / 2;
      var hd1 = AddFrontPanel(posX + 2, hy0, hm - 1, Y + H - 2, D);
      hd1.Name = "Створка левая (вытяжка)";
      var hd2 = AddFrontPanel(hm + 1, hy0, posX + W - 2, Y + H - 2, D);
      hd2.Name = "Створка правая (вытяжка)";
    }
  } else if (type === "wallBoiler") {
    var bp = info.split("|"), bn = parseInt(bp[0]), bg = bp[1], bo = bp[2];
    var gtxt = (bg === "full") ? " (решётка на весь фасад)" : (bg === "bottom" ? " (решётка внизу 100 мм)" : "");
    if (bn === 1) {
      var b0 = AddFrontPanel(posX + 2, Y + 2, posX + W - 2, Y + H - 2, D);
      b0.Name = "Фасад котла" + gtxt;
    } else {
      var bm = posX + W / 2;
      var b1 = AddFrontPanel(posX + 2, Y + 2, bm - 1, Y + H - 2, D);
      b1.Name = "Створка левая (котёл)" + ((bo === "both" || bo === "left") ? gtxt : "");
      var b2 = AddFrontPanel(bm + 1, Y + 2, posX + W - 2, Y + H - 2, D);
      b2.Name = "Створка правая (котёл)" + ((bo === "both" || bo === "right") ? gtxt : "");
    }
  } else if (type === "wallOpen") {
    for (var k = 1; k <= 2; k++) {
      var ws = AddHorizPanel(posX + T, 0, posX + W - T, D - 20, Y + T + k * (H - 2 * T) / 3 - T / 2);
      ws.Name = "Полка " + k;
    }
  } else if (type === "wall2" || type === "mezz") {
    var mx = posX + W / 2;
    var f1 = AddFrontPanel(posX + 2, Y + 2, mx - 1, Y + H - 2, D);
    f1.Name = "Створка левая";
    var f2 = AddFrontPanel(mx + 1, Y + 2, posX + W - 2, Y + H - 2, D);
    f2.Name = "Створка правая";
  } else {
    var f0 = AddFrontPanel(posX + 2, Y + 2, posX + W - 2, Y + H - 2, D);
    f0.Name = (type === "wallLift") ? "Фасад подъёмный" : "Фасад 1 дверь";
  }
}
`;

  modules.forEach((m) => {
    const u = m.userData;
    if (layerOf(u) === 'up') {
      const wInfo = (u.type === 'wallBoiler') ? (boilerN(u) + '|' + (u.grille || 'none') + '|' + (u.grilleOn || 'both')) : (u.type === 'wallHood' ? (u.hood || 'telescopic') : ((u.type === 'wallCorner' || u.type === 'wallCorner2') ? u.side : glassInfo(u)));
      if (u.fp && u.fp !== 'none') {
        const wx = Math.round(u.s + fpOffset(u)), px2 = (u.fp === 'left') ? wx - fpw(u) : wx + u.W, my = Math.round(mountYOf(u));
        script += `var fpw1 = AddFrontPanel(${px2}, ${my + 2}, ${px2 + fpw(u)}, ${my + u.H - 2}, ${u.D});\nfpw1.Name = \"Вставка ${fpw(u)} (верхний модуль)\";\n`;
      }
      script += `buildWall("${u.type}", ${u.W}, ${u.H}, ${u.D}, ${Math.round(u.s)}, ${Math.round(mountYOf(u))}, "${liftMotion(u)}", "${wInfo}"); // стена: ${u.wall}${(u.liftMech && u.liftMech !== 'none') ? ' механизм: ' + ((LIFT_OPTIONS.find(o => o.id === u.liftMech) || {}).brand || '') + ' ' + ((LIFT_OPTIONS.find(o => o.id === u.liftMech) || {}).name || '') : ''}\n`;
      return;
    }
    const cabX = Math.round(u.s + fpOffset(u));
    const sideArg = (u.type === 'tower') ? (u.upper + ':' + (u.lift ? u.liftH : 0)) : u.side;
    const bType = (u.type === 'drawers3s') ? 'drawers3' : ((u.type === 'hob2' || u.type === 'hob3' || u.type === 'hobDoor') ? geoType(u.type, u.W) : u.type);
    const gOn = golaOnFor(u), isDr = ['drawers2', 'drawers3', 'drawers3s', 'hob2', 'hob3'].indexOf(u.type) >= 0;
    script += `Gola = ${gOn ? 1 : 0}; GL = ${JSON.stringify(isDr ? drawerLayout(u).map(l => [Math.round(l.y * 10) / 10, Math.round(l.h * 10) / 10]) : [])};\n`;
    script += `buildModule("${bType}", ${u.W}, ${u.H}, ${u.D}, ${cabX}, "${sideArg}"); // стена: ${u.wall}${topOf(u) !== 'none' ? ', ' + (topOf(u) === 'sink' ? 'мойка' : 'варочная панель') : ''}\n`;
    {
      const cr = costModule(u, costPrices), edgeNote = /^front_panel/.test(costFrontType) ? 'кромка фасадов считается (МДФ панель)' : 'кромка фасадов не считается';
      script += `// ЛХДФ 3 мм задняя стенка: ${u.W - 3}x${u.H - 3}; цоколь ${Math.max(0, u.Legs_H - 5)} мм; ${edgeNote}\n`;
      script += `// Кромка дна: 1x${u.W} и 2x${u.D}; царги ${u.W - 2 * u.T}x100; полки ${u.W - 2 * u.T}x${u.D - 20}\n`;
      if (typeof drillSummary === 'function') script += `// Присадка: ${drillSummary(u, cr.parts)}\n`;
      if (cr.joints) script += `// Евровинты дно/верх — боковины: ${u.D > 600 ? 3 : 2} на соединение (отступ 37 мм от переда и зада${u.D > 600 ? ', третье по центру' : ''}); всего ${cr.joints.confirm}\n`;
      (u.golaP || []).forEach(p => { script += `// Gola ${p.kind === 'L' ? 'L (Boyard RP051)' : 'C (Boyard RP050)'}: длина ${u.W}, вырез в боковинах 26 мм, высота ${Math.round(p.kind === 'L' ? p.yb - GOLA.L.cut : p.ya)}-${Math.round(p.yb)} мм от пола\n`; });
    }
    if (hasDrawers(u)) drawerParts(u).forEach(r => { script += `// Ящик ${r.drawer}: ${r.sys}, NL ${r.nl}${r.parts.map(p => '; ' + p.name + ' ' + p.qty + 'шт ' + p.w + 'x' + p.l + ' ' + p.mat).join('')}\n`; });
    if (u.fp && u.fp !== 'none') {
      const px = (u.fp === 'left') ? cabX - fpw(u) : cabX + u.W;
      script += `var fp = AddFrontPanel(${px}, ${u.Legs_H + 2}, ${px + fpw(u)}, ${u.Legs_H + u.H - 2}, ${u.D});\nfp.Name = "Вставка ${fpw(u)}";\n`;
    }
    if (u.type === 'tower') {
      towerShelfLayout(u).ys.forEach(y => {
        script += `var shf = AddHorizPanel(${cabX + u.T}, 0, ${cabX + u.W - u.T}, ${u.D - 20}, ${Math.round(y * 10) / 10});\nshf.Name = "Полка вкладная";\n`;
      });
    }
  });

  // столешница, вырезы и фартук (стена «back»; для боковых стен только комментарии)
  const ctRuns = ctLayout();
  ctRuns.forEach((r, ri) => {
    const L = r.end - r.start;
    if (CT.on && L >= 20) {
      const y = Math.round(r.baseY);
      if (r.wall === 'back') {
        script += `var ct${ri} = AddHorizPanel(${Math.round(r.start)}, 0, ${Math.round(r.end)}, ${Math.round(r.depth)}, ${y});\nct${ri}.Name = \"Столешница ${Math.round(L)}x${Math.round(r.depth)}, толщина ${ctTopT()}\";\n`;
      } else {
        script += `// Столешница на стене ${r.wall}: длина ${Math.round(L)}, глубина ${Math.round(r.depth)}, высота ${y} (размещение в Базисе не реализовано)\n`;
      }
      r.cuts.forEach(c => {
        const cx = (r.wall === 'back') ? r.start + (c.x0 + c.x1) / 2 : null;
        script += `// ВЫРЕЗ в столешнице под ${c.kind === 'sink' ? 'накладную мойку ' + Math.round(c.ow) + 'x' + c.od : 'варочную панель ' + HOB.w + 'x' + HOB.d}: размер выреза ${Math.round(c.cw)}x${Math.round(c.cd)}, центр от стены ${Math.round(c.zc)}${cx !== null ? ', центр по длине X=' + Math.round(cx) : ''}\n`;
      });
    }
    if (ri === 0) modules.forEach(m => { const u = m.userData; if (u.apron && isCorner(u.type) && u.wall === 'back') script += `// Фартук 10 мм на боковой стене у углового модуля (сторона ${u.side}): глубина ${Math.round(frontDepth(u) + CT.overhang)}, высота ${CT.apronH}\n`; });
    ctApronSegments(r, CT.on ? ctTopT() : 0).forEach(a => {
      const yA = Math.round(r.baseY + (CT.on ? ctTopT() : 0));
      if (r.wall === 'back') script += `var apr = AddFrontPanel(${Math.round(r.start + a.x0)}, ${yA}, ${Math.round(r.start + a.x1)}, ${yA + Math.round(a.h)}, 10);\napr.Name = \"Фартук 10 мм, высота ${Math.round(a.h)}\";\n`;
      else script += `// Фартук на стене ${r.wall}: ширина ${Math.round(a.x1 - a.x0)}, высота ${Math.round(a.h)}, толщина 10\n`;
    });
  });
  script += `\nAction.Commit();\n`;

  const blob = new Blob([script], { type: 'text/javascript;charset=windows-1251' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kitchen_full_project.js';
  a.click();
}


// ---- дополнительные настройки модуля ----
function modUpdate(fn) {
  const m = selectedModule;
  if (!m) return;
  const u = m.userData;
  fn(u);
  buildModuleGeometry(m, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
  const [lo, hi] = wallRange(m, u.wall);
  u.s = Math.max(lo, Math.min(hi, u.s));
  placeModule(m);
  selectModule(m);
  clampSides();
}
function hasDrawers(u) { return drawerFronts(u).length > 0; }
function fillExtraSelects() {
  const h = $('mod-handle');
  if (h && !h.options.length) {
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Как у всей кухни'; h.appendChild(o0);
    HANDLE_TYPES.forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; h.appendChild(o); });
  }
  const d = $('mod-ds');
  if (d && !d.options.length) {
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Как у всей кухни'; d.appendChild(o0);
    HARDWARE.drawer.forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.brand + ' ' + t.name; d.appendChild(o); });
  }
}
function setModHandle(v) { modUpdate(u => { u.handle = v || null; }); }
function setFpw(v) { modUpdate(u => { u.fpW = parseInt(v); }); }
function setApron(on) {
  const m = selectedModule;
  if (!m) return;
  m.userData.apron = !!on;
  updateExtraUI(m);
}
function setInner(on) { modUpdate(u => { u.inner = !!on; }); }
function setModDepth(v) { modUpdate(u => { u.D = parseInt(v) - (modGap(u) + FACADE_GAP + u.T); }); }
function setDwHandle(v) { modUpdate(u => { u.dwHandle = v; }); }
function setHoodCost(v) { modUpdate(u => { u.hoodCost = !!v; }); }
function setHood(v) { modUpdate(u => { u.hood = v; }); }
function setBoilerN(n) { modUpdate(u => { u.facades = n; }); }
function setBoilerGrille(v) { modUpdate(u => { u.grille = v; }); }
function setBoilerGrilleOn(v) { modUpdate(u => { u.grilleOn = v; }); }
function setApronH(v) { $('apron-h').value = v; setApronGlobal(); }
function setApronGlobal() {
  CT.apronSame = $('apron-same').checked;
  CT.apronMode = $('apron-mode').value;
  CT.apronColor = $('apron-color').value;
  CT.apronH = Math.max(100, Math.min(1500, parseInt($('apron-h').value) || 600));
  apronMat.color.set(CT.apronColor);
  $('apron-color').disabled = CT.apronSame;
}
function setModDs(v) { modUpdate(u => { u.ds = v || null; u.nl = 0; u.dhk = ''; u.dh = 0; u.satDepth = 0; }); }
function setModNl(v) { modUpdate(u => { u.nl = parseInt(v) || 0; if (u.satDepth && u.nl) u.satDepth = Math.min(u.satDepth, u.nl + 35); }); }
function setModDhk(v) { modUpdate(u => { u.dhk = v; }); }
function setModDh(v) { modUpdate(u => { u.dh = Math.max(0, parseInt(v) || 0); }); }
function setModBt(v) { modUpdate(u => { u.bt = parseInt(v); }); }
function setModSat(v) { modUpdate(u => { u.satDepth = Math.max(0, parseInt(v) || 0); }); }
function drawerSummary(u) {
  const rows = drawerParts(u);
  if (!rows.length) return '';
  const r = rows[0], sys = HARDWARE.drawer.find(x => x.id === r.sys);
  let t = (sys ? sys.brand + ' ' + sys.name : r.sys) + ', NL ' + r.nl + ' мм. ';
  t += r.parts.map(p => p.name + ' ' + (p.qty > 1 ? p.qty + '× ' : '') + p.w + '×' + p.l).join('; ');
  if (rows.length > 1) t += ' (для первого ящика, всего ящиков: ' + rows.length + ')';
  if (r.warn) t += ' ⚠ ' + r.warn;
  return t;
}
function updateExtraUI(mod) {
  fillExtraSelects();
  const del = $('del-fab');
  if (del) del.style.display = mod ? 'flex' : 'none';
  if (!mod) return;
  const u = mod.userData, type = u.type, up = (layerOf(u) === 'up');
  $('mod-handle').value = u.handle || '';
  const fpOn = !isCorner(type) && u.fp && u.fp !== 'none';
  $('fpw-row').style.display = fpOn ? 'block' : 'none';
  $('input-fpw').value = fpw(u); $('val-fpw').innerText = fpw(u);
  const hasCT = (typeof CT !== 'undefined');
  const canApron = hasCT && CT_BASE.indexOf(type) >= 0;
  $('apron-row').style.display = canApron ? 'block' : 'none';
  $('apron-check').checked = !!u.apron;
  $('apron-set').style.display = (canApron && u.apron) ? 'block' : 'none';
  if (hasCT) { $('apron-mode').value = CT.apronMode || 'upper'; $('apron-same').checked = CT.apronSame; $('apron-color').value = CT.apronColor; $('apron-color').disabled = CT.apronSame; $('apron-h').value = CT.apronH; }
  const gt = geoType(type, u.W);
  $('inner-row').style.display = (gt === 'drawers2') ? 'block' : 'none';
  $('inner-check').checked = !!u.inner;
  $('dw-box').style.display = (type === 'dishwasher') ? 'block' : 'none';
  if (type === 'dishwasher') $('dw-handle').value = u.dwHandle || 'middle';
  $('hood-box').style.display = (type === 'wallHood') ? 'block' : 'none';
  if (type === 'wallHood') { $('hood-type').value = u.hood || 'telescopic'; $('hood-cost').checked = !!u.hoodCost; }
  const isB = (type === 'wallBoiler');
  $('boiler-box').style.display = isB ? 'block' : 'none';
  $('depth-row').style.display = isB ? 'block' : 'none';
  $('wall-y-row').style.display = isB ? 'none' : 'block';
  if (isB) {
    const ihw = $('input-wall-h'); ihw.max = 1300; ihw.value = u.H; $('val-wall-h').innerText = u.H;
    const ids = $('input-mod-d'); ids.min = 220; ids.max = 600; ids.step = 10; ids.value = frontDepth(u); $('val-mod-d').innerText = frontDepth(u);
    const n = boilerN(u);
    $('bn-1').classList.toggle('active', n === 1); $('bn-2').classList.toggle('active', n === 2);
    $('boiler-grille').value = u.grille || 'none';
    $('boiler-grille-on-row').style.display = (n === 2 && (u.grille || 'none') !== 'none') ? 'block' : 'none';
    $('boiler-grille-on').value = u.grilleOn || 'both';
    $('facade-info').innerText = 'Ширина фасада: ' + facadeWidths(u).map(r1).join(' + ') + ' мм. Низ на уровне столешницы: ' + Math.round(boilerY()) + ' мм от пола, верх: ' + Math.round(boilerY() + u.H) + ' мм.';
  }
  if (up && type !== 'wallBoiler') $('facade-info').innerText += '. Общая глубина ' + frontDepth(u) + ' мм (боковины ' + u.D + ' + ЛХДФ 3 + зазор ' + (modGap(u) - 3 + 1) + ' + фасад ' + u.T + ')';
  const dr = hasDrawers(u) && type !== 'tower';
  $('drawer-box').style.display = dr ? 'block' : 'none';
  if (dr) {
    const sid = drawerSysId(u), sys = DRAWER_SYS[sid];
    $('mod-ds').value = u.ds || '';
    const nlSel = $('mod-nl'); nlSel.innerHTML = '';
    const o0 = document.createElement('option'); o0.value = '0'; o0.textContent = 'Авто (' + drawerNL(sid, u.D, 0) + ')'; nlSel.appendChild(o0);
    sys.nls.forEach(n => { const o = document.createElement('option'); o.value = n; o.textContent = n + ' (глубина корпуса от ' + sys.minD(n) + ')'; nlSel.appendChild(o); });
    nlSel.value = String(u.nl || 0);
    $('row-metal').style.display = (sys.kind === 'metal') ? 'block' : 'none';
    $('row-wood').style.display = (sys.kind === 'metal') ? 'none' : 'block';
    $('row-bt').style.display = (sys.kind === 'hidden') ? 'block' : 'none';
    $('row-sat').style.display = (sys.kind === 'ball') ? 'block' : 'none';
    if (sys.kind === 'metal') {
      const hs = $('mod-dhk'); hs.innerHTML = '';
      Object.keys(sys.heights).forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = (sid === 'blum_antaro' ? k + ' (задняя стенка ' + sys.heights[k] + ' мм)' : 'высота ' + k + ' (задняя стенка ' + sys.heights[k] + ' мм)'); hs.appendChild(o); });
      hs.value = sys.heights[u.dhk] ? u.dhk : sys.defH;
    } else {
      const fr = drawerFronts(u)[0] || 150;
      $('mod-dh').value = u.dh || drawerAutoH(fr); $('mod-dh').min = 50;
    }
    $('mod-bt').value = String(u.bt || 16);
    $('mod-sat').value = u.satDepth || ''; $('mod-sat').placeholder = 'по умолчанию = NL (' + drawerNL(sid, u.D, u.nl) + ')';
    $('drawer-info').textContent = drawerSummary(u);
  }
}
const _selectModuleBase = selectModule;
selectModule = function (mod) { _selectModuleBase(mod); updateExtraUI(mod); };

// ---- цикл отрисовки и запуск ----
function animate() {
  requestAnimationFrame(animate);
  modules.forEach(m => {
    m.traverse(obj => {
      const d = obj.userData;
      if (!d) return;
      if (d.type === 'door') obj.rotation.y += (d.targetAngle - obj.rotation.y) * 0.1;
      else if (d.type === 'flap') obj.rotation.x += (d.targetAngle - obj.rotation.x) * 0.1;
      else if (d.type === 'drawer') obj.position.z += (((d.baseZ || 500) + d.targetZ) - obj.position.z) * 0.1;
      else if (d.type === 'slide') {
        obj.position.y += ((d.baseY + d.targetY) - obj.position.y) * 0.1;
        obj.position.z += ((d.baseZ + d.targetZ) - obj.position.z) * 0.1;
      }
    });
    if (m.liftRig) updateLiftRig(m);
  });
  updateSelOutline();
  updateWallFade();
  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateViewOffset();
});

if (window.innerWidth < 1200) toggleRight(false);
toggleLeft(false);
updateViewOffset();
addModule('door2', 800);
setTimeout(() => { if (!pendingLoads) finishInitialLoad(); }, 600);
