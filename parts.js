// ===== parts.js: единый список деталей, соединения, раскрой =====
// Источник правды для деталей — costModule() (app4.js): он отдаёт r.parts. Здесь: правила соединений и отчёт «Детали».
const JOINT_RULES = { edgeOffsetMm: 37, midHoleDepth: 600, pinsPerShelf: 4, backFixPitchMm: 150 };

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
  const origRender = window.costRender;
  window.costRender = function () {
    origRender.apply(this, arguments);
    tab.classList.toggle('active', costTab === 'parts');
    if (costTab === 'parts') { const body = document.getElementById('cost-body'); try { body.innerHTML = partsRender(); } catch (e) { body.innerHTML = '<div style="padding:16px;color:#b00;">Ошибка: ' + e.message + '</div>'; } }
  };
  const csvBtn = document.getElementById('cost-csv'), origCsv = csvBtn.onclick;
  csvBtn.onclick = function () { return costTab === 'parts' ? partsCsv() : origCsv.apply(this, arguments); };
})();
