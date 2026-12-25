// ===== app6.js: настоящие 3D-превью фасадов для окна массива и фрезеровок =====
const pv = (function () {
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  const colorU = { value: new THREE.Color(0) }, kU = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  patinaHook(mat, colorU, kU);
  const sun = new THREE.DirectionalLight(0xfff6ea, 0.75); sun.position.set(-500, 700, 620); sc.add(sun);
  sc.environment = scene.environment;
  return { sc, cam, mat, colorU, kU };
})();
// o: { model | mill, insert, w, h, color, tex, rough, patina }
function facadeShot(canvas, o) {
  const W = canvas.width, H = canvas.height, k = 2, fh = o.h || 716, fw = o.w || Math.round(fh * W / H);
  const keep = { m: boraFront.model, i: boraFront.insert, a: mdfState.active, d: mdfState.id };
  const p = PATINA_LOOK[o.patina]; pv.kU.value = p ? p[1] : 0; if (p) pv.colorU.value.setHex(p[0]);
  setSurface(pv.mat, o.color, o.tex); pv.mat.roughness = o.rough === undefined ? 0.45 : o.rough;
  const g = new THREE.Group(); pv.sc.add(g);
  boraFront.model = o.model || ''; boraFront.insert = o.insert || 'panel'; mdfState.active = !!o.mill; mdfState.id = o.mill || 'plain';
  try { makeBox(fw, fh, 18, pv.mat, -fw / 2, -fh / 2, 0, g, true); }
  finally { boraFront.model = keep.m; boraFront.insert = keep.i; mdfState.active = keep.a; mdfState.id = keep.d; }
  g.traverse(x => { if (x.isInstancedMesh && x.material === doorMat) x.material = pv.mat; });
  Object.assign(pv.cam, { left: -fw / 2 - 2, right: fw / 2 + 2, top: fh / 2 + 2, bottom: -fh / 2 - 2 }); pv.cam.position.set(0, 0, 1500); pv.cam.updateProjectionMatrix();
  const rt = new THREE.WebGLRenderTarget(W * k, H * k), buf = new Uint8Array(W * k * H * k * 4);
  rt.texture.encoding = THREE.sRGBEncoding;
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(pv.sc, pv.cam);
  renderer.readRenderTargetPixels(rt, 0, 0, W * k, H * k, buf);
  renderer.setRenderTarget(prev); rt.dispose();
  const big = document.createElement('canvas'); big.width = W * k; big.height = H * k;
  const img = big.getContext('2d').createImageData(W * k, H * k), row = W * k * 4;
  for (let y = 0; y < H * k; y++) img.data.set(buf.subarray((H * k - 1 - y) * row, (H * k - y) * row), y * row);
  big.getContext('2d').putImageData(img, 0, 0);
  const c = canvas.getContext('2d'); c.imageSmoothingQuality = 'high'; c.clearRect(0, 0, W, H); c.drawImage(big, 0, 0, W, H);
  g.traverse(x => { if (x.geometry) x.geometry.dispose(); }); pv.sc.remove(g);
}
function boraLook(cb) {
  const w = boraWoodMap(), base = { color: boraColorHex(), rough: boraRough(), patina: boraSpec.patina };
  if (w) loadDecorTexture(w, tex => cb(Object.assign(base, { tex }))); else cb(base);
}
let boraShotId = 0, boraIconId = 0;
function boraPreview(canvas) {
  const id = ++boraShotId, model = boraSpec.model, insert = boraSpec.insert;
  boraLook(l => { if (id === boraShotId) facadeShot(canvas, Object.assign(l, { model, insert, h: 716 })); });
}
function boraIcons() {
  const id = ++boraIconId, list = [...document.querySelectorAll('.bm-models canvas')];
  boraLook(l => {
    const next = () => { if (id !== boraIconId || !list.length) return; const c = list.shift(); facadeShot(c, Object.assign({}, l, { model: c.dataset.model, h: 600 })); requestAnimationFrame(next); };
    next();
  });
}
function millIcons() {
  document.querySelectorAll('#milling-grid canvas').forEach(c => facadeShot(c, { mill: c.dataset.mill, color: '#e9e6df', rough: 0.45, h: 600 }));
}

// ---- стартовый вид: палитра плёнки и дуб с волокнами ----
buildFilmPalette();
$('front-palette').querySelector('.decor-tile').click();
