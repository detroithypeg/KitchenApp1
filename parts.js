// ===== parts.js: единый список деталей, соединения, присадка, раскрой =====
const DRILL_KEY = 'kitchen.drill.v1';
const DRILL_DEF = { inset: 37, midDepth: 600, confFaceD: 7, confEdgeD: 5, confEdgeDepth: 35, pinD: 5, pinDepth: 12, pinStart: 96, pinEnd: 96, pinStep: 32, cupD: 35, cupDepth: 13, cupK: 5, hingeOff: 100, plateX: 37, plateStep: 32, plateD: 5, plateDepth: 12 };
const DRILL_LABELS = { inset: 'Отступ первого и последнего отверстия от переда/зада, мм', midDepth: 'Глубина, после которой добавляется центральное отверстие, мм', confFaceD: 'Евровинт: сквозное в пласти, Ø мм', confEdgeD: 'Евровинт: в торце, Ø мм', confEdgeDepth: 'Евровинт: глубина в торце, мм', pinD: 'Полкодержатель, Ø мм', pinDepth: 'Полкодержатель: глубина, мм', pinStart: 'Полкодержатели: первое отверстие от низа боковины, мм', pinEnd: 'Полкодержатели: отступ последнего от верха, мм', pinStep: 'Система: шаг по высоте, мм', cupD: 'Чашка петли, Ø мм', cupDepth: 'Чашка петли: глубина, мм', cupK: 'Чашка: расстояние от края фасада до края чашки (K), мм', hingeOff: 'Петля: отступ от верха и низа фасада, мм', plateX: 'Планка петли: отступ от переда боковины, мм', plateStep: 'Планка петли: расстояние между отверстиями, мм', plateD: 'Планка петли, Ø мм', plateDepth: 'Планка петли: глубина, мм' };
let DRILL = Object.assign({}, DRILL_DEF);
try { Object.assign(DRILL, JSON.parse(localStorage.getItem(DRILL_KEY) || '{}')); } catch (e) {}
function drillSave() { try { localStorage.setItem(DRILL_KEY, JSON.stringify(DRILL)); } catch (e) {} }

// Источник правды для деталей — costModule() (app4.js): он отдаёт r.parts. Здесь: правила соединений и отчёт «Детали».
const JOINT_RULES = { get edgeOffsetMm() { return DRILL.inset; }, get midHoleDepth() { return DRILL.midDepth; }, pinsPerShelf: 4, backFixPitchMm: 150 };

function partsJoints(u, parts) {
  const n = u.D > JOINT_RULES.midHoleDepth ? 3 : 2, list = [];
  const add = (name, q) => { if (q > 0) list.push({ name, q }); };
  const cnt = nm => parts.filter(p => p.name === nm).reduce((s, p) => s + p.q, 0);
  const bottom = cnt('Дно'), top = cnt('Верхняя панель'), fixed = cnt('Полка фиксированная'), cf = cnt('Царга передняя'), cr = cnt('Царга задняя');
  add('Дно — боковины', bottom * 2 * n);
  add('Верхняя панель — боковины', top * 2 * n);
  add('Фиксированные полки — боковины', fixed * 2 * n);
  add('Царги — боковины', (cf + cr) * 2);
  const confirm = list.reduce((s, j) => s + j.q, 0);
  const shelves = cnt('Полка');
  const hdf = parts.find(p => p.name === 'Задняя стенка ЛХДФ');
  return { confirm, n, list, shelfPins: shelves * JOINT_RULES.pinsPerShelf, backFix: hdf ? Math.ceil(2 * (hdf.w + hdf.l) / JOINT_RULES.backFixPitchMm) : 0 };
}


