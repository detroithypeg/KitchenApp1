// ===== app1.js: сцена, материалы, комната, размещение, построение модулей =====
const container = document.getElementById('canvas-container');

// ---- индикатор загрузки ----
let firstLoadDone = false, pendingLoads = false;
const loaderEl = document.getElementById('loader'), badgeEl = document.getElementById('load-badge');
function finishInitialLoad() {
  if (firstLoadDone) return;
  firstLoadDone = true;
  loaderEl.classList.add('hide');
  setTimeout(() => { loaderEl.style.display = 'none'; }, 500);
}
THREE.DefaultLoadingManager.onStart = () => { pendingLoads = true; if (firstLoadDone) badgeEl.style.display = 'flex'; };
THREE.DefaultLoadingManager.onProgress = (url, loaded, total) => {
  const pct = total ? Math.round(loaded / total * 100) : 0;
  if (!firstLoadDone) {
    document.getElementById('loader-fill').style.width = pct + '%';
    document.getElementById('loader-text').textContent = 'Загрузка сцены… ' + pct + '%';
  } else {
    badgeEl.style.display = 'flex';
    document.getElementById('load-badge-text').textContent = 'Загрузка текстур… ' + loaded + ' из ' + total;
  }
};
THREE.DefaultLoadingManager.onLoad = () => { pendingLoads = false; badgeEl.style.display = 'none'; finishInitialLoad(); };
THREE.DefaultLoadingManager.onError = (url) => { console.warn('Не удалось загрузить:', url); };
setTimeout(finishInitialLoad, 8000);

// ---- сцена ----
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 10, 20000);
camera.position.set(1500, 1500, 3200);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);
renderer.domElement.style.touchAction = 'none';

// ---- цвет: все цвета и картинки в коде заданы как sRGB, свет считается в линейном пространстве ----
renderer.outputEncoding = THREE.sRGBEncoding;
THREE.ShaderChunk.map_fragment = 'diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2));\n' +
  THREE.ShaderChunk.map_fragment.replace('texelColor = mapTexelToLinear( texelColor );', 'texelColor.rgb = pow(texelColor.rgb, vec3(2.2));');
THREE.ShaderChunk.emissivemap_fragment = 'totalEmissiveRadiance = pow(max(totalEmissiveRadiance, vec3(0.0)), vec3(2.2));\n' + THREE.ShaderChunk.emissivemap_fragment;

// ---- окружение: светлая комната с потолочным светом и окном, от неё идут мягкий свет и отражения ----
(function () {
  const env = new THREE.Scene(), geo = new THREE.BoxGeometry(1, 1, 1);
  const box = (l, w, h, d, x, y, z, side) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: side || THREE.FrontSide }));
    m.material.color.setScalar(Math.pow(l, 1 / 2.2)); m.scale.set(w, h, d); m.position.set(x, y, z); env.add(m); return m;
  };
  box(0.60, 12, 6, 12, 0, 1.5, 0, THREE.BackSide);
  box(0.30, 12, 0.1, 12, 0, -1.45, 0);
  box(0.55, 12, 0.1, 12, 0, 4.4, 0);
  box(1.6, 2.6, 0.1, 1.1, -2.6, 4.3, 1.5); box(1.6, 2.6, 0.1, 1.1, 2.6, 4.3, 1.5);
  box(3.0, 2.2, 2.6, 0.1, -3.2, 1.6, 5.9); box(2.2, 1.6, 2.6, 0.1, 3.4, 1.6, 5.9);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.03).texture;
  pm.dispose();
})();

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 600;
controls.maxDistance = 9000;
controls.target.set(1500, 450, 250);

const dirLight = new THREE.DirectionalLight(0xfff6ea, 0.5);
dirLight.position.set(2500, 3300, 3900);
dirLight.target.position.set(1500, 0, 300);
scene.add(dirLight.target);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
Object.assign(dirLight.shadow.camera, { left: -5000, right: 5000, top: 5000, bottom: -5000, near: 100, far: 12000 });
dirLight.shadow.bias = -0.0004; dirLight.shadow.normalBias = 1.5;
scene.add(dirLight);

// ---- материалы ----
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1f2f6, roughness: 0.5 });
const doorMat = new THREE.MeshStandardMaterial({ color: 0xc49a62, roughness: 0.5 });

const mdfRelief = { value: 0 };
// патина: темнее или светлее в углублениях профиля (атрибут cavity 0…1)
const patinaColor = { value: new THREE.Color(0x3a2416) }, patinaK = { value: 0 };
const PATINA_LOOK = { 'Коричневая': [0x4a2c18, .75], 'Чёрная': [0x14110f, .75], 'Золотая': [0xb8892e, .8], 'Серебряная': [0xb4b6b8, .8], 'Шампань': [0xc9b48c, .75], 'Фисташка': [0x93a878, .75], 'Белая': [0xf4f1ea, .8], 'Сусальное золото': [0xd9a520, .95], 'Голубая': [0x86a6b8, .75], 'Серая': [0x77787a, .75] };
function setPatina(name) { const p = PATINA_LOOK[name]; patinaK.value = p ? p[1] : 0; if (p) patinaColor.value.setHex(p[0]); }
function patinaHook(mat, colorU, kU) {
 mat.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], uv2: [0, 0], cavity: [0] };
 mat.onBeforeCompile = shader => {
  shader.uniforms.patinaColor = colorU; shader.uniforms.patinaK = kU;
  shader.vertexShader = 'attribute float cavity; varying float vCavity;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCavity = cavity;');
  shader.fragmentShader = 'uniform vec3 patinaColor; uniform float patinaK; varying float vCavity;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, pow(patinaColor, vec3(2.2)), clamp(vCavity, 0.0, 1.0) * patinaK);');
 };
}
patinaHook(doorMat, patinaColor, patinaK);
const hdfMat = new THREE.MeshStandardMaterial({ color: 0xc9b79a, roughness: 0.7 });
const legMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.2, metalness: 0.8 });
const handleMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.6 });
const skirtMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.6 });
const hingeMat = new THREE.MeshStandardMaterial({ color: 0xc8cdd2, roughness: 0.35, metalness: 0.9 });
const railMat = new THREE.MeshStandardMaterial({ color: 0x9a9fa5, roughness: 0.4, metalness: 0.8 });
const edgeMat = new THREE.LineBasicMaterial({ color: 0x1c1a18, transparent: true, opacity: 0.2, depthWrite: false });
const applGlassMat = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.25, metalness: 0.3 });
const applDarkMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.15, metalness: 0.4 });
const applSteelMat = new THREE.MeshStandardMaterial({ color: 0xbfc3c8, roughness: 0.35, metalness: 0.85 });
const applBodyMat = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.7, metalness: 0.2 });
const drawerMats = {};
function drawerMat(color) {
  if (!drawerMats[color]) drawerMats[color] = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.5 });
  return drawerMats[color];
}

function setSurface(mat, color, tex) {
  mat.map = tex || null;
  mat.emissiveMap = null;
  mat.color.set(color);
  if (tex && tex.__gain) mat.color.multiplyScalar(tex.__gain); // карта волокон чуть темнее единицы, возвращаем яркость
  if (mat.emissive) mat.emissive.setHex(0);
  mat.needsUpdate = true;
}
setSurface(doorMat, 0xc49a62);
setSurface(bodyMat, 0xf1f2f6);
setSurface(hdfMat, 0xc9b79a);

const wallMats = {
  left: new THREE.MeshStandardMaterial({ roughness: 0.95 }),
  right: new THREE.MeshStandardMaterial({ roughness: 0.95 }),
  back: new THREE.MeshStandardMaterial({ roughness: 0.95 })
};
let wallHex = 0xe3dfd8, floorKey = 'oakMid';
function paintWall(hex) {
  const c = new THREE.Color(hex);
  Object.values(wallMats).forEach(m => m.color.copy(c)); wallHex = c.getHex();
}
paintWall(0xe3dfd8);
const roomWalls = { left: null, right: null, back: null };
const roomSkirts = { left: null, right: null, back: null };
function setWallColor(hex, el) { clearActive(el); paintWall(hex); }

// ---- пол ----
function makePlanks(tones, id) {
  const im = new Image();
  im.onload = () => { if (floorKey === id) { const t = canvasToFloorTexture(im); t.needsUpdate = true; t.__mm = 2000; applyFloorTexture(t); } };
  im.crossOrigin = 'anonymous';
  im.src = 'textures/lib/floor-' + id + '.webp';
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    g.fillStyle = tones[i % tones.length]; g.fillRect(0, i * 64, 512, 64);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, i * 64, 512, 2); g.fillRect((i * 157) % 512, i * 64, 2, 64);
    g.fillStyle = 'rgba(0,0,0,0.04)';
    for (let k = 0; k < 6; k++) g.fillRect(0, i * 64 + 8 + k * 9, 512, 2);
  }
  return c;
}
function makeTiles(base, grout) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  g.fillStyle = grout;
  for (let i = 0; i <= 2; i++) { g.fillRect(i * 256 - 2, 0, 4, 512); g.fillRect(0, i * 256 - 2, 512, 4); }
  return c;
}
function makeConcrete() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#9d9d9d'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 130 + Math.floor(Math.random() * 50);
    g.fillStyle = `rgba(${v},${v},${v},0.35)`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  return c;
}
const FLOORS = {
  oakLight: () => makePlanks(['#d2b48c', '#c9aa80', '#d8bc94', '#c4a47a'], 'oakLight'),
  oakMid: () => makePlanks(['#b89a76', '#c2a582', '#ad8f6b', '#bda07c'], 'oakMid'),
  oakDark: () => makePlanks(['#6b4a30', '#5e402a', '#74523a', '#664630'], 'oakDark'),
  concrete: () => makeConcrete(),
  tileWhite: () => makeTiles('#f2f2f2', '#c8c8c8'),
  tileGray: () => makeTiles('#80838a', '#5d5f64')
};
function canvasToFloorTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const floorMat = new THREE.MeshStandardMaterial({ map: canvasToFloorTexture(FLOORS.oakMid()), side: THREE.DoubleSide, roughness: 0.55 });
function floorFit(tex) { const mm = tex.__mm || 1000; tex.repeat.set(wallLength / mm, roomDepth / mm); }
function applyFloorTexture(tex) {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  floorFit(tex);
  floorMat.map = tex; floorMat.needsUpdate = true;
}
function setFloor(key, el) { if (el) clearActive(el); if (!FLOORS[key]) return; floorKey = key; floorMat.roughness = /^tile/.test(key) ? 0.25 : /^oak/.test(key) ? 0.55 : 0.85; applyFloorTexture(canvasToFloorTexture(FLOORS[key]())); }
function loadFloorTexture(input) {
  if (!input.files || !input.files[0]) return;
  floorKey = '';
  new THREE.TextureLoader().load(URL.createObjectURL(input.files[0]), (tex) => applyFloorTexture(tex));
}

// ---- комната ----
let wallLength = 3000, roomDepth = 2500, roomHeight = 2600;
const roomGroup = new THREE.Group();
scene.add(roomGroup);
function addRoomBox(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.receiveShadow = true;
  roomGroup.add(m);
  return m;
}
function buildRoom() {
  while (roomGroup.children.length > 0) roomGroup.remove(roomGroup.children[0]);
  floorFit(floorMat.map);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(wallLength, roomDepth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(wallLength / 2, 0, roomDepth / 2);
  floor.receiveShadow = true;
  roomGroup.add(floor);
  roomWalls.back = addRoomBox(wallLength + 40, roomHeight, 20, wallMats.back, wallLength / 2, roomHeight / 2, -10);
  roomWalls.left = addRoomBox(20, roomHeight, roomDepth, wallMats.left, -10, roomHeight / 2, roomDepth / 2);
  roomWalls.right = addRoomBox(20, roomHeight, roomDepth, wallMats.right, wallLength + 10, roomHeight / 2, roomDepth / 2);
  roomSkirts.back = addRoomBox(wallLength, 80, 10, skirtMat, wallLength / 2, 40, 5);
  roomSkirts.left = addRoomBox(10, 80, roomDepth, skirtMat, 5, 40, roomDepth / 2);
  roomSkirts.right = addRoomBox(10, 80, roomDepth, skirtMat, wallLength - 5, 40, roomDepth / 2);
  dirLight.position.set(wallLength / 2 + 1000, 3000, 4300);
  dirLight.target.position.set(wallLength / 2, 0, 300);
  const sc = dirLight.shadow.camera, sr = Math.max(1800, Math.hypot(wallLength, roomDepth, roomHeight) * 0.62);
  Object.assign(sc, { left: -sr, right: sr, top: sr, bottom: -sr }); sc.updateProjectionMatrix();
  controls.target.set(wallLength / 2, 450, 250);
}
buildRoom();

function updateWallFade() {
  const p = camera.position;
  const out = { left: p.x < -20, right: p.x > wallLength + 20, back: p.z < -20 };
  ['left', 'right', 'back'].forEach(k => {
    const mat = wallMats[k];
    mat.opacity += ((out[k] ? 0.08 : 1) - mat.opacity) * 0.15;
    mat.transparent = mat.opacity < 0.99;
    mat.depthWrite = !mat.transparent;
    if (roomSkirts[k]) roomSkirts[k].visible = !out[k];
  });
}

// ---- состояние ----
const modules = [];
let selectedModule = null;
let presentMode = false;

// ---- размещение по стенам, стыковка ----
const GAP = 60, SNAP = 70, FP_W = 50, TOWER_GAP = 10, FACADE_GAP = 1, HDF_T = 3;
function isCorner(t) { return t === 'corner' || t === 'wallCorner' || t === 'wallCorner2'; }
const TALL_TYPES = ['tower', 'tallFridge', 'cargo', 'pantry', 'tallUtility', 'tallDrawers', 'towerOven', 'tallOpen'];
function glassInfo(u) {
  const g = GLASS_TYPES.find(x => x.id === u.glass) || GLASS_TYPES[0], f = ARISTO_FRAMES.find(x => x.id === u.frame) || ARISTO_FRAMES[0];
  return 'стекло ' + g.name.toLowerCase() + ', ' + (f.id === 'mdf' ? 'рамка МДФ' : 'рамка ' + f.name.replace('Aristo: ', 'Аристо, ')) + '; стекло заказывается отдельно';
}
function isTall(t) { return TALL_TYPES.indexOf(t) >= 0; }
function layerOf(u) { return (/^wall/.test(u.type || '') || u.type === 'mezz') ? 'up' : 'floor'; }
function modGap(u) {
  if (u.type === 'mezz' || isTall(u.type)) return TOWER_GAP + HDF_T;
  if (layerOf(u) === 'up') return HDF_T;
  return GAP + HDF_T;
}
function frontDepth(u) { return modGap(u) + u.D + FACADE_GAP + u.T; }
function fpw(u) { return u.fpW || FP_W; }
function geoType(t, W) { return ({ hob2: 'drawers2', hob3: 'drawers3', hobDoor: (W <= 600 ? 'door1' : 'door2') })[t] || t; }
function topOf(u) { return ({ sink: 'sink', sink1: 'sink', hob2: 'hob', hob3: 'hob', hobDoor: 'hob' })[u.type] || 'none'; }
function boilerN(u) { return u.facades || (u.W <= 600 ? 1 : 2); }
function boilerY() {
  let b = 860;
  modules.forEach(m => { const u = m.userData; if (layerOf(u) === 'floor' && !isTall(u.type)) b = Math.max(b, u.Legs_H + u.H); });
  return b + ((typeof CT !== 'undefined' && CT.on) ? ctTopT() : 0);
}
function mountYOf(u) { return u.type === 'wallBoiler' ? boilerY() : (u.mountY || 0); }
function footW(u) { return u.W + ((u.fp && u.fp !== 'none') ? fpw(u) : 0); }
function fpOffset(u) {
  if (!u.fp || u.fp === 'none') return 0;
  const lowSide = (u.wall === 'left') ? 'right' : 'left';
  return (u.fp === lowSide) ? fpw(u) : 0;
}
function sideStart(wall, layer) {
  let start = 0;
  modules.forEach(o => {
    const u = o.userData;
    if (u.wall !== 'back' || layerOf(u) !== layer) return;
    const depth = frontDepth(u);
    const touches = (wall === 'left') ? (u.s < depth) : (u.s + footW(u) > wallLength - depth);
    if (touches) start = Math.max(start, depth);
  });
  return start;
}
function wallRange(m, wall) {
  const F = footW(m.userData);
  if (wall === 'back') return [0, Math.max(0, wallLength - F)];
  const lo = sideStart(wall, layerOf(m.userData));
  return [lo, Math.max(lo, roomDepth - F)];
}
function placeModule(m) {
  const u = m.userData, a = u.s + fpOffset(u), g = modGap(u), y = mountYOf(u);
  if (u.wall === 'left') { m.rotation.y = Math.PI / 2; m.position.set(g, y, a + u.W); }
  else if (u.wall === 'right') { m.rotation.y = -Math.PI / 2; m.position.set(wallLength - g, y, a); }
  else { m.rotation.y = 0; m.position.set(a, y, g); }
}
function snapAlong(m, wall, s) {
  const F = footW(m.userData);
  const [lo, hi] = wallRange(m, wall);
  const cands = [lo, hi];
  modules.forEach(o => {
    if (o === m || o.userData.wall !== wall) return;
    cands.push(o.userData.s + footW(o.userData));
    cands.push(o.userData.s - F);
  });
  let best = null, bd = SNAP;
  cands.forEach(c => { const d = Math.abs(c - s); if (d < bd) { bd = d; best = c; } });
  s = (best !== null) ? best : Math.round(s / 10) * 10;
  return Math.max(lo, Math.min(hi, s));
}
function firstFreeAlong(m, wall) {
  const [lo, hi] = wallRange(m, wall);
  let end = lo;
  modules.forEach(o => {
    if (o === m || o.userData.wall !== wall || layerOf(o.userData) !== layerOf(m.userData)) return;
    end = Math.max(end, o.userData.s + footW(o.userData));
  });
  return (end <= hi) ? end : lo;
}
function clampSides() {
  modules.forEach(m => {
    if (m.userData.wall === 'back') return;
    const [lo, hi] = wallRange(m, m.userData.wall);
    m.userData.s = Math.max(lo, Math.min(hi, m.userData.s));
    placeModule(m);
  });
}

// ---- примитивы ----

const boraFront = { model: '', insert: 'panel' };
const boraGlass = new THREE.MeshStandardMaterial({color:0xe9f7f8, roughness:.13, transparent:true, opacity:.28, depthWrite:false});

const boraPatterns = {
 grid:'Решётка прямая', diagonal:'Решётка диагональная', arch:'Арка', oval:'Овал', wave1:'Волна I', wave2:'Волна II', gothic1:'Готика I', gothic2:'Готика II', cross1:'Перекрестие I', cross2:'Перекрестие II', classic2:'Классика II', diamond:'Ромб I', modern:'Модерн'
};
function boraBars(root,w,h,z) {
 const id=boraFront.insert, P=(x,y)=>new THREE.Vector3((x-.5)*w,(y-.5)*h,z);
 const radius=id==='grid'||id==='diagonal'?3:2;
 const geom=new THREE.CylinderGeometry(radius,radius,1,6);
 const up=new THREE.Vector3(0,1,0);
 const paths=[];
 const line=(...p)=>paths.push(p);
 const curve=(a,b,c)=>paths.push(Array.from({length:13},(_,i)=>{const t=i/12,s=1-t;return a.map((v,j)=>s*s*v+2*s*t*b[j]+t*t*c[j]);}));
 const cross=(a,b)=>{line([0,a],[1,b]);line([1,a],[0,b]);};
 if(id==='grid'){for(let i=1;i<8;i++){line([i/8,0],[i/8,1]);line([0,i/8],[1,i/8]);}}
 if(id==='diagonal'){for(let i=-6;i<=6;i++){const k=i/7, x=Math.max(0,-k), y=Math.max(0,k), a=Math.min(1,1-k), b=Math.min(1,1+k);line([x,y],[a,b]);line([1-x,y],[1-a,b]);}}
 if(id==='cross1')cross(0,1);
 if(id==='cross2'){cross(0,.5);cross(.5,1);line([0,.5],[1,.5]);}
 if(id==='classic2'){line([.5,0],[.5,1]);for(const y of [1/3,2/3])line([0,y],[1,y]);}
 if(id==='diamond')line([.5,0],[1,.5],[.5,1],[0,.5],[.5,0]);
 if(id==='oval'){paths.push(Array.from({length:49},(_,i)=>{const a=i*Math.PI/24;return [.5+.48*Math.cos(a),.5+.49*Math.sin(a)];}));for(const x of [0,1])curve([x,0],[1-x,.5],[x,1]);}
 if(id==='wave1'||id==='wave2'){const n=id==='wave1'?1:2;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;curve([a,0],[b,.5],[a,1]);curve([b,0],[a,.5],[b,1]);}}
 if(id==='gothic1'||id==='gothic2'){const n=id==='gothic1'?2:3;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,m=(a+b)/2;line([m,0],[m,.79]);curve([m,.79],[m,.91],[a,1]);curve([m,.79],[m,.91],[b,1]);}}
 if(id==='arch'){line([.2,.24],[.2,.76]);line([.8,.24],[.8,.76]);curve([.2,.24],[.5,-.05],[.8,.24]);curve([.2,.76],[.5,1.05],[.8,.76]);line([.5,0],[.5,.095]);line([.5,.905],[.5,1]);for(const y of [.27,.5,.73]){line([0,y],[.2,y]);line([.8,y],[1,y]);}}
 if(id==='modern'){line([.32,0],[.32,.14],[.68,.37],[.68,.63],[.32,.86],[.32,1]);line([.68,0],[.68,.14],[.32,.37],[.32,.63],[.68,.86],[.68,1]);for(const y of [.14,.37,.63,.86]){line([0,y],[.32,y]);line([.68,y],[1,y]);}}
 if(!paths.length){geom.dispose();return;}
 const group=new THREE.InstancedMesh(geom,doorMat,paths.reduce((n,p)=>n+p.length-1,0)), o=new THREE.Object3D();
 let i=0; for(const path of paths)for(let k=1;k<path.length;k++){const a=P(...path[k-1]),b=P(...path[k]),v=b.clone().sub(a);o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(up,v.clone().normalize());o.scale.set(1,v.length()+.4,1);o.updateMatrix();group.setMatrixAt(i++,o.matrix);}
 group.raycast=()=>{};root.add(group);
}


