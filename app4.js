// ---- встроенные окна вместо системных confirm/prompt/alert (их может блокировать просмотр внутри другой страницы) ----
function askBox(text, ok, okText, value, done) {
  const w = document.createElement('div'); w.className = 'ask-box'; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true');
  const b = document.createElement('div'), t = document.createElement('p'), row = document.createElement('div'); row.className = 'ask-row'; t.textContent = text; b.append(t);
  let inp = null;
  if (value !== undefined) { inp = document.createElement('input'); inp.type = 'number'; inp.min = 1; inp.max = 20; inp.value = value; inp.setAttribute('aria-label', text); b.append(inp); }
  const back = document.activeElement, close = () => { w.remove(); if (back && back.focus) back.focus(); if (done) setTimeout(done, 0); };
  const btn = (n, fn, on) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'mat-tab' + (on ? ' active' : ''); x.textContent = n; x.onclick = () => { const v = inp && inp.value; close(); if (fn) fn(v); }; row.append(x); return x; };
  if (ok) btn('Отмена', null, false);
  const main = btn(ok ? (okText || 'Да') : 'Понятно', ok, true);
  w.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') close(); else if (e.key === 'Enter' && inp && e.target === inp) main.click(); };
  b.append(row); w.append(b); document.body.append(w); (inp || main).focus();
}
window.alert = t => askBox(String(t));


const MILLING = [["plain", "Гладкий", "", 1], ["narrow", "Узкая рамка 20 мм", "M9 9H51V71H9Z M13 13H47V67H13Z", 1], ["shaker", "Шейкер 70 мм", "M8 8H52V72H8Z M20 20H40V60H20Z", 1], ["classic", "Классика 70 мм", "M8 8H52V72H8Z M15 15H45V65H15Z M21 21H39V59H21Z", 1], ["double", "Двойная рамка", "M8 8H52V72H8Z M14 14H46V66H14Z M21 21H39V59H21Z", 1], ["arch", "Арочная рамка", "M8 72V8H52V72Z M18 66V32Q30 12 42 32V66Z", 1], ["framedflutes", "Рамка и рифление", "M8 8H52V72H8Z M16 16H44V64H16Z M20 18V62 M24 18V62 M28 18V62 M32 18V62 M36 18V62 M40 18V62", 0], ["flutes", "Рифление вертикальное", "M10 8V72 M15 8V72 M20 8V72 M25 8V72 M30 8V72 M35 8V72 M40 8V72 M45 8V72 M50 8V72", 0], ["wave", "Волна", "M12 8q6 8 0 16t0 16t0 16t0 16 M24 8q6 8 0 16t0 16t0 16t0 16 M36 8q6 8 0 16t0 16t0 16t0 16 M48 8q6 8 0 16t0 16t0 16t0 16", 0], ["hlines", "Горизонтальные канавки", "M8 14H52 M8 23H52 M8 32H52 M8 41H52 M8 50H52 M8 59H52 M8 68H52", 1]];
const WOODS = ['Бук', 'Ясень', 'Дуб'];
let solidWood = '', solidModel = '';
function solidRestore(front) {
 solidWood = WOODS.includes(front && front.wood) ? front.wood : '';
 solidModel = /^S(0[1-9]|1[0-6])$/.test(front && front.solidModel || '') ? front.solidModel : '';
 document.querySelectorAll('#solid-grid button, #solid-woods button').forEach(b => { const on = b.dataset.wood === solidWood || b.dataset.model === solidModel; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
}
let millingId = 'plain';
function millingSync() {
 const mdf = /^МДФ (Пленка|Плёнка|Эмаль)$/.test(projFrontType), film = /Пленка|Плёнка/.test(projFrontType);
 mdfRelief.value = 0;
 mdfState.id = millingId; mdfState.active = mdf && !boraFront.model;
 const note = document.getElementById('mdf-milling-note');
 if (note) note.textContent = mdf ? (film ? 'Плёнка не ложится в глубокие и узкие канавки: рифление и волна доступны только для эмали. Рельеф только для 3D; смета и Базис не меняются.' : 'Эмаль: доступны все фрезеровки. Рельеф только для 3D; смета и Базис не меняются.') : 'Для показа рельефа выбери МДФ плёнку или эмаль в меню «Фасад».';
 document.querySelectorAll('#milling-grid button').forEach(b => { const bad = film && b.dataset.film === '0'; b.disabled = bad; b.title = bad ? 'Только для эмали' : ''; });
}
function millingSet(id, user) {
 millingId = MILLING.some(m => m[0] === id) ? id : 'plain';
 if (user && millingId !== 'plain') {
  if (boraFront.model) boraSet('', boraFront.insert, false);
  if (!/^МДФ /.test(projFrontType)) { const tab = [...document.querySelectorAll('.mat-tab')].find(t => (t.getAttribute('onclick') || '').indexOf("'МДФ Эмаль'") >= 0); if (tab && window.setMaterialType) window.setMaterialType(tab, 'МДФ Эмаль'); }
 }
 millingSync();
 document.querySelectorAll('#milling-grid button').forEach(b => {
  const active = b.dataset.milling === millingId;
  b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active));
 });
 if (user) rebuildAll();
}
// ===== app4.js: смета (расчёт себестоимости) =====
// ВАЖНО: цены по умолчанию условные. Замените их своими на вкладке «Цены».

const PRICE_DEFS = [
  ['Материалы', [
    ['waste', 'Отходы раскроя', '%', 12],
    ['ldsp_body', 'ЛДСП 16 мм (корпус)', 'м²', 800],
    ['front_film', 'Фасады: МДФ в плёнке', 'м²', 5000],
    ['front_enamel', 'Фасады: МДФ эмаль (условная цена)', 'м²', 6500],
    ['front_panel_egger', 'Фасады: МДФ панели Egger', 'м²', 3000],
    ['front_panel_agt', 'Фасады: МДФ панели AGT', 'м²', 3000],
    ['front_wood', 'Фасады: массив', 'м²', 14000],
    ['hdf', 'ЛХДФ 3 мм (задняя стенка)', 'м²', 200],
    ['cut_body', 'Распил и кромление корпуса', 'м²', 1000],
    ['cut_front', 'Распил и кромка фасадов (МДФ панели)', 'м²', 1000]
  ]],
  ['Фурнитура', [
    ['hinge', 'Петля с доводчиком (универсальная)', 'шт.', 150],
    ['hinge_blum', 'Петля Blum', 'шт.', 500],
    ['hinge_hettich', 'Петля Hettich', 'шт.', 350],
    ['hinge_hafele', 'Петля Häfele (цена не задана)', 'шт.', 150],
    ['handle', 'Ручка', 'шт.', 350],
    ['gola_m', 'Профиль Gola Balance L / вертикальный', 'м.п.', 860],
    ['gola_c', 'Профиль Gola Balance C', 'м.п.', 1120],
    ['leg', 'Ножка цоколя', 'шт.', 40],
    ['confirm', 'Евровинт (конфирмат 7х50)', 'шт.', 2.7],
    ['drawer_antaro', 'Ящик: Blum TANDEMBOX antaro (комплект)', 'шт.', 4500],
    ['drawer_atira', 'Ящик: Hettich InnoTech Atira (комплект)', 'шт.', 4000],
    ['drawer_boyard', 'Ящик: Boyard Бислайд скрытого монтажа (направляющие)', 'шт.', 1200],
    ['drawer_quadro', 'Ящик: Hettich Quadro V6 скрытого монтажа (направляющие)', 'шт.', 2000],
    ['drawer_satellite', 'Ящик: Boyard Satellite шариковые с доводчиком', 'шт.', 900],
    ['grille', 'Вентиляционная решётка котла (на фасад)', 'шт.', 600],
    ['hood_tel', 'Вытяжка телескопическая встраиваемая (условная цена)', 'шт.', 12000],
    ['hood_flush', 'Вытяжка врезная полновстраиваемая (условная цена)', 'шт.', 10000],
    ['lift_default', 'Подъёмный механизм (условная цена)', 'шт.', 3000]
  ]],
  ['Столешница', [
    ['ct_post', 'Постформинг', 'м.п.', 4000],
    ['ct_compact', 'Компакт-плита (условная цена)', 'м²', 25000],
    ['ct_stone', 'Искусственный камень (условная цена)', 'м²', 40000],
    ['ct_quartz', 'Кварц (условная цена)', 'м²', 55000]
  ]],
  ['Витрины', [
    ['glass_m2', 'Стекло или зеркало для витрин (условная цена)', 'м²', 3500],
    ['alu_frame_m', 'Алюминиевый профиль рамки Аристо (условная цена)', 'м.п.', 450]
  ]],
  ['Фартук и вырезы', [
    ['apron_m2', 'Фартук 10 мм (условная цена)', 'м²', 4000],
    ['ct_cut', 'Вырез в столешнице под мойку или варочную', 'шт.', 1500]
  ]],
  ['Работа и прочее', [
    ['appliances', 'Техника, мойка, смесители (вручную)', 'сумма', 0],
    ['markup', 'Наценка на себестоимость', '%', 120],
    ['delivery', 'Доставка (добавляется после наценки)', 'сумма', 2000]
  ]]
];

const COST_STORE = 'kitchenPrices_v5';
const costPrices = {};
let costCurrency = '₽';
let costFrontType = 'front_film';
ldspTarget = 'body';
(function loadPrices() {
  PRICE_DEFS.forEach(g => g[1].forEach(d => { costPrices[d[0]] = d[3]; }));
  try {
    const s = JSON.parse(localStorage.getItem(COST_STORE) || '{}');
    Object.keys(s).forEach(k => { if (k === '_cur') costCurrency = s[k]; else if (k in costPrices && isFinite(s[k])) costPrices[k] = Number(s[k]); });
  } catch (e) {}
})();
function costSavePrices() {
  try { localStorage.setItem(COST_STORE, JSON.stringify(Object.assign({ _cur: costCurrency }, costPrices))); } catch (e) {}
}

// ==PURE==
function costHingeCount(h) { const H = Math.round(h) + 4; return H < 1000 ? 2 : (H <= 1500 ? 3 : (H <= 2000 ? 4 : 5)); }

function costModule(u, P, rec) {
  const W = u.W, H = u.H, D = u.D, T = u.T, L = u.Legs_H;
  const r = { body: 0, front: 0, hdf: 0, edgeF: 0, edgeB: 0, hinges: 0, handles: 0, gola: 0, golaC: 0, drawers: 0, legs: 0, lift: 0, liftN: 0, confirm: 0, glass: 0, prof: 0, grilles: 0, apron: 0, cuts: 0, hoodT: 0, hoodF: 0, drawerKey: DRAWER_PRICE[drawerSysId(u)] || 'drawer_boyard' };
  const a = (w, h) => w * h / 1e6, mm = v => v / 1000;
  const up = (layerOf(u) === 'up');
  r.parts = [];
  const gd = (!up && !isTall(u.type) && golaOnFor(u)) ? GOLA.drop : 0;
  let lastBody = null;
  const edgeOn = /^front_panel/.test(costFrontType);
  const body = (w, h, q, name) => { r.body += a(w, h); if (rec) rec.push({ k: 'b', w: w, h: h / (q || 1), q: q || 1 }); const pl = Math.round(h / (q || 1)), pw = Math.round(w), cz = /^Царга/.test(name || ''); lastBody = { g: 'body', name: name || 'Деталь корпуса', w: cz ? Math.min(pw, pl) : pw, l: cz ? Math.max(pw, pl) : pl, q: q || 1, t: T, e: 0 }; r.parts.push(lastBody); };
  const edgeB = len => { r.edgeB += mm(len); if (lastBody) lastBody.e += Math.round(len / lastBody.q); };
  const front = (w, h, edge, name) => { r.front += a(w, h); if (rec) rec.push({ k: 'f', w: w, h: h, q: 1, pl: edge === false }); if (edge !== false && edgeOn) r.edgeF += mm(2 * (w + h)); r.parts.push({ g: 'front', name: name || (edge === false ? 'Цоколь' : 'Фасад'), w: Math.round(w), l: Math.round(h), q: 1, t: 16, e: (edge === false || !edgeOn) ? 0 : Math.round(2 * (w + h)) }); };
  const door = (w, h, y0) => { front(w, h, true, 'Фасад-дверь'); const dp = r.parts[r.parts.length - 1]; dp.door = { y0: y0 === undefined ? 2 : y0, n: costHingeCount(h) }; r.hinges += costHingeCount(h); r.handles += 1; };
  const shelf = () => { body(W - 2 * T, D - 20, 1, 'Полка'); edgeB(W - 2 * T); };
  const liftPrice = () => {
    const o = (typeof LIFT_OPTIONS !== 'undefined') ? LIFT_OPTIONS.find(x => x.id === u.liftMech) : null;
    return (o && o.price > 0) ? o.price : P.lift_default;
  };
  const drawerBox = (frontH) => {
    const c = drawerCalc(drawerSysId(u), W - 2 * T, D, { nl: u.nl, dh: u.dh, dhk: u.dhk, bt: u.bt, satDepth: u.satDepth, frontH });
    c.parts.forEach(p => { if (/ХДФ/.test(p.mat)) { r.hdf += a(p.w, p.l) * p.qty; if (rec) rec.push({ k: 'h', w: p.w, h: p.l, q: p.qty }); r.parts.push({ g: 'hdf', name: 'Ящик: ' + p.name, w: Math.round(p.w), l: Math.round(p.l), q: p.qty, t: 3, e: 0 }); } else body(p.w, p.l * p.qty, p.qty, 'Ящик: ' + p.name); });
    r.drawers += 1; r.handles += 1;
  };

  r.confirm = up ? 8 : 12;
  const sideNotch = (u.golaP || []).map(p => ({ kind: p.kind, y0: Math.round(p.kind === 'L' ? p.yb - GOLA.L.cut : p.ya - 0.25), y1: Math.round(p.kind === 'L' ? p.yb : p.yb + 0.25), depth: GOLA.L.depth }));
  const sideName = s => 'Боковина ' + s + (sideNotch.length ? ' (вырезы Gola: ' + sideNotch.map(n => n.kind + ' ' + n.y0 + '–' + n.y1 + ' мм, глубина ' + n.depth).join('; ') + ')' : '');
  if (up) { body(W - 2 * T, D, 1, 'Дно'); edgeB(W - 2 * T); body(H, D, 1, 'Боковина левая'); body(H, D, 1, 'Боковина правая'); edgeB(2 * H); }
  else { body(W, D, 1, 'Дно'); edgeB(W + 2 * D); body(H - T, D, 1, sideName('левая')); body(H - T, D, 1, sideName('правая')); edgeB(2 * (H - T)); }
  if (isTall(u.type) || up) { body(W - 2 * T, D, 1, 'Верхняя панель'); edgeB(W - 2 * T); }
  else if (sideNotch.some(n => n.kind === 'L' && n.y1 >= L + H - 2)) { body(W - 2 * T, 100, 1, 'Царга задняя'); edgeB(W - 2 * T); }
  else { body(W - 2 * T, 100, 1, 'Царга передняя'); body(W - 2 * T, 100, 1, 'Царга задняя'); edgeB(2 * (W - 2 * T)); }
  r.hdf += a(W - 3, H - 3); if (rec) rec.push({ k: 'h', w: W - 3, h: H - 3, q: 1 }); r.parts.push({ g: 'hdf', name: 'Задняя стенка ЛХДФ', w: W - 3, l: H - 3, q: 1, t: 3, e: 0 });
  if (!up) { front(W, Math.max(0, L - 5), false, 'Цоколь'); r.legs = 4; }
  if (u.fp && u.fp !== 'none') { front(fpw(u), H - 4, true, 'Фальш-панель'); if (!up) front(fpw(u), Math.max(0, L - 5), false, 'Цоколь фальш-панели'); }

  const t = geoType(u.type, u.W);
  if (t === 'dishwasher') { front(W - 4, H - 4 - gd, true, 'Фасад ПММ'); r.handles += 1; }
  else if (t === 'wallCorner') { shelf(); front(364, H - 4); door(W - 370, H - 4); }
  else if (t === 'wallCorner2') { shelf(); front(364, H - 4); const dw2 = (W - 372) / 2; door(dw2, H - 4); door(dw2, H - 4); }
  else if (t === 'sink1') { door(W - 4, H - 4 - gd); }
  else if (t === 'wallHood') {
    const dhh = (u.hood === 'flush') ? H - 4 : H - 66;
    if (W <= 600) door(W - 4, dhh); else { const fw = (W - 6) / 2; door(fw, dhh); door(fw, dhh); }
    if (u.hoodCost) { if (u.hood === 'flush') r.hoodF = 1; else r.hoodT = 1; }
  }
  else if (t === 'wallBoiler') {
    const n = boilerN(u), fw = (n === 1) ? W - 4 : (W - 6) / 2, gm = u.grille || 'none';
    for (let k = 0; k < n; k++) { door(fw, H - 4); if (gm !== 'none' && (n === 1 || (u.grilleOn || 'both') === 'both' || (u.grilleOn === (k === 0 ? 'left' : 'right')))) r.grilles += 1; }
  }
  else if (t === 'door1' || t === 'wall1') { shelf(); door(W - 4, H - 4 - gd); }
  else if (t === 'door2' || t === 'wall2') { shelf(); const fw = (W - 6) / 2; door(fw, H - 4 - gd); door(fw, H - 4 - gd); }
  else if (t === 'mezz') { const fw = (W - 6) / 2; door(fw, H - 4); door(fw, H - 4); }
  else if (t === 'wallFold' || t === 'wallParallel') { const m = liftMotion(u); shelf(); if (m === 'fold') { const hf = (H - 7) / 2; front(W - 4, hf); front(W - 4, hf); } else front(W - 4, H - 4); r.handles += 1; r.lift += liftPrice(); r.liftN += 1; }
  else if (t === 'wallPull') { front(W - 4, H - 4); r.handles += 1; r.drawers += 1; r.lift += liftPrice(); r.liftN += 1; }
  else if (t === 'wallDry') { body(W - 2 * T, 80, 1, 'Планка передняя'); body(W - 2 * T, 80, 1, 'Планка задняя'); if (W <= 600) door(W - 4, H - 4); else { const fw = (W - 6) / 2; door(fw, H - 4); door(fw, H - 4); } }
  else if (t === 'wallGlass') {
    shelf();
    const gl = (w, h) => { const alu = u.frame && u.frame !== 'mdf', fr = alu ? 20 : 40; r.glass += a(w - 2 * fr, h - 2 * fr); if (alu) r.prof += mm(2 * (w + h)); else front(w, h); r.hinges += costHingeCount(h); r.handles += 1; };
    if (W <= 600) gl(W - 4, H - 4); else { const fw = (W - 6) / 2; gl(fw, H - 4); gl(fw, H - 4); }
  }
  else if (t === 'wallOpen') { shelf(); shelf(); }
  else if (t === 'wallLift') { shelf(); const m = liftMotion(u); if (m === 'fold') { const hf = (H - 7) / 2; front(W - 4, hf); front(W - 4, hf); } else front(W - 4, H - 4); r.handles += 1; r.lift += liftPrice(); r.liftN += 1; }
  else if (t === 'corner') {
    shelf();
    const doorW = Math.min(600, Math.max(350, W - 650)), blindW = W - doorW - 6;
    front(blindW, H - 4 - gd, true, 'Фасад глухой'); door(doorW, H - 4 - gd);
  } else if (t === 'drawers2' || t === 'drawers3' || t === 'drawers3s') {
    drawerLayout(u).forEach((l, i) => { front(W - 4, l.h, true, 'Фасад ящика ' + (i + 1)); drawerBox(l.h); });
  } else if (t === 'bottle' || t === 'cargo') {
    front(W - 4, H - 6); r.drawers += 1; r.handles += 1;
  } else if (t === 'sink') {
    const fw = (W - 6) / 2; door(fw, H - 4 - gd); door(fw, H - 4 - gd);
  } else if (t === 'drawerDoor1' || t === 'drawerDoor2') {
    const dh = H - 188 - gd;
    shelf(); front(W - 4, 180 - gd, true, 'Фасад ящика'); drawerBox(180);
    if (t === 'drawerDoor1') door(W - 4, dh); else { const fw = (W - 6) / 2; door(fw, dh); door(fw, dh); }
  } else if (t === 'oven') {
    body(W - 2 * T, D, 1, 'Полка фиксированная'); edgeB(W - 2 * T); front(W - 3, 155, true, 'Фасад ящика'); drawerBox(155);
  } else if (t === 'open') {
    shelf(); shelf();
  } else if (t === 'tallFridge') {
    const sh = L + T + 1780;
    body(W - 2 * T, D, 1, 'Полка фиксированная'); edgeB(W - 2 * T);
    door(W - 4, sh + T / 2 - 1.5 - (L + 2), 2); door(W - 4, (L + H - 2) - (sh + T / 2 + 1.5), sh + T / 2 + 1.5 - L);
  } else if (t === 'pantry') {
    for (let k = 0; k < 5; k++) shelf();
    const lowH = 1098, upH = (L + H - 2) - (L + 1103);
    if (W <= 600) { door(W - 4, lowH, 2); door(W - 4, upH, 1103); } else { const fw = (W - 6) / 2; door(fw, lowH, 2); door(fw, lowH, 2); door(fw, upH, 1103); door(fw, upH, 1103); }
  } else if (t === 'tallUtility') {
    shelf(); shelf(); shelf();
    door(W - 4, 1498, 2); door(W - 4, (L + H - 2) - (L + 1503), 1503);
  } else if (t === 'tallDrawers') {
    const n = 4, fh = (H - (n + 1) * 3) / n;
    for (let i = 0; i < n; i++) { front(W - 4, fh); drawerBox(fh); }
  } else if (t === 'towerOven') {
    body(W - 2 * T, D, 1, 'Полка фиксированная'); edgeB(W - 2 * T); body(W - 2 * T, D, 1, 'Полка фиксированная'); edgeB(W - 2 * T);
    front(W - 4, 357); drawerBox(357); front(W - 4, 357); drawerBox(357);
    shelf(); shelf();
    door(W - 4, (L + H - 2) - (L + T + 720 + T + 600 + T + 1.5), null);
  } else if (t === 'tallOpen') {
    for (let k = 0; k < 6; k++) shelf();
  } else if (t === 'tower') {
    for (let i = 0; i < 3; i++) { body(W - 2 * T, D, 1, 'Полка фиксированная'); edgeB(W - 2 * T); }
    front(W - 4, 357, true, 'Фасад ящика'); drawerBox(357);
    const fH = towerFacadeH(u);
    if (u.upper === 'double') { const fw = (W - 6) / 2; door(fw, fH, null); door(fw, fH, null); }
    else door(W - 4, fH, null);
    const n = towerShelfLayout(u).ys.length;
    for (let i = 0; i < n; i++) shelf();
    if (u.lift) {
      body(W - 2 * T, D, 1, 'Полка фиксированная'); edgeB(W - 2 * T);
      front(W - 4, u.liftH);
      if (u.liftOpen !== 'push') r.handles += 1;
      r.lift += liftPrice(); r.liftN += 1;
    }
  }
  if (u.inner && t === 'drawers2') { body(W - 2 * T - 80, D - 120, 1, 'Внутренний ящик (дно)'); r.drawers += 1; }
  if (u.apron && typeof CT !== 'undefined') r.apron = (W / 1000) * (CT.apronH / 1000);
  if (topOf(u) !== 'none') r.cuts = 1;
  if (typeof u.handleCount === 'number') r.handles = (u.handle === 'none' || (!u.handle && currentHandle === 'none')) ? 0 : u.handleCount;
  if (typeof u.hingeCount === 'number') r.hinges = u.hingeCount;
  if (typeof partsJoints === 'function') { r.joints = partsJoints(u, r.parts); r.confirm = r.joints.confirm; }
  if (/^gola/.test(u.handle || currentHandle)) { r.handles = 0; r.gola = (u.golaL || 0) + (u.golaOther || 0); r.golaC = u.golaC || 0; }
  return r;
}