function drillModule(u, parts) {
  const holes = [], W = u.W, H = u.H, D = u.D, T = u.T, up = layerOf(u) === 'up', tall = isTall(u.type);
  const sideH = up ? H : H - T, sideBot = up ? 0 : T;
  const zs = [DRILL.inset, D - DRILL.inset]; if (D > DRILL.midDepth) zs.splice(1, 0, D / 2);
  const add = (part, face, a, ra, b, rb, d, depth, kind, through) => holes.push({ part, face, a: Math.round(a * 10) / 10, ra, b: Math.round(b * 10) / 10, rb, d, depth, kind, through: !!through });
  const has = nm => parts.some(p => p.name === nm || p.name.indexOf(nm) === 0);
  const sideNames = ['Боковина левая', 'Боковина правая'];
  const cnt = nm => parts.filter(p => p.name === nm).reduce((s, p) => s + p.q, 0);
  const edgeSide = (part, y, face) => zs.forEach(z => add(part, face, z, 'от переда', T / 2, 'от внутренней пласти', DRILL.confEdgeD, DRILL.confEdgeDepth, 'евровинт'));
  const thr = (part, y) => zs.forEach(z => add(part, 'пласть', z, 'от переда', y, 'от низа детали', DRILL.confFaceD, T, 'евровинт', true));
  if (!up) {
    if (has('Дно')) {
      zs.forEach(z => [T / 2, W - T / 2].forEach(x => add('Дно', 'нижняя пласть', z, 'от переда', x, 'от левого края', DRILL.confFaceD, T, 'евровинт', true)));
      sideNames.forEach(s => zs.forEach(z => add(s, 'нижний торец', z, 'от переда', T / 2, 'от внутренней пласти', DRILL.confEdgeD, DRILL.confEdgeDepth, 'евровинт')));
    }
  } else {
    if (has('Дно')) sideNames.forEach(s => { thr(s, T / 2); zs.forEach(z => add('Дно', 'торец (' + (s === sideNames[0] ? 'левый' : 'правый') + ')', z, 'от переда', T / 2, 'от пласти', DRILL.confEdgeD, DRILL.confEdgeDepth, 'евровинт')); });
  }
  if (cnt('Верхняя панель')) sideNames.forEach(s => { thr(s, sideH - T / 2); zs.forEach(z => add('Верхняя панель', 'торец (' + (s === sideNames[0] ? 'левый' : 'правый') + ')', z, 'от переда', T / 2, 'от пласти', DRILL.confEdgeD, DRILL.confEdgeDepth, 'евровинт')); });
  [['Царга задняя', D - 50], ['Царга передняя', 50]].forEach(([nm, zFront]) => { if (cnt(nm)) sideNames.forEach(s => { add(s, 'пласть', zFront, 'от переда', sideH - T / 2, 'от низа детали', DRILL.confFaceD, T, 'евровинт', true); add(nm, 'торец (' + (s === sideNames[0] ? 'левый' : 'правый') + ')', 50, 'от кромки', T / 2, 'от пласти', DRILL.confEdgeD, DRILL.confEdgeDepth, 'евровинт'); }); });
  if (cnt('Полка') > 0 && sideH > DRILL.pinStart + DRILL.pinEnd) {
    const rows = []; for (let y = DRILL.pinStart; y <= sideH - DRILL.pinEnd; y += DRILL.pinStep) rows.push(y);
    sideNames.forEach(s => [DRILL.inset, D - DRILL.inset].forEach(z => rows.forEach(y => add(s, 'внутренняя пласть', z, 'от переда', y, 'от низа детали', DRILL.pinD, DRILL.pinDepth, 'полкодержатель'))));
  }
  const doors = parts.filter(p => p.door);
  doors.forEach((p, i) => {
    const hs = doors.length === 1 ? (u.upperHandle === 'left' ? 'R' : 'L') : (i % 2 === 0 ? 'L' : 'R'), sName = hs === 'L' ? sideNames[0] : sideNames[1], k = p.door.n;
    for (let j = 0; j < k; j++) {
      const hy = k > 1 ? DRILL.hingeOff + (p.l - 2 * DRILL.hingeOff) * j / (k - 1) : p.l / 2;
      add(p.name + ' ' + (i + 1) + ' (петли ' + (hs === 'L' ? 'слева' : 'справа') + ')', 'внутренняя пласть', DRILL.cupK + DRILL.cupD / 2, 'от шарнирной кромки', hy, 'от низа фасада', DRILL.cupD, DRILL.cupDepth, 'чашка петли');
      if (p.door.y0 !== null) { const ys = p.door.y0 + hy - sideBot; [-1, 1].forEach(sg => { const yy = ys + sg * DRILL.plateStep / 2; if (yy > 5 && yy < sideH - 5) add(sName, 'внутренняя пласть', DRILL.plateX, 'от переда', yy, 'от низа детали', DRILL.plateD, DRILL.plateDepth, 'планка петли'); }); }
    }
  });
  try { drawerHoles(u, parts).forEach(h => holes.push(h)); } catch (e) {}
  return holes;
}