const BORA_MODELS = {
 adel:{n:'Адель',butt:1,t:20,r:80,pr:[[0,10],[66,10],[70,9],[74,7],[80,5]],pe:0,pf:0,bw:0,ins:1},
 irida:{n:'Ирида',t:20,r:70,pr:[[0,9],[1,10],[38,10],[44,8.6],[50,9.4],[56,8.8],[62,6],[70,4]],pe:-1,pf:3,bw:22,ins:1},
 annet:{n:'Аннет',t:20,r:70,pr:[[0,9],[1,10],[38,10],[44,8.6],[50,9.4],[56,8.8],[62,6],[70,4]],pe:-1,pf:3,bw:22,ins:1},
 afrodita:{n:'Афродита',beads:52,t:20,r:70,pr:[[0,9],[1,10],[6,10],[7,8.8],[9,8.8],[10,10],[38,10],[44,8.6],[50,9.4],[56,8.8],[62,6],[70,4]],pe:-1,pf:3,bw:22,ins:1},
 gratsiya:{n:'Грация',t:20,r:70,pr:[[0,9],[1,10],[6,10],[7,8.8],[9,8.8],[10,10],[38,10],[44,8.6],[50,9.4],[56,8.8],[62,6],[70,4]],pe:-1,pf:3,bw:22,ins:1},
 arka:{n:'Арка',butt:1,t:20,r:60,pr:[[0,10],[1,10],[8,10],[12,7.8],[20,9.5],[44,9.5],[52,6.5],[60,4]],pe:-1,pf:3,bw:18,sag:28,ins:1},
 ferrera:{n:'Феррера',t:20,r:88,pr:[[0,10],[4,10],[10,10],[16,7],[22,9.5],[34,9.5],[44,8],[54,9],[64,7.5],[76,5.5],[88,3.5]],pe:-1,pf:3,bw:24,ins:1},
 milano:{n:'Милано',t:21,r:21,pr:[[0,10.5],[8,10.5],[8.8,9.2],[21,9.2]],pe:8.6,pf:8.6,bw:0},
 bergamo:{n:'Бергамо',t:21,r:21,pr:[[0,10.5],[8,10.5],[8.8,9.2],[21,9.2]],pe:8.6,pf:8.6,bw:0},
 reechny:{n:'Реечный',butt:1,t:24,r:52,pr:[[0,12],[52,12]],slats:1},
 ilvento:{n:'Ильвенто',butt:1,t:22,r:60,pr:[[0,11],[60,11]],louver:1},
 palermo:{n:'Палермо',t:20,slab:1},
 parma:{n:'Парма ДекШпон',t:20,slab:1}
};
// frame: {w,h,r,joint,cav} — ширина рамки для направления волокон и глубина патины
function boraBuilder(frame) {
 const P=[],U=[],C=[],F=frame;
 const cavAt=(x,y)=>{ if(!F||!F.cav) return 0; const u=F.sag?Math.max(0,1-Math.pow(x/(F.w/2),2))*F.sag/F.r:0, i=Math.min(F.w/2-Math.abs(x), y>0?(F.h/2-y)/(1-u):F.h/2+y), c=F.cav;
  if(i<=c[0][0]) return c[0][1]; for(let k=1;k<c.length;k++) if(i<=c[k][0]){const a=c[k-1],b=c[k],t=(i-a[0])/Math.max(1e-3,b[0]-a[0]);return a[1]+(b[1]-a[1])*t;} return c[c.length-1][1]; };
 const CUTS=F&&F.joint==='butt'?[F.w/2-F.r,F.r-F.w/2]:[];
 const tri=(a,b,c,q=0)=>{
  if(q<CUTS.length){ const X=CUTS[q], T=[a,b,c], s=T.map(p=>Math.abs(p[0]-X)<.01?0:Math.sign(p[0]-X));
   if(!(s.includes(1)&&s.includes(-1))) return tri(a,b,c,q+1);
   for(const side of [-1,1]){const poly=[];for(let k=0;k<3;k++){const A=T[k],B=T[(k+1)%3],sa=s[k],sb=s[(k+1)%3];if(sa===0||sa===side)poly.push(A);if(sa*sb<0){const t=(X-A[0])/(B[0]-A[0]);poly.push(A.map((v,n)=>v+(B[n]-v)*t));}}
    for(let k=1;k<poly.length-1;k++)tri(poly[0],poly[k],poly[k+1],q+1);} return; }
  const nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]), ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]), nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const ax=Math.abs(nx),ay=Math.abs(ny),flat=Math.abs(nz)>.25*(ax+ay), mx=(a[0]+b[0]+c[0])/3, my=(a[1]+b[1]+c[1])/3;
  let rail=false; if(F&&F.r&&F.joint){const dx=F.w/2-Math.abs(mx),dy=F.h/2-Math.abs(my); rail = dy<F.r && (F.joint==='butt' ? dx>=F.r : dy<dx);}
  for(const p of [a,b,c]){P.push(p[0],p[1],p[2]); C.push(cavAt(p[0],p[1]));
   const u=flat?p[0]:(ax>ay?p[2]+p[0]:p[0]), v=flat?p[1]:(ax>ay?p[1]:p[2]+p[1]);
   if(rail) U.push((v+137)/1000,(u+500)/1000); else U.push((u+500+(F&&F.joint&&mx>F.w/2-F.r?211:0))/1000,(v+500)/1000);}
 };
 return {P,U,tri,quad(a,b,c,d){tri(a,b,c);tri(a,c,d);},
  box(x0,x1,y0,y1,z0,z1){const A=[x0,y0,z1],B=[x1,y0,z1],C=[x1,y1,z1],D=[x0,y1,z1],E=[x0,y0,z0],F=[x1,y0,z0],G=[x1,y1,z0],H=[x0,y1,z0];this.quad(A,B,C,D);this.quad(F,E,H,G);this.quad(E,A,D,H);this.quad(B,F,G,C);this.quad(D,C,G,H);this.quad(E,F,B,A);},
  geometry(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));if(F&&F.cav)g.setAttribute('cavity',new THREE.Float32BufferAttribute(C,1));g.computeVertexNormals();return g;}};
}
function boraCavity(m) {
 if(!m.pr||m.slats||m.louver) return null;
 const zAt=i=>{for(let k=1;k<m.pr.length;k++)if(i<=m.pr[k][0]){const a=m.pr[k-1],b=m.pr[k];return a[1]+(b[1]-a[1])*(i-a[0])/Math.max(1e-3,b[0]-a[0]);}return m.pr[m.pr.length-1][1];};
 const out=[]; for(const [i] of m.pr){let top=-99;for(let q=-9;q<=9;q++)top=Math.max(top,zAt(Math.max(0,Math.min(m.r,i+q))));out.push([i,Math.min(1,Math.max(0,(top-zAt(i)-.3)/2.2))]);}
 out[0][1]=0; out[out.length-1][1]=1; if(m.bw) out.push([m.r+m.bw*.35,.55],[m.r+m.bw,0]); else out.push([m.r+5,0]);
 return out;
}
function boraRing(w,h,i,sag,r) {
 const a=w/2-i,b=h/2-i,pts=[[-a,-b],[a,-b]],M=sag?14:1;
 for(let k=0;k<=M;k++){const x=a-(2*a)*k/M,u=Math.max(0,1-Math.pow(x/(w/2),2));pts.push([x,h/2-i+(sag?sag*(i/r)*u:0)]);}
 return pts;
}
// «жемчужник» по внутреннему краю рамки
function boraBeads(root,id,w,h,mat) {
 const m=BORA_MODELS[id]; if(!m||!m.beads||w<2*m.r+60||h<2*m.r+60) return;
 const a=w/2-m.beads,b=h/2-m.beads,z=8.6*m.t/20,st=6,nx=Math.floor(2*a/st),ny=Math.floor(2*b/st),o=new THREE.Object3D();
 const g=new THREE.SphereGeometry(2.6,7,5),im=new THREE.InstancedMesh(g,mat,2*(nx+ny)); let i=0;
 g.setAttribute('cavity',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(.45),1));
 const put=(x,y)=>{o.position.set(x,y,z);o.updateMatrix();im.setMatrixAt(i++,o.matrix);};
 for(let k=0;k<nx;k++){const x=-a+(k+.5)*2*a/nx;put(x,b);put(x,-b);} for(let k=0;k<ny;k++){const y=-b+(k+.5)*2*b/ny;put(a,y);put(-a,y);}
 im.raycast=()=>{}; root.add(im);
}
function boraFrontData(id,w,h,d,insert) {
 const m=BORA_MODELS[id],B=boraBuilder({w,h,r:m.r||0,sag:m.sag||0,joint:m.r?(m.butt?'butt':'miter'):'',cav:boraCavity(m)}),t=m.t,hz=t/2;
 const slab=()=>{B.box(-w/2,w/2,-h/2,h/2,-hz,hz);};
 if(m.slab){slab(); if(id==='palermo'){const ring=(i,z)=>boraRing(w,h,i,0,1).map(p=>[p[0],p[1],z]);const pr=[[26,10],[28,15.5],[32,15.5],[34,10]];for(let k=0;k<pr.length-1;k++){const A=ring(pr[k][0],pr[k][1]),C=ring(pr[k+1][0],pr[k+1][1]);for(let j=0;j<A.length;j++){const n=(j+1)%A.length;B.quad(A[j],A[n],C[n],C[j]);}}}return {geo:B.geometry(),hole:null};}
 const r=m.r; if(w<2*r+60||h<2*r+60) return null;
 const rings=m.pr.map(p=>({i:p[0],z:p[1]*t/20,pts:boraRing(w,h,p[0],m.sag||0,r)}));
 const N=rings[0].pts.length,pt=(k,j)=>[rings[k].pts[j][0],rings[k].pts[j][1],rings[k].z];
 const back=(k,j)=>[rings[k].pts[j][0],rings[k].pts[j][1],-hz];
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<N;j++){const n=(j+1)%N;B.tri(pt(k,j),pt(k,n),pt(k+1,n));B.tri(pt(k,j),pt(k+1,n),pt(k+1,j));}
 const last=rings.length-1,zIn=rings[last].z,zBottom=(m.pe!==undefined?m.pe:0);
 for(let j=0;j<N;j++){const n=(j+1)%N,Fj=pt(0,j),Fn=pt(0,n),Kj=back(0,j),Kn=back(0,n);B.tri(Fj,Kj,Kn);B.tri(Fj,Kn,Fn);}
 const wallLow=insert==='panel'||m.slats||m.louver?Math.min(zBottom,-hz):-hz;
 for(let j=0;j<N;j++){const n=(j+1)%N,Fj=pt(last,j),Fn=pt(last,n),Kj=[Fj[0],Fj[1],wallLow],Kn=[Fn[0],Fn[1],wallLow];B.tri(Fj,Kn,Kj);B.tri(Fj,Fn,Kn);}
 const op=boraRing(w,h,r,m.sag||0,r);
 if(m.slats){const a=w/2-r,y0=-(h/2-r),y1=h/2-r,pitch=32;const n=Math.max(2,Math.round((2*a)/pitch));const pw=(2*a-14*n)/(n+1);for(let q=0;q<n;q++){const x0=-a+pw*(q+1)+14*q;B.box(x0,x0+14,y0,y1,-6.5,6.5);}B.box(-a,a,y0+(y1-y0)*0.38-20,y0+(y1-y0)*0.38+20,-7,-1);}
 else if(m.louver){const a=w/2-r,y0=-(h/2-r),y1=h/2-r,pitch=24,n=Math.max(3,Math.floor((y1-y0)/pitch)),ang=35*Math.PI/180,L=34,T=5,uy=Math.cos(ang),uz=Math.sin(ang);for(let q=0;q<n;q++){const yc=y0+(q+.5)*(y1-y0)/n;const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(s=>[yc+s[0]*L/2*uy-s[1]*T/2*uz,s[0]*L/2*uz+s[1]*T/2*uy]);const x0=-a,x1=a,[p0,p1,p2,p3]=pts;B.quad([x0,p0[0],p0[1]],[x0,p1[0],p1[1]],[x1,p1[0],p1[1]],[x1,p0[0],p0[1]]);B.quad([x0,p1[0],p1[1]],[x0,p2[0],p2[1]],[x1,p2[0],p2[1]],[x1,p1[0],p1[1]]);B.quad([x0,p2[0],p2[1]],[x0,p3[0],p3[1]],[x1,p3[0],p3[1]],[x1,p2[0],p2[1]]);B.quad([x0,p3[0],p3[1]],[x0,p0[0],p0[1]],[x1,p0[0],p0[1]],[x1,p3[0],p3[1]]);}}
 else if(insert==='panel'){
  const bw=m.bw||0,top=boraRing(w,h,r+bw,m.sag?m.sag*0.45:0,r);
  const pe=m.pe,pf=m.pf;
  if(bw){for(let j=0;j<N;j++){const n=(j+1)%N;B.tri([op[j][0],op[j][1],pe],[op[n][0],op[n][1],pe],[top[n][0],top[n][1],pf]);B.tri([op[j][0],op[j][1],pe],[top[n][0],top[n][1],pf],[top[j][0],top[j][1],pf]);}}
  const base=bw?top:op,zf=bw?pf:pe,c=[base.reduce((s,p)=>s+p[0],0)/N,base.reduce((s,p)=>s+p[1],0)/N,zf];
  for(let j=0;j<N;j++){const n=(j+1)%N;B.tri(c,[base[j][0],base[j][1],zf],[base[n][0],base[n][1],zf]);}
 }
 return {geo:B.geometry(),hole:insert==='panel'||m.slats||m.louver?null:{pts:op,z:-1}};
}