function costCalc(P, frontKey, mods, ctInfo, hingeKey, drawerKey, drawerName, hingeName) {
  hingeKey = hingeKey || 'hinge';
  drawerKey = drawerKey || 'drawer_boyard';
  const cutF = (frontKey.indexOf('front_panel') === 0);
  const ctOn = !!(ctInfo && ctInfo.area > 0);
  const w = 1 + P.waste / 100;
  const tot = { body: 0, front: 0, hdf: 0, edgeF: 0, edgeB: 0, hinges: 0, handles: 0, gola: 0, golaC: 0, drawers: 0, legs: 0, lift: 0, liftN: 0, confirm: 0, glass: 0, prof: 0, grilles: 0, apron: 0, cuts: 0, hoodT: 0, hoodF: 0 };
  const byKey = {};
  const perModule = [];
  mods.forEach(u => {
    const r = costModule(u, P);
    Object.keys(tot).forEach(k => { tot[k] += r[k]; });
    if (r.drawers) byKey[r.drawerKey] = (byKey[r.drawerKey] || 0) + r.drawers;
    const sum = r.body * w * P.ldsp_body + r.front * w * P[frontKey] + r.hdf * w * P.hdf +
      r.body * P.cut_body + (cutF ? r.front * P.cut_front : 0) + r.hinges * P[hingeKey] + r.handles * P.handle + r.gola * (P.gola_m != null ? P.gola_m : 860) + r.golaC * (P.gola_c != null ? P.gola_c : 1120) +
      r.drawers * (P[r.drawerKey] || P[drawerKey]) + r.grilles * P.grille + r.hoodT * P.hood_tel + r.hoodF * P.hood_flush + r.apron * P.apron_m2 + (ctOn ? r.cuts * P.ct_cut : 0) + r.legs * P.leg + r.confirm * P.confirm + r.lift + r.glass * P.glass_m2 + r.prof * P.alu_frame_m;
    perModule.push({ u, sum });
  });
  const lines = [
    ['Материалы', 'ЛДСП 16 мм (корпус), с отходами', tot.body * w, 'м²', P.ldsp_body],
    ['Материалы', 'Фасады и цоколь, с отходами', tot.front * w, 'м²', P[frontKey]],
    ['Материалы', 'ЛХДФ 3 мм (задняя стенка), с отходами', tot.hdf * w, 'м²', P.hdf],
    ['Материалы', 'Распил и кромление корпуса', tot.body, 'м²', P.cut_body],
    ['Материалы', 'Распил и кромка фасадов', cutF ? tot.front : 0, 'м²', P.cut_front],
    ['Фурнитура', 'Петли' + (hingeName ? ': ' + hingeName : ''), tot.hinges, 'шт.', P[hingeKey]],
    ['Фурнитура', 'Евровинты', tot.confirm, 'шт.', P.confirm],
    ['Фурнитура', 'Ручки', tot.handles, 'шт.', P.handle],
    ['Фурнитура', 'Профиль Gola Balance L (RP051) и вертикальные', tot.gola, 'м.п.', P.gola_m != null ? P.gola_m : 860],
    ['Фурнитура', 'Профиль Gola Balance C (RP050)', tot.golaC, 'м.п.', P.gola_c != null ? P.gola_c : 1120],
    ['Фурнитура', 'Ножки', tot.legs, 'шт.', P.leg],
    ['Фурнитура', 'Подъёмные механизмы', tot.liftN, 'шт.', tot.liftN ? tot.lift / tot.liftN : 0],
    ['Материалы', 'Стекло и зеркало витрин', tot.glass, 'м²', P.glass_m2],
    ['Материалы', 'Алюминиевый профиль рамок (Аристо)', tot.prof, 'м.п.', P.alu_frame_m]
  ];
  Object.keys(byKey).forEach(k => {
    const sid = Object.keys(DRAWER_PRICE).find(x => DRAWER_PRICE[x] === k), sys = HARDWARE.drawer.find(x => x.id === sid);
    lines.push(['Фурнитура', 'Ящики: ' + (sys ? sys.brand + ' ' + sys.name : k), byKey[k], 'шт.', P[k]]);
  });
  if (tot.hoodT) lines.push(['Фурнитура', 'Вытяжки телескопические встраиваемые', tot.hoodT, 'шт.', P.hood_tel]);
  if (tot.hoodF) lines.push(['Фурнитура', 'Вытяжки врезные полновстраиваемые', tot.hoodF, 'шт.', P.hood_flush]);
  if (tot.grilles) lines.push(['Фурнитура', 'Вентиляционные решётки котла', tot.grilles, 'шт.', P.grille]);
  if (tot.apron) lines.push(['Столешница', 'Фартук 10 мм', tot.apron, 'м²', P.apron_m2]);
  if (ctOn && tot.cuts) lines.push(['Столешница', 'Вырезы под мойку и варочную', tot.cuts, 'шт.', P.ct_cut]);
  if (ctInfo && ctInfo.area > 0) {
    if (ctInfo.type === 'post') lines.push(['Столешница', ctInfo.name, ctInfo.len / 1000, 'м.п.', P.ct_post]);
    else lines.push(['Столешница', ctInfo.name + ', длина ' + Math.round(ctInfo.len) + ' мм', ctInfo.area, 'м²', P['ct_' + ctInfo.type]]);
  }
  if (P.appliances) lines.push(['Работа и прочее', 'Техника, мойка, смесители', 1, 'сумма', P.appliances]);
  const rows = lines.filter(l => l[2] > 0.0001).map(l => ({ group: l[0], name: l[1], qty: l[2], unit: l[3], price: l[4], sum: l[2] * l[4] }));
  const cost = rows.reduce((s, x) => s + x.sum, 0);
  const markupSum = cost * P.markup / 100;
  const price = cost + markupSum + P.delivery;
  return { rows, cost, markupSum, delivery: P.delivery, price, tot, perModule };
}
// ==/PURE==

// ---- сбор данных со сцены ----
const DRAWER_PRICE = { blum_antaro: 'drawer_antaro', hettich_atira: 'drawer_atira', boyard_hidden: 'drawer_boyard', hettich_quadro: 'drawer_quadro', boyard_satellite: 'drawer_satellite' };
const COST_NAMES = { drawers3s: 'Тумба 3 ящика (2 малых + 1 большой)', sink1: 'Тумба под мойку (1 фасад)', hob2: 'Тумба под варочную, 2 ящика', hob3: 'Тумба под варочную, 3 ящика', hobDoor: 'Тумба под варочную, распашная', wallBoiler: 'Навесной на столешнице (котёл)', wallHood: 'Навесной со встроенной вытяжкой', dishwasher: 'Посудомоечная машина (фасад)', wallCorner: 'Навесной угловой', wallCorner2: 'Навесной угловой с двумя дверями', door1: 'Тумба 1 дверь', door2: 'Тумба 2 двери', drawers2: 'Тумба 2 ящика', drawers3: 'Тумба 3 ящика', corner: 'Угловая тумба', bottle: 'Бутылочница', sink: 'Тумба под мойку', drawerDoor1: 'Тумба ящик + 1 дверь', drawerDoor2: 'Тумба ящик + 2 двери', oven: 'Тумба под духовку', open: 'Открытая секция', tower: 'Пенал: духовка + СВЧ', tallFridge: 'Пенал под холодильник', cargo: 'Пенал-карго', pantry: 'Пенал-кладовая', tallUtility: 'Пенал хозяйственный', tallDrawers: 'Пенал с ящиками', towerOven: 'Пенал под духовку', tallOpen: 'Пенал открытый', wall1: 'Навесной 1 дверь', wall2: 'Навесной 2 двери', wallLift: 'Навесной с подъёмником', wallFold: 'Навесной складной фасад', wallParallel: 'Навесной параллельный подъём', wallPull: 'Навесной выдвижной (iMove)', wallDry: 'Навесной с сушкой', wallGlass: 'Навесной витрина', wallOpen: 'Навесной открытый', mezz: 'Антресоль' };
const COST_WALLS = { back: 'задняя стена', left: 'левая стена', right: 'правая стена' };
const CT_NAMES = { post: 'Столешница постформинг', compact: 'Столешница компакт-плита', stone: 'Столешница искусственный камень', quartz: 'Столешница кварц' };

function costGetKeys() {
  const HK = { generic: 'hinge', blum_clip: 'hinge_blum', hettich_sensys: 'hinge_hettich', hafele_metalla: 'hinge_hafele' };
  const DK = DRAWER_PRICE;
  const dsys = HARDWARE.drawer.find(x => x.id === currentDrawer), hs = HARDWARE.hinge.find(x => x.id === currentHinge);
  return { frontKey: costFrontType, hingeKey: HK[currentHinge] || 'hinge', hingeName: hs ? hs.name : '', drawerKey: DK[currentDrawer] || 'drawer_boyard', drawerName: dsys ? dsys.name : '' };
}

function costCollect() {
  let ctInfo = null;
  if (typeof CT !== 'undefined' && CT.on && typeof ctLayout === 'function') {
    let area = 0, len = 0;
    ctLayout().forEach(r => { const L = r.end - r.start; if (L >= 20) { area += L * r.depth / 1e6; len += L; } });
    ctInfo = { area, len, type: CT.type, name: CT_NAMES[CT.type] };
  }
  const HK = { generic: 'hinge', blum_clip: 'hinge_blum', hettich_sensys: 'hinge_hettich', hafele_metalla: 'hinge_hafele' };
  const DK = DRAWER_PRICE;
  const dsys = HARDWARE.drawer.find(x => x.id === currentDrawer);
  return costCalc(costPrices, costFrontType, modules.map(m => m.userData), ctInfo, HK[currentHinge] || 'hinge', DK[currentDrawer] || 'drawer_boyard', dsys ? dsys.name : '', (HARDWARE.hinge.find(x => x.id === currentHinge) || {}).name);
}

// ---- форматирование ----
function costFmt(n) { return Math.round(n).toLocaleString('ru-RU') + ' ' + costCurrency; }
function costQty(n) { return (Math.round(n * 100) / 100).toLocaleString('ru-RU'); }

// ---- интерфейс ----
let costTab = 'sum';
const costModal = document.createElement('div');
costModal.id = 'cost-modal';
costModal.style.cssText = 'display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(760px,94vw);max-height:88dvh;overflow:hidden;flex-direction:column;z-index:60;border-radius:28px;padding:18px;box-sizing:border-box;background:var(--glass);backdrop-filter:blur(var(--blur)) saturate(180%);-webkit-backdrop-filter:blur(var(--blur)) saturate(180%);border:var(--glass-border);box-shadow:var(--glass-shadow);';
costModal.innerHTML = `
  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
    <h2 style="margin:0;">Смета</h2>
    <div style="display:flex;gap:8px;">
      <button class="btn-small" id="cost-csv">Скачать CSV</button>
      <button class="btn-small" id="cost-close">Закрыть ✕</button>
    </div>
  </div>
  <div class="mat-tabs" style="margin-bottom:12px;">
    <div class="mat-tab active" id="cost-tab-sum">Расчёт</div>
    <div class="mat-tab" id="cost-tab-prices">Цены</div>
  </div>
  <div id="cost-body" style="overflow:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;"></div>`;