// ---- присадка ящиков ----
// ВАЖНО: значения по умолчанию — ориентир по системе 32 мм (кроме Quadro V6 NL550: b1 288, b2 224 из каталога Hettich).
// Сверьте с инструкцией производителя и поправьте в JSON на вкладке «Присадка».
const DRW_KEY = 'kitchen.drawerdrill.v1';
const DRW_DEF = {
  blum_antaro: { runner: { xs: 'auto32', yOff: 32, d: 5, depth: 12 }, box: [] },
  hettich_atira: { runner: { xs: 'auto32', yOff: 32, d: 5, depth: 12 }, box: [] },
  boyard_hidden: { runner: { xs: 'auto32', yOff: 32, d: 5, depth: 12 }, box: [
    { part: 'Царга перед/зад', face: 'торец', a: '32', ra: 'от левого края', b: 'h/2', rb: 'от низа детали', d: 5, depth: 12, note: 'ориентир' },
    { part: 'Царга перед/зад', face: 'торец', a: 'W-32', ra: 'от левого края', b: 'h/2', rb: 'от низа детали', d: 5, depth: 12, note: 'ориентир' } ] },
  hettich_quadro: { runner: { xs: 'quadro', yOff: 32, d: 5, depth: 12 }, box: [
    { part: 'Царга перед/зад', face: 'торец', a: '32', ra: 'от левого края', b: 'h/2', rb: 'от низа детали', d: 5, depth: 12, note: 'ориентир' },
    { part: 'Царга перед/зад', face: 'торец', a: 'W-32', ra: 'от левого края', b: 'h/2', rb: 'от низа детали', d: 5, depth: 12, note: 'ориентир' } ] },
  boyard_satellite: { runner: { xs: 'auto32', yOff: 32, d: 4.5, depth: 12 }, box: [
    { part: 'Боковина', face: 'наружная пласть', a: '20', ra: 'от переда ящика', b: 'h/2', rb: 'от низа детали', d: 3.5, depth: 10, note: 'ориентир' },
    { part: 'Боковина', face: 'наружная пласть', a: 'NL/2', ra: 'от переда ящика', b: 'h/2', rb: 'от низа детали', d: 3.5, depth: 10, note: 'ориентир' },
    { part: 'Боковина', face: 'наружная пласть', a: 'NL-20', ra: 'от переда ящика', b: 'h/2', rb: 'от низа детали', d: 3.5, depth: 10, note: 'ориентир' } ] }
};
let DRW = JSON.parse(JSON.stringify(DRW_DEF));
try { const s = JSON.parse(localStorage.getItem(DRW_KEY) || 'null'); if (s) Object.keys(s).forEach(k => { DRW[k] = s[k]; }); } catch (e) {}
function drwSave() { try { localStorage.setItem(DRW_KEY, JSON.stringify(DRW)); } catch (e) {} }