const mdfState = { id: 'plain', active: false };
const MDF_MILLS = {
 narrow:{n:'Узкая рамка 20 мм',r:20,pr:[[0,0],[19,0],[20.5,-3],[21,-4]],fd:-4,film:1},
 shaker:{n:'Шейкер 70 мм',r:70,pr:[[0,0],[68.5,0],[69.5,-1.5],[70,-4]],fd:-4,film:1},
 classic:{n:'Классика 70 мм',r:70,pr:[[0,0],[50,0],[54,-1.5],[58,-1.5],[62,-3],[66,-3.5],[70,-5]],fd:-5,film:1},
 double:{n:'Двойная рамка',r:70,pr:[[0,0],[28,0],[29.5,-2],[33,-2],[34.5,0],[48,0],[49.5,-2.5],[53,-2.5],[55,-4],[70,-4]],fd:-4,film:1},
 arch:{n:'Арочная рамка',r:70,sag:38,pr:[[0,0],[66,0],[69,-1.5],[70,-4]],fd:-4,film:1},
 framedflutes:{n:'Рамка и рифление',r:60,pr:[[0,0],[58.5,0],[60,-3]],fd:-3,flute:{p:16,g:7,dp:3},film:0},
 flutes:{n:'Рифление вертикальное',r:0,flute:{p:22,g:9,dp:3.5},film:0},
 wave:{n:'Волна',r:0,wave:{p:36,amp:3},film:0},
 hlines:{n:'Горизонтальные канавки',r:0,hlines:{p:48,g:7,dp:3},film:1}
};
function mdfLine(span,m) {
 const pts=[], half=span/2;
 if (m.wave) { const n=Math.max(2,Math.round(span/3)); for(let i=0;i<=n;i++){const u=-half+span*i/n; pts.push([u,-m.wave.amp*(0.5+0.5*Math.cos(2*Math.PI*u/m.wave.p))]);} return pts; }
 const q=m.flute||m.hlines, k=Math.max(1,Math.floor(span/q.p)); const start=-(k-1)*q.p/2;
 pts.push([-half,0]);
 for(let i=0;i<k;i++){const c=start+i*q.p,g=q.g/2; if(c-g<=-half+1||c+g>=half-1) continue; pts.push([c-g,0],[c-g+1.5,-q.dp],[c+g-1.5,-q.dp],[c+g,0]);}
 pts.push([half,0]); return pts;
}
function mdfFrontData(id,w,h,d) {
 const m=MDF_MILLS[id]; if(!m||d<10) return null;
 const B=boraBuilder(), hz=d/2, scale=Math.min(1,(d-7)/8);
 const lineStrips=(axis,u0,u1,v0,v1,pts,zBase,zFloor) => {
  const P=(u,v,z)=>axis==='x'?[u,v,z]:[v,u,z], Q=axis==='x'?(a,b,c,e)=>B.quad(a,b,c,e):(a,b,c,e)=>B.quad(a,e,c,b);
  for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],za=hz+zBase+a[1]*scale,zb=hz+zBase+b[1]*scale;
   Q(P(a[0],v0,za),P(b[0],v0,zb),P(b[0],v1,zb),P(a[0],v1,za));
   if(zFloor!==undefined){ // торцевые стенки рельефа
    const T=axis==='x'?(x,y)=>B.tri(x,y[0],y[1]):0;
    [[v0,-1],[v1,1]].forEach(([v,s])=>{const A=P(a[0],v,za),Bp=P(b[0],v,zb),Ga=P(a[0],v,hz+zFloor),Gb=P(b[0],v,hz+zFloor);
     const flip=(axis==='x')===(s<0); if(flip){B.tri(A,Ga,Gb);B.tri(A,Gb,Bp);} else {B.tri(A,Gb,Ga);B.tri(A,Bp,Gb);} });
   }}
 };
 if(!m.r){
  const dp=(m.flute||m.hlines||m.wave).dp||(m.wave&&m.wave.amp)||3, floor=-dp*scale-0.5;
  B.box(-w/2,w/2,-h/2,h/2,-hz,hz+floor);
  if(m.hlines) lineStrips('y',-h/2,h/2,-w/2,w/2,mdfLine(h,m),0,floor);
  else lineStrips('x',-w/2,w/2,-h/2,h/2,mdfLine(w,m),0,floor);
  B.box(-w/2,-w/2+0.5,-h/2,h/2,hz+floor,hz); B.box(w/2-0.5,w/2,-h/2,h/2,hz+floor,hz);
  return {geo:B.geometry()};
 }
 const r=m.r; if(w<2*r+50||h<2*r+50) return null;
 const rings=m.pr.map(p=>({i:p[0],z:hz+p[1]*scale,pts:boraRing(w,h,p[0],m.sag||0,r)})),N=rings[0].pts.length;
 const pt=(k,j)=>[rings[k].pts[j][0],rings[k].pts[j][1],rings[k].z],back=j=>[rings[0].pts[j][0],rings[0].pts[j][1],-hz];
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<N;j++){const n=(j+1)%N;B.tri(pt(k,j),pt(k,n),pt(k+1,n));B.tri(pt(k,j),pt(k+1,n),pt(k+1,j));}
 for(let j=0;j<N;j++){const n=(j+1)%N;B.tri(pt(0,j),back(j),back(n));B.tri(pt(0,j),back(n),pt(0,n));}
 const last=rings.length-1,fz=hz+m.fd*scale,lowZ=fz-(m.flute?m.flute.dp*scale:0)-0.2;
 for(let j=0;j<N;j++){const n=(j+1)%N,Fj=pt(last,j),Fn=pt(last,n);B.tri(Fj,[Fn[0],Fn[1],lowZ],[Fj[0],Fj[1],lowZ]);B.tri(Fj,Fn,[Fn[0],Fn[1],lowZ]);}
 const a=w/2-r,b=h/2-r;
 if(m.flute){lineStrips('x',-a,a,-b,b,mdfLine(2*a,m),m.fd*scale/scale);}
 else{const op=boraRing(w,h,r,m.sag||0,r),c=[0,op.reduce((s,p)=>s+p[1],0)/N,fz];for(let j=0;j<N;j++){const n=(j+1)%N;B.tri(c,[op[j][0],op[j][1],fz],[op[n][0],op[n][1],fz]);}}
 return {geo:B.geometry()};
}

// у каждой детали свой участок рисунка, иначе все фасады выглядят копиями
let uvSeed = 0;
function uvShift(geo, x, y, w, h, parent) {
  const pp = parent && parent.position, n = Math.sin((uvSeed + 1) * 12.9898 + x * 0.371 + y * 0.113 + w * 0.057 + h * 0.029 + (pp ? pp.x * 0.217 + pp.y * 0.071 : 0)) * 43758.5453;
  const a = n - Math.floor(n), b = (a * 97.3) % 1, uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + a * 1.7, uv.getY(i) + b * 0.9);
}
function makeBox(w, h, d, mat, x, y, z, parent, relief = false) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  // волокна: у фасадов и боковин вдоль высоты, у полок, дна, планок и цоколя вдоль длины
  const along = (relief || h >= 250) ? 'y' : (w >= d ? 'x' : 'z');
  const dims = [[d, h, 'z', 'y'], [d, h, 'z', 'y'], [w, d, 'x', 'z'], [w, d, 'x', 'z'], [w, h, 'x', 'y'], [w, h, 'x', 'y']];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v, q = dims[f], a = uv.getX(i) * q[0] / 1000, b = uv.getY(i) * q[1] / 1000;
    if (q[2] === along) uv.setXY(i, b, a); else uv.setXY(i, a, b);
  }
  const bm = relief && boraFront.model && BORA_MODELS[boraFront.model] && d > 6 ? boraFrontData(boraFront.model, w, h, d, BORA_MODELS[boraFront.model].ins ? boraFront.insert : 'panel') : null;
  const mm = (!bm && relief && mdfState.active && mdfState.id !== 'plain' && mdfState.id in MDF_MILLS && d > 10) ? mdfFrontData(mdfState.id, w, h, d) : null;
  const mesh = new THREE.Mesh(bm ? bm.geo : (mm ? mm.geo : geo), mat);
  if (mm) geo.dispose();
  uvShift(mesh.geometry, x, y, w, h, parent);
  if (bm) {
    geo.dispose();
    boraBeads(mesh, boraFront.model, w, h, mat);
    if (bm.hole) {
      const sh = new THREE.Shape(bm.hole.pts.map(p => new THREE.Vector2(p[0], p[1])));
      const pane = new THREE.Mesh(new THREE.ShapeGeometry(sh), boraGlass);
      pane.position.z = bm.hole.z; pane.raycast = () => {}; mesh.add(pane);
      if (boraFront.insert !== 'glass') boraBars(mesh, w - 2 * BORA_MODELS[boraFront.model].r, h - 2 * BORA_MODELS[boraFront.model].r, bm.hole.z + 2);
    }
  }
  mesh.fsize = { w, h, d };
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.set(x + w / 2, y + h / 2, z + d / 2);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, (bm || mm) ? 38 : 1), edgeMat);
  edges.raycast = () => {};
  mesh.add(edges);
  parent.add(mesh);
  return mesh;
}
function cyl(r, h, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), mat);
  m.castShadow = true;
  return m;
}

// ---- GLB ----
const glbCache = {};
function loadGLB(url, onDone) {
  if (glbCache[url] !== undefined || !THREE.GLTFLoader) return;
  glbCache[url] = null;
  new THREE.GLTFLoader().load(encodeURI(url), (g) => { glbCache[url] = g.scene; if (onDone) onDone(); }, undefined, () => { glbCache[url] = false; });
}
function cloneGLB(url, targetLen, mat) {
  const src = glbCache[url];
  if (!src) return null;
  const obj = src.clone(true);
  if (mat) obj.traverse(o => { if (o.isMesh) o.material = mat; });
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  obj.position.sub(center);
  const wrap = new THREE.Group();
  wrap.add(obj);
  wrap.scale.setScalar(targetLen / Math.max(size.x, size.y, size.z));
  return wrap;
}

// ---- ручки ----
const HANDLE_TYPES = [
  { id: 'bar', name: 'Скоба-рейлинг' }, { id: 'knob', name: 'Кнопка' },
  { id: 'edge', name: 'Профиль-планка' }, { id: 'wide', name: 'Скоба широкая' }, { id: 'none', name: 'Без ручки' },
  { id: 'gola', name: 'Гола Boyard: автоподбор (L / C / вертикальная)' }, { id: 'gola-l', name: 'Гола Boyard L (RP051): сверху' }, { id: 'gola-c', name: 'Гола Boyard C (RP050): между фасадами' },
  { id: 'gola-v', name: 'Гола вертикальная боковая' }, { id: 'gola-w', name: 'Гола для навесных: снизу' }
];
if (typeof HANDLE_GLBS !== 'undefined') HANDLE_GLBS.forEach((h, i) => HANDLE_TYPES.push({ id: 'glb:' + i, name: h.name, glb: h }));
let currentHandle = 'bar';

let buildHandleId = null, buildCtx = null;
const golaDark = new THREE.MeshStandardMaterial({ color: 0x0e0f11, roughness: 0.85 });
function makeHandle(parent, orient, cx, cy, len) {
  const g = new THREE.Group();
  g.position.set(cx, cy, 16);
  const hid = buildHandleId || currentHandle;
  if (hid === 'none') return;
  if (/^gola/.test(hid)) { if (buildCtx) buildCtx.pending.push({ parent, orient, cx, cy, hid }); return; }
  const type = HANDLE_TYPES.find(t => t.id === hid) || HANDLE_TYPES[0];
  let id = type.id;
  if (type.glb) {
    const w = cloneGLB('models/handles/' + type.glb.file, type.glb.length || len, handleMat);
    if (w) { w.position.z = 20; if (orient === 'v') w.rotation.z = Math.PI / 2; g.add(w); parent.add(g); return; }
    id = 'bar';
  }
  if (id === 'bar' || id === 'wide') {
    const wide = (id === 'wide');
    const L = wide ? len * 1.4 : len, r = wide ? 9 : 6, pr = wide ? 6 : 4, off = wide ? 40 : 32;
    const bar = cyl(r, L, handleMat); bar.position.z = off; g.add(bar);
    [1, -1].forEach(s => {
      const p = cyl(pr, off, handleMat);
      p.rotation.x = Math.PI / 2; p.position.set(0, s * (L / 2 - 12), off / 2);
      g.add(p);
    });
  } else if (id === 'knob') {
    const post = cyl(5, 20, handleMat); post.rotation.x = Math.PI / 2; post.position.z = 10; g.add(post);
    const head = cyl(16, 12, handleMat); head.rotation.x = Math.PI / 2; head.position.z = 26; g.add(head);
    parent.add(g);
    return;
  } else if (id === 'edge') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(14, len, 10), handleMat);
    m.position.z = 5; m.castShadow = true; g.add(m);
  }
  if (orient === 'h') g.rotation.z = Math.PI / 2;
  parent.add(g);
}


function golaStrip(parent, mesh, kind, cx) {
  const f = mesh.fsize, mx = mesh.position.x, my = mesh.position.y, zf = mesh.position.z + f.d / 2;
  const add = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.raycast = () => {}; m.userData.gola = true; parent.add(m); };
  const top = my + f.h / 2, bot = my - f.h / 2;
  if (kind === 'L') { add(f.w, 18, 4, mx, top + 3, zf, handleMat); add(f.w, 8, 1, mx, top - 10, zf + 0.5, golaDark); return f.w; }
  if (kind === 'C') { add(f.w, 16, 3, mx, top - 8, zf + 0.5, handleMat); add(f.w, 8, 1, mx, top - 8, zf + 1.5, golaDark); return f.w; }
  if (kind === 'W') { add(f.w, 18, 4, mx, bot + 5, zf, handleMat); add(f.w, 8, 1, mx, bot + 18, zf + 0.5, golaDark); return f.w; }
  const right = cx > mx, ex = mx + (right ? 1 : -1) * (f.w / 2 - 9), sx = mx + (right ? 1 : -1) * (f.w / 2 - 22);
  add(18, f.h, 4, ex, my, zf, handleMat); add(8, f.h, 1, sx, my, zf + 0.5, golaDark); return f.h;
}