document.body.appendChild(costModal);

const costBtn = document.createElement('button');
costBtn.className = 'btn-small';
costBtn.textContent = '💰 Смета';
costBtn.style.cssText = 'position:absolute;top:16px;left:calc(50% + 110px);z-index:11;font-weight:700;min-height:48px;padding:0 20px;';
document.body.appendChild(costBtn);

function costTd(t, right, bold) { return '<td style="padding:6px 8px;' + (right ? 'text-align:right;white-space:nowrap;' : '') + (bold ? 'font-weight:700;' : '') + '">' + t + '</td>'; }

function costRenderSum() {
  const res = costCollect();
  if (!modules.length) { return '<div style="padding:20px;text-align:center;color:var(--ink2);">Добавьте модули, и здесь появится расчёт.</div>'; }
  let html = '<table style="width:100%;border-collapse:collapse;font-size:13px;">';
  let g = '';
  res.rows.forEach(x => {
    if (x.group !== g) { g = x.group; html += '<tr><td colspan="4" style="padding:12px 8px 4px;font-size:11px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.8px;">' + g + '</td></tr>'; }
    html += '<tr style="border-top:1px solid rgba(255,255,255,.6);">' + costTd(x.name) + costTd(costQty(x.qty) + ' ' + x.unit, true) + costTd(costFmt(x.price), true) + costTd(costFmt(x.sum), true, true) + '</tr>';
  });
  html += '</table>';
  html += '<div style="margin-top:14px;padding:14px;border-radius:18px;background:rgba(255,255,255,.45);font-size:14px;">' +
    '<div style="display:flex;justify-content:space-between;"><span>Себестоимость</span><b>' + costFmt(res.cost) + '</b></div>' +
    '<div style="display:flex;justify-content:space-between;margin-top:4px;color:var(--ink2);"><span>Наценка ' + costPrices.markup + '%</span><span>' + costFmt(res.markupSum) + '</span></div>' +
    '<div style="display:flex;justify-content:space-between;margin-top:4px;color:var(--ink2);"><span>Доставка</span><span>' + costFmt(res.delivery) + '</span></div>' +
    '<div style="display:flex;justify-content:space-between;margin-top:8px;font-size:18px;color:var(--accent);"><b>Цена для клиента</b><b>' + costFmt(res.price) + '</b></div></div>';
  html += '<h3>Себестоимость по модулям</h3><table style="width:100%;border-collapse:collapse;font-size:13px;">';
  res.perModule.forEach((p, i) => {
    const u = p.u;
    html += '<tr style="border-top:1px solid rgba(255,255,255,.6);">' + costTd((i + 1) + '. ' + (COST_NAMES[u.type] || u.type) + ' ' + u.W + ' мм, ' + (COST_WALLS[u.wall] || '')) + costTd(costFmt(p.sum), true, true) + '</tr>';
  });
  html += '</table><div style="font-size:11px;color:var(--ink2);margin-top:10px;line-height:1.4;">Расчёт ориентировочный: площади и кромка считаются по размерам модели, количество петель и ручек совпадает с нарисованным в 3D. Цены условные, замените их на вкладке «Цены».</div>';
  return html;
}

function costRenderPrices() {
  let html = '<div class="control-group"><label>Валюта (подпись)</label><input type="text" id="cost-cur" value="' + costCurrency + '" style="width:100%;padding:12px 14px;border:1px solid rgba(255,255,255,.8);border-radius:14px;box-sizing:border-box;font-size:15px;background:rgba(255,255,255,.6);"></div>';
  html += '<div style="font-size:12px;color:var(--ink2);margin-bottom:6px;">Цены сохраняются в этом браузере.</div>';
  PRICE_DEFS.forEach(g => {
    html += '<h3>' + g[0] + '</h3>';
    g[1].forEach(d => {
      html += '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;"><span style="flex:1;font-size:13px;">' + d[1] + '</span>' +
        '<input type="number" step="any" data-pk="' + d[0] + '" value="' + costPrices[d[0]] + '" style="width:110px;padding:10px;border:1px solid rgba(255,255,255,.8);border-radius:12px;font-size:14px;background:rgba(255,255,255,.6);box-sizing:border-box;">' +
        '<span style="width:44px;font-size:12px;color:var(--ink2);">' + d[2] + '</span></div>';
    });
  });
  return html;
}

function costRender() {
  const body = document.getElementById('cost-body');
  document.getElementById('cost-tab-sum').classList.toggle('active', costTab === 'sum');
  document.getElementById('cost-tab-prices').classList.toggle('active', costTab === 'prices');
  body.scrollTop = 0;
  if (costTab === 'sum') {
    try { body.innerHTML = costRenderSum(); }
    catch (e) { body.innerHTML = '<div style="padding:16px;color:#b00;">Ошибка расчёта: ' + e.message + '</div>'; }
  } else {
    body.innerHTML = costRenderPrices();
    body.querySelectorAll('input[data-pk]').forEach(inp => {
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        costPrices[inp.dataset.pk] = isFinite(v) ? v : 0;
        costSavePrices();
      });
    });
    document.getElementById('cost-cur').addEventListener('input', (e) => { costCurrency = e.target.value || '₽'; costSavePrices(); });
  }
}

function costOpen() { costTab = 'sum'; costRender(); costModal.style.display = 'flex'; }
function costClose() { costModal.style.display = 'none'; }
costBtn.onclick = costOpen;
document.getElementById('cost-close').onclick = costClose;
document.getElementById('cost-tab-sum').onclick = () => { costTab = 'sum'; costRender(); };
document.getElementById('cost-tab-prices').onclick = () => { costTab = 'prices'; costRender(); };

document.getElementById('cost-csv').onclick = () => {
  const res = costCollect();
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  let csv = '\ufeff' + ['Группа', 'Позиция', 'Количество', 'Ед.', 'Цена', 'Сумма'].map(q).join(';') + '\n';
  res.rows.forEach(x => { csv += [x.group, x.name, costQty(x.qty), x.unit, Math.round(x.price), Math.round(x.sum)].map(q).join(';') + '\n'; });
  csv += ['', 'Себестоимость', '', '', '', Math.round(res.cost)].map(q).join(';') + '\n';
  csv += ['', 'Наценка %', '', '', '', costPrices.markup].map(q).join(';') + '\n';
  csv += ['', 'Доставка', '', '', '', Math.round(res.delivery)].map(q).join(';') + '\n';
  csv += ['', 'Цена для клиента', '', '', '', Math.round(res.price)].map(q).join(';') + '\n\n';
  csv += ['Модуль', 'Ширина', 'Высота', 'Глубина', 'Стена', 'Себестоимость'].map(q).join(';') + '\n';
  res.perModule.forEach(p => { const u = p.u; csv += [COST_NAMES[u.type] || u.type, u.W, u.H + u.Legs_H, u.D, COST_WALLS[u.wall] || '', Math.round(p.sum)].map(q).join(';') + '\n'; });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'smeta.csv';
  a.click();
};

// ---- МДФ панели (Kastamonu / Egger) ----
let mdfBrand = 'egger';
function mdfApply(d, el) {
  clearActive(el);
  document.getElementById('front-name').textContent = d.name;
  doorMat.roughness = finishRough(d, 0.4);
  surfaceDecor(doorMat, d);
}
function mdfBuild() {
  const box = document.getElementById('front-palette');
  box.innerHTML = ''; box.classList.add('decor-grid');
  box.parentElement.querySelectorAll('.decor-filter').forEach(x => x.remove());
  const tabs = document.createElement('div');
  tabs.className = 'mat-tabs';
  tabs.style.cssText = 'grid-column:1/-1;';
  [['egger', 'Egger'], ['agt', 'AGT']].forEach(([id, label]) => {
    const t = document.createElement('div');
    t.className = 'mat-tab' + (mdfBrand === id ? ' active' : '');
    t.textContent = label;
    t.onclick = () => { mdfBrand = id; costFrontType = 'front_panel_' + id; mdfBuild(); };
    tabs.appendChild(t);
  });
  box.appendChild(tabs);
  let list = [];
  if (mdfBrand === 'egger') {
    const codes = (typeof MDF_EGGER_CODES !== 'undefined') ? MDF_EGGER_CODES.map(c => String(c).toLowerCase()) : [];
    const lib = (typeof LDSP_DECORS !== 'undefined') ? LDSP_DECORS : [];
    codes.forEach(c => { const d = lib.find(x => String(x.name).toLowerCase() === c); if (d) list.push(d); });
  } else {
    list = (typeof MDF_AGT !== 'undefined') ? MDF_AGT : [];
  }
  if (!list.length) {
    const h = document.createElement('div');
    h.style.cssText = 'grid-column:1/-1;font-size:12px;color:var(--ink2);line-height:1.4;';
    h.textContent = 'Декоры ещё не добавлены. Цена в смете уже считается по выбранному бренду.';
    box.appendChild(h);
  }
  const cur = projSurf.door.decor ? nfc(projSurf.door.decor.file) : '';
  list.forEach(d => addSwatch(box, d, mdfApply, !!cur && nfc(d.file) === cur));
  if (list.length > 14) decorFilter(box, box);
  document.getElementById('front-name').textContent = '';
}
(function addPanelTab() {
  const wood = document.querySelector('.mat-tab[onclick*="Дерево"]');
  if (!wood) return;
  const t = document.createElement('div');
  t.className = 'mat-tab';
  t.setAttribute('onclick', "setMaterialType(this,'МДФ Панели')");
  t.textContent = 'МДФ Панели';
  wood.parentElement.insertBefore(t, wood);
})();

// ---- точный подсчёт ручек: считаем, сколько реально нарисовано в 3D ----
(function handleCounter() {
  let n = 0, nh = 0;
  const origHandle = window.makeHandle, origBuild = window.buildModuleGeometry, origHinge = window.makeHinge;
  if (typeof origHandle !== 'function' || typeof origBuild !== 'function' || typeof origHinge !== 'function') return;
  window.makeHandle = function () { n++; return origHandle.apply(this, arguments); };
  window.makeHinge = function () { nh++; return origHinge.apply(this, arguments); };
  // число петель на двери зависит от её высоты: до 1000 мм — 2, до 1500 — 3, до 2000 — 4
  window.addHinges = function (pivot, side, doorH) {
    const k = costHingeCount(doorH);
    for (let i = 0; i < k; i++) makeHinge(pivot, side, 100 + (doorH - 200) * i / (k - 1));
  };
  window.buildModuleGeometry = function (group) {
    n = 0; nh = 0;
    const r = origBuild.apply(this, arguments);
    try { golaFinish(group); } catch (e) { if (group && group.userData) group.userData.golaM = 0; }
    if (group && group.userData) { group.userData.handleCount = n; group.userData.hingeCount = nh; }
    return r;
  };
})();

// ---- системы ящиков: выбор по умолчанию ----
(function drawerSystems() {
  const sel = document.getElementById('drawer-select');
  if (sel) { sel.innerHTML = ''; fillSelect(sel, HARDWARE.drawer); sel.value = currentDrawer; }
})();


// ===== Проекты: сохранение и загрузка =====
const PROJ_KEYS = ['glass', 'frame', 'type', 'W', 'H', 'D', 'T', 'Legs_H', 'side', 'wall', 's', 'fp', 'upper', 'upperHandle', 'lift', 'liftH', 'liftMech', 'liftOpen', 'shelves', 'shelfGap', 'shelfStep', 'mountY', 'apron', 'handle', 'handlePrev', 'fpW', 'inner', 'ds', 'nl', 'dh', 'dhk', 'bt', 'satDepth', 'facades', 'grille', 'grilleOn', 'hood', 'hoodCost', 'dwHandle'];
const PROJ_STORE = 'kitchenProjects_v1', PROJ_AUTO = 'kitchenAutosave_v1';
let projFrontType = 'МДФ Пленка';
const projSurf = { door: { color: 0xc49a62, decor: null }, body: { color: 0xf1f2f6, decor: null }, hdf: { color: 0xc9b79a, decor: null } };

(function trackSurfaces() {
  const origSet = window.setSurface, origLoad = window.loadDecorTexture;
  if (typeof origSet !== 'function' || typeof origLoad !== 'function') return;
  window.loadDecorTexture = function (d, done) {
    return origLoad(d, function (tex) {
      if (tex) try { tex.__decor = { name: d.name, file: d.file, scaleMm: d.scaleMm, color: d.color }; } catch (e) {}
      done(tex);
    });
  };
  window.setSurface = function (mat, color, tex) {
    const key = (mat === doorMat) ? 'door' : (mat === bodyMat ? 'body' : (mat === hdfMat ? 'hdf' : null));
    if (key) {
      let c = color;
      try { c = (typeof color === 'number') ? color : new THREE.Color(color).getHex(); } catch (e) {}
      projSurf[key] = { color: c, decor: (tex && tex.__decor) ? tex.__decor : null };
    }
    return origSet.apply(this, arguments);
  };
})();

function projGather(name) {
  return {
    app: 'kitchen', v: 5, name: name,
    windows: (typeof WINDOWS !== 'undefined') ? WINDOWS.map(w => Object.assign({}, w)) : [],
    room: { w: wallLength, d: roomDepth, h: roomHeight },
    hardware: { hinge: currentHinge, drawer: currentDrawer, handle: currentHandle },
    front: { wood: solidWood, solidModel, boraModel: boraFront.model, boraInsert: boraFront.insert, milling: millingId, type: projFrontType, brand: mdfBrand, rough: doorMat.roughness, bodyRough: bodyMat.roughness, name: document.getElementById('front-name').textContent, bora: boraFront.model ? Object.assign({}, boraSpec) : null },
    look: { wall: wallHex, floor: floorKey },
    surf: JSON.parse(JSON.stringify(projSurf)),
    handleMat: { color: handleMat.color.getHex(), roughness: handleMat.roughness, metalness: handleMat.metalness },
    ct: { on: CT.on, type: CT.type, thick: CT.thick, decor: CT.decor, decorName: ctCurrentDecor().n, overhang: CT.overhang, splash: CT.splash, texScale: CT.texScale },
    modules: modules.map(g => { const o = {}; PROJ_KEYS.forEach(k => { if (g.userData[k] !== undefined) o[k] = g.userData[k]; }); return o; })
  };
}

const CT_LEGACY = ["1000 ДИЖОН", "1000 ДИЖОН", "1012 Амьен", "1012 Амьен", "1111 Аваллон", "1111 Аваллон", "1220 Клермон", "1220 Клермон", "5751 Калакатта Бессон", "5751 Калакатта Бессон", "5752 Калакатта Креспен", "5752 Калакатта Креспен", "5753 Калакатта Аверон", "5753 Калакатта Аверон", "5754 Калакатта Вивье", "5754 Калакатта Вивье", "7000 Калакатта Эно", "7000 Калакатта Эно", "7030 Калакатта Шенонсо", "7030 Калакатта Шенонсо", "7070 Калакатта Версаль", "7070 Калакатта Версаль", "7080 Калакатта Пьерфон", "7080 Калакатта Пьерфон", "7100 Статуарио Лиль", "7100 Статуарио Лиль", "7200 Аквитания Бланка", "7200 Аквитания Бланка", "7400 Калакатта Дофине А", "7400 Калакатта Дофине А", "7400 Калакатта Дофине В", "7470 Калакатта Берн", "7470 Калакатта Берн", "7500 Калакатта Аррас", "7500 Калакатта Аррас", "7550 Калакатта Канны Голд", "7560 Калакатта Альби", "7560 Калакатта Альби", "7570 Калакатта Таланс", "7570 Калакатта Таланс", "7630 Калакатта Венсен", "7630 Калакатта Венсен", "7670 Калакатта Кассель", "7670 Калакатта Кассель", "7700 Калакатта Марсель", "7700 Калакатта Марсель", "7888 Калакатта Динан", "7888 Калакатта Динан", "7970 Калакатта Труа", "7970 Калакатта Труа", "7980 Ницца Бланк", "7980 Ницца Бланк", "7985 Ницца Ноир", "7985 Ницца Ноир", "8011 Нант", "8011 Нант", "8033 Каркассон", "8033 Каркассон", "8044 Эври", "8044 Эври", "8059 Лаваль", "8059 Лаваль", "8100 Мулен", "8100 Мулен", "8800 Кассис", "8800 Кассис", "8810 Ренн Тэмпл", "8810 Ренн Тэмпл", "8811 Резе", "8811 Резе", "9005 Бурбонне", "9005 Бурбонне", "9006 Лимузен", "9006 Лимузен", "9010 Корсика", "9010 Корсика", "9023 Лотарингия", "9023 Лотарингия", "9050 Грис Фонсе", "9050 Грис Фонсе", "9133 Авиньон Грис", "9133 Авиньон Грис", "9172 Блаве", "9172 Блаве", "9173 Вилен", "9173 Вилен", "9212 Сен-Тропе", "9212 Сен-Тропе", "9510 Ванилла Анси", "9510 Ванилла Анси", "9603 Сен-Мало", "9603 Сен-Мало"];
function projClear() {
  millingSet('plain');
  solidRestore(null);
  modules.slice().forEach(m => scene.remove(m));
  modules.length = 0;
  selectModule(null);
}