function drawerSlots(u) {
  const t = geoType(u.type, u.W), T = u.T, H = u.H;
  if (t === 'drawers2' || t === 'drawers3' || t === 'drawers3s') return drawerLayout(u).map(l => ({ y: l.y, h: l.h }));
  if (t === 'oven') return [{ y: 2, h: 155 }];
  if (t === 'drawerDoor1' || t === 'drawerDoor2') return [{ y: H - 3 - 180, h: 180 }];
  if (t === 'tower') return [{ y: T + 1.5, h: 357 }];
  if (t === 'towerOven') return [{ y: T + 1.5, h: 357 }, { y: T + 361.5, h: 357 }];
  if (t === 'tallDrawers') { const fh = (H - 15) / 4, o = []; for (let i = 0; i < 4; i++) o.push({ y: 3 + i * (fh + 3), h: fh }); return o; }
  return [];
}
function drwRunnerXs(spec, NL) {
  if (Array.isArray(spec)) return spec;
  if (spec === 'quadro') { const b1 = NL === 550 ? 288 : 32 * Math.round(0.52 * NL / 32), b2 = b1 - 64; return [37, 37 + b2, 37 + b1]; }
  const m = Math.floor((NL - 37 - 32) / 32), mid = Math.round(m / 2); return [37, 37 + 32 * mid, 37 + 32 * m];
}
function drwEval(expr, env) { try { return Number(new Function('NL', 'h', 'W', 'return ' + expr)(env.NL, env.h, env.W)); } catch (e) { return NaN; } }
function drawerHoles(u, partsOfCost) {
  const holes = [], slots = drawerSlots(u); if (!slots.length) return holes;
  const sys = drawerSysId(u), prof = DRW[sys] || DRW_DEF[sys]; if (!prof) return holes;
  const up = layerOf(u) === 'up', sideBot = up ? 0 : u.T, sideH = up ? u.H : u.H - u.T, sn = ['Боковина левая', 'Боковина правая'];
  const LW = u.W - 2 * u.T;
  slots.forEach((s, i) => {
    const calc = drawerCalc(sys, LW, u.D, { nl: u.nl, dh: u.dh, dhk: u.dhk, bt: u.bt, satDepth: u.satDepth, frontH: s.h }), NL = calc.nl, tag = 'Ящик ' + (i + 1) + ' (NL ' + NL + ')';
    const r = prof.runner, xs = drwRunnerXs(r.xs, NL), y = s.y + r.yOff - sideBot;
    if (y > 3 && y < sideH - 3) sn.forEach(p => xs.forEach(x => holes.push({ part: p, face: 'внутренняя пласть', a: Math.round(x * 10) / 10, ra: 'от переда', b: Math.round(y * 10) / 10, rb: 'от низа детали', d: r.d, depth: r.depth, kind: 'направляющая ящика', through: false, tag, src: sys + (Array.isArray(r.xs) ? ' (задано)' : ' (ориентир)') })));
    (prof.box || []).forEach(row => {
      const part = calc.parts.find(p => p.name === row.part); if (!part) return;
      const env = { NL, h: part.l, W: part.w }, a = drwEval(String(row.a), env), b = drwEval(String(row.b), env);
      if (!isFinite(a) || !isFinite(b)) return;
      for (let q = 0; q < part.qty; q++) holes.push({ part: tag + ': ' + row.part + (part.qty > 1 ? ' №' + (q + 1) : ''), face: row.face, a: Math.round(a * 10) / 10, ra: row.ra, b: Math.round(b * 10) / 10, rb: row.rb, d: row.d, depth: row.depth, kind: 'ящик: присадка', through: false, tag, src: sys + ' (' + (row.note || 'задано') + ')' });
    });
  });
  return holes;
}