const GOLA = { L: { h: 56.5, cut: 57.5, depth: 26, overlap: 23 }, C: { h: 73, cut: 73.5, depth: 26, overlap: 23 }, gap: 27, r: 5, drop: 30 };
function golaProfileShape(kind) {
  const L = kind === 'L', pts = L
    ? [[0,56.5],[25.5,56.5],[25.5,0],[6,0],[6,5],[7.5,5],[7.5,1.5],[24,1.5],[24,55],[0,55]]
    : [[6,73],[25.5,73],[25.5,0],[6,0],[6,5],[7.5,5],[7.5,1.5],[24,1.5],[24,71.5],[7.5,71.5],[7.5,68],[6,68]];
  return pts;
}
function golaSideShape(D, y0, y1, notches) {
  const R = GOLA.r, dz = GOLA.L.depth, pts = [[0, y0], [D, y0]];
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 4; i++) { const a = a0 + (a1 - a0) * i / 4; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } };
  notches.slice().sort((p, q) => p[0] - q[0]).forEach(([a, b]) => {
    a = Math.max(a, y0); b = Math.min(b, y1);
    pts.push([D, a]);
    arc(D - dz + R, a + R, -Math.PI / 2, -Math.PI);
    if (b >= y1 - 0.01) { pts.push([D - dz, y1]); return; }
    pts.push([D - dz, b - R]); arc(D - dz + R, b - R, Math.PI, Math.PI / 2); pts.push([D, b]);
  });
  const last = notches.some(n => Math.min(n[1], y1) >= y1 - 0.01);
  if (!last) pts.push([D, y1]);
  pts.push([0, y1]);
  return pts;
}
function golaExtrude(pts, x0, x1, mat) {
  const clean = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01);
  const sh = new THREE.Shape(clean.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false, curveSegments: 4 });
  g.rotateY(-Math.PI / 2); g.translate(x1, 0, 0);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1000, uv.getY(i) / 1000);
  uvShift(g, x0, 0, x1 - x0, 1, null);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
  if (mat === bodyMat) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), edgeMat); e.raycast = () => {}; m.add(e); }
  return m;
}
function golaFinish(group) {
  const c = buildCtx, ud = group && group.userData;
  if (!ud) return;
  ud.golaL = 0; ud.golaC = 0; ud.golaOther = 0; ud.golaM = 0; ud.golaP = [];
  if (!c || !c.pending.length) return;
  const items = c.pending.map(p => { const mesh = p.parent.children.find(o => o.isMesh && o.fsize && o.material === doorMat); return mesh ? { p, mesh, f: mesh.fsize, x: p.parent.position.x + mesh.position.x, y: p.parent.position.y + mesh.position.y } : null; }).filter(Boolean);
  const horizontal = [], strips = [];
  items.forEach(it => {
    let kind = { 'gola-l': 'L', 'gola-c': 'C', 'gola-v': 'V', 'gola-w': 'W' }[it.p.hid];
    if (!kind) kind = c.isUp ? 'W' : (c.tall && it.p.orient === 'v') ? 'V' : 'H';
    if (c.isUp) kind = 'W';
    if (kind === 'L' || kind === 'C') kind = 'H';
    (kind === 'H' ? horizontal : strips).push(Object.assign(it, { kind }));
  });
  strips.forEach(it => { const len = golaStrip(it.p.parent, it.mesh, it.kind, it.p.cx); ud.golaOther += len / 1000; });
  const explicit = !!ud.golaExplicit;
  if (horizontal.length && group.userData.W) {
    const W = ud.W, T = ud.T, D = ud.D, y0 = ud.Legs_H + T, y1 = ud.Legs_H + ud.H;
    const rows = [];
    horizontal.forEach(it => {
      const top = it.y + it.f.h / 2, bot = it.y - it.f.h / 2;
      let row = rows.find(r => Math.abs(r.top - top) < 3 && Math.abs(r.bot - bot) < 3);
      if (!row) rows.push(row = { top, bot, items: [], nt: top, nb: bot });
      row.items.push(it);
    });
    rows.sort((a, b) => b.top - a.top);
    const profiles = [], dropL = GOLA.drop;
    rows.forEach((r, i) => {
      const above = rows[i - 1], g = above ? above.bot - r.top : 99;
      if (explicit) {
        r.nt = r.top;
        if (above) { if (g >= 10 && g <= 45) { const ya = r.top - GOLA.C.overlap; profiles.push({ kind: 'C', ya, yb: ya + GOLA.C.h }); } }
        else profiles.push({ kind: 'L', ya: y1 - GOLA.L.h, yb: y1 });
        return;
      }
      r.nt = r.top - dropL;
      if (above && g < 15) { const ya = r.nt - GOLA.C.overlap; profiles.push({ kind: 'C', ya, yb: ya + GOLA.C.h }); }
      else { const lim = r.top + 2; profiles.push({ kind: 'L', ya: lim - GOLA.L.h, yb: lim }); }
    });
    if (!explicit) rows.forEach(r => r.items.forEach(it => { const nt = r.nt, nb = r.nb, parentY = it.p.parent.position.y; it.mesh.scale.y = (nt - nb) / it.f.h; it.mesh.position.y = (nt + nb) / 2 - parentY; }));
    ud.golaP = profiles.map(p => ({ kind: p.kind, ya: p.ya, yb: p.yb }));
    const topLimit = y1;
    group.traverse(o => {
      if (!explicit && o.isMesh && o.fsize && o.material === doorMat && o.fsize.d >= 12 && !horizontal.some(it => it.mesh === o)) {
        const ay = (o.parent ? o.parent.position.y : 0) + o.position.y + o.fsize.h / 2;
        if (ay >= topLimit - 6 && profiles.some(p => p.kind === 'L' && p.yb >= topLimit - 6)) { const dd = dropL; o.scale.y = (o.fsize.h - dd) / o.fsize.h; o.position.y -= dd / 2; }
      }
    });
    const notches = profiles.map(p => [p.ya - 0.5 + (p.kind === 'L' ? GOLA.L.h - GOLA.L.cut : 0), p.yb + (p.kind === 'L' ? 0 : 0.5)]);
    notches.forEach((n, i) => { if (profiles[i].kind === 'L') { n[0] = profiles[i].yb - GOLA.L.cut; n[1] = profiles[i].yb; } else { n[0] = profiles[i].ya - 0.25; n[1] = profiles[i].yb + 0.25; } });
    const sides = []; const rails = [];
    group.traverse(o => { if (o.isMesh && o.fsize && o.material === bodyMat) { const f = o.fsize; if (Math.abs(f.w - T) < 0.1 && Math.abs(f.d - D) < 0.1 && f.h > 200) sides.push(o); else if (f.d === 100 && o.position.z > D / 2 && profiles.some(p => p.kind === 'L' && p.yb >= topLimit - 6)) rails.push(o); } });
    rails.forEach(o => { o.visible = false; if (o.parent) o.parent.remove(o); });
    sides.forEach(o => {
      const f = o.fsize, sy0 = o.position.y - f.h / 2, sy1 = o.position.y + f.h / 2, x = o.position.x - f.w / 2;
      const pts = golaSideShape(D, sy0, sy1, notches.filter(n => n[1] > sy0 && n[0] < sy1));
      const m = golaExtrude(pts, x, x + f.w, bodyMat);
      m.position.set(0, 0, 0); m.userData = o.userData; m.fsize = null;
      const idx = group.userData.interactiveObjects ? group.userData.interactiveObjects.indexOf(o) : -1;
      if (idx >= 0) group.userData.interactiveObjects[idx] = m;
      o.parent.add(m); o.parent.remove(o);
    });
    profiles.forEach(p => {
      const pts = golaProfileShape(p.kind).map(q => [D - q[0], p.ya + q[1] + (p.kind === 'L' ? 0 : 0)]);
      const m = golaExtrude(pts, 0, W, handleMat); m.raycast = () => {}; m.userData.gola = true; group.add(m);
      if (p.kind === 'L') ud.golaL += W / 1000; else ud.golaC += W / 1000;
    });
  }
  ud.golaM = ud.golaL + ud.golaC + ud.golaOther;
}

// ---- фурнитура ----
const HARDWARE = {
  hinge: [
    { id: 'generic', brand: 'Универсальные', name: 'Накладная 110° (условная)', file: null },
    { id: 'blum_clip', brand: 'Blum', name: 'CLIP top BLUMOTION', file: 'blum_clip_top.glb' },
    { id: 'hettich_sensys', brand: 'Hettich', name: 'Sensys', file: 'hettich_sensys.glb' },
    { id: 'hafele_metalla', brand: 'Häfele', name: 'Metalla', file: 'hafele_metalla.glb' }
  ],
  drawer: [
    { id: 'blum_antaro', brand: 'Blum', name: 'TANDEMBOX antaro', style: 'metal', sideH: 68, thk: 14, color: 0xe6e6e6 },
    { id: 'hettich_atira', brand: 'Hettich', name: 'InnoTech Atira', style: 'metal', sideH: 70, thk: 13, color: 0xe0e0e0 },
    { id: 'boyard_hidden', brand: 'Boyard', name: 'Бислайд скрытого монтажа (ЛДСП)', style: 'wood' },
    { id: 'hettich_quadro', brand: 'Hettich', name: 'Quadro V6 скрытого монтажа (ЛДСП)', style: 'wood' },
    { id: 'boyard_satellite', brand: 'Boyard', name: 'Satellite с доводчиком (ЛДСП)', style: 'wood' }
  ]
};
let currentHinge = 'generic', currentDrawer = 'boyard_hidden';
// ---- системы ящиков: расчёт дна, боковин, царг и задней стенки ----
const DRAWER_SYS = {
  blum_antaro: { kind: 'metal', nls: [270, 300, 350, 400, 450, 500, 550], minD: n => n + 3, heights: { N: 69, M: 84, C: 167 }, defH: 'N' },
  hettich_atira: { kind: 'metal', nls: [260, 300, 350, 420, 470, 520, 620], minD: n => n + 15, heights: { '70': 65.5, '144': 144, '176': 176 }, defH: '70' },
  boyard_hidden: { kind: 'hidden', nls: [250, 300, 350, 400, 450, 500, 550], minD: n => n + 3, seat: 10 },
  hettich_quadro: { kind: 'hidden', nls: [250, 300, 350, 400, 450, 500, 550, 600], minD: n => n + 15, seat: 12 },
  boyard_satellite: { kind: 'ball', nls: [250, 300, 350, 400, 450, 500, 550], minD: n => n + 3 }
};
function drawerSysId(u) { const id = u.ds || currentDrawer; return DRAWER_SYS[id] ? id : 'boyard_hidden'; }
function drawerNL(sysId, D, nl) {
  const s = DRAWER_SYS[sysId];
  if (nl && s.nls.indexOf(nl) >= 0) return nl;
  let best = s.nls[0];
  s.nls.forEach(n => { if (s.minD(n) <= D) best = n; });
  return best;
}
function drawerAutoH(frontH) { return Math.max(50, Math.min(300, Math.floor((frontH - 60) / 10) * 10)); }
function drawerCalc(sysId, LW, D, o) {
  const s = DRAWER_SYS[sysId], nl = drawerNL(sysId, D, o.nl), r = v => Math.round(v * 10) / 10;
  const bt = o.bt || 16, parts = [];
  let warn = '';
  if (s.minD(nl) > D) warn = 'Глубина корпуса ' + D + ' мм меньше минимальной ' + s.minD(nl) + ' мм для NL ' + nl;
  const h = o.dh || drawerAutoH(o.frontH || 150);
  if (sysId === 'blum_antaro') {
    const hk = s.heights[o.dhk] ? o.dhk : s.defH;
    parts.push({ name: 'Дно', qty: 1, w: r(LW - 75), l: r(nl - 24), mat: 'ЛДСП 16' });
    parts.push({ name: 'Задняя стенка (' + hk + ')', qty: 1, w: r(LW - 87), l: s.heights[hk], mat: 'ЛДСП 16' });
    return { nl, h: hk, parts, warn };
  }
  if (sysId === 'hettich_atira') {
    const hk = s.heights[o.dhk] ? o.dhk : s.defH;
    parts.push({ name: 'Дно', qty: 1, w: r(LW - 77), l: r(nl + 10), mat: 'ЛДСП 16' });
    parts.push({ name: 'Задняя стенка (высота ' + hk + ')', qty: 1, w: r(LW - 88), l: s.heights[hk], mat: 'ЛДСП 16' });
    return { nl, h: hk, parts, warn };
  }
  if (sysId === 'boyard_hidden') {
    parts.push({ name: 'Дно', qty: 1, w: r(LW - 42), l: r(nl - 10), mat: 'ЛДСП ' + bt });
    parts.push({ name: 'Боковина', qty: 2, w: r(nl - 10), l: r(h + bt + s.seat), mat: 'ЛДСП 16' });
    parts.push({ name: 'Царга перед/зад', qty: 2, w: r(LW - 42), l: r(h), mat: 'ЛДСП 16' });
  } else if (sysId === 'hettich_quadro') {
    parts.push({ name: 'Дно', qty: 1, w: r(LW - 40), l: r(nl), mat: 'ЛДСП ' + bt });
    parts.push({ name: 'Боковина', qty: 2, w: r(nl), l: r(h + bt + s.seat), mat: 'ЛДСП 16' });
    parts.push({ name: 'Царга перед/зад', qty: 2, w: r(LW - 40), l: r(h), mat: 'ЛДСП 16' });
  } else {
    const dp = o.satDepth || nl;
    if (dp > nl + 35) warn = 'Глубина ящика ' + dp + ' мм сильно больше NL ' + nl;
    parts.push({ name: 'Дно', qty: 1, w: r(LW - 28), l: r(dp - 2), mat: 'ЛХДФ 3' });
    parts.push({ name: 'Боковина', qty: 2, w: r(dp), l: r(h), mat: 'ЛДСП 16' });
    parts.push({ name: 'Царга перед/зад', qty: 2, w: r(LW - 58), l: r(h), mat: 'ЛДСП 16' });
  }
  return { nl, h, parts, warn };
}
function golaOnFor(u) { return /^gola(-l|-c)?$/.test((u && u.handle) || currentHandle || ''); }
function drawerLayout(u) {
  const gt = geoType(u.type, u.W), H = u.H, gola = golaOnFor(u), out = [];
  if (gola) {
    if (gt === 'drawers2') { const h = (H - 60) / 2; out.push({ y: 0, h }, { y: h + 30, h }); }
    else { const hb = (H - 60) / 2, hs = hb / 2 - 2; out.push({ y: 0, h: hb }, { y: hb + 30, h: hs }, { y: hb + 30 + hs + 4, h: hs }); }
    return out;
  }
  const gap = 3;
  if (gt === 'drawers3s') { const hs = (H - 16) / 4, hb = 2 * hs + 4; out.push({ y: gap, h: hb }, { y: gap + hb + gap, h: hs }, { y: gap + hb + gap + hs + gap, h: hs }); return out; }
  const n = gt === 'drawers2' ? 2 : 3, fh = (H - (n + 1) * gap) / n;
  for (let i = 0; i < n; i++) out.push({ y: gap + i * (fh + gap), h: fh });
  return out;
}
function drawerFronts(u) {
  const gt = geoType(u.type, u.W), H = u.H, out = [];
  if (gt === 'drawers2' || gt === 'drawers3' || gt === 'drawers3s') drawerLayout(u).forEach(l => out.push(l.h));
  else if (u.type === 'drawerDoor1' || u.type === 'drawerDoor2') out.push(180);
  else if (u.type === 'oven') out.push(155);
  else if (u.type === 'tallDrawers') { const fh = (H - 15) / 4; for (let i = 0; i < 4; i++) out.push(fh); }
  else if (u.type === 'towerOven') { out.push(357); out.push(357); }
  else if (u.type === 'tower') out.push(357);
  return out;
}
function drawerParts(u) {
  const fr = drawerFronts(u), sid = drawerSysId(u), LW = u.W - 2 * u.T, rows = [];
  fr.forEach((fh, i) => {
    const c = drawerCalc(sid, LW, u.D, { nl: u.nl, dh: u.dh, dhk: u.dhk, bt: u.bt, satDepth: u.satDepth, frontH: fh });
    rows.push({ drawer: i + 1, frontH: Math.round(fh * 10) / 10, sys: sid, nl: c.nl, h: c.h, parts: c.parts, warn: c.warn });
  });
  return rows;
}


function fillSelect(el, list) {
  const brands = {};
  list.forEach(it => { (brands[it.brand] = brands[it.brand] || []).push(it); });
  Object.keys(brands).forEach(b => {
    const og = document.createElement('optgroup');
    og.label = b;
    brands[b].forEach(it => { const o = document.createElement('option'); o.value = it.id; o.textContent = it.name; og.appendChild(o); });
    el.appendChild(og);
  });
}
fillSelect(document.getElementById('hinge-select'), HARDWARE.hinge);
fillSelect(document.getElementById('drawer-select'), HARDWARE.drawer);

function rebuildAll() {
  modules.forEach(m => { const u = m.userData; buildModuleGeometry(m, u.type, u.W, u.H, u.D, u.T, u.Legs_H); });
}
function setHinge(id) {
  currentHinge = id;
  const h = HARDWARE.hinge.find(x => x.id === id);
  if (h && h.file) loadGLB('models/hardware/' + h.file, rebuildAll);
  rebuildAll();
}
function setDrawerSys(id) { currentDrawer = id; rebuildAll(); }

function makeHinge(pivot, side, y) {
  const h = HARDWARE.hinge.find(x => x.id === currentHinge);
  if (h && h.file) {
    const w = cloneGLB('models/hardware/' + h.file, 100, null);
    if (w) { w.position.set(side * 30, y, -12); pivot.add(w); return; }
  }
  const cup = cyl(17.5, 12, hingeMat);
  cup.rotation.x = Math.PI / 2; cup.position.set(side * 22, y, -2);
  pivot.add(cup);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(36, 30, 3), hingeMat);
  arm.castShadow = true; arm.position.set(side * 15, y, -9.5);
  pivot.add(arm);
}
function addHinges(pivot, side, doorH) { [100, doorH - 100].forEach(y => makeHinge(pivot, side, y)); }