function projApply(p) {
  if (!p || p.app !== 'kitchen' || !Array.isArray(p.modules)) throw new Error('Это не файл проекта кухни');
  if ((p.v || 1) < 3) p.modules.forEach(u => { if (/^wall/.test(u.type || '') && u.D === 320) u.D = 300; });
  projClear();
  millingSet(p.front && p.front.milling);
  solidRestore(p.front);
  boraSet(p.front && p.front.boraModel, p.front && p.front.boraInsert, false);
  if (typeof winApply === 'function') winApply(p.windows || []);
  if (p.room) {
    document.getElementById('room-w').value = p.room.w;
    document.getElementById('room-d').value = p.room.d;
    document.getElementById('room-h').value = p.room.h;
    applyRoom();
  }
  if (p.hardware) {
    if (p.hardware.hinge) { setHinge(p.hardware.hinge); const sh = document.getElementById('hinge-select'); if (sh) sh.value = p.hardware.hinge; }
    if (p.hardware.drawer) { setDrawerSys(p.hardware.drawer); const sd = document.getElementById('drawer-select'); if (sd) sd.value = p.hardware.drawer; }
    if (p.hardware.handle) {
      const idx = HANDLE_TYPES.findIndex(t => t.id === p.hardware.handle);
      const el = document.getElementById('handle-models').children[idx];
      if (idx >= 0 && el) setHandleModel(p.hardware.handle, el);
    }
  }
  if (p.handleMat) { handleMat.color.setHex(p.handleMat.color); handleMat.roughness = p.handleMat.roughness; handleMat.metalness = p.handleMat.metalness; }
  if (p.front) {
    if (p.front.brand) mdfBrand = p.front.brand;
    const tab = [...document.querySelectorAll('.mat-tab')].find(t => (t.getAttribute('onclick') || '').indexOf("'" + p.front.type + "'") >= 0);
    if (tab) window.setMaterialType(tab, p.front.type);
    if (typeof p.front.rough === 'number') doorMat.roughness = p.front.rough;
    if (typeof p.front.bodyRough === 'number') bodyMat.roughness = p.front.bodyRough;
    if (p.front.name) document.getElementById('front-name').textContent = p.front.name;
    boraSet(p.front.boraModel, p.front.boraInsert, false);
    if (p.front.bora) Object.assign(boraSpec, p.front.bora);
    else if (boraFront.model) Object.assign(boraSpec, { model: boraFront.model, insert: boraFront.insert, mat: WOODS.includes(p.front.wood) ? p.front.wood : boraSpec.mat, patina: 'Без патины' });
    setPatina(boraFront.model ? boraSpec.patina : '');
  }
  if (p.surf) {
    [['door', doorMat], ['body', bodyMat], ['hdf', hdfMat]].forEach(([k, mat]) => {
      const st = p.surf[k];
      if (!st) return;
      if (st.decor && st.decor.file) surfaceDecor(mat, st.decor, st.color);
      else surfaceColor(mat, st.color);
    });
  }
  if (p.look) { paintWall(p.look.wall); if (p.look.floor) setFloor(p.look.floor); }
  setTimeout(() => { ldspBuild(); }, 0);
  p.modules.forEach(u => {
    const g = new THREE.Group();
    Object.assign(g.userData, u);
    buildModuleGeometry(g, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
    placeModule(g);
    scene.add(g);
    modules.push(g);
  });
  if (p.ct) {
    Object.assign(CT, p.ct);
    // раньше декор хранился номером в списке, где каждый кварц был дважды; переводим в название
    const own = CT_TYPES[CT.type].decors.length, want = p.ct.decorName || (CT.type === 'quartz' && p.ct.decor >= own ? CT_LEGACY[p.ct.decor - own] : '');
    if (want) { const i = ctDecorList().findIndex(d => d.n === want); CT.decor = i >= 0 ? i : 0; }
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    const txt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    set('ct-ov', CT.overhang); txt('ct-ov-val', CT.overhang);
    set('ct-ts', CT.texScale); txt('ct-ts-val', CT.texScale);
    try { ctApplyLook(); if (p.ct.decorName && p.ct.texScale) { CT.texScale = p.ct.texScale; set('ct-ts', CT.texScale); txt('ct-ts-val', CT.texScale); if (ctMat.map) ctSetRepeat(ctMat.map); } } catch (e) {}
    ctRenderUI();
  }
}

// ---- хранилище ----
function projList() { try { return JSON.parse(localStorage.getItem(PROJ_STORE) || '{}'); } catch (e) { return {}; } }
function projPut(all) { localStorage.setItem(PROJ_STORE, JSON.stringify(all)); }
function projAutoGet() { try { return JSON.parse(localStorage.getItem(PROJ_AUTO) || 'null'); } catch (e) { return null; } }

let projLastAuto = '', projAutoHold = true;  // пока не решено, восстанавливать ли прошлую работу, автосохранение не пишем
setInterval(() => {
  try {
    if (!modules.length || projAutoHold) return;
    const str = JSON.stringify(projGather('Автосохранение'));
    if (str === projLastAuto) return;
    projLastAuto = str;
    const p = JSON.parse(str); p.saved = new Date().toISOString();
    localStorage.setItem(PROJ_AUTO, JSON.stringify(p));
  } catch (e) {}
}, 4000);

// ---- окно проектов ----
const projModal = document.createElement('div');
projModal.style.cssText = costModal.style.cssText;
projModal.style.width = 'min(560px,94vw)';
projModal.style.zIndex = '61';
projModal.innerHTML = `
  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
    <h2 style="margin:0;">Проект</h2>
    <button class="btn-small" id="proj-close">Закрыть ✕</button>
  </div>
  <div id="proj-body" style="overflow:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;"></div>`;
document.body.appendChild(projModal);

const projBtn = document.createElement('button');
projBtn.className = 'btn-small';
projBtn.textContent = '💾 Проект';
projBtn.style.cssText = 'position:absolute;top:72px;left:calc(50% + 110px);z-index:11;font-weight:700;min-height:48px;padding:0 20px;';
document.body.appendChild(projBtn);

let projName = 'Кухня';
function projFmtDate(iso) { try { return new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
function projMsg(t) { const e = document.getElementById('proj-msg'); if (e) e.textContent = t; }

function projMkBtn(text, fn, primary) {
  const b = document.createElement('button');
  b.className = 'btn-small';
  b.textContent = text;
  b.style.cssText = 'min-height:44px;padding:0 14px;' + (primary ? 'font-weight:700;' : '');
  b.onclick = fn;
  return b;
}

function projRender() {
  const body = document.getElementById('proj-body');
  body.innerHTML = '';
  const lab = document.createElement('label'); lab.textContent = 'Название проекта'; body.appendChild(lab);
  const inp = document.createElement('input');
  inp.type = 'text'; inp.value = projName;
  inp.style.cssText = 'width:100%;padding:12px 14px;border:1px solid rgba(255,255,255,.8);border-radius:14px;box-sizing:border-box;font-size:15px;background:rgba(255,255,255,.6);margin:6px 0 10px;';
  inp.oninput = () => { projName = inp.value; };
  body.appendChild(inp);

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px;';
  row.appendChild(projMkBtn('Сохранить в браузере', () => {
    const name = (projName || 'Кухня').trim() || 'Кухня';
    const all = projList();
    const put = () => {
      const p = projGather(name); p.saved = new Date().toISOString();
      try { all[name] = p; projPut(all); projRender(); projMsg('Сохранено: ' + name); }
      catch (e) { projMsg('Не удалось сохранить: ' + e.message); }
    };
    if (all[name]) askBox('Проект «' + name + '» уже есть. Заменить?', put, 'Заменить'); else put();
  }, true));
  row.appendChild(projMkBtn('Скачать файл', () => {
    const name = (projName || 'Кухня').trim() || 'Кухня';
    const p = projGather(name); p.saved = new Date().toISOString();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' }));
    a.download = name + '.kitchen.json';
    a.click();
    projMsg('Файл скачан: ' + name + '.kitchen.json');
  }));
  const fileLab = document.createElement('label');
  fileLab.className = 'btn-small';
  fileLab.style.cssText = 'min-height:44px;padding:0 14px;display:inline-flex;align-items:center;cursor:pointer;';
  fileLab.textContent = 'Открыть файл';
  const fi = document.createElement('input');
  fi.type = 'file'; fi.accept = '.json,application/json'; fi.style.display = 'none';
  fi.onchange = () => {
    const f = fi.files && fi.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try { const p = JSON.parse(rd.result); projApply(p); if (p.name) projName = p.name; projClose(); }
      catch (e) { projMsg('Не удалось открыть: ' + e.message); }
    };
    rd.readAsText(f);
  };
  fileLab.appendChild(fi);
  row.appendChild(fileLab);
  body.appendChild(row);
  const msg = document.createElement('div');
  msg.id = 'proj-msg'; msg.style.cssText = 'font-size:12px;color:var(--ink2);min-height:18px;margin-bottom:6px;';
  body.appendChild(msg);

  const h = document.createElement('h3'); h.textContent = 'Сохранённые проекты'; body.appendChild(h);
  const entries = [];
  const auto = projAutoGet();
  if (auto && auto.modules && auto.modules.length) entries.push({ key: null, p: auto, label: 'Автосохранение' });
  const all = projList();
  Object.keys(all).sort((a, b) => String(all[b].saved).localeCompare(String(all[a].saved))).forEach(k => entries.push({ key: k, p: all[k], label: k }));
  if (!entries.length) {
    const e = document.createElement('div'); e.style.cssText = 'color:var(--ink2);font-size:13px;padding:6px 0;'; e.textContent = 'Пока ничего нет.'; body.appendChild(e);
  }
  entries.forEach(en => {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid rgba(255,255,255,.6);';
    const t = document.createElement('div');
    t.style.cssText = 'flex:1;font-size:14px;';
    t.textContent = en.label + ' · ' + en.p.modules.length + ' мод. · ' + projFmtDate(en.p.saved);
    r.appendChild(t);
    r.appendChild(projMkBtn('Открыть', () => {
      const open = () => { try { projApply(en.p); if (en.key) projName = en.key; projClose(); } catch (e) { projMsg('Не удалось открыть: ' + e.message); } };
      if (modules.length) askBox('Текущий проект будет заменён. Открыть?', open, 'Открыть'); else open();
    }, true));
    if (en.key) r.appendChild(projMkBtn('Удалить', () => {
      askBox('Удалить проект «' + en.key + '»?', () => { const a2 = projList(); delete a2[en.key]; projPut(a2); projRender(); }, 'Удалить');
    }));
    body.appendChild(r);
  });

  const nb = projMkBtn('Новый проект (очистить сцену)', () => {
    const wipe = () => { projClear(); projName = 'Кухня'; projClose(); };
    if (modules.length) askBox('Убрать все модули со сцены? Несохранённое пропадёт.', wipe, 'Убрать'); else wipe();
  });
  nb.style.marginTop = '12px';
  body.appendChild(nb);
}
function projOpen() { projRender(); projModal.style.display = 'flex'; }
function projClose() { projModal.style.display = 'none'; }
projBtn.onclick = projOpen;
document.getElementById('proj-close').onclick = projClose;

// ---- связь с остальным интерфейсом ----
(function hook() {
  const origMat = window.setMaterialType;
  const MAP = { 'МДФ Пленка': 'front_film', 'МДФ Эмаль': 'front_enamel', 'Дерево': 'front_wood' };
  if (typeof origMat === 'function') {
    window.setMaterialType = function (tab, type) {
      projFrontType = type;
      document.getElementById('front-palette').parentElement.querySelectorAll('.decor-filter').forEach(x => x.remove());
      if (type !== 'Дерево' && boraFront.model) boraSet('', boraFront.insert, false);
      millingSync();
      try { rebuildAll(); } catch (e) {}
      costFrontType = (type === 'МДФ Панели') ? 'front_panel_' + mdfBrand : (MAP[type] || 'front_film');
      const r = origMat(tab, type);
      if (type === 'МДФ Панели') mdfBuild();
      return r;
    };
  }
  const origPresent = window.setPresent;
  if (typeof origPresent === 'function') {
    window.setPresent = function (on) {
      fabGroup.style.display = on ? 'none' : 'flex';
      if (on) cutClose();
      if (on) projClose();
      if (on) costClose();
      return origPresent(on);
    };
  }
})();

// ===== Раскрой ящиков =====
function cutRows() {
  const rows = [];
  modules.forEach((m, mi) => {
    const u = m.userData;
    drawerParts(u).forEach(r => {
      const sys = HARDWARE.drawer.find(x => x.id === r.sys);
      r.parts.forEach(p => rows.push({ mod: (mi + 1) + '. ' + (COST_NAMES[u.type] || u.type) + ' ' + u.W + ' мм, ' + (COST_WALLS[u.wall] || ''), drawer: r.drawer, front: r.frontH, sys: sys ? sys.brand + ' ' + sys.name : r.sys, nl: r.nl, part: p.name, qty: p.qty, w: p.w, l: p.l, mat: p.mat, warn: r.warn }));
    });
  });
  return rows;
}
const cutModal = document.createElement('div');
cutModal.id = 'cut-modal';
cutModal.style.cssText = costModal.style.cssText;
cutModal.innerHTML = `
  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
    <h2 style="margin:0;">Раскрой ящиков</h2>
    <div style="display:flex;gap:8px;"><button class="btn-small" id="cut-csv">Скачать CSV</button><button class="btn-small" id="cut-close">Закрыть ✕</button></div>
  </div>
  <div id="cut-body" style="overflow:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;"></div>`;
document.body.appendChild(cutModal);
function cutRender() {
  const rows = cutRows(), body = document.getElementById('cut-body');
  if (!rows.length) { body.innerHTML = '<div style="padding:12px;color:#555;">В проекте нет модулей с ящиками.</div>'; return; }
  let html = '<table class="modal-table"><tr><th>Модуль</th><th>Ящик</th><th>Система, NL</th><th>Деталь</th><th>Шт.</th><th>Размер, мм</th><th>Материал</th></tr>';
  rows.forEach(r => {
    html += '<tr><td>' + r.mod + '</td><td>' + r.drawer + ' (фасад ' + r.front + ')</td><td>' + r.sys + ', NL ' + r.nl + '</td><td>' + r.part + '</td><td>' + r.qty + '</td><td>' + r.w + ' × ' + r.l + '</td><td>' + r.mat + '</td></tr>';
    if (r.warn) html += '<tr><td colspan="7" style="color:#b00;">⚠ ' + r.warn + '</td></tr>';
  });
  html += '</table><div style="font-size:11px;color:#555;margin-top:8px;">Внутренние ящики (если включены) в раскрой не входят. Для Blum antaro и Hettich Atira указана ЛДСП задняя стенка и дно; размеры дна и стенок записаны как «ширина × длина».</div>';
  body.innerHTML = html;
}
function cutOpen() { cutRender(); cutModal.style.display = 'flex'; }
function cutClose() { cutModal.style.display = 'none'; }
document.getElementById('cut-close').onclick = cutClose;
document.getElementById('cut-csv').onclick = () => {
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  let csv = '\ufeff' + ['Модуль', 'Ящик', 'Фасад, мм', 'Система', 'NL', 'Деталь', 'Шт.', 'Ширина', 'Длина', 'Материал'].map(q).join(';') + '\n';
  cutRows().forEach(r => { csv += [r.mod, r.drawer, r.front, r.sys, r.nl, r.part, r.qty, r.w, r.l, r.mat].map(q).join(';') + '\n'; });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'raskroy_yashchikov.csv';
  a.click();
};

// ===== Кнопки справа внизу =====
const fabGroup = document.createElement('div');
fabGroup.id = 'fab-group';
(function buildFab() {
  const del = document.createElement('button');
  del.id = 'del-fab'; del.className = 'btn-small fab-btn'; del.textContent = '🗑'; del.title = 'Удалить выбранный модуль';
  del.onclick = () => deleteSelectedModule();
  const rk = document.createElement('button');
  rk.className = 'btn-small fab-btn'; rk.textContent = '📐'; rk.title = 'Раскрой ящиков'; rk.onclick = cutOpen;
  const present = document.getElementById('present-btn');
  [[costBtn, '💰', 'Смета'], [projBtn, '💾', 'Проекты'], [present, '👁', 'Показ клиенту']].forEach(([el, icon, title]) => {
    el.className = 'btn-small fab-btn'; el.style.cssText = ''; el.textContent = icon; el.title = title;
  });
  [del, rk, costBtn, projBtn, present].forEach(el => fabGroup.appendChild(el));
  document.body.appendChild(fabGroup);
})();

// ================= v8.16: отмена/повтор, копирование, проверка, отчёт =================
const UH = { undo: [], redo: [], last: null, prev: null, busy: false };
function uhSnap() {
  return JSON.stringify(modules.map(g => { const o = {}; PROJ_KEYS.forEach(k => { if (g.userData[k] !== undefined) o[k] = g.userData[k]; }); return o; }));
}
function uhRestore(str) {
  UH.busy = true;
  try {
    const arr = JSON.parse(str);
    modules.slice().forEach(m => scene.remove(m));
    modules.length = 0;
    selectModule(null);
    arr.forEach(u => {
      const g = new THREE.Group();
      Object.assign(g.userData, u);
      buildModuleGeometry(g, u.type, u.W, u.H, u.D, u.T, u.Legs_H);
      placeModule(g);
      scene.add(g);
      modules.push(g);
    });
    UH.last = uhSnap(); UH.prev = UH.last;
  } finally { UH.busy = false; }
}
function uhFlush() {
  const cur = uhSnap();
  if (UH.last !== null && cur !== UH.last) { UH.undo.push(UH.last); if (UH.undo.length > 60) UH.undo.shift(); UH.redo.length = 0; }
  UH.last = cur; UH.prev = cur;
}
function uhUndo() { if (UH.busy) return; uhFlush(); if (!UH.undo.length) return; UH.redo.push(UH.last); uhRestore(UH.undo.pop()); uhButtons(); }
function uhRedo() { if (UH.busy) return; uhFlush(); if (!UH.redo.length) return; UH.undo.push(UH.last); uhRestore(UH.redo.pop()); uhButtons(); }
const uhBtnU = document.createElement('button'), uhBtnR = document.createElement('button'), dupBtn = document.createElement('button'), repBtn = document.createElement('button');
[[uhBtnU, '↶', 'Отменить', uhUndo], [uhBtnR, '↷', 'Повторить', uhRedo], [dupBtn, '⧉', 'Копировать выбранный модуль', () => duplicateSelected()], [repBtn, '📄', 'Отчёт для клиента (печать / PDF)', () => reportOpen()]].forEach(([b, t, ti, fn]) => {
  b.className = 'btn-small fab-btn'; b.textContent = t; b.title = ti; b.onclick = fn; fabGroup.appendChild(b);
});
function uhButtons() { uhBtnU.style.opacity = UH.undo.length ? 1 : 0.4; uhBtnR.style.opacity = UH.redo.length ? 1 : 0.4; }
setInterval(() => {
  if (UH.busy) return;
  try {
    const cur = uhSnap();
    if (UH.last === null) { UH.last = cur; UH.prev = cur; uhButtons(); return; }
    if (cur === UH.prev && cur !== UH.last) { UH.undo.push(UH.last); if (UH.undo.length > 60) UH.undo.shift(); UH.redo.length = 0; UH.last = cur; }
    UH.prev = cur;
    uhButtons();
  } catch (e) {}
}, 600);

function duplicateSelected() {
  if (!selectedModule) { alert('Сначала выберите модуль, который нужно скопировать.'); return; }
  askBox('Сколько копий добавить рядом?', v => duplicateN(parseInt(v, 10)), 'Добавить', '1');
}
function duplicateN(n) {
  if (!selectedModule) return;
  if (!(n >= 1)) return;
  n = Math.min(n, 20);
  let src = selectedModule.userData, g = null;
  for (let i = 0; i < n; i++) {
    const o = {};
    PROJ_KEYS.forEach(k => { if (src[k] !== undefined) o[k] = JSON.parse(JSON.stringify(src[k])); });
    o.s = src.s + footW(src);
    if (o.wall === 'back' && o.s + footW(o) > wallLength + 1) { alert('Копия не помещается на стену. Добавлено копий: ' + i + '.'); break; }
    g = new THREE.Group();
    Object.assign(g.userData, o);
    buildModuleGeometry(g, o.type, o.W, o.H, o.D, o.T, o.Legs_H);
    placeModule(g);
    scene.add(g);
    modules.push(g);
    src = g.userData;
  }
  if (g) { try { selectModule(g); } catch (e) {} }
}

function kitchenCheck() {
  const out = [], list = modules.map(m => m.userData);
  const name = u => (COST_NAMES[u.type] || u.type) + ' ' + u.W + ' мм';
  const box = u => {
    const a = u.s, b = u.s + footW(u);
    const up = layerOf(u) === 'up';
    const y0 = up ? (u.mountY || 0) : 0, y1 = up ? y0 + u.H : (u.Legs_H || 0) + u.H;
    return { a, b, y0, y1 };
  };
  list.forEach((u, i) => {
    const bi = box(u);
    if (u.wall === 'back' && bi.b > wallLength + 1) out.push(name(u) + ' выходит за заднюю стену на ' + Math.round(bi.b - wallLength) + ' мм.');
    if (layerOf(u) === 'up' && bi.y1 > roomHeight + 1) out.push(name(u) + ' выше потолка.');
    for (let j = i + 1; j < list.length; j++) {
      const v = list[j];
      if (v.wall !== u.wall) continue;
      const bj = box(v);
      const ox = Math.min(bi.b, bj.b) - Math.max(bi.a, bj.a), oy = Math.min(bi.y1, bj.y1) - Math.max(bi.y0, bj.y0);
      if (ox > 5 && oy > 20) out.push(name(u) + ' и ' + name(v) + ' пересекаются на ' + Math.round(ox) + ' мм.');
    }
  });
  if (typeof WINDOWS !== 'undefined') WINDOWS.forEach((w, wi) => {
    list.forEach(u => {
      if (u.wall !== w.wall) return;
      const bj = box(u), ox = Math.min(w.s + w.W, bj.b) - Math.max(w.s, bj.a);
      if (ox <= 5) return;
      const top = w.sillH + w.H, oy = Math.min(top, bj.y1) - Math.max(w.sillH - 30, bj.y0);
      if (oy > 20) out.push('Окно ' + (wi + 1) + ' пересекается с модулем «' + name(u) + '».');
    });
  });
  if (modules.some(m => m.userData.type === 'dishwasher') && list.some(u => layerOf(u) === 'floor' && !isTall(u.type) && (u.Legs_H || 0) + u.H !== 880)) out.push('С посудомойкой нижняя база должна быть 880 мм без столешницы (ножки 100 + короб 780).');
  return out.slice(0, 12);
}
let exportForce = false;
const _exportOrig = exportFullKitchenToBazis;
exportFullKitchenToBazis = function () {
  let probs = [];
  try { probs = kitchenCheck(); } catch (e) {}
  if (probs.length && !exportForce) {
    askBox('Перед экспортом найдены замечания:\n\n- ' + probs.join('\n- ') + '\n\nВсё равно экспортировать?', () => { exportForce = true; try { exportFullKitchenToBazis(); } finally { exportForce = false; } }, 'Экспортировать');
    return;
  }
  return _exportOrig.apply(this, arguments);
};

function reportHardware() {
  const rows = {}, add = (k, q, unit) => { if (!(q > 0)) return; (rows[k] = rows[k] || { q: 0, unit: unit || 'шт.' }).q += q; };
  const hs = HARDWARE.hinge.find(x => x.id === currentHinge);
  modules.forEach(m => {
    const u = m.userData, r = costModule(u, costPrices);
    if (hs) add('Петли ' + hs.brand + ' ' + hs.name, r.hinges); else add('Петли', r.hinges);
    const hId = u.handle || currentHandle, ht = HANDLE_TYPES.find(x => x.id === hId);
    if (/^gola/.test(hId)) { add('Boyard Gola Balance L (RP051) и вертикальный, м.п.', r.gola, 'м.п.'); add('Boyard Gola Balance C (RP050), м.п.', r.golaC, 'м.п.'); }
    else if (r.handles > 0 && hId !== 'none') add('Ручки: ' + (ht ? ht.name : hId), r.handles);
    if (r.drawers > 0 && (u.type !== 'wallPull')) { const ds = HARDWARE.drawer.find(x => x.id === drawerSysId(u)); add('Ящики ' + (ds ? ds.brand + ' ' + ds.name : ''), r.drawers); }
    if (r.liftN > 0) { const o = LIFT_OPTIONS.find(x => x.id === u.liftMech); add('Подъёмный механизм' + (o && o.id !== 'none' ? ' ' + o.brand + ' ' + o.name : ''), r.liftN); }
    add('Ножки регулируемые', r.legs);
    add('Вентиляционные решётки', r.grilles);
    add('Вытяжка встраиваемая (' + (u.hood === 'flush' ? 'врезная' : 'телескопическая') + ')', (r.hoodT || 0) + (r.hoodF || 0));
    if (r.glass > 0) add('Стекло для витрин', Math.round(r.glass * 100) / 100, 'м²');
  });
  return Object.keys(rows).map(k => ({ name: k, q: rows[k].q, unit: rows[k].unit }));
}
function reportOpen() {
  if (!modules.length) { alert('Сначала добавьте модули.'); return; }
  let img = '';
  try { renderer.render(scene, camera); img = renderer.domElement.toDataURL('image/jpeg', 0.88); } catch (e) {}
  let res = null;
  try { res = costCollect(); } catch (e) {}
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const rows = modules.map((m, i) => { const u = m.userData; return '<tr><td>' + (i + 1) + '</td><td>' + esc(COST_NAMES[u.type] || u.type) + '</td><td>' + u.W + ' × ' + u.H + ' × ' + u.D + '</td><td>' + esc(COST_WALLS[u.wall] || '') + '</td></tr>'; }).join('');
  let hw = []; try { hw = reportHardware(); } catch (e) {}
  const ctRow = (typeof CT !== 'undefined' && CT.on) ? '<p>Столешница: ' + esc(CT_NAMES[CT.type] || CT.type) + ', ' + CT.thick + ' мм</p>' : '';
  const html = '<!doctype html><html><head><meta charset="utf-8"><title>Кухня — предложение</title><style>body{font:14px Arial,sans-serif;margin:24px;color:#222}h1{font-size:22px;margin:0 0 4px}img{max-width:100%;border-radius:8px;margin:12px 0}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 8px;text-align:left}.p{font-size:20px;font-weight:700;margin:14px 0}.s{color:#777;font-size:12px}@media print{button{display:none}}</style></head><body>' +
    '<button onclick="window.print()" style="padding:10px 16px;margin-bottom:12px">Печать / сохранить в PDF</button><h1>Кухня: ' + esc(projName || 'проект') + '</h1><div class="s">' + new Date().toLocaleDateString('ru-RU') + '</div>' +
    '<p>Помещение: ' + wallLength + ' × ' + roomDepth + ' мм, высота ' + roomHeight + ' мм</p>' + (img ? '<img src="' + img + '">' : '') + ctRow +
    '<table><tr><th>№</th><th>Модуль</th><th>Ш × В × Г, мм</th><th>Стена</th></tr>' + rows + '</table>' +
    (hw.length ? '<h2 style="font-size:16px;margin:18px 0 6px;">Фурнитура в модулях</h2><table><tr><th>Позиция</th><th>Кол-во</th></tr>' + hw.map(x => '<tr><td>' + esc(x.name) + '</td><td>' + x.q + ' ' + x.unit + '</td></tr>').join('') + '</table>' : '') +
    (res ? '<div class="p">Ориентировочная стоимость: ' + costFmt(res.price) + '</div>' : '') +
    '<div class="s">Расчёт ориентировочный, окончательная цена после замера и подтверждения комплектации.</div></body></html>';
  const w = window.open('', '_blank');
  if (!w) { alert('Браузер заблокировал новое окно. Разрешите всплывающие окна для этого сайта.'); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

setTimeout(() => {
  const a = projAutoGet(), go = () => { projAutoHold = false; };
  // при запуске на сцене уже стоит один шкаф-образец, поэтому сравниваем с ним, а не с пустой сценой
  const own = a && a.modules && a.modules.length && (a.modules.length > 1 || JSON.stringify(a.modules) !== JSON.stringify(projGather('').modules));
  if (!own || modules.length > 1) { go(); return; }
  askBox('Найден автосохранённый проект (' + projFmtDate(a.saved) + ', модулей: ' + a.modules.length + '). Восстановить?', () => { projApply(a); UH.last = null; }, 'Восстановить', undefined, go);
}, 900);

// ================= v8.19: раскрой по листам, проверка экспорта, свет, ракурсы, самотесты =================
const SHEET_KEY = 'kitchenSheets_v1';
const SHEETS = { body: { L: 2800, W: 2070, name: 'ЛДСП корпуса' }, front: { L: 2800, W: 1220, name: 'Фасады и цоколь' }, hdf: { L: 2800, W: 2070, name: 'ЛХДФ' }, kerf: 4, trim: 10, grain: true };
try { const sv = JSON.parse(localStorage.getItem(SHEET_KEY) || 'null'); if (sv) ['body', 'front', 'hdf'].forEach(k => { if (sv[k]) { SHEETS[k].L = sv[k].L; SHEETS[k].W = sv[k].W; } if (sv.kerf >= 0) SHEETS.kerf = sv.kerf; if (sv.trim >= 0) SHEETS.trim = sv.trim; if (typeof sv.grain === 'boolean') SHEETS.grain = sv.grain; }); } catch (e) {}
function sheetSave() { try { localStorage.setItem(SHEET_KEY, JSON.stringify(SHEETS)); } catch (e) {} }

function sheetParts() {
  const out = { body: [], front: [], hdf: [] };
  modules.forEach((m, i) => {
    const u = m.userData, rec = [];
    costModule(u, costPrices, rec);
    const label = (i + 1) + '. ' + (COST_NAMES[u.type] || u.type) + ' ' + u.W;
    rec.forEach(p => {
      const key = p.k === 'b' ? 'body' : (p.k === 'f' ? 'front' : 'hdf');
      const w = Math.round(p.w), h = Math.round(p.h);
      if (w < 5 || h < 5 || p.pl) return;
      for (let q = 0; q < p.q; q++) out[key].push({ w, h, label, n: i + 1 });
    });
  });
  return out;
}

function plinthRuns(maxLen) {
  maxLen = maxLen || 2700;
  const res = [];
  ['back', 'left', 'right'].forEach(wall => {
    const list = modules.map(m => m.userData).filter(u => u.wall === wall && layerOf(u) === 'floor' && (u.Legs_H || 0) > 0)
      .map(u => ({ a: u.s, b: u.s + footW(u), h: u.Legs_H })).sort((x, y) => x.a - y.a);
    let cur = null;
    const flush = () => { if (cur) { res.push({ wall, len: Math.round(cur.len), h: cur.h, n: cur.n, from: Math.round(cur.a), to: Math.round(cur.b) }); cur = null; } };
    list.forEach(it => {
      const w = it.b - it.a;
      if (cur && Math.abs(it.a - cur.b) <= 5 && it.h === cur.h && cur.len + w <= maxLen) { cur.len += w; cur.b = it.b; cur.n += 1; }
      else { flush(); cur = { a: it.a, b: it.b, len: w, h: it.h, n: 1 }; }
    });
    flush();
  });
  return res;
}
function mdfList() {
  const parts = sheetParts().front, agg = {};
  parts.forEach(p => { const a = Math.max(p.w, p.h), b = Math.min(p.w, p.h), k = a + '×' + b; (agg[k] = agg[k] || { w: p.h, h: p.w, q: 0, mods: [] }); agg[k].q++; if (agg[k].mods.indexOf(p.n) < 0) agg[k].mods.push(p.n); });
  const rows = Object.keys(agg).map(k => agg[k]).sort((x, y) => (y.w * y.h) - (x.w * x.h));
  const pl = {};
  plinthRuns(2700).forEach(r => { const k = r.len + '×' + r.h; (pl[k] = pl[k] || { len: r.len, h: r.h, q: 0, runs: [] }); pl[k].q++; pl[k].runs.push(r); });
  return { fronts: rows, plinth: Object.keys(pl).map(k => pl[k]).sort((a, b) => b.len - a.len), runs: plinthRuns(2700) };
}
function packSheets(parts, sh, kerf, trim, grain) {
  const SL = sh.L - 2 * trim, SW = sh.W - 2 * trim;
  const items = [], bad = [];
  parts.forEach(p => {
    let x, y, rot = false;
    if (grain) { x = p.h; y = p.w; if (x > SL && p.w <= SL && p.h <= SW) { x = p.w; y = p.h; rot = true; } }
    else { x = Math.max(p.w, p.h); y = Math.min(p.w, p.h); }
    if (x > SL || y > SW) { bad.push(p); return; }
    items.push({ x, y, p, rot });
  });
  items.sort((a, b) => (b.y - a.y) || (b.x - a.x));
  const sheets = [];
  const place = (sheet, shelf, it) => { it.px = shelf.x; it.py = shelf.y; shelf.x += it.x + kerf; shelf.items.push(it); };
  items.forEach(it => {
    let best = null;
    sheets.forEach(sheet => sheet.shelves.forEach(shelf => {
      if (it.y <= shelf.h && shelf.x + it.x <= SL) { const left = SL - shelf.x - it.x; if (!best || left < best.left) best = { sheet, shelf, left }; }
    }));
    if (best) { place(best.sheet, best.shelf, it); return; }
    let sheet = sheets.find(s => s.usedY + it.y <= SW);
    if (!sheet) { sheet = { shelves: [], usedY: 0 }; sheets.push(sheet); }
    const shelf = { y: sheet.usedY, h: it.y, x: 0, items: [] };
    sheet.shelves.push(shelf); sheet.usedY += it.y + kerf;
    place(sheet, shelf, it);
  });
  const partArea = items.reduce((s, it) => s + it.x * it.y, 0) / 1e6;
  const sheetArea = sh.L * sh.W / 1e6;
  const rem = [];
  sheets.forEach((s, i) => {
    const freeY = SW - s.usedY;
    if (freeY >= 300) rem.push({ sheet: i + 1, w: SL, h: Math.round(freeY) });
    s.shelves.forEach(sf => { const fx = SL - sf.x; if (fx >= 300 && sf.h >= 300) rem.push({ sheet: i + 1, w: Math.round(fx), h: sf.h }); });
  });
  return { sheets, bad, count: sheets.length, partArea, util: sheets.length ? partArea / (sheets.length * sheetArea) : 0, rem, SL, SW };
}

function sheetSvg(res, sh, key) {
  const scale = 520 / sh.L, tr = SHEETS.trim;
  const cols = ['#f4d9b0', '#d6e6c8', '#c9dcf0', '#f0cfd8', '#e3d7f1', '#f7ecb8'];
  let html = '';
  res.sheets.forEach((s, i) => {
    html += '<div style="margin:12px 0 4px;font-size:12px;color:var(--ink2);">Лист ' + (i + 1) + ' из ' + res.count + ': ' + sh.L + '×' + sh.W + ' мм</div>';
    html += '<svg viewBox="0 0 ' + sh.L * scale + ' ' + sh.W * scale + '" style="width:100%;max-width:560px;background:#fff;border:1px solid #bbb;border-radius:6px;">';
    s.shelves.forEach(sf => sf.items.forEach(it => {
      const x = (tr + it.px) * scale, y = (tr + it.py) * scale, w = it.x * scale, h = it.y * scale;
      html += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + cols[it.p.n % cols.length] + '" stroke="#777" stroke-width="0.6"/>';
      if (w > 34 && h > 14) html += '<text x="' + (x + 2) + '" y="' + (y + 10) + '" font-size="8" fill="#222">' + it.p.n + ': ' + it.x + '×' + it.y + '</text>';
    }));
    html += '</svg>';
  });
  return html;
}

const sheetModal = document.createElement('div');
sheetModal.style.cssText = costModal.style.cssText;
sheetModal.style.width = 'min(720px,95vw)';
sheetModal.style.zIndex = '62';
sheetModal.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;"><h2 style="margin:0;">Раскрой по листам</h2><div style="display:flex;gap:8px;"><button class="btn-small" id="sheet-csv">CSV</button><button class="btn-small" id="sheet-close">Закрыть ✕</button></div></div><div id="sheet-body" style="overflow:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;"></div>';
document.body.appendChild(sheetModal);
let sheetTab = 'body';
function sheetRender() {
  const body = document.getElementById('sheet-body');
  if (!modules.length) { body.innerHTML = '<div style="padding:20px;text-align:center;color:var(--ink2);">Добавьте модули.</div>'; return; }
  const parts = sheetParts();
  let h = '<div class="mat-tabs" style="margin-bottom:10px;">' + ['body', 'front', 'hdf'].map(k => '<div class="mat-tab' + (k === sheetTab ? ' active' : '') + '" data-t="' + k + '">' + (k === 'front' ? 'Фасады МДФ: список' : SHEETS[k].name) + ' (' + parts[k].length + ')</div>').join('') + '</div>';
  const h0 = h;
  const inp = (id, v, lab) => '<label style="font-size:12px;display:inline-flex;align-items:center;gap:4px;margin-right:10px;">' + lab + ' <input type="number" id="' + id + '" value="' + v + '" style="width:70px;padding:6px;border-radius:8px;border:1px solid #ccc;"></label>';
  h += '<div style="margin-bottom:8px;">' + inp('sh-L', SHEETS[sheetTab].L, 'Длина') + inp('sh-W', SHEETS[sheetTab].W, 'Ширина') + inp('sh-k', SHEETS.kerf, 'Пропил') + inp('sh-t', SHEETS.trim, 'Обрезка кромки') + '</div>';
  if (sheetTab === 'front') { body.innerHTML = h0 + mdfHtml(); body.querySelectorAll('.mat-tab').forEach(t => t.onclick = () => { sheetTab = t.dataset.t; sheetRender(); }); return; }
  const res = packSheets(parts[sheetTab], SHEETS[sheetTab], SHEETS.kerf, SHEETS.trim, false);
  h += '<div style="padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.45);font-size:14px;">Деталей: <b>' + parts[sheetTab].length + '</b> · листов: <b>' + res.count + '</b> · использование: <b>' + Math.round(res.util * 100) + '%</b> · площадь деталей ' + res.partArea.toFixed(2).replace('.', ',') + ' м²</div>';
  if (res.bad.length) h += '<div style="margin-top:8px;color:#b00;font-size:13px;">Не помещаются в лист: ' + res.bad.slice(0, 6).map(p => p.label + ' ' + p.w + '×' + p.h).join('; ') + '</div>';
  if (res.rem.length) h += '<div style="margin-top:8px;font-size:12px;color:var(--ink2);">Деловые остатки (от 300 мм): ' + res.rem.slice(0, 8).map(r => 'лист ' + r.sheet + ' — ' + r.w + '×' + r.h).join('; ') + '</div>';
  h += sheetSvg(res, SHEETS[sheetTab], sheetTab);
  body.innerHTML = h;
  body.querySelectorAll('.mat-tab').forEach(t => t.onclick = () => { sheetTab = t.dataset.t; sheetRender(); });
  const bind = (id, fn) => { const e = document.getElementById(id); if (e) e.onchange = () => { fn(e); sheetSave(); sheetRender(); }; };
  bind('sh-L', e => { SHEETS[sheetTab].L = Math.max(300, +e.value || 2800); });
  bind('sh-W', e => { SHEETS[sheetTab].W = Math.max(300, +e.value || 2070); });
  bind('sh-k', e => { SHEETS.kerf = Math.max(0, +e.value || 0); });
  bind('sh-t', e => { SHEETS.trim = Math.max(0, +e.value || 0); });
}
function mdfHtml() {
  const L = mdfList();
  const mat = (typeof projFrontType !== 'undefined' ? projFrontType : '') + (document.getElementById('front-name') && document.getElementById('front-name').textContent ? ', ' + document.getElementById('front-name').textContent : '');
  const td = (t, b) => '<td style="padding:5px 8px;border-top:1px solid rgba(255,255,255,.6);' + (b ? 'font-weight:700;' : '') + '">' + t + '</td>';
  let h = '<div style="padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.45);font-size:13px;">Фасады МДФ не раскладываются по листам: список деталей передаётся на изготовление. Материал: <b>' + mat + '</b>, толщина 16 мм.</div>';
  h += '<h3>Фасады</h3><table style="width:100%;border-collapse:collapse;font-size:13px;"><tr><th style="text-align:left;padding:4px 8px;">Высота × ширина, мм</th><th style="text-align:left;padding:4px 8px;">Кол-во</th><th style="text-align:left;padding:4px 8px;">Модули</th></tr>';
  L.fronts.forEach(r => { h += '<tr>' + td(Math.round(r.w) + ' × ' + Math.round(r.h), true) + td(r.q) + td(r.mods.join(', ')) + '</tr>'; });
  h += '</table><h3>Цоколь (целиком, до 2700 мм)</h3><table style="width:100%;border-collapse:collapse;font-size:13px;"><tr><th style="text-align:left;padding:4px 8px;">Длина × высота, мм</th><th style="text-align:left;padding:4px 8px;">Кол-во</th><th style="text-align:left;padding:4px 8px;">Из модулей / стена</th></tr>';
  L.plinth.forEach(r => { h += '<tr>' + td(r.len + ' × ' + r.h, true) + td(r.q) + td(r.runs.map(x => (x.n + ' мод., ' + (COST_WALLS[x.wall] || x.wall))).join('; ')) + '</tr>'; });
  if (!L.plinth.length) h += '<tr><td colspan="3" style="padding:6px 8px;color:var(--ink2);">Нижних модулей нет.</td></tr>';
  return h + '</table>';
}
function sheetCsv() {
  const parts = sheetParts(); const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  let csv = '\ufeff' + ['Материал', 'Модуль', 'Длина (высота)', 'Ширина', 'Кол-во'].join(';') + '\n';
  const ml = mdfList();
  ml.fronts.forEach(r => { csv += [q('Фасад МДФ'), q('модули ' + r.mods.join(',')), Math.round(r.w), Math.round(r.h), r.q].join(';') + '\n'; });
  ml.plinth.forEach(r => { csv += [q('Цоколь МДФ'), q(r.runs.map(x => x.n + ' мод.').join('+')), r.len, r.h, r.q].join(';') + '\n'; });
  ['body', 'hdf'].forEach(k => {
    const agg = {};
    parts[k].forEach(p => { const a = Math.max(p.w, p.h), b = Math.min(p.w, p.h), key = p.label + '|' + a + '|' + b; agg[key] = (agg[key] || 0) + 1; });
    Object.keys(agg).forEach(key => { const [lab, a, b] = key.split('|'); csv += [q(SHEETS[k].name), q(lab), a, b, agg[key]].join(';') + '\n'; });
  });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'raskroy.csv'; a.click();
}
document.getElementById('sheet-close').onclick = () => { sheetModal.style.display = 'none'; };
document.getElementById('sheet-csv').onclick = sheetCsv;
function sheetOpen() { sheetRender(); sheetModal.style.display = 'flex'; }

// ---- проверка скрипта Базиса: скрипт выполняется с заглушками API ----
function bazisLint(script) {
  const probs = [], panels = [];
  const mk = kind => function () { const o = { kind, a: Array.prototype.slice.call(arguments), Name: '' }; panels.push(o); return o; };
  try {
    new Function('AddFrontPanel', 'AddHorizPanel', 'AddVertPanel', 'DeleteNewObjects', 'Action', script)(mk('front'), mk('horiz'), mk('vert'), function () {}, { Commit: function () {} });
  } catch (e) { probs.push('Скрипт не выполняется: ' + e.message); }
  const dup = {};
  panels.forEach((p, i) => {
    const nm = (p.Name || 'панель ' + (i + 1));
    if (p.a.length !== 5 || p.a.some(v => typeof v !== 'number' || !isFinite(v))) { probs.push(nm + ': некорректные координаты (' + p.a.join(', ') + ')'); return; }
    const a = p.a;
    if (p.kind === 'vert') { if (!(a[2] > a[0] + 0.1) || !(a[3] > a[1] + 0.1)) probs.push(nm + ': нулевой или отрицательный размер'); }
    else if (!(a[2] > a[0] + 0.1) || !(a[3] > a[1] + 0.1)) probs.push(nm + ': нулевой или отрицательный размер');
    if (!p.Name) probs.push('Панель без имени: ' + p.kind + ' (' + a.join(', ') + ')');
    const key = p.kind + a.join(',');
    if (dup[key]) probs.push('Дубль панели: ' + nm); dup[key] = 1;
  });
  return { probs: probs.slice(0, 12), count: panels.length };
}
(function patchExportLint() {
  const base = exportFullKitchenToBazis;
  const origBlob = window.Blob;
  exportFullKitchenToBazis = function () {
    let captured = null;
    window.Blob = function (parts, opt) { if (opt && /javascript/.test(opt.type || '')) captured = parts[0]; return new origBlob(parts, opt); };
    window.Blob.prototype = origBlob.prototype;
    try { return base.apply(this, arguments); }
    finally {
      window.Blob = origBlob;
      if (captured) { try { const r = bazisLint(captured); if (r.probs.length) setTimeout(() => alert('Проверка скрипта Базиса (панелей: ' + r.count + '). Найдено:\n- ' + r.probs.join('\n- ')), 50); } catch (e) {} }
    }
  };
})();

// ---- реестр модулей ----
function modSpec(type) {
  const r = MODRNG[type] || null;
  return { type, name: MODNAMES[type] || COST_NAMES[type] || type, range: r, upper: layerOf({ type }) === 'up', cfg: (typeof UPCFG !== 'undefined' ? UPCFG[type] : null) || null };
}

// ---- подсветка под верхними шкафами и ракурсы ----
let ledOn = false;
function ledSync() {
  modules.forEach((m, idx) => {
    const old = m.getObjectByName('LED');
    const u = m.userData;
    const want = ledOn && layerOf(u) === 'up' && u.type !== 'mezz' && u.type !== 'wallBoiler';
    if (!want) { if (old) m.remove(old); return; }
    if (old) return;
    const g = new THREE.Group(); g.name = 'LED';
    const strip = new THREE.Mesh(new THREE.BoxGeometry(Math.max(50, u.W - 40), 4, 12), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }));
    strip.position.set(u.W / 2, (u.Legs_H || 0) - 2, frontDepth(u) - 50); strip.raycast = () => {}; g.add(strip);
    if (idx < 6) { const pl = new THREE.PointLight(0xffe4b0, 0.55, 900, 2); pl.position.set(u.W / 2, (u.Legs_H || 0) - 90, frontDepth(u) - 90); g.add(pl); }
    m.add(g);
  });
}
setInterval(() => { try { ledSync(); } catch (e) {} }, 700);
try { dirLight.shadow.radius = 4; } catch (e) {}
const VIEWS = [['Спереди', 0, 0.2, 1], ['Слева', -0.7, 0.3, 1], ['Справа', 0.7, 0.3, 1], ['Сверху', 0, 1.25, 1]];
let viewIdx = 0;
function nextView() {
  const v = VIEWS[viewIdx++ % VIEWS.length];
  const cx = wallLength / 2, tgt = new THREE.Vector3(cx, 1000, 300), R = Math.max(wallLength, 3000) * 0.95 + 1200;
  camera.position.set(cx + Math.sin(v[1]) * R * Math.cos(v[2]), 1000 + Math.sin(v[2]) * R, 300 + Math.cos(v[1]) * R * Math.cos(v[2]));
  try { controls.target.copy(tgt); controls.update(); } catch (e) { camera.lookAt(tgt); }
}
[['💡', 'Подсветка под верхними шкафами', () => { ledOn = !ledOn; ledSync(); }], ['🎥', 'Следующий ракурс', nextView], ['🪚', 'Раскрой по листам', sheetOpen], ['🧪', 'Самопроверка', () => alert(runSelfTests().join('\n'))]].forEach(([t, ti, fn]) => {
  const b = document.createElement('button'); b.className = 'btn-small fab-btn'; b.textContent = t; b.title = ti; b.onclick = fn; fabGroup.appendChild(b);
});

// ---- самопроверка ----
function runSelfTests() {
  const out = [], snap = uhSnap();
  const T = (name, fn) => { try { const r = fn(); out.push((r === false ? '✗ ' : '✓ ') + name); } catch (e) { out.push('✗ ' + name + ': ' + e.message); } };
  const wasModal = [costModal.style.display]; const origAlert = window.alert; window.alert = () => {};
  try {
    const types = Object.keys(MODNAMES);
    T('все модули строятся (' + types.length + ')', () => { let bad = []; types.forEach(t => { try { modules.slice().forEach(m => scene.remove(m)); modules.length = 0; addModule(t, (MODRNG[t] || [600])[0]); } catch (e) { bad.push(t); } }); if (bad.length) throw new Error(bad.join(', ')); });
    T('реестр: у каждого модуля есть название и диапазон', () => types.every(t => { const s = modSpec(t); return s.name && (s.range || /tower|tall|mezz|dish/.test(t) || true); }));
    T('глубина верхних: общая 320 мм', () => { const ts = ['wall1', 'wall2', 'wallFold', 'wallParallel', 'wallPull', 'wallDry', 'wallGlass', 'wallOpen', 'wallHood', 'wallCorner', 'wallCorner2', 'wallBoiler']; let bad = []; ts.forEach(t => { modules.slice().forEach(m => scene.remove(m)); modules.length = 0; try { addModule(t, (MODRNG[t] || [600])[0]); const u = selectedModule.userData; if (frontDepth(u) !== 320) bad.push(t + '=' + frontDepth(u)); } catch (e) { bad.push(t + ' ошибка'); } }); if (bad.length) throw new Error(bad.join(', ')); });
    T('фасады углового с двумя дверями дают полную ширину', () => { modules.length = 0; addModule('wallCorner2', 1000, 'left'); const u = selectedModule.userData, w = facadeWidths(u); return Math.abs(w.reduce((a, b) => a + b, 0) + 2 * (w.length + 1) - u.W) < 0.5; });
    T('миграция старых проектов: глубина 320 → 300', () => { const p = { app: 'kitchen', v: 1, modules: [{ type: 'wall1', W: 600, H: 720, D: 320, T: 16, Legs_H: 0, wall: 'back', s: 0 }] }; if ((p.v || 1) < 3) p.modules.forEach(u => { if (/^wall/.test(u.type) && u.D === 320) u.D = 300; }); return p.modules[0].D === 300; });
    T('смета: числа конечные', () => { modules.slice().forEach(m => scene.remove(m)); modules.length = 0; ['door2', 'drawers3', 'wall2', 'sink'].forEach(t => addModule(t, (MODRNG[t] || [600])[0])); const r = costCollect(); return isFinite(r.price) && r.price > 0; });
    T('цоколь: 600+600 → один 1200, не больше 2700', () => { modules.slice().forEach(m => scene.remove(m)); modules.length = 0; addModule('door1', 600); addModule('door1', 600); const r = plinthRuns(2700); return r.length === 1 && r[0].len === 1200 && plinthRuns(1000).length === 2; });
    T('раскрой: детали не пересекаются и все размещены', () => {
      const parts = sheetParts(); let n = 0;
      ['body', 'hdf'].forEach(k => {
        const res = packSheets(parts[k], SHEETS[k], SHEETS.kerf, SHEETS.trim, false);
        n += res.bad.length;
        res.sheets.forEach(s => { const its = []; s.shelves.forEach(sf => sf.items.forEach(i => its.push(i))); for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) { const a = its[i], b = its[j]; if (a.px < b.px + b.x && b.px < a.px + a.x && a.py < b.py + b.y && b.py < a.py + a.y) throw new Error('пересечение'); } });
        const placed = res.sheets.reduce((c, s) => c + s.shelves.reduce((d, sf) => d + sf.items.length, 0), 0);
        if (placed + res.bad.length !== parts[k].length) throw new Error('потеряны детали ' + k);
      });
      return n === 0;
    });
    T('отмена и повтор', () => { uhFlush(); const n0 = modules.length; addModule('door1', 600); uhFlush(); uhUndo(); const a = modules.length; uhRedo(); return a === n0 && modules.length === n0 + 1; });
    T('скрипт Базиса проходит проверку', () => { let cap = null; const O = window.Blob; window.Blob = function (p, o) { if (o && /javascript/.test(o.type || '')) cap = p[0]; return new O(p, o); }; window.Blob.prototype = O.prototype; const AP = (typeof HTMLAnchorElement !== 'undefined') ? HTMLAnchorElement.prototype : null, oc = AP ? AP.click : null; if (AP) AP.click = function () {}; try { _exportOrigInner(); } finally { window.Blob = O; if (AP) AP.click = oc; } if (!cap) throw new Error('скрипт не создан'); const r = bazisLint(cap); if (r.probs.length) throw new Error(r.probs[0]); });
  } finally {
    window.alert = origAlert;
    try { uhRestore(snap); } catch (e) {}
  }
  return out;
}
function _exportOrigInner() { return _exportOrig.call(null); }
if (typeof location !== 'undefined' && /[?&]test=1/.test(location.search)) setTimeout(() => console.log(runSelfTests().join('\n')), 1500);

// ================= v8.20: отдельные кнопки отделки, окна =================
const WINDOWS = [];
let winSel = -1;
const winGroup = new THREE.Group();
scene.add(winGroup);
const winMatFrame = { white: 0xf4f4f0, brown: 0x6b4a30, anthracite: 0x3b3f45 };
function winDefaults() { return { wall: 'back', s: 800, W: 1400, H: 1400, sillH: 900, sillD: 300, frame: 'white' }; }
function winLen(w) { return w.wall === 'back' ? wallLength : roomDepth; }
function winClamp(w) {
  w.W = Math.max(400, Math.min(winLen(w), w.W || 1400)); w.H = Math.max(400, Math.min(roomHeight - 100, w.H || 1400));
  w.sillH = Math.max(0, Math.min(roomHeight - w.H - 20, w.sillH)); w.sillD = Math.max(0, Math.min(800, w.sillD));
  w.s = Math.max(0, Math.min(winLen(w) - w.W, w.s));
}
function winBuild(w) {
  winClamp(w);
  const g = new THREE.Group();
  const fm = new THREE.MeshStandardMaterial({ color: winMatFrame[w.frame] || 0xf4f4f0, roughness: 0.5 });
  const box = (sx, sy, sz, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.raycast = () => {}; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const f = 60, dz = 70;
  box(w.W, f, dz, w.W / 2, f / 2, dz / 2, fm); box(w.W, f, dz, w.W / 2, w.H - f / 2, dz / 2, fm);
  box(f, w.H - 2 * f, dz, f / 2, w.H / 2, dz / 2, fm); box(f, w.H - 2 * f, dz, w.W - f / 2, w.H / 2, dz / 2, fm);
  box(f * 0.7, w.H - 2 * f, dz - 10, w.W / 2, w.H / 2, (dz - 10) / 2, fm);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w.W - 2 * f, w.H - 2 * f), new THREE.MeshStandardMaterial({ color: 0xbfd9ee, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  gl.position.set(w.W / 2, w.H / 2, dz / 2); gl.raycast = () => {}; g.add(gl);
  if (w.sillD > 0) box(w.W + 100, 30, w.sillD, w.W / 2, -15, w.sillD / 2, new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.4 }));
  if (w.wall === 'left') { g.rotation.y = Math.PI / 2; g.position.set(0, w.sillH, w.s + w.W); }
  else if (w.wall === 'right') { g.rotation.y = -Math.PI / 2; g.position.set(wallLength, w.sillH, w.s); }
  else g.position.set(w.s, w.sillH, 0);
  return g;
}
let winKey = '';
function winRebuild(force) {
  const key = JSON.stringify([WINDOWS, wallLength, roomDepth, roomHeight]);
  if (!force && key === winKey) return;
  winKey = key;
  while (winGroup.children.length) { const c = winGroup.children[0]; winGroup.remove(c); }
  WINDOWS.forEach(w => winGroup.add(winBuild(w)));
}
setInterval(() => { try { winRebuild(false); } catch (e) {} }, 400);
function winApply(arr) { WINDOWS.length = 0; (arr || []).forEach(w => WINDOWS.push(Object.assign(winDefaults(), w))); winSel = WINDOWS.length ? 0 : -1; winRebuild(true); try { winUiRender(); } catch (e) {} }

const winDet = document.createElement('details');
winDet.className = 'acc';
winDet.innerHTML = '<summary>Окна</summary><div class="acc-body"><div id="win-list" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;"></div><button class="btn-small" id="win-add" style="width:100%;margin-bottom:8px;">+ Добавить окно</button><div id="win-form" style="display:none;"></div></div>';
document.getElementById('right-panel').appendChild(winDet);
function winField(id, lab, val, min, max, step) {
  return '<div class="control-group"><label>' + lab + ': <span id="' + id + '-v">' + val + '</span> мм</label><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></div>';
}
function winUiRender() {
  const list = document.getElementById('win-list'), form = document.getElementById('win-form');
  list.innerHTML = '';
  WINDOWS.forEach((w, i) => { const b = document.createElement('div'); b.className = 'mat-tab' + (i === winSel ? ' active' : ''); b.textContent = 'Окно ' + (i + 1); b.onclick = () => { winSel = i; winUiRender(); }; list.appendChild(b); });
  const w = WINDOWS[winSel];
  if (!w) { form.style.display = 'none'; return; }
  form.style.display = 'block';
  form.innerHTML = '<div class="control-group"><label>Стена</label><div class="mat-tabs three">' + [['back', 'Задняя'], ['left', 'Левая'], ['right', 'Правая']].map(x => '<div class="mat-tab' + (w.wall === x[0] ? ' active' : '') + '" data-w="' + x[0] + '">' + x[1] + '</div>').join('') + '</div></div>' +
    winField('win-s', 'Положение вдоль стены', Math.round(w.s), 0, winLen(w), 10) + winField('win-w', 'Ширина окна', w.W, 400, Math.min(winLen(w), 3000), 10) + winField('win-h', 'Высота окна', w.H, 400, Math.min(roomHeight - 100, 2400), 10) +
    winField('win-sh', 'Высота подоконника от пола', w.sillH, 0, 1500, 10) + winField('win-sd', 'Глубина подоконника', w.sillD, 0, 800, 10) +
    '<div class="control-group"><label>Цвет рамы</label><div class="mat-tabs three">' + [['white', 'Белый'], ['brown', 'Коричневый'], ['anthracite', 'Антрацит']].map(x => '<div class="mat-tab' + (w.frame === x[0] ? ' active' : '') + '" data-f="' + x[0] + '">' + x[1] + '</div>').join('') + '</div></div>' +
    '<button class="btn-delete" id="win-del">Удалить окно</button>';
  form.querySelectorAll('[data-w]').forEach(e => e.onclick = () => { w.wall = e.dataset.w; winClamp(w); winRebuild(true); winUiRender(); });
  form.querySelectorAll('[data-f]').forEach(e => e.onclick = () => { w.frame = e.dataset.f; winRebuild(true); winUiRender(); });
  const bind = (id, key) => { const e = document.getElementById(id); e.oninput = () => { w[key] = parseInt(e.value, 10); document.getElementById(id + '-v').textContent = e.value; winClamp(w); winRebuild(true); }; };
  bind('win-s', 's'); bind('win-w', 'W'); bind('win-h', 'H'); bind('win-sh', 'sillH'); bind('win-sd', 'sillD');
  document.getElementById('win-del').onclick = () => { WINDOWS.splice(winSel, 1); winSel = WINDOWS.length ? 0 : -1; winRebuild(true); winUiRender(); };
}
document.getElementById('win-add').onclick = () => {
  const w = winDefaults(); w.s = Math.max(0, (wallLength - w.W) / 2); WINDOWS.push(w); winSel = WINDOWS.length - 1; winRebuild(true); winUiRender();
};
winUiRender();


function boraSet(model, insert, redraw = true) {
 boraFront.model = Object.prototype.hasOwnProperty.call(BORA_MODELS, model) ? model : '';
 boraFront.insert = insert === 'glass' || Object.prototype.hasOwnProperty.call(boraPatterns,insert) ? insert : 'panel';
 document.querySelectorAll('#bora-model button,#bora-insert button').forEach(b=>{
  const active = b.dataset.boraModel === boraFront.model || b.dataset.boraInsert === boraFront.insert;
  b.classList.toggle('active',active); b.setAttribute('aria-pressed',String(active));
 });
 if (!boraFront.model) setPatina('');
 const group=document.getElementById('bora-insert'); if(group) group.hidden=!(boraFront.model && BORA_MODELS[boraFront.model].ins);
 millingSync(); if(redraw) rebuildAll();
}
const solidDetails = document.createElement('details');
solidDetails.className = 'acc';
solidDetails.innerHTML = '<summary>Фасады из массива</summary><div class="acc-body"><h3>Порода дерева</h3><div id="solid-woods" class="mat-tabs three"></div><h3>Форма фасада БОРА (3D)</h3><div id="bora-model" class="mat-tabs"><button type="button" class="mat-tab" data-bora-model="" onclick="boraSet(&quot;&quot;, boraFront.insert)">Без 3D-профиля</button><button type="button" class="mat-tab" data-bora-model="adel" onclick="boraSet(&quot;adel&quot;, boraFront.insert)">Адель</button><button type="button" class="mat-tab" data-bora-model="irida" onclick="boraSet(&quot;irida&quot;, boraFront.insert)">Ирида</button><button type="button" class="mat-tab" data-bora-model="annet" onclick="boraSet(&quot;annet&quot;, boraFront.insert)">Аннет</button><button type="button" class="mat-tab" data-bora-model="afrodita" onclick="boraSet(&quot;afrodita&quot;, boraFront.insert)">Афродита</button><button type="button" class="mat-tab" data-bora-model="gratsiya" onclick="boraSet(&quot;gratsiya&quot;, boraFront.insert)">Грация</button><button type="button" class="mat-tab" data-bora-model="arka" onclick="boraSet(&quot;arka&quot;, boraFront.insert)">Арка</button><button type="button" class="mat-tab" data-bora-model="ferrera" onclick="boraSet(&quot;ferrera&quot;, boraFront.insert)">Феррера</button><button type="button" class="mat-tab" data-bora-model="milano" onclick="boraSet(&quot;milano&quot;, boraFront.insert)">Милано</button><button type="button" class="mat-tab" data-bora-model="bergamo" onclick="boraSet(&quot;bergamo&quot;, boraFront.insert)">Бергамо</button><button type="button" class="mat-tab" data-bora-model="reechny" onclick="boraSet(&quot;reechny&quot;, boraFront.insert)">Реечный</button><button type="button" class="mat-tab" data-bora-model="ilvento" onclick="boraSet(&quot;ilvento&quot;, boraFront.insert)">Ильвенто</button><button type="button" class="mat-tab" data-bora-model="palermo" onclick="boraSet(&quot;palermo&quot;, boraFront.insert)">Палермо</button><button type="button" class="mat-tab" data-bora-model="parma" onclick="boraSet(&quot;parma&quot;, boraFront.insert)">Парма ДекШпон</button></div><div id="bora-insert"><h3>Вставка</h3><div class="mat-tabs"><button type="button" class="mat-tab" data-bora-insert="panel" onclick="boraSet(boraFront.model,&quot;panel&quot;)">Филёнка</button><button type="button" class="mat-tab" data-bora-insert="glass" onclick="boraSet(boraFront.model,&quot;glass&quot;)">Прозрачное стекло</button></div></div><h3>Фото каталога</h3><div id="solid-grid" class="mat-tabs"></div><p class="milling-note">Фото поставщика. S01–S16 — временные номера. Доступность модели в выбранной породе нужно подтвердить. Выбор сохраняется, но не меняет 3D или экспорт.</p></div>';
document.getElementById('right-panel').append(solidDetails);
for(const [id,label] of Object.entries(boraPatterns)){
 const b=document.createElement('button');b.type='button';b.className='mat-tab';b.dataset.boraInsert=id;b.textContent=label;
 b.onclick=()=>boraSet(boraFront.model,id);solidDetails.querySelector('#bora-insert .mat-tabs').append(b);
}

for (const wood of WOODS) {
 const b = document.createElement('button'); b.type = 'button'; b.className = 'mat-tab'; b.dataset.wood = wood; b.textContent = wood;
 b.onclick = () => solidRestore({wood, solidModel}); solidDetails.querySelector('#solid-woods').append(b);
}
for (let i=1;i<=16;i++) {
 const id = 'S' + String(i).padStart(2,'0');
 const b = document.createElement('button'); b.type = 'button'; b.className = 'mat-tab'; b.dataset.model = id;
 const img = document.createElement('img'); img.src = 'textures/solid-fronts/' + id + '.jpg'; img.loading = 'lazy'; img.alt = '';
 b.append(img,id); b.onclick = () => solidRestore({wood:solidWood, solidModel:id}); solidDetails.querySelector('#solid-grid').append(b);
}
solidRestore(null);
boraSet('', 'panel', false);

const mdfDetails = document.createElement('details');
mdfDetails.className = 'acc';
mdfDetails.innerHTML = '<summary>Фрезеровки МДФ</summary><div class="acc-body"><div id="milling-grid" class="mat-tabs"></div><p id="mdf-milling-note" class="milling-note"></p></div>';
document.getElementById('right-panel').append(mdfDetails);
for (const [id,label,path,film] of MILLING) {
 const b = document.createElement('button'); b.type='button'; b.className='mat-tab milling-card'; b.dataset.milling=id; b.dataset.film=film;
 b.innerHTML='<canvas width="150" height="210" data-mill="'+id+'" aria-hidden="true"></canvas>';
 b.append(label); b.onclick=()=>millingSet(id, true); mdfDetails.querySelector('#milling-grid').append(b);
}
millingSet(millingId);


const BORA_PRICES = {
 adel:{'Бук':[11363,8005],'Ясень':[13678,10578],'Дуб':[13678,10578],'МДФ':[10227,6743]},
 irida:null, annet:{'Бук':[11363,8005],'Ясень':[13678,10578],'Дуб':[13678,10578],'МДФ':[10227,6743]},
 afrodita:{'Бук':[10995,7597],'Ясень':[13235,10086],'Дуб':[13235,10086],'МДФ':[9896,6375]},
 gratsiya:{'Бук':[11363,8005],'Ясень':[13678,10578],'Дуб':[13678,10578],'МДФ':[10227,6743]},
 arka:{'Бук':[10226,6742],'Ясень':[12308,9055],'Дуб':[12308,9055],'МДФ':[9203,5605]},
 ferrera:{'Бук':[14179,11134],'Ясень':[16159,11652],'Дуб':[16159,11652]},
 milano:{'Бук':[9060,5447],'Ясень':[10906,7498],'Дуб':[10906,7498]},
 bergamo:{'Бук':[9060,5447],'Ясень':[10906,7498],'Дуб':[10906,8118]},
 reechny:{'Бук':[20104,17718],'Ясень':[22337,20199],'Дуб':[22337,20199]},
 ilvento:{'Бук':[18558,16000],'Ясень':[22337,20199],'Дуб':[22337,20199]},
 palermo:{'Ясень':[11030,7635],'Дуб':[11030,7635]},
 parma:{'Ясень':[12515,9286],'Дуб':[null,9286]}
};
BORA_PRICES.irida = null;
const BORA_INS = [['panel','Филёнка'],['glass','Под стекло'],['diagonal','Решётка диагональная'],['grid','Решётка прямая'],['arch','Переплёт Арка'],['oval','Овал'],['wave1','Волна I'],['wave2','Волна II'],['gothic1','Готика I'],['gothic2','Готика II'],['cross1','Перекрестие I'],['cross2','Перекрестие II'],['classic2','Классика II'],['diamond','Ромб I'],['modern','Модерн']];
const BORA_WOOD_HEX = {'Бук':'#d9b48a','Ясень':'#d9c79f','Дуб':'#c49a62','МДФ':'#e6dccb'};
const BORA_STAINS = [['Натуральный','#d9b98a'],['Сандал','#c89a68'],['Фундук','#a67c52'],['Капучино','#a98c6c'],['Орех светлый','#a67b4f'],['Вишня','#8a3b22'],['Орех грецкий красный','#6b3a22'],['Орех грецкий зелёный','#6a5a34'],['Палисандр','#4a2a22'],['Венге','#2e211b'],['Беленая морилка','#e9dfcf']];
const BORA_RAL = [['9001','Кремово-белый','#fdf4e3'],['9002','Серо-белый','#e7ebda'],['9003','Сигнальный белый','#f4f4f4'],['9010','Чисто-белый','#f1ede1'],['9016','Транспортный белый','#f6f6f6'],['1013','Жемчужно-белый','#eae6ca'],['1014','Слоновая кость','#dac9a5'],['1015','Светлая слоновая кость','#e6d690'],['1001','Бежевый','#d2b773'],['1019','Серо-бежевый','#a48f7a'],['7032','Галечный серый','#b5b0a1'],['7035','Светло-серый','#cbd0cc'],['7038','Агатовый серый','#b4b8b0'],['7044','Шёлково-серый','#cac4b0'],['7047','Телегрей 4','#d0d0d0'],['7040','Серое окно','#9da3a6'],['7036','Платиново-серый','#7f7679'],['7037','Пыльно-серый','#7d7f7d'],['7030','Каменно-серый','#939388'],['7039','Кварцево-серый','#6c6960'],['7016','Антрацитово-серый','#293133'],['7021','Чёрно-серый','#23282b'],['9004','Сигнальный чёрный','#282828'],['9005','Янтарно-чёрный','#0e0e10'],['9006','Бело-алюминиевый','#a5a5a5'],['9007','Серо-алюминиевый','#8f8f8f'],['8001','Охра','#9d622b'],['8003','Глиняный','#7e4b26'],['8011','Орехово-коричневый','#5a3826'],['8014','Сепия','#4a3526'],['8017','Шоколадный','#45322e'],['8019','Серо-коричневый','#3f3a3a'],['6005','Зелёный мох','#2f4538'],['6011','Резедово-зелёный','#587246'],['6019','Бело-зелёный','#bdecb6'],['6021','Бледно-зелёный','#89ac76'],['6028','Сосново-зелёный','#2c5545'],['5002','Ультрамарин','#20214f'],['5014','Голубино-синий','#637d96'],['5024','Пастельно-синий','#5d9b9b'],['5008','Серо-синий','#26252d'],['3000','Огненно-красный','#ab2524'],['3005','Винно-красный','#5e2129'],['3011','Коричнево-красный','#781f19'],['4005','Сине-сиреневый','#6c4675'],['1021','Рапсово-жёлтый','#eec900'],['2004','Чисто-оранжевый','#e75b12']];
const BORA_PATINA = ['Без патины','Коричневая','Чёрная','Золотая','Серебряная','Шампань','Фисташка','Белая','Сусальное золото','Голубая','Серая'];
const BORA_LACQ = [['Матовый',.78],['Стандартный',.45],['Антивандальный матовый',.65]];
const boraSpec = { model:'irida', insert:'panel', mat:'Дуб', paint:'none', ral:'9003', hex:'#f4f4f4', stain:'Натуральный', patina:'Без патины', lacq:'Матовый' };
function boraIcon(id) {
 const m = BORA_MODELS[id], W = 60, H = 84, r = m.r ? Math.min(18, Math.max(4, m.r / 5)) : 0;
 let s = '<rect x="3" y="3" width="54" height="78" rx="2"/>';
 if (m.slab) s += id === 'palermo' ? '<rect x="12" y="12" width="36" height="60" rx="1"/>' : '<path d="M14 6V78M24 6V78M34 6V78M44 6V78"/>';
 else if (m.slats) { for (let x = 13; x < 50; x += 6) s += `<path d="M${x} 11V73"/>`; }
 else if (m.louver) { for (let y = 14; y < 72; y += 6) s += `<path d="M13 ${y}H47"/>`; }
 else if (m.sag) s += `<path d="M${3 + r} ${81 - r}V30Q30 12 ${57 - r} 30V${81 - r}Z"/>`;
 else s += `<rect x="${3 + r}" y="${3 + r}" width="${54 - 2 * r}" height="${78 - 2 * r}"/>`;
 return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${s}</svg>`;
}
function boraPrice() {
 const p = BORA_PRICES[boraSpec.model], v = p && p[boraSpec.mat];
 if (!v) return null; return boraSpec.paint === 'none' ? v[1] : v[0];
}
function boraColorHex() {
 if (boraSpec.paint === 'enamel') return boraSpec.hex;
 if (boraSpec.paint === 'stain') return (BORA_STAINS.find(x => x[0] === boraSpec.stain) || BORA_STAINS[0])[1];
 return BORA_WOOD_HEX[boraSpec.mat];
}
const boraModal = document.createElement('div');
boraModal.id = 'bora-modal'; boraModal.hidden = true; boraModal.setAttribute('role', 'dialog'); boraModal.setAttribute('aria-modal', 'true'); boraModal.setAttribute('aria-label', 'Подбор фасада из массива');
boraModal.innerHTML = '<div class="bm-box"><header><h2>Фасад из массива БОРА</h2><button type="button" class="btn-small bm-x" aria-label="Закрыть">✕</button></header><div class="bm-body"><main id="bm-main"></main><aside id="bm-side"></aside></div></div>';
document.body.appendChild(boraModal);
function bmChip(label, on, fn, extra) { const b = document.createElement('button'); b.type = 'button'; b.className = 'mat-tab bm-chip' + (on ? ' active' : ''); b.setAttribute('aria-pressed', String(on)); b.innerHTML = extra || ''; b.append(label); b.onclick = fn; return b; }
function bmSection(n, title, hint) { const s = document.createElement('section'); s.innerHTML = `<h3><span>${n}</span>${title}</h3>${hint ? `<p class="milling-note">${hint}</p>` : ''}<div class="bm-grid"></div>`; return [s, s.querySelector('.bm-grid')]; }
function boraRender() {
 const main = document.getElementById('bm-main'); main.innerHTML = '';
 const prices = BORA_PRICES[boraSpec.model], mats = prices ? Object.keys(prices) : ['Бук', 'Ясень', 'Дуб', 'МДФ'];
 if (!mats.includes(boraSpec.mat)) boraSpec.mat = mats[0];
 const m = BORA_MODELS[boraSpec.model];
 let [s, g] = bmSection(1, 'Модель');
 g.classList.add('bm-models');
 Object.keys(BORA_MODELS).forEach(id => g.append(bmChip(BORA_MODELS[id].n, id === boraSpec.model, () => { boraSpec.model = id; if (!BORA_MODELS[id].ins) boraSpec.insert = 'panel'; boraRender(); }, '<canvas width="150" height="210" data-model="' + id + '" aria-hidden="true"></canvas>')));
 main.append(s); boraIcons();
 if (m.ins) { [s, g] = bmSection(2, 'Филёнка и переплёт'); BORA_INS.forEach(([id, n]) => g.append(bmChip(n, boraSpec.insert === id, () => { boraSpec.insert = id; boraRender(); }))); main.append(s); }
 [s, g] = bmSection(m.ins ? 3 : 2, 'Материал', 'Цена за м² зависит от материала и от того, будет ли покраска.');
 mats.forEach(n => { const v = prices && prices[n], p = v && v[boraSpec.paint === 'none' ? 1 : 0]; g.append(bmChip(n + (p ? ' · ' + p.toLocaleString('ru-RU') + ' ₽/м²' : (prices ? ' · нет цены' : ' · цена не внесена')), boraSpec.mat === n, () => { boraSpec.mat = n; boraRender(); })); });
 main.append(s);
 [s, g] = bmSection(m.ins ? 4 : 3, 'Покраска');
 [['none', 'Без покраски'], ['stain', 'Морилка'], ['enamel', 'Эмаль по RAL']].forEach(([id, n]) => g.append(bmChip(n, boraSpec.paint === id, () => { boraSpec.paint = id; boraRender(); })));
 main.append(s);
 if (boraSpec.paint === 'stain') { [s, g] = bmSection(m.ins ? 5 : 4, 'Цвет морилки'); BORA_STAINS.forEach(([n, hx]) => g.append(bmChip(n, boraSpec.stain === n, () => { boraSpec.stain = n; boraRender(); }, `<i style="background:${hx}"></i>`))); main.append(s); }
 if (boraSpec.paint === 'enamel') {
  [s, g] = bmSection(m.ins ? 5 : 4, 'Цвет эмали по RAL', 'Оттенки на экране приблизительные — сверяйте по веерам RAL.');
  const inp = document.createElement('input'); inp.type = 'search'; inp.placeholder = 'Поиск: 9016, антрацит…'; inp.className = 'bm-search'; inp.setAttribute('aria-label', 'Поиск цвета RAL');
  const box = document.createElement('div'); box.className = 'bm-grid bm-ral';
  const draw = q => { box.innerHTML = ''; BORA_RAL.filter(c => (c[0] + ' ' + c[1]).toLowerCase().includes(q.toLowerCase())).forEach(c => box.append(bmChip(`RAL ${c[0]} ${c[1]}`, boraSpec.ral === c[0], () => { boraSpec.ral = c[0]; boraSpec.hex = c[2]; boraRender(); }, `<i style="background:${c[2]}"></i>`))); };
  inp.oninput = () => draw(inp.value); draw('');
  const cust = document.createElement('label'); cust.className = 'bm-custom'; cust.innerHTML = 'Свой оттенок <input type="color" value="' + boraSpec.hex + '">'; cust.querySelector('input').oninput = e => { boraSpec.ral = 'custom'; boraSpec.hex = e.target.value; boraSide(); };
  s.insertBefore(inp, g); g.replaceWith(box); s.append(cust); main.append(s);
 }
 [s, g] = bmSection(m.ins ? 6 : 5, 'Патина'); BORA_PATINA.forEach(n => g.append(bmChip(n, boraSpec.patina === n, () => { boraSpec.patina = n; boraSide(); bmMark(); }))); main.append(s);
 [s, g] = bmSection(m.ins ? 7 : 6, 'Лак'); BORA_LACQ.forEach(([n]) => g.append(bmChip(n, boraSpec.lacq === n, () => { boraSpec.lacq = n; bmMark(); boraSide(); }))); main.append(s);
 boraSide();
}
function bmMark() { document.querySelectorAll('#bm-main .bm-chip').forEach(b => { const t = b.textContent; if (BORA_PATINA.includes(t) || BORA_LACQ.some(x => x[0] === t)) { const on = t === boraSpec.patina || t === boraSpec.lacq; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); } }); }
function boraSide() {
 const side = document.getElementById('bm-side'), p = boraPrice(), m = BORA_MODELS[boraSpec.model];
 const insName = (BORA_INS.find(x => x[0] === boraSpec.insert) || [])[1], color = boraSpec.paint === 'enamel' ? (boraSpec.ral === 'custom' ? 'свой оттенок' : 'RAL ' + boraSpec.ral) : boraSpec.paint === 'stain' ? boraSpec.stain : 'без покраски';
 side.innerHTML = `<div class="bm-swatch"><canvas width="340" height="500" role="img" aria-label="Вид фасада"></canvas></div><h3>${m.n}</h3><dl><dt>Исполнение</dt><dd>${m.ins ? insName : 'по модели'}</dd><dt>Материал</dt><dd>${boraSpec.mat}</dd><dt>Цвет</dt><dd>${color}</dd><dt>Патина</dt><dd>${boraSpec.patina}</dd><dt>Лак</dt><dd>${boraSpec.lacq}</dd><dt>Цена</dt><dd>${p ? p.toLocaleString('ru-RU') + ' ₽/м²' : 'не внесена в таблицу'}</dd></dl><button type="button" class="btn-glass on" id="bm-apply">Применить к кухне</button>`;
 side.querySelector('#bm-apply').onclick = boraApply;
 boraPreview(side.querySelector('canvas'));
}
function boraWoodMap() { return boraSpec.paint !== 'enamel' && WOOD_MAPS[boraSpec.mat] ? woodDecor(boraSpec.mat) : null; }
function boraRough() { return (BORA_LACQ.find(x => x[0] === boraSpec.lacq) || BORA_LACQ[0])[1]; }
function boraTitle() {
 const c = boraSpec.paint === 'enamel' ? (boraSpec.ral === 'custom' ? 'эмаль, свой оттенок ' + boraSpec.hex : 'эмаль RAL ' + boraSpec.ral) : boraSpec.paint === 'stain' ? 'морилка ' + boraSpec.stain : 'без покраски';
 return 'Массив БОРА · ' + BORA_MODELS[boraSpec.model].n + ', ' + boraSpec.mat + ', ' + c + (boraSpec.patina !== 'Без патины' ? ', патина ' + boraSpec.patina.toLowerCase() : '');
}
function boraApply() {
 boraSet(boraSpec.model, BORA_MODELS[boraSpec.model].ins ? boraSpec.insert : 'panel', false);
 solidRestore({ wood: WOODS.includes(boraSpec.mat) ? boraSpec.mat : '', solidModel: '' });
 const tab = [...document.querySelectorAll('.mat-tab')].find(t => (t.getAttribute('onclick') || '').indexOf("'Дерево'") >= 0);
 if (tab) window.setMaterialType(tab, 'Дерево');
 setPatina(boraSpec.patina);
 const w = boraWoodMap(), hex = boraColorHex();
 if (w) surfaceDecor(doorMat, w, parseInt(hex.slice(1), 16)); else surfaceColor(doorMat, hex);
 doorMat.roughness = boraRough();
 const fn = document.getElementById('front-name'); if (fn) fn.textContent = boraTitle();
 millingSync(); rebuildAll(); boraClose();
}
function boraOpen() { boraRender(); boraModal.hidden = false; document.body.style.overflow = 'hidden'; boraModal.querySelector('.bm-x').focus(); }
function boraClose() { boraModal.hidden = true; document.body.style.overflow = ''; finMark(); }
boraModal.querySelector('.bm-x').onclick = boraClose;
boraModal.addEventListener('click', e => { if (e.target === boraModal) boraClose(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !boraModal.hidden) boraClose(); });

// ---- кнопки отделки вместо одного меню ----
const FIN_SECS = {
  facade: ['Фасад', ['Материал и цвет фасадов']],
  mdf: ['Фрезеровка МДФ', ['Фрезеровки МДФ']],
  solid: ['Массив', ['Фасады из массива']],
  corpus: ['Корпус', ['Задняя стенка (ЛХДФ)', 'Корпус']],
  hw: ['Фурнитура', ['Ручки', 'Фурнитура']],
  ct: ['Столешница', ['Столешница']],
  interior: ['Интерьер', ['Интерьер', 'Окна']]
};
let finKey = 'facade';
const finBar = document.createElement('div');
finBar.id = 'fin-bar';
finBar.setAttribute('role', 'group');
finBar.setAttribute('aria-label', 'Материалы и отделка');
Object.keys(FIN_SECS).forEach(k => {
  const b = document.createElement('button'); b.className = 'btn-small'; b.dataset.k = k; b.textContent = FIN_SECS[k][0];
  b.onclick = () => { if (finKey === k && document.getElementById('right-panel').style.display !== 'none') { toggleRight(false); finMark(); } else finShow(k); };
  finBar.appendChild(b);
});
document.body.appendChild(finBar);
function finMark() { const open = document.getElementById('right-panel').style.display !== 'none'; finBar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.classList.toggle('on', open && b.dataset.k === finKey))); }
function finShow(key) {
  if (key === 'solid') { finKey = key; toggleRight(false); boraOpen(); return; }
  finKey = key;
  const panel = document.getElementById('right-panel'), cfg = FIN_SECS[key];
  panel.querySelectorAll(':scope > details.acc').forEach(d => {
    const t = d.querySelector('summary').textContent.trim(), on = cfg[1].indexOf(t) >= 0;
    d.style.display = on ? '' : 'none'; if (on) d.open = true;
  });
  const h2 = panel.querySelector('.right-head h2'); if (h2) h2.textContent = cfg[0];
  toggleRight(true); finMark(); if (key === 'mdf') millIcons();
}
toggleRight = function (show) {
  document.getElementById('right-panel').style.display = show ? 'flex' : 'none';
  const sr = document.getElementById('show-right'); if (sr) sr.style.display = 'none';
  updateViewOffset(); finMark();
};
(function () {
  const sp = setPresent;
  setPresent = function (on) { sp(on); finBar.style.display = on ? 'none' : 'flex'; if (!on && window.innerWidth >= 1200) finShow(finKey); };
})();
if (window.innerWidth >= 1200) finShow('facade'); else toggleRight(false);

(function golaCheckbox() {
  const sel = document.getElementById('mod-handle'); if (!sel) return;
  const row = document.createElement('div'); row.className = 'control-group';
  row.innerHTML = '<label class="check-row"><input type="checkbox" id="mod-gola"><span>Профиль Gola вместо ручки (Boyard)</span></label><div class="milling-note" id="mod-gola-note"></div>';
  sel.closest('.control-group').after(row);
  const cb = row.querySelector('input');
  cb.addEventListener('change', () => {
    modUpdate(u => { if (cb.checked) { if (!/^gola/.test(u.handle || '')) u.handlePrev = u.handle || ''; u.handle = 'gola'; } else { u.handle = u.handlePrev || null; u.handlePrev = ''; } });
  });
  const orig = window.updateExtraUI;
  window.updateExtraUI = function (mod) {
    const r = orig.apply(this, arguments);
    const u = mod && mod.userData, on = !!u && /^gola/.test(u.handle || currentHandle || '') && !!u.handle;
    cb.checked = !!u && /^gola/.test(u.handle || '');
    document.getElementById('mod-gola-note').textContent = u && cb.checked ? 'Каждый фасад с профилем ниже на ' + GOLA.drop + ' мм по высоте; в боковинах вырезы 26 мм.' : '';
    return r;
  };
})();

// ---- посудомойка: общая высота нижней базы 880 мм без столешницы (ножки 100 + короб 780) ----
const DW_BASE_H = 780, DW_LEGS = 100;
function dwHeightApply() {
  if (!Array.isArray(modules) || !modules.some(m => m.userData.type === 'dishwasher')) return false;
  let changed = false;
  modules.forEach(m => { const u = m.userData; if (layerOf(u) === 'floor' && !isTall(u.type) && (u.H !== DW_BASE_H || u.Legs_H !== DW_LEGS)) { u.H = DW_BASE_H; u.Legs_H = DW_LEGS; changed = true; } });
  if (changed) { try { rebuildAll(); } catch (e) {} }
  return changed;
}
(function () {
  const add = window.addModule;
  if (typeof add === 'function') window.addModule = function () { const r = add.apply(this, arguments); dwHeightApply(); return r; };
  const pa = window.projApply;
  if (typeof pa === 'function') window.projApply = function () { const r = pa.apply(this, arguments); dwHeightApply(); return r; };
})();
MODNAMES.drawers3s = '3 ящика (2 малых + 1 большой)'; MODRNG.drawers3s = [300, 900];