function drillSummary(u, parts) {
  const h = drillModule(u, parts), by = {};
  h.forEach(x => { const k = x.kind + ' Ø' + x.d + '×' + x.depth; by[k] = (by[k] || 0) + 1; });
  return Object.keys(by).map(k => k + ': ' + by[k]).join('; ');
}
function drillCollect() {
  const all = [];
  modules.forEach((m, i) => { const u = m.userData, r = costModule(u, costPrices), label = (i + 1) + '. ' + (COST_NAMES[u.type] || u.type) + ' ' + u.W; drillModule(u, r.parts).forEach(h => all.push(Object.assign({ mod: label }, h))); });
  return all;
}
function drillRender() {
  let h = '<h3 style="margin:0 0 6px;">Параметры присадки</h3><div style="display:grid;grid-template-columns:1fr 90px;gap:4px 10px;font-size:13px;margin-bottom:14px;">';
  Object.keys(DRILL_DEF).forEach(k => { h += '<label>' + DRILL_LABELS[k] + '</label><input type="number" step="0.5" data-dk="' + k + '" value="' + DRILL[k] + '" style="padding:6px;border-radius:8px;">'; });
  h += '</div><button class="btn-small" id="drill-reset">Сбросить параметры</button>';
  h += '<h3 style="margin:16px 0 6px;">Присадка ящиков по системам (JSON)</h3><p class="milling-note">runner.xs: auto32, quadro или список мм от переда; yOff — высота ряда от низа ящика в корпусе; box — отверстия в деталях ящика (a, b могут быть формулами от NL, h, W). Значения по умолчанию — ориентир, сверьте с инструкцией.</p><textarea id="drw-json" style="width:100%;height:220px;font:12px monospace;border-radius:10px;padding:8px;">' + JSON.stringify(DRW, null, 1).replace(/</g, '&lt;') + '</textarea><div style="display:flex;gap:8px;margin-top:6px;"><button class="btn-small" id="drw-apply">Применить</button><button class="btn-small" id="drw-reset">Сбросить ящики</button></div>';
  if (!modules.length) return h + '<p style="color:var(--ink2);">Добавьте модули, и здесь появится список отверстий.</p>';
  const all = drillCollect(), by = {};
  all.forEach(x => { const k = [x.mod, x.part, x.kind, x.d, x.depth, x.face].join('|'); (by[k] = by[k] || { x, n: 0 }).n++; });
  const td = (t, r) => '<td style="padding:5px 8px;' + (r ? 'text-align:right;white-space:nowrap;' : '') + '">' + t + '</td>';
  h += '<h3 style="margin:16px 0 6px;">Отверстия по модулям</h3><table style="width:100%;border-collapse:collapse;font-size:13px;"><tr style="text-align:left;color:var(--ink2);"><th style="padding:5px 8px;">Модуль</th><th>Деталь</th><th>Грань</th><th>Тип</th><th>Ø × глубина</th><th>Шт.</th></tr>';
  Object.values(by).forEach(g => { h += '<tr style="border-top:1px solid #0001;">' + td(g.x.mod) + td(g.x.part) + td(g.x.face) + td(g.x.kind) + td('Ø' + g.x.d + ' × ' + (g.x.through ? 'насквозь' : g.x.depth), 1) + td(g.n, 1) + '</tr>'; });
  const tot = {}; all.forEach(x => { const k = x.kind + ' Ø' + x.d; tot[k] = (tot[k] || 0) + 1; });
  h += '</table><h3 style="margin:16px 0 6px;">Итого по кухне</h3><table style="font-size:13px;border-collapse:collapse;">' + Object.keys(tot).map(k => '<tr>' + td(k) + td(tot[k], 1) + '</tr>').join('') + '</table>';
  h += '<p class="milling-note">Не включены: ножки, крепёж Gola, присадка бутылочниц и карго, отверстия фиксированных полок по высоте и верхние пенальные соединения. Ящики: направляющие всех систем из списка и детали ящиков скрытого монтажа и шариковых; металлические ящики (Blum, Atira) — только направляющие в корпусе.</p>';
  return h;
}
function drillCsv() {
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  let csv = '\ufeff' + ['Модуль', 'Деталь', 'Грань', 'Тип', 'Ø', 'Глубина', 'Сквозное', 'A, мм', 'Отсчёт A', 'B, мм', 'Отсчёт B', 'Источник'].map(q).join(';') + '\n';
  drillCollect().forEach(x => { csv += [x.mod, x.part, x.face, x.kind, x.d, x.depth, x.through ? 'да' : 'нет', x.a, x.ra, x.b, x.rb, x.src || 'правила присадки'].map(q).join(';') + '\n'; });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'prisadka.csv'; a.click();
}