// ---- подписи и ширины фасадов ----
function facadeWidths(u) {
  const W = u.W;
  if (u.type === 'tower') return (u.upper === 'double') ? [(W - 6) / 2, (W - 6) / 2] : [W - 4];
  const gt = geoType(u.type, W);
  if (u.type === 'bottle') return [W - 4];
  if (u.type === 'wallBoiler') { if (boilerN(u) === 1) return [W - 4]; const l = (W - 6) / 2; return [l, l]; }
  if (u.type === 'sink1') return [W - 4];
  if (u.type === 'oven') return [W - 3];
  if (gt === 'drawers2') return [W - 4, W - 4];
  if (gt === 'drawers3' || gt === 'drawers3s') return [W - 4, W - 4, W - 4];
  if (gt === 'door2') { const l = (W - 6) / 2; return [l, l]; }
  if (u.type === 'wallOpen' || u.type === 'tallOpen') return [];
  if (u.type === 'tallFridge' || u.type === 'tallUtility') return [W - 4, W - 4];
  if (u.type === 'pantry') { if (W <= 600) return [W - 4, W - 4]; const l = (W - 6) / 2; return [l, l, l, l]; }
  if (u.type === 'cargo' || u.type === 'tallDrawers') return [W - 4];
  if (u.type === 'towerOven') return [W - 4, W - 4, W - 4];
  if (u.type === 'wallDry' || u.type === 'wallGlass' || u.type === 'wallHood') { if (W <= 600) return [W - 4]; const l = (W - 6) / 2; return [l, l]; }
  if (u.type === 'sink') { const l = (W - 6) / 2; return [l, l]; }
  if (u.type === 'drawerDoor1') return [W - 4, W - 4];
  if (u.type === 'drawerDoor2') { const l = (W - 6) / 2; return [W - 4, l, l]; }
  if (u.type === 'open') return [];
  if (u.type === 'door2' || u.type === 'wall2' || u.type === 'mezz') { const l = (W - 6) / 2; return [l, l]; }
  if (u.type === 'wallCorner') { const dW = W - 370; return u.side === 'left' ? [364, dW] : [dW, 364]; }
  if (u.type === 'wallCorner2') { const dW = (W - 372) / 2; return u.side === 'left' ? [364, dW, dW] : [dW, dW, 364]; }
  if (isCorner(u.type)) {
    const dW = Math.min(600, Math.max(350, W - 650));
    return u.side === 'left' ? [W - dW - 6, dW] : [dW, W - dW - 6];
  }
  return [W - 4];
}
function makeLabel(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#d35400'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 122);
  g.fillStyle = '#222'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 64);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  sp.scale.set(360, 90, 1);
  sp.raycast = () => {};
  return sp;
}

// ---- пенал: размеры, полки, подъёмные механизмы ----
function towerFacadeH(u) { return u.H - (3 * u.T + 360 + 600 + 390) - 3.5 - (u.lift ? u.liftH + 3 : 0); }

function towerClamp(u) {
  if (u.lift && u.H < 2000) u.H = 2000;
  const maxLift = Math.min(600, Math.floor((u.H - 1404.5 - 300) / 10) * 10);
  u.liftH = Math.max(250, Math.min(maxLift, u.liftH || 400));
}

function towerShelfLayout(u) {
  const T = u.T, Legs = u.Legs_H;
  const yU = Legs + 4 * T + 360 + 600 + 390;
  const yTop = Legs + u.H;
  const upTop = u.lift ? (yTop - 2 - u.liftH - 1.5 - T / 2) : (yTop - T);
  const Hi = upTop - yU;
  const res = { ys: [], gap: Hi, minGap: Hi, maxGap: Hi, n: 0, Hi, outOfRange: false };
  if (!u.shelves || Hi <= 0) return res;
  let best = null, near = null;
  for (let n = 0; n <= 12; n++) {
    const g = (Hi - n * T) / (n + 1);
    if (g <= 0) break;
    const d = Math.abs(g - u.shelfGap);
    if (g >= 280 && g <= 400 && (!best || d < best.d)) best = { n, g, d };
    if (!near || d < near.d) near = { n, g, d };
  }
  const pick = best || near;
  if (!pick) return res;
  res.n = pick.n; res.gap = pick.g; res.outOfRange = !best;
  let ys = [];
  for (let i = 1; i <= pick.n; i++) ys.push(yU + i * pick.g + (i - 1) * T);
  if (u.shelfStep === 32) ys = ys.map(y => yU + Math.round((y - yU) / 32) * 32);
  res.ys = ys;
  if (ys.length) {
    const gaps = [ys[0] - yU];
    for (let i = 1; i < ys.length; i++) gaps.push(ys[i] - ys[i - 1] - T);
    gaps.push(upTop - (ys[ys.length - 1] + T));
    res.minGap = Math.min(...gaps); res.maxGap = Math.max(...gaps);
    if (res.minGap < 280 || res.maxGap > 400) res.outOfRange = true;
  }
  return res;
}

const LIFT_OPTIONS = [
  { id: 'none', brand: 'Без выбора', name: 'Условный механизм', store: '', hMin: 250, hMax: 600, wMin: 0, wMax: 99, price: 0, style: 'strut', color: 0x9a9fa5,
    photo: '', url: '', desc: 'Условный механизм без привязки к магазину. Выберите модель в списке, чтобы увидеть данные.' },
  { id: 'hf_fs111d', brand: 'Юмаком', name: 'Free Space 1.11, модель D (372.27.452)', store: 'Юмаком', hMin: 225, hMax: 650, wMin: 2.2, wMax: 9.3, price: 3396, style: 'arm', color: 0x6f7378,
    photo: 'free_space_d.jpg',
    url: 'https://yumacom.ru/catalog/sistemy-otkryvaniya-fasadov/podemnye-mekhanizmy/podemnyy-mekhanizm-free-space-1-11-models-vys-ves-225-650mm-1-3-7-1kg-antratsit-lev-pr-2krep-10/',
    desc: 'Поворотный подъёмный механизм Häfele Free Space 1.11, цвет антрацит, комплект: левая и правая части и 2 крепления. Высота фасада 225–650 мм, вес 2,2–9,3 кг. Монтажная глубина 63 мм, угол подъёма 107 или 90 градусов, есть 3D-регулировка.' },
  { id: 'hf_ff315d', brand: 'Юмаком', name: 'Free Flap 3.15, модель D (372.91.241)', store: 'Юмаком', hMin: 350, hMax: 650, wMin: 2.6, wMax: 11, price: 3025, style: 'strut', color: 0x8b9096,
    photo: 'free_flap_315d.jpg',
    url: 'https://yumacom.ru/catalog/sistemy-otkryvaniya-fasadov/podemnye-mekhanizmy/',
    desc: 'Подъёмный механизм Häfele Free Flap 3.15, модель D. Высота фасада 350–650 мм, вес 2,6–11 кг. В карточке указан правый вариант; уточните у магазина, нужна ли пара.' },
  { id: 'sc_fs2000', brand: 'Юмаком', name: 'Soft Close FS2000-G', store: 'Юмаком', hMin: 300, hMax: 650, wMin: 2.8, wMax: 7, price: 0, style: 'arm', color: 0x9aa0a6,
    photo: 'soft_close_fs2000.jpg',
    url: 'https://yumacom.ru/catalog/sistemy-otkryvaniya-fasadov/podemnye-mekhanizmy/podemnik-soft-close-fasad-h-300-650mm-nagruzka-2-8-7-kg-seryy/',
    desc: 'Подъёмный механизм Samsung Soft Close, серый, для фасада высотой 300–650 мм и весом 2,8–7 кг. В комплекте: 2 силовых механизма, 2 фиксатора-предохранителя рычага, 2 заглушки и 2 фасадных крепления.' },
  { id: 'sc_fs3000', brand: 'Юмаком', name: 'Soft Close FS3000-G', store: 'Юмаком', hMin: 350, hMax: 650, wMin: 4.5, wMax: 10, price: 0, style: 'arm', color: 0x9aa0a6,
    photo: 'soft_close_fs3000.jpg',
    url: 'https://yumacom.ru/catalog/sistemy-otkryvaniya-fasadov/podemnye-mekhanizmy/podemnik-soft-close-fasad-h-350-650mm-nagruzka-4-5-10-kg-seryy/',
    desc: 'Подъёмный механизм Samsung Soft Close, серый, для фасада высотой 350–650 мм и весом 4,5–10 кг. Комплект как у FS2000-G.' },
  { id: 'sc_fs4000', brand: 'Юмаком', name: 'Soft Close FS4000-G', store: 'Юмаком', hMin: 400, hMax: 650, wMin: 8, wMax: 12, price: 0, style: 'arm', color: 0x9aa0a6,
    photo: 'soft_close_fs4000.jpg',
    url: 'https://yumacom.ru/catalog/sistemy-otkryvaniya-fasadov/podemnye-mekhanizmy/podemnik-soft-close-fasad-h-400-650mm-nagruzka-8-12-kg-seryy/',
    desc: 'Подъёмный механизм Samsung Soft Close, серый, для фасада высотой 400–650 мм и весом 8–12 кг.' },
  { id: 'bora_fl_std', brand: 'Бора Фурнитура', name: 'FLAP LIGHT стандартный (FL317SNK)', store: 'Бора Фурнитура', hMin: 300, hMax: 550, wMin: 2, wMax: 3, price: 496, style: 'strut', color: 0xc4c8cc,
    photo: 'flap_light_std.jpg',
    url: 'https://bora-furnitura.ru/catalog/furnitura_mebelnaya/podemnye_mekhanizmy_i_gazlifty/podemnye_mekhanizmy/24387/',
    desc: 'Подъёмный механизм FLAP LIGHT, никель, стандартный: фасад высотой 300–550 мм и весом 2–3 кг, фрикционное открывание. Комплект: механизм и крепёж. Замена: FL327SNK.' },
  { id: 'bora_fl_mid', brand: 'Бора Фурнитура', name: 'FLAP LIGHT средний (FL317MNK)', store: 'Бора Фурнитура', hMin: 300, hMax: 550, wMin: 3.5, wMax: 4.5, price: 0, style: 'strut', color: 0xc4c8cc,
    photo: 'flap_light_mid.jpg',
    url: 'https://www.bora-furnitura.ru/catalog/furnitura_mebelnaya/podemnye_mekhanizmy_i_gazlifty/podemnye_mekhanizmy/26353/',
    desc: 'Подъёмный механизм FLAP LIGHT, никель, средний: фасад высотой 300–550 мм и весом 3,5–4,5 кг, фрикционное открывание. Замена: FL327MNK.' },
  { id: 'blum_hk_top', brand: 'Blum', name: 'AVENTOS HK top', kind: 'swing', store: '', hMin: 216, hMax: 572, wMin: 0, wMax: 99, price: 0, style: 'arm', color: 9080725,
    photo: '', url: 'https://d2.blum.com/services/BEC003/aventoschart_pt_dok_bus_$sen-us_$aof_$v5.pdf',
    desc: 'Откидной механизм вверх для узких и средних фасадов, встроенный ограничитель угла. Высота корпуса по обзорной таблице Blum (в дюймах, переведено в мм). Допустимый вес фасада зависит от выбранного силового фактора и в расчёте не проверяется.' },
  { id: 'blum_hk', brand: 'Blum', name: 'AVENTOS HK', kind: 'swing', store: '', hMin: 192, hMax: 572, wMin: 0, wMax: 99, price: 0, style: 'arm', color: 9080725,
    photo: '', url: 'https://d2.blum.com/services/BEC003/aventoschart_pt_dok_bus_$sen-us_$aof_$v5.pdf',
    desc: 'Откидной механизм вверх. Высота корпуса по обзорной таблице Blum (в дюймах, переведено в мм). Допустимый вес фасада зависит от выбранного силового фактора и в расчёте не проверяется.' },
  { id: 'blum_hks', brand: 'Blum', name: 'AVENTOS HK-S', kind: 'swing', store: '', hMin: 149, hMax: 572, wMin: 0, wMax: 99, price: 0, style: 'arm', color: 9080725,
    photo: '', url: 'https://d2.blum.com/services/BEC003/aventoschart_pt_dok_bus_$sen-us_$aof_$v5.pdf',
    desc: 'Компактный откидной механизм для малой высоты корпуса. Высота корпуса по обзорной таблице Blum (в дюймах, переведено в мм). Допустимый вес фасада зависит от выбранного силового фактора и в расчёте не проверяется.' },
  { id: 'blum_hkxs', brand: 'Blum', name: 'AVENTOS HK-XS', kind: 'swing', store: '', hMin: 200, hMax: 572, wMin: 0, wMax: 99, price: 0, style: 'arm', color: 9080725,
    photo: '', url: 'https://d2.blum.com/services/BEC003/aventoschart_pt_dok_bus_$sen-us_$aof_$v5.pdf',
    desc: 'Самый компактный откидной механизм, глубина от 127 мм. Высота корпуса по обзорной таблице Blum (в дюймах, переведено в мм). Допустимый вес фасада зависит от выбранного силового фактора и в расчёте не проверяется.' },
  { id: 'blum_hs', brand: 'Blum', name: 'AVENTOS HS', kind: 'swing', store: '', hMin: 313, hMax: 762, wMin: 0, wMax: 99, price: 0, style: 'arm', color: 9080725,
    photo: '', url: 'https://d2.blum.com/services/BEC003/aventoschart_pt_dok_bus_$sen-us_$aof_$v5.pdf',
    desc: 'Подъёмный механизм (фасад поднимается вверх над шкафом). Высота корпуса по обзорной таблице Blum (в дюймах, переведено в мм). Допустимый вес фасада зависит от выбранного силового фактора и в расчёте не проверяется.' },
  { id: 'blum_hl', brand: 'Blum', name: 'AVENTOS HL', kind: 'parallel', store: '', hMin: 262, hMax: 541, wMin: 0, wMax: 99, price: 0, style: 'arm', color: 9080725,
    photo: '', url: 'https://d2.blum.com/services/BEC003/aventoschart_pt_dok_bus_$sen-us_$aof_$v5.pdf',
    desc: 'Параллельный подъём фасада внутрь шкафа. Высота корпуса по обзорной таблице Blum (в дюймах, переведено в мм). Допустимый вес фасада зависит от выбранного силового фактора и в расчёте не проверяется.' },
  { id: 'blum_hf', brand: 'Blum', name: 'AVENTOS HF', kind: 'fold', store: '', hMin: 441, hMax: 1029, wMin: 0, wMax: 99, price: 0, style: 'arm', color: 9080725,
    photo: '', url: 'https://d2.blum.com/services/BEC003/aventoschart_pt_dok_bus_$sen-us_$aof_$v5.pdf',
    desc: 'Складной фасад из двух частей, подходит для высоких шкафов. Высота корпуса по обзорной таблице Blum (в дюймах, переведено в мм). Допустимый вес фасада зависит от выбранного силового фактора и в расчёте не проверяется.' },
  { id: 'hettich_hk', brand: 'Hettich', name: 'Lift Advanced HK', kind: 'swing', store: '', hMin: 276, hMax: 720, wMin: 2.0, wMax: 17.9, price: 0, style: 'arm', color: 11120050,
    photo: '', url: 'https://web.hettich.com/fileadmin/Media_Center/11_General/01_Catalogues/TA_2016_01_en_DE_03_Flap_fittings.pdf',
    desc: 'Откидной механизм вверх, встроенный демпфер Silent System. Данные каталога Hettich: высота корпуса 276–720 мм, вес фасада 2,0–17,9 кг.' },
  { id: 'hettich_hs', brand: 'Hettich', name: 'Lift Advanced HS', kind: 'swing', store: '', hMin: 372, hMax: 688, wMin: 2.5, wMax: 15.3, price: 0, style: 'arm', color: 11120050,
    photo: '', url: 'https://web.hettich.com/fileadmin/Media_Center/11_General/01_Catalogues/TA_2016_01_en_DE_03_Flap_fittings.pdf',
    desc: 'Подъёмный механизм (фасад поднимается над шкафом). Данные каталога Hettich: высота корпуса 372–688 мм, вес фасада 2,5–15,3 кг.' },
  { id: 'hettich_hl', brand: 'Hettich', name: 'Lift Advanced HL', kind: 'parallel', store: '', hMin: 277, hMax: 462, wMin: 1.7, wMax: 17.6, price: 0, style: 'arm', color: 11120050,
    photo: '', url: 'https://web.hettich.com/fileadmin/Media_Center/11_General/01_Catalogues/TA_2016_01_en_DE_03_Flap_fittings.pdf',
    desc: 'Параллельный подъём фасада. Данные каталога Hettich: высота корпуса 277–462 мм, вес фасада 1,7–17,6 кг.' },
  { id: 'hettich_hf', brand: 'Hettich', name: 'Lift Advanced HF', kind: 'fold', store: '', hMin: 440, hMax: 925, wMin: 3.8, wMax: 15.4, price: 0, style: 'arm', color: 11120050,
    photo: '', url: 'https://web.hettich.com/fileadmin/Media_Center/11_General/01_Catalogues/TA_2016_01_en_DE_03_Flap_fittings.pdf',
    desc: 'Складной фасад из двух частей. Данные каталога Hettich: высота корпуса 440–925 мм, вес фасада 3,8–15,4 кг.' },
  { id: 'kesse_flap_mini', brand: 'Kesseböhmer', name: 'FREEflap mini', kind: 'swing', store: '', hMin: 200, hMax: 450, wMin: 0.6, wMax: 14.7, price: 0, style: 'strut', color: 12896460,
    photo: '', url: 'https://www.kesseboehmer.com/en/storage-solutions/kitchen/wall-units/freelift-family/freeflap',
    desc: 'Компактный откидной механизм, глубина установки 118 мм. Высота корпуса 200–450 мм, вес фасада 0,6–14,7 кг в зависимости от типа A/B/C.' },
  { id: 'kesse_flap_forte', brand: 'Kesseböhmer', name: 'FREEflap forte', kind: 'swing', store: '', hMin: 350, hMax: 650, wMin: 2.6, wMax: 27.3, price: 0, style: 'strut', color: 12896460,
    photo: '', url: 'https://www.kesseboehmer.com/en/storage-solutions/kitchen/wall-units/freelift-family/freeflap',
    desc: 'Усиленный откидной механизм для тяжёлых фасадов, до 27 кг. Высота корпуса 350–650 мм.' },
  { id: 'kesse_freeswing', brand: 'Kesseböhmer', name: 'FREEswing', kind: 'swing', store: '', hMin: 600, hMax: 670, wMin: 2.5, wMax: 14.5, price: 0, style: 'arm', color: 12106944,
    photo: '', url: 'https://www.kesseboehmer.com/en/storage-solutions/kitchen/wall-units/freelift-family/freeflap',
    desc: 'Подъёмник из семейства FREElift, фасад поднимается над шкафом. Данные по высотам 600 и 670 мм, вес фасада 2,5–14,5 кг.' },
  { id: 'kesse_freeslide', brand: 'Kesseböhmer', name: 'FREEslide', kind: 'parallel', store: '', hMin: 380, hMax: 600, wMin: 3.0, wMax: 17.4, price: 0, style: 'arm', color: 12106944,
    photo: '', url: 'https://www.kesseboehmer.com/en/storage-solutions/kitchen/wall-units/freelift-family/freeflap',
    desc: 'Параллельный подъём фасада, подходит для ниш под СВЧ. Высота корпуса 380–600 мм, вес фасада до 17,4 кг.' },
  { id: 'kesse_freefold', brand: 'Kesseböhmer', name: 'FREEfold', kind: 'fold', store: '', hMin: 650, hMax: 1040, wMin: 3.9, wMax: 20.0, price: 0, style: 'arm', color: 12106944,
    photo: '', url: 'https://www.kesseboehmer.com/en/storage-solutions/kitchen/wall-units/freelift-family/freeflap',
    desc: 'Складной подъёмник для высоких и тяжёлых фасадов, подходит для низких потолков. Высота фасада 650–1040 мм, вес до 20 кг.' }
];
LIFT_OPTIONS.forEach(o => { if (!o.motion) o.motion = (o.kind === 'fold') ? 'fold' : (o.kind === 'parallel') ? 'parallel' : (/^(blum_hs|hettich_hs|kesse_freeswing)$/.test(o.id) ? 'upover' : 'flap'); });
function liftMotion(u) {
  const o = LIFT_OPTIONS.find(x => x.id === u.liftMech);
  if (o && o.id !== 'none') return o.motion || 'flap';
  return { wallFold: 'fold', wallParallel: 'parallel' }[u.type] || 'flap';
}
fillSelect(document.getElementById('lift-mech'), LIFT_OPTIONS.filter(o => o.motion === 'flap'));