function partsMatLabel(p) { return p.g === 'front' ? 'Фасад' : p.g === 'hdf' ? 'ЛХДФ 3' : 'ЛДСП ' + (p.t || 16); }
function partsBase(n) { return String(n).replace(/ \(вырезы Gola.*$/, ''); }

function partsCollect() {
  const rows = {}, fast = { confirm: 0, shelfPins: 0, backFix: 0, byJoint: {} }, gola = [], mods = [];
  modules.forEach((m, i) => {
    const u = m.userData, r = costModule(u, costPrices), label = (i + 1) + '. ' + (COST_NAMES[u.type] || u.type) + ' ' + u.W;
    mods.push({ label, parts: r.parts, joints: r.joints });
    r.parts.forEach(p => {
      const name = partsBase(p.name), key = [p.g, name, p.w, p.l, p.t].join('|');
      const row = rows[key] || (rows[key] = { g: p.g, mat: partsMatLabel(p), name, w: p.w, l: p.l, t: p.t, q: 0, e: 0, mods: new Set() });
      row.q += p.q; row.e += (p.e || 0) * p.q; row.mods.add(i + 1);
    });
    if (r.joints) {
      fast.confirm += r.joints.confirm; fast.shelfPins += r.joints.shelfPins; fast.backFix += r.joints.backFix;
      r.joints.list.forEach(j => { fast.byJoint[j.name] = (fast.byJoint[j.name] || 0) + j.q; });
    }
    (u.golaP || []).forEach(p => gola.push({ label, kind: p.kind, len: u.W, y0: Math.round(p.kind === 'L' ? p.yb - GOLA.L.cut : p.ya), y1: Math.round(p.yb), profile: p.kind === 'L' ? 'Boyard Gola Balance L, RP051' : 'Boyard Gola Balance C, RP050' }));
  });
  const list = Object.values(rows).sort((a, b) => (a.g === b.g ? (b.l * b.w - a.l * a.w) : (a.g < b.g ? -1 : 1)));
  return { rows: list, fast, gola, mods };
}

function partsRender() {
  if (!modules.length) return '<div style="padding:20px;text-align:center;color:var(--ink2);">Добавьте модули, и здесь появится список деталей.</div>';
  const d = partsCollect(), td = (t, r) => '<td style="padding:5px 8px;' + (r ? 'text-align:right;white-space:nowrap;' : '') + '">' + t + '</td>';
  let h = '<table style="width:100%;border-collapse:collapse;font-size:13px;"><tr style="text-align:left;color:var(--ink2);"><th style="padding:5px 8px;">Материал</th><th>Деталь</th><th>Длина</th><th>Ширина</th><th>Кол-во</th><th>Кромка, м</th><th>Модули</th></tr>';
  d.rows.forEach(x => { h += '<tr style="border-top:1px solid #0001;">' + td(x.mat) + td(x.name) + td(x.l, 1) + td(x.w, 1) + td(x.q, 1) + td(x.e ? (x.e / 1000).toFixed(2) : '—', 1) + td([...x.mods].join(', ')) + '</tr>'; });
  h += '</table><h3 style="margin:16px 0 6px;">Крепёж и соединения</h3><table style="font-size:13px;border-collapse:collapse;">';
  Object.keys(d.fast.byJoint).forEach(k => { h += '<tr>' + td(k) + td('евровинт 7×50: ' + d.fast.byJoint[k], 1) + '</tr>'; });
  h += '<tr><td colspan="2" style="padding:5px 8px;color:var(--ink2);">Отверстия на панели: по одному с отступом ' + JOINT_RULES.edgeOffsetMm + ' мм от переда и от зада, при глубине больше ' + JOINT_RULES.midHoleDepth + ' мм ещё одно по центру.</td></tr>';
  h += '<tr style="border-top:1px solid #0001;font-weight:700;">' + td('Всего евровинтов') + td(d.fast.confirm, 1) + '</tr><tr>' + td('Полкодержатели') + td(d.fast.shelfPins, 1) + '</tr><tr>' + td('Крепёж задней стенки 3,5×16 (шаг ' + JOINT_RULES.backFixPitchMm + ' мм)') + td(d.fast.backFix, 1) + '</tr></table>';
  if (d.gola.length) {
    h += '<h3 style="margin:16px 0 6px;">Профили Gola и вырезы в боковинах</h3><table style="font-size:13px;border-collapse:collapse;">';
    d.gola.forEach(g => { h += '<tr>' + td(g.label) + td(g.profile) + td('длина ' + g.len + ' мм', 1) + td('вырез ' + GOLA.L.depth + ' мм, высота ' + g.y0 + '–' + g.y1, 1) + '</tr>'; });
    h += '</table>';
  }
  return h;
}

function partsCsv() {
  const d = partsCollect(), q = s => '"' + String(s).replace(/"/g, '""') + '"';
  let csv = '\ufeff' + ['Материал', 'Деталь', 'Длина', 'Ширина', 'Толщина', 'Кол-во', 'Кромка, м', 'Модули'].map(q).join(';') + '\n';
  d.rows.forEach(x => { csv += [x.mat, x.name, x.l, x.w, x.t, x.q, (x.e / 1000).toFixed(2), [...x.mods].join(' ')].map(q).join(';') + '\n'; });
  csv += '\n' + ['Крепёж', 'Количество'].map(q).join(';') + '\n';
  Object.keys(d.fast.byJoint).forEach(k => { csv += [k + ' (евровинт 7×50)', d.fast.byJoint[k]].map(q).join(';') + '\n'; });
  csv += [q('Полкодержатели'), d.fast.shelfPins].join(';') + '\n' + [q('Крепёж задней стенки'), d.fast.backFix].join(';') + '\n';
  d.gola.forEach(g => { csv += [q(g.label + ': ' + g.profile), q('длина ' + g.len + ' мм; вырез ' + GOLA.L.depth + ' мм; высота ' + g.y0 + '–' + g.y1)].join(';') + '\n'; });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'detali.csv'; a.click();
}

(function partsUi() {
  const tabs = document.getElementById('cost-tab-prices'); if (!tabs) return;
  const tab = document.createElement('div'); tab.className = 'mat-tab'; tab.id = 'cost-tab-parts'; tab.textContent = 'Детали';
  tabs.after(tab);
  tab.onclick = () => { costTab = 'parts'; costRender(); };
  const dtab = document.createElement('div'); dtab.className = 'mat-tab'; dtab.id = 'cost-tab-drill'; dtab.textContent = 'Присадка';
  tab.after(dtab);
  dtab.onclick = () => { costTab = 'drill'; costRender(); };
  const origRender = window.costRender;
  window.costRender = function () {
    origRender.apply(this, arguments);
    tab.classList.toggle('active', costTab === 'parts');
    dtab.classList.toggle('active', costTab === 'drill');
    if (costTab === 'drill') {
      const body = document.getElementById('cost-body');
      const draw = () => {
        try { body.innerHTML = drillRender(); } catch (e) { body.innerHTML = '<div style="padding:16px;color:#b00;">Ошибка: ' + e.message + '</div>'; return; }
        body.querySelectorAll('input[data-dk]').forEach(inp => inp.onchange = () => { const v = parseFloat(inp.value); if (isFinite(v) && v >= 0) { DRILL[inp.dataset.dk] = v; drillSave(); draw(); } });
        const ap = body.querySelector('#drw-apply'); if (ap) ap.onclick = () => { try { DRW = JSON.parse(body.querySelector('#drw-json').value); drwSave(); draw(); } catch (e) { alert('Ошибка JSON: ' + e.message); } };
        const rr = body.querySelector('#drw-reset'); if (rr) rr.onclick = () => { DRW = JSON.parse(JSON.stringify(DRW_DEF)); drwSave(); draw(); };
        const rs = body.querySelector('#drill-reset'); if (rs) rs.onclick = () => { DRILL = Object.assign({}, DRILL_DEF); drillSave(); draw(); };
      };
      draw();
    }
    if (costTab === 'parts') { const body = document.getElementById('cost-body'); try { body.innerHTML = partsRender(); } catch (e) { body.innerHTML = '<div style="padding:16px;color:#b00;">Ошибка: ' + e.message + '</div>'; } }
  };
  const csvBtn = document.getElementById('cost-csv'), origCsv = csvBtn.onclick;
  csvBtn.onclick = function () { return costTab === 'parts' ? partsCsv() : costTab === 'drill' ? drillCsv() : origCsv.apply(this, arguments); };
})();