function liftFacadeWeight(u) { return (u.W - 4) * u.liftH * u.T * 1e-9 * 700 + 0.3; }

const rigMats = {};
function rigMat(color) {
  if (!rigMats[color]) rigMats[color] = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.85 });
  return rigMats[color];
}
const _rA = new THREE.Vector3(), _rU = new THREE.Vector3(), _rUp = new THREE.Vector3(0, 1, 0), _rQ = new THREE.Quaternion();

function updateLiftRig(m) {
  const rig = m.liftRig;
  if (!rig) return;
  const th = rig.pivot.rotation.x, c = Math.cos(th), s = Math.sin(th);
  const py = rig.pivot.position.y, pz = rig.pivot.position.z;
  rig.parts.forEach(p => {
    _rA.set(p.xs, py - p.a * c, pz - p.a * s);
    _rU.subVectors(_rA, p.F);
    const L = _rU.length();
    _rU.normalize();
    _rQ.setFromUnitVectors(_rUp, _rU);
    const tl = Math.min(p.tubeLen, L * 0.7);
    p.tube.scale.y = tl;
    p.tube.quaternion.copy(_rQ);
    p.tube.position.copy(p.F).addScaledVector(_rU, tl / 2);
    const rl = Math.max(1, L - tl);
    p.rod.scale.y = rl;
    p.rod.quaternion.copy(_rQ);
    p.rod.position.copy(p.F).addScaledVector(_rU, tl + rl / 2);
    p.rings.forEach(r => {
      r.quaternion.copy(_rQ);
      r.position.copy(p.F).addScaledVector(_rU, Math.min(r.userData.ringAt, tl - 4));
    });
    p.endA.position.copy(_rA);
  });
}

function buildLiftRig(group, pivot, W, T, D, yTop, mechId) {
  const opt = LIFT_OPTIONS.find(o => o.id === mechId) || LIFT_OPTIONS[0];
  const arm = (opt.style === 'arm');
  const mat = rigMat(opt.color || 0x9a9fa5), rodMat = rigMat(0xd5d8dc), ringMat = rigMat(0x2b2d30);
  const hy = yTop - 2;
  const a = arm ? 130 : 90, Fy = hy - (arm ? 60 : 30), Fz = D - (arm ? 130 : 140);
  const tubeLen = arm ? 90 : 110, tubeR = arm ? 7 : 9, rodR = tubeR / 2;
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 14);
  const rig = { pivot, parts: [] };
  [T + 12, W - T - 12].forEach((xs, i) => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(6, 80, 70), mat);
    plate.position.set(i === 0 ? T + 3 : W - T - 3, Fy, Fz);
    const tube = new THREE.Mesh(unitCyl, mat); tube.scale.set(tubeR, tubeLen, tubeR);
    const rod = new THREE.Mesh(unitCyl, rodMat); rod.scale.set(rodR, 50, rodR);
    const endA = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), rodMat);
    const rings = [];
    if (arm) {
      const lever = new THREE.Mesh(new THREE.BoxGeometry(14, a + 40, 4), mat);
      lever.position.set(xs - 2, 10 - (a + 40) / 2, -3);
      lever.userData.isLiftPart = true; lever.castShadow = true;
      pivot.add(lever);
      for (let k = 0; k < 4; k++) {
        const ring = new THREE.Mesh(unitCyl, ringMat);
        ring.scale.set(tubeR + 2, 3, tubeR + 2);
        ring.userData.ringAt = 12 + k * 20;
        ring.raycast = () => {};
        rings.push(ring);
      }
    }
    [plate, tube, rod, endA].forEach(m => { m.userData.isLiftPart = true; m.castShadow = true; group.add(m); });
    rings.forEach(r => group.add(r));
    rig.parts.push({ xs, a, tubeLen, F: new THREE.Vector3(xs, Fy, Fz), tube, rod, endA, rings });
  });
  group.liftRig = rig;
  updateLiftRig(group);
}

function addDrawerUnit(group, W, D, T, baseY, frontH, frontW, ds) {
  const dGroup = new THREE.Group();
  dGroup.position.set(0, baseY, D + FACADE_GAP);
  const front = makeBox(frontW, frontH, T, doorMat, (W - frontW) / 2, 0, 0, dGroup, true);
  makeHandle(dGroup, 'h', W / 2, frontH / 2, Math.min(200, W - 100));
  const boxD = D - 50, boxH = Math.max(80, frontH - 50), boxW = W - 2 * T - 40;
  const startX = T + 20, startY = 12, startZ = -boxD;
  if (ds.style === 'metal') {
    const thk = ds.thk, sh = Math.min(ds.sideH, frontH - 30), dm = drawerMat(ds.color);
    makeBox(boxW, T, boxD, bodyMat, startX, startY, startZ, dGroup);
    makeBox(thk, sh, boxD, dm, startX, startY + T, startZ, dGroup);
    makeBox(thk, sh, boxD, dm, startX + boxW - thk, startY + T, startZ, dGroup);
    makeBox(boxW - 2 * thk, sh - 10, T, bodyMat, startX + thk, startY + T, startZ, dGroup);
  } else {
    makeBox(boxW, T, boxD, bodyMat, startX, startY, startZ, dGroup);
    makeBox(T, boxH, boxD, bodyMat, startX, startY + T, startZ, dGroup);
    makeBox(T, boxH, boxD, bodyMat, startX + boxW - T, startY + T, startZ, dGroup);
    makeBox(boxW - 2 * T, boxH, T, bodyMat, startX + T, startY + T, startZ, dGroup);
  }
  makeBox(12, 10, boxD * 0.9, railMat, T + 6, startY + 2, startZ, dGroup);
  makeBox(12, 10, boxD * 0.9, railMat, startX + boxW + 2, startY + 2, startZ, dGroup);
  group.add(dGroup);
  dGroup.userData = { isOpen: false, targetZ: 0, type: 'drawer', openZ: 380, baseZ: D + FACADE_GAP };
  front.userData = { parentPivot: dGroup };
  group.userData.interactiveObjects.push(front);
  return dGroup;
}

// ---- построение модуля ----
function addDoorLeaf(group, pivotX, pivotY, leafX, leafW, leafH, T, D, hingeSide, handleX, handleY, openAngle) {
  const pv = new THREE.Group();
  pv.position.set(pivotX, pivotY, D + FACADE_GAP);
  const door = makeBox(leafW, leafH, T, doorMat, leafX, 0, 0, pv, true);
  makeHandle(pv, 'v', handleX, handleY, 140);
  addHinges(pv, hingeSide, leafH);
  group.add(pv);
  pv.userData = { isOpen: false, targetAngle: 0, openAngle, type: 'door' };
  door.userData = { parentPivot: pv };
  group.userData.interactiveObjects.push(door);
  return pv;
}

const GLASS_TYPES = [
  { id: 'clear', name: 'Прозрачное', color: 0xcfe4ee, opacity: 0.22, rough: 0.05, metal: 0.1 },
  { id: 'frosted', name: 'Матовое', color: 0xeef2f4, opacity: 0.8, rough: 0.85, metal: 0 },
  { id: 'bronze', name: 'Светло-коричневое (бронза)', color: 0xb8987a, opacity: 0.45, rough: 0.05, metal: 0.1 },
  { id: 'graphite', name: 'Графитовое', color: 0x3a3e43, opacity: 0.65, rough: 0.05, metal: 0.2 },
  { id: 'mirror', name: 'Зеркало', color: 0xe3e8ec, opacity: 1, rough: 0.02, metal: 1 }
];
const ARISTO_FRAMES = [
  { id: 'mdf', name: 'Рамка из МДФ (как фасад)', color: null },
  { id: 'silver_m', name: 'Aristo: серебро матовое', color: 0xc9cccf },
  { id: 'silver_b', name: 'Aristo: серебро крацованное', color: 0xb3b7bb },
  { id: 'gold_m', name: 'Aristo: золото матовое', color: 0xc5a45a },
  { id: 'gold_b', name: 'Aristo: золото крацованное', color: 0xb8944c },
  { id: 'champagne', name: 'Aristo: шампань матовая', color: 0xcdb893 },
  { id: 'bronze_m', name: 'Aristo: бронза матовая', color: 0x7b5d40 },
  { id: 'black_m', name: 'Aristo: чёрный матовый', color: 0x1f2022 },
  { id: 'black_b', name: 'Aristo: чёрный крацованный', color: 0x2b2c2e },
  { id: 'white_m', name: 'Aristo: белый матовый', color: 0xf1f1ee },
  { id: 'white_g', name: 'Aristo: белый глянец', color: 0xffffff }
];
const glassMats = {}, frameMats = {};
function glassMatFor(id) {
  const g = GLASS_TYPES.find(x => x.id === id) || GLASS_TYPES[0];
  if (!glassMats[g.id]) glassMats[g.id] = new THREE.MeshStandardMaterial({ color: g.color, roughness: g.rough, metalness: g.metal, transparent: g.opacity < 1, opacity: g.opacity });
  return glassMats[g.id];
}
function frameMatFor(id) {
  const f = ARISTO_FRAMES.find(x => x.id === id);
  if (!f || f.color === null) return doorMat;
  if (!frameMats[f.id]) frameMats[f.id] = new THREE.MeshStandardMaterial({ color: f.color, roughness: id.indexOf('_g') > 0 ? 0.2 : 0.4, metalness: 0.8 });
  return frameMats[f.id];
}
function addGlassLeaf(group, pivotX, pivotY, leafX, leafW, leafH, T, D, hingeSide, handleX, handleY, openAngle) {
  const pv = new THREE.Group();
  pv.position.set(pivotX, pivotY, D + FACADE_GAP);
  const u = group.userData, alu = !!u.frame && u.frame !== 'mdf';
  const fr = alu ? 20 : 40, Tf = alu ? Math.min(T, 20) : T, fm = alu ? frameMatFor(u.frame) : doorMat;
  const parts = [
    makeBox(leafW, fr, Tf, fm, leafX, 0, 0, pv),
    makeBox(leafW, fr, Tf, fm, leafX, leafH - fr, 0, pv),
    makeBox(fr, leafH - 2 * fr, Tf, fm, leafX, fr, 0, pv),
    makeBox(fr, leafH - 2 * fr, Tf, fm, leafX + leafW - fr, fr, 0, pv)
  ];
  const gl = makeBox(leafW - 2 * fr, leafH - 2 * fr, 4, glassMatFor(u.glass), leafX + fr, fr, Tf / 2 - 2, pv);
  gl.castShadow = false;
  makeHandle(pv, 'v', handleX, handleY, 140);
  addHinges(pv, hingeSide, leafH);
  group.add(pv);
  pv.userData = { isOpen: false, targetAngle: 0, openAngle, type: 'door' };
  parts.concat([gl]).forEach(m => { m.userData = { parentPivot: pv }; group.userData.interactiveObjects.push(m); });
  return pv;
}

const LATTICE = { pitch: 36, hole: 0.36, border: 6, frame: 70 };
function makeLatticeMesh(w, h, T) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(w, 0); shape.lineTo(w, h); shape.lineTo(0, h); shape.lineTo(0, 0);
  const p = LATTICE.pitch, r = LATTICE.hole * p, b = LATTICE.border;
  const nx = Math.floor((w - 2 * (b + r)) / p) + 1, ny = Math.floor((h - 2 * (b + r)) / p) + 1;
  if (nx > 0 && ny > 0) {
    const x0 = (w - (nx - 1) * p) / 2, y0 = (h - (ny - 1) * p) / 2;
    for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) {
      const cx = x0 + i * p, cy = y0 + k * p, hole = new THREE.Path();
      hole.moveTo(cx - r, cy); hole.lineTo(cx, cy + r); hole.lineTo(cx + r, cy); hole.lineTo(cx, cy - r); hole.lineTo(cx - r, cy);
      shape.holes.push(hole);
    }
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
  const uv = geo.attributes.uv;
  if (uv) for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) / 1000, uv.getY(n) / 1000);
  const mesh = new THREE.Mesh(geo, doorMat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
function addGrilleLeaf(group, pivotX, pivotY, leafX, leafW, leafH, T, D, hingeSide, handleX, handleY, openAngle, mode) {
  if (mode === 'none') return addDoorLeaf(group, pivotX, pivotY, leafX, leafW, leafH, T, D, hingeSide, handleX, handleY, openAngle);
  const pv = new THREE.Group();
  pv.position.set(pivotX, pivotY, D + FACADE_GAP);
  const parts = [];
  const side = Math.min(LATTICE.frame, leafW * 0.22);
  let wy0, wy1;
  if (mode === 'full') { const m = Math.min(LATTICE.frame, leafH * 0.12); wy0 = m; wy1 = leafH - m; }
  else { wy0 = 18; wy1 = 82; }
  const wx0 = side, wx1 = leafW - side;
  parts.push(makeBox(leafW, wy0, T, doorMat, leafX, 0, 0, pv));
  parts.push(makeBox(wx0, wy1 - wy0, T, doorMat, leafX, wy0, 0, pv));
  parts.push(makeBox(leafW - wx1, wy1 - wy0, T, doorMat, leafX + wx1, wy0, 0, pv));
  if (mode === 'full') parts.push(makeBox(leafW, leafH - wy1, T, doorMat, leafX, wy1, 0, pv));
  else {
    parts.push(makeBox(leafW, 100 - wy1, T, doorMat, leafX, wy1, 0, pv));
    parts.push(makeBox(leafW, leafH - 103, T, doorMat, leafX, 103, 0, pv));
  }
  const lat = makeLatticeMesh(wx1 - wx0, wy1 - wy0, T);
  lat.position.set(leafX + wx0, wy0, 0);
  pv.add(lat); parts.push(lat);
  makeHandle(pv, 'v', handleX, handleY, 140);
  addHinges(pv, hingeSide, leafH);
  group.add(pv);
  pv.userData = { isOpen: false, targetAngle: 0, openAngle, type: 'door' };
  parts.forEach(m => { m.userData = { parentPivot: pv }; group.userData.interactiveObjects.push(m); });
  return pv;
}
function addInnerDrawer(group, dGroup, W, D, T, frontH) {
  const ig = new THREE.Group();
  const boxD = D - 50, boxH = Math.max(80, frontH - 50);
  const x0 = 2 * T + 24, iw = W - 2 * T - 40 - 2 * T - 8, idp = boxD - T - 40, z0 = -(boxD - T - 10);
  const y0 = 12 + T + Math.max(70, Math.round(boxH * 0.5)), th = 70;
  const parts = [
    makeBox(iw, 8, idp, bodyMat, x0, y0, z0, ig),
    makeBox(8, th, idp, bodyMat, x0, y0 + 8, z0, ig),
    makeBox(8, th, idp, bodyMat, x0 + iw - 8, y0 + 8, z0, ig),
    makeBox(iw - 16, th, 8, bodyMat, x0 + 8, y0 + 8, z0, ig),
    makeBox(iw - 16, th, 8, doorMat, x0 + 8, y0 + 8, -30, ig)
  ];
  const rail = makeBox(8, 12, idp, railMat, x0 - 4, y0 - 4, z0, ig);
  dGroup.add(ig);
  ig.userData = { isOpen: false, targetZ: 0, type: 'drawer', openZ: 260, baseZ: 0.0001 };
  dGroup.userData.inner = ig.userData;
  parts.forEach(p => { p.userData = { parentPivot: ig }; group.userData.interactiveObjects.push(p); });
}
function drawerSysOf(u) { return HARDWARE.drawer.find(x => x.id === (u.ds || currentDrawer)) || HARDWARE.drawer[0]; }

function buildModuleGeometry(group, type, W, H = 760, D = 500, T = 16, Legs_H = 100) {
  { const k = modules.indexOf(group); uvSeed = k < 0 ? modules.length : k; }
  while (group.children.length > 0) group.remove(group.children[0]);
  group.liftRig = null; group.liftPivot = null;
  const old = group.userData || {};
  const isUp = (layerOf({ type }) === 'up');
  const side = old.side || 'left', wall = old.wall || 'back', s = old.s || 0;
  const fp = isCorner(type) ? 'none' : (old.fp || 'none');
  const upper = old.upper || 'single', upperHandle = old.upperHandle || 'right', lift = !!old.lift, liftH = old.liftH || 400;
  const mountY = old.mountY || 0;
  const glass = old.glass || 'clear', frame = old.frame || 'mdf';
  const apron = !!old.apron, handle = old.handle || null, fpW = old.fpW || FP_W, inner = !!old.inner;
  const ds0 = old.ds || null, nl = old.nl || 0, dh = old.dh || 0, dhk = old.dhk || '', bt = old.bt || 16, satDepth = old.satDepth || 0;
  const facades = old.facades || 0, grille = old.grille || 'none', grilleOn = old.grilleOn || 'both', hood = old.hood || 'telescopic', hoodCost = !!old.hoodCost, dwHandle = old.dwHandle || 'middle';
  const liftMech = old.liftMech || 'none', liftOpen = old.liftOpen || 'handle';
  const shelves = (old.shelves !== undefined) ? old.shelves : true;
  const shelfGap = old.shelfGap || 340, shelfStep = old.shelfStep || 10;
  group.userData = { type, W, H, D, T, Legs_H, side, wall, s, fp, upper, upperHandle, lift, liftH, liftMech, liftOpen, handlePrev: old.handlePrev || '', shelves, shelfGap, shelfStep, mountY, glass, frame, apron, handle, fpW, inner, ds: ds0, nl, dh, dhk, bt, satDepth, facades, grille, grilleOn, hood, hoodCost, dwHandle, interactiveObjects: [] };
  buildHandleId = handle;
  buildCtx = { type, H, Legs_H, isUp, tall: isTall(type), pending: [] };
  const gt = geoType(type, W), Df = D + FACADE_GAP;

  if (!isUp) {
    const legGeo = new THREE.CylinderGeometry(20, 20, Legs_H, 16);
    [[50, 50], [W - 50, 50], [50, D - 70], [W - 50, D - 70]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.castShadow = true; leg.position.set(x, Legs_H / 2, z);
      group.add(leg);
    });
    makeBox(W, Math.max(0, Legs_H - 5), T, doorMat, 0, 5, D - 50, group);
  }
  makeBox(W - 3, H - 3, HDF_T, hdfMat, 1.5, Legs_H + 1.5, -HDF_T, group);
  if (fp !== 'none') {
    const fx = (fp === 'left') ? -fpW : W;
    makeBox(fpW, H - 4, T, doorMat, fx, Legs_H + 2, Df, group);
    if (!isUp) makeBox(fpW, Math.max(0, Legs_H - 5), T, doorMat, fx, 5, D - 50, group);
  }
  if (isUp) {
    if (type !== 'wallDry') makeBox(W - 2 * T, T, D, bodyMat, T, Legs_H, 0, group);
    makeBox(T, H, D, bodyMat, 0, Legs_H, 0, group);
    makeBox(T, H, D, bodyMat, W - T, Legs_H, 0, group);
  } else {
    makeBox(W, T, D, bodyMat, 0, Legs_H, 0, group);
    makeBox(T, H - T, D, bodyMat, 0, Legs_H + T, 0, group);
    makeBox(T, H - T, D, bodyMat, W - T, Legs_H + T, 0, group);
  }
  const topY = Legs_H + H - T;
  if (isTall(type) || isUp) {
    makeBox(W - 2 * T, T, D, bodyMat, T, topY, 0, group);
  } else {
    makeBox(W - 2 * T, T, 100, bodyMat, T, topY, 0, group);
    makeBox(W - 2 * T, T, 100, bodyMat, T, topY, D - 100, group);
  }

  const midShelfY = Legs_H + T + (H - 2 * T) / 2;
  const hy = isUp ? 110 : H - 110;

  const flipH = (upperHandle === 'left');
  const leaf1 = (y, h, hY) => {
    if (!flipH) addDoorLeaf(group, 2, y, 0, W - 4, h, T, D, 1, W - 38, hY, -Math.PI / 2);
    else addDoorLeaf(group, W - 2, y, -(W - 4), W - 4, h, T, D, -1, -(W - 4) + 34, hY, Math.PI / 2);
  };
  const leaf2 = (y, h, hY) => {
    const lw = (W - 6) / 2;
    addDoorLeaf(group, 2, y, 0, lw, h, T, D, 1, lw - 18, hY, -Math.PI / 2);
    addDoorLeaf(group, W - 2, y, -lw, lw, h, T, D, -1, -lw + 18, hY, Math.PI / 2);
  };
  const leafAuto = (y, h, hY) => { if (W <= 600) leaf1(y, h, hY); else leaf2(y, h, hY); };
  const drawOvenAt = (yO) => {
    makeBox(W - 2 * T - 2, 580, D - 60, applBodyMat, T + 1, yO + 10, 20, group);
    makeBox(W - 5, 595, 30, applGlassMat, 2.5, yO + 2.5, D - 15, group);
    makeBox(W - 5, 75, 4, applSteelMat, 2.5, yO + 2.5 + 520, D + 15, group);
    makeBox(Math.min(470, W - 130), 300, 3, applDarkMat, W / 2 - Math.min(470, W - 130) / 2, yO + 120, D + 15, group);
    const ob = cyl(6, Math.min(420, W - 180), applSteelMat);
    ob.rotation.z = Math.PI / 2; ob.position.set(W / 2, yO + 2.5 + 470, D + 45);
    group.add(ob);
  };

  if (type === 'tower') {
    const dZ = 360, ovenH = 600, mwH = 390;
    const yD = Legs_H + T, sh1 = yD + dZ, yO = sh1 + T, sh2 = yO + ovenH, yM = sh2 + T, sh3 = yM + mwH;
    const yTop = Legs_H + H;
    const fH = (yTop - 2 - (lift ? liftH + 3 : 0)) - (sh3 + 1.5);
    const ds = drawerSysOf(group.userData);

    [sh1, sh2, sh3].forEach(y => makeBox(W - 2 * T, T, D, bodyMat, T, y, 0, group));
    addDrawerUnit(group, W, D, T, yD + 1.5, 357, W - 4, ds);

    makeBox(W - 2 * T - 2, ovenH - 20, D - 60, applBodyMat, T + 1, yO + 10, 20, group);
    makeBox(595, 595, 30, applGlassMat, 2.5, yO + 2.5, D - 15, group);
    makeBox(595, 75, 4, applSteelMat, 2.5, yO + 2.5 + 520, D + 15, group);
    makeBox(470, 300, 3, applDarkMat, W / 2 - 235, yO + 120, D + 15, group);
    const ob = cyl(6, 420, applSteelMat);
    ob.rotation.z = Math.PI / 2; ob.position.set(W / 2, yO + 2.5 + 470, D + 45);
    group.add(ob);
    [-1, 1].forEach(sx => {
      const p = cyl(4, 28, applSteelMat);
      p.rotation.x = Math.PI / 2; p.position.set(W / 2 + sx * 190, yO + 2.5 + 470, D + 32);
      group.add(p);
    });

    makeBox(W - 2 * T - 2, mwH - 20, D - 160, applBodyMat, T + 1, yM + 10, 20, group);
    makeBox(595, mwH - 5, 30, applGlassMat, 2.5, yM + 2.5, D - 15, group);
    makeBox(400, 270, 3, applDarkMat, 20, yM + 60, D + 15, group);
    makeBox(130, 270, 4, applSteelMat, 2.5 + 595 - 150, yM + 60, D + 15, group);

    towerShelfLayout(group.userData).ys.forEach(y => makeBox(W - 2 * T, T, D - 20, bodyMat, T, y, 0, group));

    if (lift) {
      makeBox(W - 2 * T, T, D, bodyMat, T, yTop - 2 - liftH - 1.5 - T / 2, 0, group);
      const pF = new THREE.Group();
      pF.position.set(2, yTop - 2, Df);
      const dF = makeBox(W - 4, liftH, T, doorMat, 0, -liftH, 0, pF, true);
      if (liftOpen === 'handle') {
        makeHandle(pF, 'h', (W - 4) / 2, -liftH + 50, Math.min(200, W - 100));
      } else {
        const plunger = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 16, 16), rigMat(0xd5d8dc));
        plunger.rotation.x = Math.PI / 2;
        plunger.position.set(W / 2, yTop - T - 10, D - 8);
        plunger.userData.isLiftPart = true;
        group.add(plunger);
      }
      group.add(pF);
      pF.userData = { isOpen: false, targetAngle: 0, openAngle: -1.75, type: 'flap' };
      dF.userData = { parentPivot: pF };
      group.userData.interactiveObjects.push(dF);
      group.liftPivot = pF;
      buildLiftRig(group, pF, W, T, D, yTop, liftMech);
    }

    const yF = sh3 + 1.5;
    if (upper === 'double') {
      const leafW = (W - 6) / 2;
      addDoorLeaf(group, 2, yF, 0, leafW, fH, T, D, 1, leafW - 18, 100, -Math.PI / 2);
      addDoorLeaf(group, W - 2, yF, -leafW, leafW, fH, T, D, -1, -leafW + 18, 100, Math.PI / 2);
    } else if (upperHandle === 'left') {
      addDoorLeaf(group, W - 2, yF, -(W - 4), W - 4, fH, T, D, -1, -(W - 4) + 34, 100, Math.PI / 2);
    } else {
      addDoorLeaf(group, 2, yF, 0, W - 4, fH, T, D, 1, W - 38, 100, -Math.PI / 2);
    }

  } else if (type === 'tallFridge') {
    const nicheH = 1780, yN = Legs_H + T, sh = yN + nicheH, yTop = Legs_H + H;
    makeBox(W - 2 * T, T, D, bodyMat, T, sh, 0, group);
    makeBox(W - 2 * T - 4, nicheH - 10, D - 130, applBodyMat, T + 2, yN + 5, 40, group);
    makeBox(W - 2 * T - 4, nicheH - 10, 40, applSteelMat, T + 2, yN + 5, D - 90, group);
    const lowTop = sh + T / 2 - 1.5, upBot = sh + T / 2 + 1.5;
    leaf1(Legs_H + 2, lowTop - (Legs_H + 2), Math.min(1000, lowTop - Legs_H - 100));
    leaf1(upBot, yTop - 2 - upBot, 110);

  } else if (type === 'pantry') {
    const yS = Legs_H + 1100, yTop = Legs_H + H;
    for (let k = 1; k <= 5; k++) makeBox(W - 2 * T, T, D - 20, bodyMat, T, Legs_H + T + k * (H - 2 * T) / 6 - T / 2, 0, group);
    leafAuto(Legs_H + 2, yS - (Legs_H + 2), yS - (Legs_H + 2) - 110);
    leafAuto(yS + 3, yTop - 2 - (yS + 3), 110);

  } else if (type === 'tallUtility') {
    const yTop = Legs_H + H, yS = Legs_H + 1500;
    makeBox(W - 2 * T, T, D - 20, bodyMat, T, yS - T / 2, 0, group);
    [1, 2].forEach(k => makeBox(W - 2 * T, T, D - 20, bodyMat, T, yS + k * (yTop - T - yS) / 3, 0, group));
    leaf1(Legs_H + 2, 1498, 1000);
    leaf1(yS + 3, yTop - 2 - (yS + 3), 110);

  } else if (type === 'tallDrawers') {
    const n = 4, gap = 3, fh = (H - (n + 1) * gap) / n;
    const ds = drawerSysOf(group.userData);
    for (let i = 0; i < n; i++) addDrawerUnit(group, W, D, T, Legs_H + gap + i * (fh + gap), fh, W - 4, ds);

  } else if (type === 'towerOven') {
    const ds = drawerSysOf(group.userData);
    const yD = Legs_H + T, sh1 = yD + 720, yO = sh1 + T, sh2 = yO + 600, yTop = Legs_H + H;
    [sh1, sh2].forEach(y => makeBox(W - 2 * T, T, D, bodyMat, T, y, 0, group));
    addDrawerUnit(group, W, D, T, yD + 1.5, 357, W - 4, ds);
    addDrawerUnit(group, W, D, T, yD + 361.5, 357, W - 4, ds);
    drawOvenAt(yO);
    const yU = sh2 + T;
    [1, 2].forEach(k => makeBox(W - 2 * T, T, D - 20, bodyMat, T, yU + k * (yTop - T - yU) / 3, 0, group));
    leaf1(yU + 1.5, yTop - 2 - (yU + 1.5), 110);

  } else if (type === 'tallOpen') {
    const inner = H - 2 * T;
    for (let k = 1; k <= 6; k++) makeBox(W - 2 * T, T, D - 20, bodyMat, T, Legs_H + T + k * inner / 7 - T / 2, 0, group);

  } else if (gt === 'door1' || type === 'wall1' || type === 'sink1') {
    if (type !== 'sink1') makeBox(W - 2 * T, T, D - 20, bodyMat, T, midShelfY, 0, group);
    leaf1(Legs_H + 2, H - 4, hy);

  } else if (gt === 'door2' || type === 'wall2' || type === 'mezz') {
    if (type !== 'mezz') makeBox(W - 2 * T, T, D - 20, bodyMat, T, midShelfY, 0, group);
    const leafW = (W - 6) / 2;
    addDoorLeaf(group, 2, Legs_H + 2, 0, leafW, H - 4, T, D, 1, leafW - 18, hy, -Math.PI / 2);
    addDoorLeaf(group, W - 2, Legs_H + 2, -leafW, leafW, H - 4, T, D, -1, -leafW + 18, hy, Math.PI / 2);

  } else if (type === 'wallLift' || type === 'wallFold' || type === 'wallParallel') {
    const motion = liftMotion(group.userData);
    makeBox(W - 2 * T, T, D - 20, bodyMat, T, midShelfY, 0, group);
    const fH = H - 4;
    if (motion === 'fold') {
      const hf = (fH - 3) / 2;
      const p1 = new THREE.Group(); p1.position.set(2, Legs_H + H - 2, Df);
      const p2 = new THREE.Group(); p2.position.set(0, -hf - 3, 0);
      const f1 = makeBox(W - 4, hf, T, doorMat, 0, -hf, 0, p1, true);
      const f2 = makeBox(W - 4, hf, T, doorMat, 0, -hf, 0, p2, true);
      makeHandle(p2, 'h', (W - 4) / 2, -hf + 50, Math.min(200, W - 100));
      p1.add(p2); group.add(p1);
      p2.userData = { isOpen: false, targetAngle: 0, openAngle: 3.0, type: 'flap' };
      p1.userData = { isOpen: false, targetAngle: 0, openAngle: -1.8, type: 'flap', linked: [p2.userData] };
      p2.userData.master = p1.userData;
      f1.userData = { parentPivot: p1 }; f2.userData = { parentPivot: p2 };
      group.userData.interactiveObjects.push(f1, f2);
    } else if (motion === 'parallel') {
      const pf = new THREE.Group(); pf.position.set(0, Legs_H, Df);
      const ff = makeBox(W - 4, fH, T, doorMat, 2, 2, 0, pf, true);
      makeHandle(pf, 'h', W / 2, 50, Math.min(200, W - 100));
      group.add(pf);
      pf.userData = { isOpen: false, type: 'slide', baseY: Legs_H, baseZ: Df, targetY: 0, targetZ: 0, openY: fH * 0.85, openZ: 0 };
      ff.userData = { parentPivot: pf };
      group.userData.interactiveObjects.push(ff);
    } else {
      const pF = new THREE.Group();
      pF.position.set(2, Legs_H + H - 2, Df);
      const dF = makeBox(W - 4, fH, T, doorMat, 0, -fH, 0, pF, true);
      makeHandle(pF, 'h', (W - 4) / 2, -fH + 50, Math.min(200, W - 100));
      group.add(pF);
      pF.userData = { isOpen: false, targetAngle: 0, openAngle: (motion === 'upover') ? -3.3 : -1.75, type: 'flap' };
      dF.userData = { parentPivot: pF };
      group.userData.interactiveObjects.push(dF);
      if (motion === 'flap') {
        group.liftPivot = pF;
        buildLiftRig(group, pF, W, T, D, Legs_H + H, liftMech);
      }
    }

  } else if (type === 'corner') {
    makeBox(W - 2 * T, T, D - 20, bodyMat, T, midShelfY, 0, group);
    const doorW = Math.min(600, Math.max(350, W - 650)), blindW = W - doorW - 6;
    const flip = (upperHandle === 'left');
    if (side === 'left') {
      makeBox(blindW, H - 4, T, doorMat, 2, Legs_H + 2, Df, group);
      if (!flip) addDoorLeaf(group, W - 2, Legs_H + 2, -doorW, doorW, H - 4, T, D, -1, -doorW + 18, H - 110, Math.PI / 2);
      else addDoorLeaf(group, W - 2 - doorW, Legs_H + 2, 0, doorW, H - 4, T, D, 1, doorW - 18, H - 110, -Math.PI / 2);
    } else {
      makeBox(blindW, H - 4, T, doorMat, doorW + 4, Legs_H + 2, Df, group);
      if (!flip) addDoorLeaf(group, 2, Legs_H + 2, 0, doorW, H - 4, T, D, 1, doorW - 18, H - 110, -Math.PI / 2);
      else addDoorLeaf(group, 2 + doorW, Legs_H + 2, -doorW, doorW, H - 4, T, D, -1, -doorW + 18, H - 110, Math.PI / 2);
    }

  } else if (type === 'wallPull') {
    const fHt = H - 4, bd = D - 60, bw = W - 2 * T - 40;
    const pg = new THREE.Group(); pg.position.set(0, Legs_H, Df);
    const fc = makeBox(W - 4, fHt, T, doorMat, 2, 2, 0, pg, true);
    makeHandle(pg, 'h', W / 2, 50, Math.min(200, W - 100));
    makeBox(8, fHt - 40, bd, railMat, T + 20, 20, -bd, pg);
    makeBox(8, fHt - 40, bd, railMat, W - T - 28, 20, -bd, pg);
    [0.18, 0.5, 0.82].forEach(k => makeBox(bw, 8, bd, bodyMat, T + 20, 20 + k * (fHt - 60), -bd, pg));
    group.add(pg);
    pg.userData = { isOpen: false, type: 'slide', baseY: Legs_H, baseZ: Df, targetY: 0, targetZ: 0, openY: -Math.min(300, H * 0.4), openZ: Math.min(380, D) };
    fc.userData = { parentPivot: pg };
    group.userData.interactiveObjects.push(fc);

  } else if (type === 'wallDry') {
    makeBox(W - 2 * T, T, 80, bodyMat, T, Legs_H, 0, group);
    makeBox(W - 2 * T, T, 80, bodyMat, T, Legs_H, D - 80, group);
    makeBox(W - 2 * T - 4, 8, D - 60, applSteelMat, T + 2, Legs_H + T, 30, group);
    const iw = W - 2 * T - 40, n = Math.max(4, Math.floor(iw / 60)), stp = (iw - 4) / (n - 1);
    [0.3, 0.62].forEach(k => {
      const y = Legs_H + T + 20 + k * (H - 2 * T - 20);
      for (let i = 0; i < n; i++) makeBox(4, 4, D - 70, applSteelMat, T + 20 + i * stp, y, 35, group);
      makeBox(iw, 4, 4, applSteelMat, T + 20, y, 35, group);
      makeBox(iw, 4, 4, applSteelMat, T + 20, y, D - 40, group);
      for (let i = 0; i < n; i++) makeBox(3, 60, 3, applSteelMat, T + 20 + i * stp, y + 4, D - 40, group);
    });
    if (W <= 600) {
      addDoorLeaf(group, 2, Legs_H + 2, 0, W - 4, H - 4, T, D, 1, W - 38, hy, -Math.PI / 2);
    } else {
      const leafW = (W - 6) / 2;
      addDoorLeaf(group, 2, Legs_H + 2, 0, leafW, H - 4, T, D, 1, leafW - 18, hy, -Math.PI / 2);
      addDoorLeaf(group, W - 2, Legs_H + 2, -leafW, leafW, H - 4, T, D, -1, -leafW + 18, hy, Math.PI / 2);
    }

  } else if (type === 'wallGlass') {
    makeBox(W - 2 * T, T, D - 20, bodyMat, T, midShelfY, 0, group);
    if (W <= 600) {
      addGlassLeaf(group, 2, Legs_H + 2, 0, W - 4, H - 4, T, D, 1, W - 38, hy, -Math.PI / 2);
    } else {
      const leafW = (W - 6) / 2;
      addGlassLeaf(group, 2, Legs_H + 2, 0, leafW, H - 4, T, D, 1, leafW - 18, hy, -Math.PI / 2);
      addGlassLeaf(group, W - 2, Legs_H + 2, -leafW, leafW, H - 4, T, D, -1, -leafW + 18, hy, Math.PI / 2);
    }

  } else if (type === 'wallOpen') {
    const inner = H - 2 * T;
    [1, 2].forEach(k => makeBox(W - 2 * T, T, D - 20, bodyMat, T, Legs_H + T + k * inner / 3 - T / 2, 0, group));

  } else if (type === 'bottle' || type === 'cargo') {
    const ds = drawerSysOf(group.userData);
    const fhB = H - 6;
    addDrawerUnit(group, W, D, T, Legs_H + 3, fhB, W - 4, ds);
    const dg = group.children[group.children.length - 1];
    const bw = W - 2 * T - 40;
    (type === 'cargo' ? [0.12, 0.3, 0.48, 0.66, 0.84] : [0.25, 0.5, 0.75]).forEach(k => makeBox(bw, 6, D - 50, railMat, T + 20, 12 + k * fhB, -(D - 50), dg));
    [0, 1].forEach(i => makeBox(6, fhB - 60, 6, railMat, T + 20 + i * (bw - 6), 40, -30, dg));

  } else if (gt === 'drawers2' || gt === 'drawers3' || gt === 'drawers3s') {
    const lay = drawerLayout({ type, W, H, handle });
    const ds = drawerSysOf(group.userData);
    lay.forEach((l, i) => {
      const dg = addDrawerUnit(group, W, D, T, Legs_H + l.y, l.h, W - 4, ds);
      if (inner && lay.length === 2 && i === 1) addInnerDrawer(group, dg, W, D, T, l.h);
    });
    group.userData.golaExplicit = golaOnFor({ handle });

  } else if (type === 'sink') {
    const leafW = (W - 6) / 2;
    addDoorLeaf(group, 2, Legs_H + 2, 0, leafW, H - 4, T, D, 1, leafW - 18, hy, -Math.PI / 2);
    addDoorLeaf(group, W - 2, Legs_H + 2, -leafW, leafW, H - 4, T, D, -1, -leafW + 18, hy, Math.PI / 2);

  } else if (type === 'drawerDoor1' || type === 'drawerDoor2') {
    const dfH = 180, yDr = Legs_H + H - 3 - dfH, doorH = yDr - 3 - (Legs_H + 2);
    const ds = drawerSysOf(group.userData);
    makeBox(W - 2 * T, T, D - 20, bodyMat, T, Legs_H + T + doorH / 2, 0, group);
    addDrawerUnit(group, W, D, T, yDr, dfH, W - 4, ds);
    if (type === 'drawerDoor1') leaf1(Legs_H + 2, doorH, doorH - 110); else leaf2(Legs_H + 2, doorH, doorH - 110);

  } else if (type === 'oven') {
    const shTop = Legs_H + H - 600;
    const ds = drawerSysOf(group.userData);
    makeBox(W - 2 * T, T, D, bodyMat, T, shTop - T, 0, group);
    addDrawerUnit(group, W, D, T, Legs_H + 2, 155, W - 3, ds);
    drawOvenAt(shTop);

  } else if (type === 'open') {
    const inner2 = H - 2 * T;
    [1, 2].forEach(k => makeBox(W - 2 * T, T, D - 20, bodyMat, T, Legs_H + T + k * inner2 / 3 - T / 2, 0, group));

  } else if (type === 'dishwasher') {
    const iw = W - 2 * T - 4, x0 = T + 2, yb = Legs_H + T + 4, yt = Legs_H + H - T - 6, ih = yt - yb, dpt = D - 40, z0 = 30;
    makeBox(iw, 3, dpt, applSteelMat, x0, yb, z0, group);
    makeBox(iw, 3, dpt, applSteelMat, x0, yt - 3, z0, group);
    makeBox(3, ih, dpt, applSteelMat, x0, yb, z0, group);
    makeBox(3, ih, dpt, applSteelMat, x0 + iw - 3, yb, z0, group);
    makeBox(iw, ih, 3, applSteelMat, x0, yb, z0, group);
    const rack = (y, deep) => {
      const nz = Math.floor((deep - 40) / 40), nxr = Math.floor((iw - 40) / 40);
      for (let k = 0; k <= nz; k++) makeBox(iw - 30, 2, 2, railMat, x0 + 15, y, z0 + 20 + k * ((deep - 40) / nz), group);
      for (let k = 0; k <= nxr; k++) makeBox(2, 2, deep - 40, railMat, x0 + 15 + k * ((iw - 34) / nxr), y + 2, z0 + 20, group);
      makeBox(iw - 30, 25, 2, railMat, x0 + 15, y, z0 + 20, group);
      makeBox(iw - 30, 25, 2, railMat, x0 + 15, y, z0 + deep - 20, group);
    };
    rack(yb + 90, dpt - 40);
    rack(yb + Math.round(ih * 0.55), dpt - 60);
    [yb + 55, yb + Math.round(ih * 0.5)].forEach(y => { const arm = cyl(Math.min(120, iw / 2 - 30), 5, applDarkMat); arm.position.set(x0 + iw / 2, y, z0 + dpt / 2); group.add(arm); });
    const pv = new THREE.Group();
    pv.position.set(2, Legs_H + 2, Df);
    const fc = makeBox(W - 4, H - 4, T, doorMat, 0, 0, 0, pv, true);
    const liner = makeBox(W - 44, H - 84, 8, applSteelMat, 20, 40, -8, pv);
    makeHandle(pv, 'h', (W - 4) / 2, (dwHandle === 'top') ? H - 64 : (H - 4) / 2, Math.min(300, W - 150));
    group.add(pv);
    pv.userData = { isOpen: false, targetAngle: 0, openAngle: 1.5, type: 'flap' };
    [fc, liner].forEach(m => { m.userData = { parentPivot: pv }; group.userData.interactiveObjects.push(m); });

  } else if (type === 'wallCorner') {
    makeBox(W - 2 * T, T, D - 20, bodyMat, T, midShelfY, 0, group);
    const blindW = 364, doorW = W - blindW - 6, flip = (upperHandle === 'left');
    if (side === 'left') {
      makeBox(blindW, H - 4, T, doorMat, 2, Legs_H + 2, Df, group);
      if (!flip) addDoorLeaf(group, W - 2, Legs_H + 2, -doorW, doorW, H - 4, T, D, -1, -doorW + 18, hy, Math.PI / 2);
      else addDoorLeaf(group, W - 2 - doorW, Legs_H + 2, 0, doorW, H - 4, T, D, 1, doorW - 18, hy, -Math.PI / 2);
    } else {
      makeBox(blindW, H - 4, T, doorMat, doorW + 4, Legs_H + 2, Df, group);
      if (!flip) addDoorLeaf(group, 2, Legs_H + 2, 0, doorW, H - 4, T, D, 1, doorW - 18, hy, -Math.PI / 2);
      else addDoorLeaf(group, 2 + doorW, Legs_H + 2, -doorW, doorW, H - 4, T, D, -1, -doorW + 18, hy, Math.PI / 2);
    }

  } else if (type === 'wallCorner2') {
    makeBox(W - 2 * T, T, D - 20, bodyMat, T, midShelfY, 0, group);
    const blindW = 364, region = W - 370, dW = (region - 2) / 2;
    const x0 = (side === 'left') ? 368 : 2;
    if (side === 'left') makeBox(blindW, H - 4, T, doorMat, 2, Legs_H + 2, Df, group);
    else makeBox(blindW, H - 4, T, doorMat, region + 4, Legs_H + 2, Df, group);
    addDoorLeaf(group, x0, Legs_H + 2, 0, dW, H - 4, T, D, 1, dW - 18, hy, -Math.PI / 2);
    addDoorLeaf(group, x0 + region, Legs_H + 2, -dW, dW, H - 4, T, D, -1, -dW + 18, hy, Math.PI / 2);

  } else if (type === 'wallHood') {
    const bodyH = 170, bw = W - 2 * T - 4;
    makeBox(bw, bodyH, D - 60, applBodyMat, (W - bw) / 2, Legs_H + T, 30, group);
    const duct = cyl(60, H - bodyH - 2 * T, applSteelMat);
    duct.position.set(W / 2, Legs_H + T + bodyH + (H - bodyH - 2 * T) / 2, 95);
    group.add(duct);
    if (hood === 'telescopic') {
      const hg = new THREE.Group();
      hg.position.set(0, Legs_H, Df);
      const fas = makeBox(W - 4, 58, T, applSteelMat, 2, 2, 0, hg);
      const tray = makeBox(bw - 20, 6, 250, applDarkMat, (W - bw) / 2 + 10, 8, -250, hg);
      group.add(hg);
      hg.userData = { isOpen: false, targetZ: 0, type: 'drawer', openZ: 140, baseZ: Df };
      [fas, tray].forEach(m => { m.userData = { parentPivot: hg }; group.userData.interactiveObjects.push(m); });
      leafAuto(Legs_H + 62, H - 4 - 60, hy);
    } else {
      makeBox(W - 2 * T - 40, 4, D - 140, applDarkMat, T + 20, Legs_H - 4, 70, group);
      for (let k = 0; k < 6; k++) makeBox(W - 2 * T - 60, 2, 3, applSteelMat, T + 30, Legs_H - 6, 90 + k * ((D - 200) / 5), group);
      leafAuto(Legs_H + 2, H - 4, hy);
    }

  } else if (type === 'wallBoiler') {
    const nF = boilerN(group.userData), fH = H - 4;
    const hyB = (grille === 'bottom') ? 170 : 110;
    const modeFor = (k) => (nF === 1 || grilleOn === 'both' || grilleOn === k) ? grille : 'none';
    if (nF === 1) {
      if (!flipH) addGrilleLeaf(group, 2, Legs_H + 2, 0, W - 4, fH, T, D, 1, W - 38, hyB, -Math.PI / 2, modeFor('left'));
      else addGrilleLeaf(group, W - 2, Legs_H + 2, -(W - 4), W - 4, fH, T, D, -1, -(W - 4) + 34, hyB, Math.PI / 2, modeFor('left'));
    } else {
      const lw = (W - 6) / 2;
      addGrilleLeaf(group, 2, Legs_H + 2, 0, lw, fH, T, D, 1, lw - 18, hyB, -Math.PI / 2, modeFor('left'));
      addGrilleLeaf(group, W - 2, Legs_H + 2, -lw, lw, fH, T, D, -1, -lw + 18, hyB, Math.PI / 2, modeFor('right'));
    }
  }
}
