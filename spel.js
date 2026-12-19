// Tuta & Kör – spelskärmen i 3D (körs på datorn/TV:n)
// Varje spelare får en kamera bakom sin bil. Flera spelare = delad skärm.
// Telefonerna ansluter via PeerJS (WebRTC) och skickar styrning + tut.
import * as THREE from './lib/three.module.js';

const PREFIX = 'tuta-kor-v1-';
const MAX_SPELARE = 4;
const BANBREDD = 15;
const VARLD = { x: 125, z: 92 };          // halva världens storlek
const BIL_R = 2.1;
const ANTAL_VARV = 3;
const MEDALJ = ['', '🥇', '🥈', '🥉', '🏅'];

const DJUR = [
  { typ: 'nyckelpiga', namn: 'Nyckelpigan', farg: '#ef476f', tut: 520 },
  { typ: 'groda',      namn: 'Grodan',      farg: '#3ccf8e', tut: 330 },
  { typ: 'bi',         namn: 'Biet',        farg: '#ffc94a', tut: 660 },
  { typ: 'val',        namn: 'Valen',       farg: '#4cc9f0', tut: 250 },
];

// ---------- Hjälpfunktioner ----------
let fro = 11;
function slump() { fro = (fro * 16807) % 2147483647; return (fro - 1) / 2147483646; }
const klamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mjuk = (dt, hastighet) => 1 - Math.exp(-dt * hastighet);

// ---------- Renderare och scen ----------
const canvas = document.getElementById('spel');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.setScissorTest(true);

const scen = new THREE.Scene();
const HIMMEL = new THREE.Color('#a8dcff');
scen.background = HIMMEL;
scen.fog = new THREE.Fog(HIMMEL, 120, 290);

scen.add(new THREE.HemisphereLight('#ffffff', '#7fbf6a', 1.6));
const sol = new THREE.DirectionalLight('#fff6e0', 2.2);
sol.position.set(60, 110, 40);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
Object.assign(sol.shadow.camera, { left: -140, right: 140, top: 110, bottom: -110, near: 10, far: 300 });
sol.shadow.bias = -0.0005;
sol.shadow.normalBias = 0.05;
scen.add(sol);

// tecknad "toon"-look med tre nyanser
const tonKarta = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
tonKarta.minFilter = tonKarta.magFilter = THREE.NearestFilter; tonKarta.needsUpdate = true;
const materialCache = new Map();
function toon(farg) {
  if (!materialCache.has(farg)) materialCache.set(farg, new THREE.MeshToonMaterial({ color: farg, gradientMap: tonKarta }));
  return materialCache.get(farg);
}
function mesh(geo, farg, skugga = true) {
  const m = new THREE.Mesh(geo, typeof farg === 'string' ? toon(farg) : farg);
  m.castShadow = skugga; m.receiveShadow = skugga;
  return m;
}

// ---------- Banan ----------
const kontrollPunkter = [[-72, 4], [-66, -34], [-30, -50], [5, -34], [40, -56], [82, -40], [94, 4], [70, 44], [28, 36], [-8, 52], [-48, 48]];
const kurva = new THREE.CatmullRomCurve3(kontrollPunkter.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
const N = 700;
const banPunkter = kurva.getSpacedPoints(N).slice(0, N).map(p => ({ x: p.x, z: p.z }));
const banRiktning = banPunkter.map((p, i) => {
  const q = banPunkter[(i + 1) % N], o = banPunkter[(i - 1 + N) % N];
  const dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz);
  return { x: dx / l, z: dz / l };
});
const H = BANBREDD / 2;

function narmasteBanPunkt(x, z) {
  let bast = 0, bastD = Infinity;
  for (let i = 0; i < N; i += 2) {
    const d = (banPunkter[i].x - x) ** 2 + (banPunkter[i].z - z) ** 2;
    if (d < bastD) { bastD = d; bast = i; }
  }
  return { index: bast, avstand: Math.sqrt(bastD) };
}

// ett färgat band längs banan, mellan två avstånd från mittlinjen
function byggBand(inre, yttre, y, fargFn) {
  const pos = [], farg = [], c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const fargen = fargFn(i);
    if (!fargen) continue;
    c.set(fargen);
    const pts = [];
    for (const k of [i, (i + 1) % N]) {
      const p = banPunkter[k], r = banRiktning[k], nx = -r.z, nz = r.x;
      pts.push([p.x + nx * inre, p.z + nz * inre], [p.x + nx * yttre, p.z + nz * yttre]);
    }
    const [a, b, cc, d] = pts;
    for (const v of [a, cc, b, b, cc, d]) { pos.push(v[0], y, v[1]); farg.push(c.r, c.g, c.b); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(farg, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  scen.add(m);
}

const mark = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshLambertMaterial({ color: '#8fdc7c' }));
mark.rotation.x = -Math.PI / 2; mark.receiveShadow = true; scen.add(mark);

byggBand(-H, H, 0.03, () => '#ffe4b5');                                                   // vägen
byggBand(H, H + 1.6, 0.05, i => (Math.floor(i / 6) % 2 ? '#ff7aa2' : '#ffffff'));        // kantsten
byggBand(-H - 1.6, -H, 0.05, i => (Math.floor(i / 6) % 2 ? '#ff7aa2' : '#ffffff'));
byggBand(-0.3, 0.3, 0.06, i => (Math.floor(i / 8) % 2 ? null : '#ffffff'));               // mittlinje

// start/mål: rutig linje och en portal
{
  const p = banPunkter[0], r = banRiktning[0], nx = -r.z, nz = r.x, rutor = 8, s = BANBREDD / rutor;
  for (let rad = 0; rad < 2; rad++) for (let k = 0; k < rutor; k++) {
    const ruta = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshLambertMaterial({ color: (k + rad) % 2 ? '#3b2c4a' : '#ffffff' }));
    ruta.rotation.x = -Math.PI / 2;
    ruta.rotation.z = -Math.atan2(r.z, r.x);
    const off = -H + s / 2 + k * s, fram = (rad - 0.5) * s;
    ruta.position.set(p.x + nx * off + r.x * fram, 0.08, p.z + nz * off + r.z * fram);
    ruta.receiveShadow = true; scen.add(ruta);
  }
  const stolpe = new THREE.CylinderGeometry(0.5, 0.5, 9, 10);
  for (const sida of [-1, 1]) {
    const st = mesh(stolpe, '#ffffff'); st.position.set(p.x + nx * (H + 2.5) * sida, 4.5, p.z + nz * (H + 2.5) * sida); scen.add(st);
  }
  const skylt = mesh(new THREE.BoxGeometry(BANBREDD + 6, 2.4, 0.6), '#ef476f');
  skylt.position.set(p.x, 9, p.z);
  skylt.lookAt(p.x + r.x, 9, p.z + r.z); scen.add(skylt);
}

// ---------- Dekor: damm, träd, blommor, buskar, kullar, moln ----------
const hinder = [];
function fritt(x, z, marginal) {
  if (Math.abs(x) > VARLD.x - 6 || Math.abs(z) > VARLD.z - 6) return false;
  if (narmasteBanPunkt(x, z).avstand < H + marginal) return false;
  return !hinder.some(h => Math.hypot(h.x - x, h.z - z) < h.r + marginal);
}

const DAMM = { x: 10, z: 2, r: 13 };
let anka;
{
  const damm = new THREE.Mesh(new THREE.CircleGeometry(DAMM.r, 40), new THREE.MeshLambertMaterial({ color: '#6cc8f5' }));
  damm.rotation.x = -Math.PI / 2; damm.position.set(DAMM.x, 0.1, DAMM.z); damm.receiveShadow = true; scen.add(damm);
  const strand = new THREE.Mesh(new THREE.RingGeometry(DAMM.r, DAMM.r + 2, 40), new THREE.MeshLambertMaterial({ color: '#ffe4b5' }));
  strand.rotation.x = -Math.PI / 2; strand.position.set(DAMM.x, 0.09, DAMM.z); scen.add(strand);
  hinder.push({ x: DAMM.x, z: DAMM.z, r: DAMM.r + 1 });
  anka = new THREE.Group();
  const kropp = mesh(new THREE.SphereGeometry(1.2, 16, 12), '#ffd43b'); kropp.scale.set(1.3, 0.8, 1); anka.add(kropp);
  const huvud = mesh(new THREE.SphereGeometry(0.7, 16, 12), '#ffd43b'); huvud.position.set(1, 1, 0); anka.add(huvud);
  const nabb = mesh(new THREE.ConeGeometry(0.3, 0.7, 8), '#ff922b'); nabb.rotation.z = -Math.PI / 2; nabb.position.set(1.8, 0.9, 0); anka.add(nabb);
  scen.add(anka);
}

const tradGeo = { stam: new THREE.CylinderGeometry(0.6, 0.8, 3, 8), krona: new THREE.IcosahedronGeometry(2.6, 0), apple: new THREE.SphereGeometry(0.35, 8, 6) };
function plantaTrad(x, z, storlek = 1) {
  const t = new THREE.Group();
  const stam = mesh(tradGeo.stam, '#a9744f'); stam.position.y = 1.5; t.add(stam);
  const fargerna = ['#3fb950', '#51cf66', '#2f9e44'];
  for (const [dx, dy, dz, s] of [[0, 4.2, 0, 1], [0.9, 5.6, 0.3, 0.7], [-0.7, 5.3, -0.5, 0.65]]) {
    const k = mesh(tradGeo.krona, fargerna[Math.floor(slump() * 3)]);
    k.position.set(dx, dy, dz); k.scale.setScalar(s); k.rotation.set(slump() * 3, slump() * 3, 0); t.add(k);
  }
  if (slump() < 0.5) for (let i = 0; i < 3; i++) {
    const a = mesh(tradGeo.apple, '#ff6b6b', false);
    const v = slump() * 6.28; a.position.set(Math.cos(v) * 2.3, 3.8 + slump() * 1.5, Math.sin(v) * 2.3); t.add(a);
  }
  t.position.set(x, 0, z); t.scale.setScalar(storlek); t.rotation.y = slump() * 6.28;
  scen.add(t);
  hinder.push({ x, z, r: 2.4 * storlek });
}
for (let i = 0, n = 0; i < 2000 && n < 55; i++) {
  const x = (slump() * 2 - 1) * VARLD.x, z = (slump() * 2 - 1) * VARLD.z;
  if (fritt(x, z, 6)) { plantaTrad(x, z, 0.8 + slump() * 0.5); n++; }
}

// blommor (instansierade för att gå snabbt)
{
  const antal = 900, blommor = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.35, 0), new THREE.MeshLambertMaterial(), antal);
  const m = new THREE.Matrix4(), c = new THREE.Color(), fargerna = ['#ffffff', '#ffd6e8', '#ffe066', '#c8b6ff', '#ff8fab'];
  let n = 0;
  for (let i = 0; i < 6000 && n < antal; i++) {
    const x = (slump() * 2 - 1) * (VARLD.x + 40), z = (slump() * 2 - 1) * (VARLD.z + 40);
    if (narmasteBanPunkt(x, z).avstand < H + 2.5 || Math.hypot(x - DAMM.x, z - DAMM.z) < DAMM.r + 3) continue;
    m.makeTranslation(x, 0.25, z); blommor.setMatrixAt(n, m);
    blommor.setColorAt(n, c.set(fargerna[Math.floor(slump() * fargerna.length)])); n++;
  }
  blommor.count = n; scen.add(blommor);
}

// buskhäck runt kanten (bilarna studsar mot den)
{
  const lista = [];
  for (let x = -VARLD.x; x <= VARLD.x; x += 5) lista.push([x, -VARLD.z - 2], [x, VARLD.z + 2]);
  for (let z = -VARLD.z; z <= VARLD.z; z += 5) lista.push([-VARLD.x - 2, z], [VARLD.x + 2, z]);
  const buskar = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3.2, 1), toon('#40a85a'), lista.length);
  buskar.castShadow = true; buskar.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler();
  lista.forEach(([x, z], i) => {
    s.setScalar(0.8 + slump() * 0.5); q.setFromEuler(e.set(0, slump() * 6, 0));
    m.compose(new THREE.Vector3(x, 1.2, z), q, s); buskar.setMatrixAt(i, m);
  });
  scen.add(buskar);
}

for (let i = 0; i < 18; i++) {
  const v = i / 18 * Math.PI * 2, r = 210 + slump() * 30;
  const kulle = mesh(new THREE.SphereGeometry(40 + slump() * 30, 20, 12), ['#7ccf6b', '#6fc067', '#86d977'][i % 3], false);
  kulle.position.set(Math.cos(v) * r, -18, Math.sin(v) * r * 0.85); kulle.scale.y = 0.6; scen.add(kulle);
}

const moln = [];
{
  const geo = new THREE.IcosahedronGeometry(1, 1), mat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35 });
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    for (const [dx, dy, s] of [[0, 0, 5], [5, -1, 4], [-5, -1, 3.6], [2, 2.5, 3.6]]) {
      const b = new THREE.Mesh(geo, mat); b.position.set(dx, dy, 0); b.scale.setScalar(s); g.add(b);
    }
    g.position.set((slump() * 2 - 1) * 200, 38 + slump() * 22, (slump() * 2 - 1) * 160);
    g.userData.v = 1.5 + slump() * 2;
    scen.add(g); moln.push(g);
  }
}

// ---------- Bilar ----------
const ogonGeo = new THREE.SphereGeometry(0.42, 16, 12), pupillGeo = new THREE.SphereGeometry(0.24, 12, 10);
const hjulGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.55, 16);
hjulGeo.rotateX(Math.PI / 2);

function byggBil(djur) {
  const bil = new THREE.Group();          // position + riktning
  const kaross = new THREE.Group();       // lutar och studsar
  bil.add(kaross);
  const f = djur.farg;

  const hjul = [];
  for (const [x, z] of [[1.3, 1.15], [1.3, -1.15], [-1.3, 1.15], [-1.3, -1.15]]) {
    const h = mesh(hjulGeo, '#3b2c4a'); h.position.set(x, 0.65, z); bil.add(h); hjul.push(h);
  }

  const kropp = mesh(new THREE.SphereGeometry(1.6, 24, 16), f);
  kropp.scale.set(1.45, 0.85, 1.05); kropp.position.y = 1.35; kaross.add(kropp);

  const lagg = (geo, farg, x, y, z, sx = 1, sy = sx, sz = sx) => {
    const m = mesh(geo, farg); m.position.set(x, y, z); m.scale.set(sx, sy, sz); kaross.add(m); return m;
  };
  const prick = new THREE.SphereGeometry(0.35, 12, 8);
  const rorligt = [];
  const antenn = sida => {
    const g = new THREE.Group();
    const s = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 6), '#3b2c4a'); s.position.y = 0.7; g.add(s);
    const k = mesh(new THREE.SphereGeometry(0.22, 10, 8), djur.typ === 'bi' ? '#3b2c4a' : '#ef476f'); k.position.y = 1.45; g.add(k);
    g.position.set(1.4, 2.25, 0.35 * sida); g.rotation.set(0.35 * sida, 0, -0.35);
    kaross.add(g); rorligt.push(g);
  };
  // höjden på kroppens ovansida vid (x, z) – så att prickar hamnar på ytan
  const yta = (x, z) => 1.35 + 1.36 * Math.sqrt(Math.max(0, 1 - (x / 2.32) ** 2 - (z / 1.68) ** 2));

  if (djur.typ === 'nyckelpiga') {
    lagg(new THREE.SphereGeometry(0.95, 16, 12), '#3b2c4a', 1.9, 1.35, 0);
    for (const [x, z] of [[0.4, 0.8], [0.4, -0.8], [-0.7, 0.9], [-0.7, -0.9], [-1.5, 0.45], [-1.5, -0.45]]) lagg(prick, '#3b2c4a', x, yta(x, z) - 0.08, z, 1, 0.45, 1);
    lagg(new THREE.BoxGeometry(3.6, 0.1, 0.12), '#3b2c4a', -0.3, yta(0, 0) - 0.02, 0);
    antenn(1); antenn(-1);
  } else if (djur.typ === 'bi') {
    for (const x of [-1.1, 0, 1.1]) {
      const r = mesh(new THREE.TorusGeometry(1.3, 0.28, 8, 24), '#3b2c4a');
      r.rotation.y = Math.PI / 2; r.position.set(x, 1.35, 0);
      const k = Math.sqrt(1 - (x / 2.32) ** 2); r.scale.set(k * 1.05, k * 1.05, 1); kaross.add(r);
    }
    const vingMat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 });
    for (const sida of [-1, 1]) {
      const v = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), vingMat);
      v.scale.set(1.2, 0.1, 0.7); v.position.set(-0.2, 2.6, 1.1 * sida);
      v.userData.sida = sida; kaross.add(v); rorligt.push(v);
    }
    lagg(new THREE.ConeGeometry(0.3, 0.8, 8), '#3b2c4a', -2.45, 1.3, 0).rotation.z = Math.PI / 2;
    antenn(1); antenn(-1);
  } else if (djur.typ === 'groda') {
    for (const [x, z] of [[0.2, 0.8], [-1.0, -0.6], [-0.5, 0.1]]) lagg(prick, '#25a56c', x, yta(x, z) - 0.08, z, 0.9, 0.4, 0.9);
  } else if (djur.typ === 'val') {
    const fena = lagg(new THREE.BoxGeometry(0.8, 0.25, 2.8), '#2a9dc9', -2.6, 1.9, 0);
    fena.rotation.z = 0.35;
    lagg(new THREE.SphereGeometry(1, 16, 12), '#ffffff', 0.5, 1.0, 0, 1.6, 0.5, 0.95);
    const pust = mesh(new THREE.CylinderGeometry(0.12, 0.3, 1.2, 8), '#bfeaff'); pust.position.set(0.2, 3.0, 0); kaross.add(pust); rorligt.push(pust);
    const droppe = mesh(new THREE.SphereGeometry(0.4, 10, 8), '#bfeaff'); droppe.position.set(0.2, 3.7, 0); kaross.add(droppe);
  }

  // stora ögon på toppen
  const stora = djur.typ === 'groda';
  const ogonX = stora ? 1.05 : 2.15, ogonY = stora ? 2.6 : 1.75, ogonZ = stora ? 0.75 : 0.5;
  for (const sida of [-1, 1]) {
    if (stora) lagg(new THREE.SphereGeometry(0.7, 16, 12), f, ogonX, ogonY - 0.2, ogonZ * sida);
    lagg(ogonGeo, '#ffffff', ogonX + (stora ? 0.2 : 0), ogonY, ogonZ * sida, stora ? 1.3 : 1);
    lagg(pupillGeo, '#2b1f38', ogonX + (stora ? 0.68 : 0.33), ogonY + 0.05, ogonZ * sida * 1.05);
  }
  if (djur.typ !== 'nyckelpiga') for (const sida of [-1, 1]) lagg(new THREE.SphereGeometry(0.22, 10, 8), '#ff8fab', 2.05, 1.25, 0.95 * sida, 1, 0.6, 1);
  const leende = mesh(new THREE.TorusGeometry(0.4, 0.07, 6, 16, Math.PI), djur.typ === 'nyckelpiga' ? '#ffffff' : '#3b2c4a');
  leende.rotation.set(Math.PI, Math.PI / 2, 0);
  leende.position.set(djur.typ === 'nyckelpiga' ? 2.78 : 2.28, 1.3, 0); kaross.add(leende);

  // "TUT!"-pratbubbla
  const c = document.createElement('canvas'); c.width = 256; c.height = 150;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.strokeStyle = f; g.lineWidth = 10;
  g.beginPath(); g.roundRect(10, 10, 236, 100, 50); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(110, 106); g.lineTo(128, 140); g.lineTo(146, 106); g.fill();
  g.fillStyle = f; g.font = 'bold 64px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('TUT!', 128, 62);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const bubbla = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  bubbla.position.y = 5.4; bubbla.visible = false; bubbla.renderOrder = 10;
  bil.add(bubbla);

  // pokal som svävar över bilen när man gått i mål
  const pc = document.createElement('canvas'); pc.width = pc.height = 128;
  const pg = pc.getContext('2d'); pg.font = '100px serif'; pg.textAlign = 'center'; pg.textBaseline = 'middle';
  pg.fillText('🏆', 64, 70);
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
  const pokal = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex, depthTest: false }));
  pokal.scale.set(2.6, 2.6, 1); pokal.position.y = 5; pokal.visible = false; pokal.renderOrder = 9;
  bil.add(pokal);

  scen.add(bil);
  return { bil, kaross, hjul, rorligt, bubbla, pokal };
}

// ---------- Ljud ----------
let ljud = null;
// Webbläsare spelar inget ljud förrän någon klickat på sidan (mobilens tut räknas inte).
// En tydlig knapp syns därför så länge ljudet är avstängt.
const ljudKnapp = document.getElementById('ljudKnapp');
function visaLjudLage() { ljudKnapp.classList.toggle('syns', !ljud || ljud.state !== 'running'); }
function vaknaLjud() {
  if (!ljud) {
    try { ljud = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    ljud.onstatechange = visaLjudLage;
  }
  if (ljud.state !== 'running') ljud.resume().then(visaLjudLage, visaLjudLage);
  visaLjudLage();
}
for (const h of ['pointerdown', 'click', 'touchend', 'keydown']) addEventListener(h, vaknaLjud);
setInterval(visaLjudLage, 1000);   // t.ex. om datorn byter ljudutgång och ljudet pausas

function ton(frekvens, start, langd, typ = 'sine', volym = 0.25, slutFrekvens = null) {
  if (!ljud || ljud.state !== 'running') return;
  const t = ljud.currentTime + start;
  const o = ljud.createOscillator(), g = ljud.createGain();
  o.type = typ; o.frequency.setValueAtTime(frekvens, t);
  if (slutFrekvens) o.frequency.exponentialRampToValueAtTime(slutFrekvens, t + langd);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volym, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + langd);
  o.connect(g).connect(ljud.destination); o.start(t); o.stop(t + langd + 0.05);
}
const ljudEffekt = {
  tut: f => { ton(f, 0, 0.16, 'square', 0.12); ton(f * 1.26, 0, 0.16, 'triangle', 0.15); ton(f, 0.2, 0.22, 'square', 0.12); ton(f * 1.26, 0.2, 0.22, 'triangle', 0.15); },
  pling: () => { ton(880, 0, 0.15); ton(1175, 0.08, 0.15); ton(1568, 0.16, 0.3); },
  boing: () => ton(420, 0, 0.25, 'sine', 0.2, 140),
  hej: () => [523, 659, 784, 1047].forEach((f, i) => ton(f, i * 0.1, 0.25, 'triangle', 0.2)),
  varv: () => [784, 988, 1175, 1568, 1175, 1568].forEach((f, i) => ton(f, i * 0.09, 0.2, 'triangle', 0.18)),
  mal: () => [523, 659, 784, 1047, 0, 784, 1047, 1319, 1568].forEach((f, i) => f && ton(f, i * 0.12, i === 8 ? 0.8 : 0.22, 'triangle', 0.22)),
  pip: () => ton(440, 0, 0.25, 'square', 0.1),
  kor: () => { ton(880, 0, 0.6, 'square', 0.1); ton(1320, 0, 0.6, 'triangle', 0.12); },
};

// ---------- Spelare ----------
const spelare = new Map();   // klientId -> spelare

// loppets läge: 'vantar' (tuta för att starta), 'nedrakning', 'kor', 'slut' (resultat)
let lage = 'vantar', lageTid = 0, antalIMal = 0, slutOm = -1, senastPip = -1;

function stallPaStart(s) {
  const index = DJUR.indexOf(s.djur);
  const bi = (N - 10 - Math.floor(index / 2) * 12) % N, p = banPunkter[bi], r = banRiktning[bi];
  const sid = (index % 2 ? 1 : -1) * 3.2;
  s.x = p.x - r.z * sid; s.z = p.z + r.x * sid; s.vinkel = Math.atan2(r.z, r.x);
  s.fart = 0; s.banIndex = bi; s.framsteg = bi - N;     // negativt = före mållinjen
  s.varv = 0; s.klar = false; s.placering = 0; s.varvTid = 0; s.malTid = 0;
  s.kameraKlar = false;
}

function skickaAlla(data) { for (const s of spelare.values()) skicka(s, data); }
function sattLage(nytt) { lage = nytt; lageTid = 0; senastPip = -1; skickaAlla({ t: 'lage', lage }); }

function startaNedrakning() { sattLage('nedrakning'); }

function nyttLopp() {
  for (const s of spelare.values()) { stallPaStart(s); s.stjarnor = 0; }
  for (const st of stjarnor) placeraStjarna(st);
  antalIMal = 0; slutOm = -1;
  document.getElementById('resultat').classList.remove('syns');
  uppdateraHud();
  startaNedrakning();
}

function visaResultat() {
  sattLage('slut');
  const lista = [...spelare.values()].sort((a, b) =>
    (a.klar ? a.placering : 99) - (b.klar ? b.placering : 99) || (b.framsteg + b.varv * N) - (a.framsteg + a.varv * N));
  document.getElementById('resultatLista').innerHTML = lista.map((s, i) => `
    <li><span class="medalj">${MEDALJ[i + 1] || '🏅'}</span>
    <span class="prick" style="background:${s.djur.farg}"></span>
    <span class="namn">${s.djur.namn}</span><span class="poang">⭐ ${s.stjarnor}</span></li>`).join('');
  document.getElementById('resultat').classList.add('syns');
}

function laggTillSpelare(klientId, conn) {
  if (spelare.has(klientId)) {
    const s = spelare.get(klientId);
    s.conn = conn; s.borta = false; s.bortaTid = 0;
    uppdateraHud();
    return s;
  }
  if (spelare.size >= MAX_SPELARE) return null;
  const upptagna = new Set([...spelare.values()].map(s => s.djur.typ));
  const djur = DJUR.find(d => !upptagna.has(d.typ));
  const s = {
    id: klientId, conn, djur, modell: byggBil(djur),
    styr: 0, malStyr: 0, stjarnor: 0,
    tutTid: 0, stuns: 0, borta: false, bortaTid: 0, tid: Math.random() * 10,
    kamera: new THREE.PerspectiveCamera(68, 1, 0.5, 600),
  };
  stallPaStart(s);
  spelare.set(klientId, s);
  ljudEffekt.hej();
  for (let i = 0; i < 30; i++) partikel(s.x, 2, s.z, djur.farg);
  uppdateraHud();
  return s;
}

function taBortSpelare(s) {
  scen.remove(s.modell.bil);
  spelare.delete(s.id);
  uppdateraHud();
}

function skicka(s, data) { try { if (s.conn && s.conn.open) s.conn.send(data); } catch (e) {} }
function tuta(s) {
  s.tutTid = 0.9; ljudEffekt.tut(s.djur.tut);
  if (lage === 'vantar') startaNedrakning();
  else if (lage === 'slut' && lageTid > 2) nyttLopp();
}

// ---------- Stjärnor ----------
const stjarnGeo = (() => {
  const form = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.75 : 1.6;
    i ? form.lineTo(Math.cos(a) * r, Math.sin(a) * r) : form.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(form, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2 });
  g.center(); return g;
})();
const stjarnMat = new THREE.MeshToonMaterial({ color: '#ffd43b', emissive: '#ffb703', emissiveIntensity: 0.35, gradientMap: tonKarta });
const stjarnOga = new THREE.SphereGeometry(0.14, 8, 6);

const stjarnor = [];
function placeraStjarna(st) {
  for (let forsok = 0; forsok < 40; forsok++) {
    const i = Math.floor(Math.random() * N), p = banPunkter[i], r = banRiktning[i];
    const sid = (Math.random() - 0.5) * (BANBREDD - 4);
    const x = p.x - r.z * sid, z = p.z + r.x * sid;
    const forNara = [...spelare.values()].some(s => Math.hypot(s.x - x, s.z - z) < 25) ||
                    stjarnor.some(o => o !== st && Math.hypot(o.x - x, o.z - z) < 15);
    if (!forNara || forsok === 39) { st.x = x; st.z = z; break; }
  }
  st.ny = 0; st.grupp.position.set(st.x, 2.2, st.z);
}
for (let i = 0; i < 14; i++) {
  const grupp = new THREE.Group();
  const m = new THREE.Mesh(stjarnGeo, stjarnMat); m.castShadow = true; grupp.add(m);
  for (const sida of [-1, 1]) for (const fram of [-1, 1]) {
    const o = new THREE.Mesh(stjarnOga, toon('#3b2c4a'));
    o.position.set(0.35 * sida, 0.15, 0.5 * fram); grupp.add(o);
  }
  scen.add(grupp);
  const st = { grupp, x: 0, z: 0, ny: 0, fas: Math.random() * 6 };
  stjarnor.push(st); placeraStjarna(st);
}

// ---------- Partiklar (små stjärnor) ----------
const partikelTextur = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 13 : 30; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  g.fill(); return new THREE.CanvasTexture(c);
})();
const partiklar = [];
for (let i = 0; i < 160; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: partikelTextur, transparent: true, depthWrite: false }));
  sp.visible = false; sp.scale.setScalar(0.6); scen.add(sp);
  partiklar.push({ sp, liv: 0, vx: 0, vy: 0, vz: 0 });
}
let nastaPartikel = 0;
function partikel(x, y, z, farg) {
  const p = partiklar[nastaPartikel++ % partiklar.length];
  const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9;
  p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = 6 + Math.random() * 8;
  p.liv = 1; p.sp.position.set(x, y, z); p.sp.material.color.set(farg); p.sp.visible = true;
}

// ---------- Uppdatering ----------
const MAXFART = 21;
function uppdatera(dt, tid) {
  lageTid += dt;
  if (lage === 'nedrakning') {
    const sek = Math.floor(lageTid);
    if (sek !== senastPip && sek < 3) { senastPip = sek; ljudEffekt.pip(); }
    if (lageTid >= 3) { sattLage('kor'); ljudEffekt.kor(); }
  }
  const aktiva = [...spelare.values()].filter(s => !s.borta);
  if (lage === 'kor' && slutOm < 0 && aktiva.length && aktiva.every(s => s.klar)) slutOm = 3;
  if (slutOm >= 0) { slutOm -= dt; if (slutOm < 0) visaResultat(); }
  if (!spelare.size && lage !== 'vantar') { sattLage('vantar'); document.getElementById('resultat').classList.remove('syns'); }

  for (const s of [...spelare.values()]) {
    s.tid += dt;
    if (s.borta) {
      s.bortaTid += dt;
      if (s.bortaTid > 45) { taBortSpelare(s); continue; }
    } else {
      s.styr += (s.malStyr - s.styr) * mjuk(dt, 8);
    }
    const { index, avstand } = narmasteBanPunkt(s.x, s.z);
    const paVag = avstand < H + 1;
    const malFart = (s.borta || lage !== 'kor') ? 0 : (paVag ? MAXFART : 13);
    s.fart += (malFart - s.fart) * mjuk(dt, s.borta ? 3 : 1.5);
    s.vinkel += s.styr * 1.9 * dt * Math.min(1, s.fart / 8);
    s.x += Math.cos(s.vinkel) * s.fart * dt;
    s.z += Math.sin(s.vinkel) * s.fart * dt;
    s.tutTid = Math.max(0, s.tutTid - dt);
    s.varvTid = Math.max(0, s.varvTid - dt);
    if (s.klar) s.malTid += dt;
    s.stuns = Math.max(0, s.stuns - dt * 2.5);

    // varv: räkna hur långt längs banan man kommit
    let steg = index - s.banIndex;
    if (steg > N / 2) steg -= N;
    if (steg < -N / 2) steg += N;
    if (steg > -60 && steg < 140) s.framsteg += steg;     // stora hopp = genväg över gräset, räknas inte
    s.banIndex = index;
    if (lage === 'kor' && s.framsteg >= N) {
      s.framsteg -= N; s.varv++;
      if (!s.klar && s.varv >= ANTAL_VARV) {
        s.klar = true; s.placering = ++antalIMal; s.malTid = 0;
        ljudEffekt.mal();
        for (let i = 0; i < 90; i++) partikel(s.x, 3, s.z, ['#ef476f', '#ffd43b', '#4cc9f0', '#3ccf8e', '#ffffff'][i % 5]);
        skicka(s, { t: 'mal', placering: s.placering });
      } else if (!s.klar) {
        s.varvTid = 2;
        ljudEffekt.varv();
        for (let i = 0; i < 40; i++) partikel(s.x, 3, s.z, ['#ef476f', '#ffd43b', '#4cc9f0', '#3ccf8e'][i % 4]);
      }
      skicka(s, { t: 'varv', n: s.varv });
      uppdateraHud();
    }

    // studs mot häcken, träden och dammen
    let studs = false;
    if (Math.abs(s.x) > VARLD.x - BIL_R) { s.x = Math.sign(s.x) * (VARLD.x - BIL_R); s.vinkel = Math.PI - s.vinkel; studs = true; }
    if (Math.abs(s.z) > VARLD.z - BIL_R) { s.z = Math.sign(s.z) * (VARLD.z - BIL_R); s.vinkel = -s.vinkel; studs = true; }
    for (const h of hinder) {
      const dx = s.x - h.x, dz = s.z - h.z, d = Math.hypot(dx, dz), min = h.r + BIL_R;
      if (d < min) {
        const nx = dx / d, nz = dz / d;
        s.x = h.x + nx * min; s.z = h.z + nz * min;
        const vx = Math.cos(s.vinkel), vz = Math.sin(s.vinkel), p = vx * nx + vz * nz;
        if (p < 0) { s.vinkel = Math.atan2(vz - 2 * p * nz, vx - 2 * p * nx); studs = true; }
      }
    }
    if (studs) { if (s.stuns < 0.3) ljudEffekt.boing(); s.stuns = 1; s.fart *= 0.6; }

    if (!s.borta) for (const st of stjarnor) {
      if (st.ny < 1) continue;
      if (Math.hypot(st.x - s.x, st.z - s.z) < 3.6) {
        s.stjarnor++;
        for (let k = 0; k < 20; k++) partikel(st.x, 2.2, st.z, k % 2 ? '#ffd43b' : s.djur.farg);
        ljudEffekt.pling();
        skicka(s, { t: 'stjarnor', n: s.stjarnor });
        placeraStjarna(st);
        uppdateraHud();
      }
    }
  }

  // bilar knuffar mjukt på varandra
  const lista = [...spelare.values()];
  for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
    const a = lista[i], b = lista[j];
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
    if (d < BIL_R * 2) {
      const tryck = (BIL_R * 2 - d) / 2, nx = dx / d, nz = dz / d;
      a.x -= nx * tryck; a.z -= nz * tryck; b.x += nx * tryck; b.z += nz * tryck;
      if (a.stuns < 0.3 && b.stuns < 0.3) { a.stuns = b.stuns = 1; ljudEffekt.boing(); }
    }
  }

  // modellerna följer spelarna
  for (const s of spelare.values()) {
    const m = s.modell, k = s.fart / MAXFART;
    m.bil.position.set(s.x, 0, s.z);
    m.bil.rotation.y = -s.vinkel;
    const studs = Math.sin(s.stuns * 14) * s.stuns * 0.2;
    m.kaross.position.y = Math.abs(Math.sin(s.tid * 9)) * 0.08 * k + Math.max(0, studs) * 1.5;
    m.kaross.scale.set(1 + studs, 1 - studs, 1 + studs);
    m.kaross.rotation.x = -s.styr * 0.18 * k;                 // lutar utåt i kurvan
    m.kaross.rotation.z = Math.sin(s.tid * 9) * 0.02 * k;
    for (const h of m.hjul) h.rotation.z -= s.fart * dt / 0.65;
    m.hjul[0].rotation.y = m.hjul[1].rotation.y = -s.styr * 0.45;
    for (const a of m.rorligt) {
      if (a.userData.sida) a.rotation.x = (-0.5 + Math.sin(s.tid * 40) * 0.35) * a.userData.sida;   // biets vingar
      else a.rotation.y = Math.sin(s.tid * 7 + a.position.z) * 0.25;
    }
    m.bubbla.visible = s.tutTid > 0;
    m.pokal.visible = s.klar && !m.bubbla.visible;
    if (m.pokal.visible) m.pokal.position.y = 5 + Math.sin(s.tid * 3) * 0.3;
    if (s.tutTid > 0) {
      const t = 0.9 - s.tutTid, pop = Math.min(1, t * 8) * (1 + Math.sin(t * 25) * 0.06);
      m.bubbla.scale.set(4.2 * pop, 2.46 * pop, 1);
    }
  }

  for (const st of stjarnor) {
    st.fas += dt; st.ny = Math.min(1, st.ny + dt * 1.5);
    st.grupp.rotation.y = st.fas * 2;
    st.grupp.position.y = 2.2 + Math.sin(st.fas * 3) * 0.4;
    st.grupp.scale.setScalar(Math.max(0.01, st.ny));
  }
  for (const p of partiklar) {
    if (p.liv <= 0) continue;
    p.liv -= dt * 0.8; p.vy -= 20 * dt;
    p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
    p.sp.material.opacity = Math.max(0, p.liv);
    if (p.liv <= 0 || p.sp.position.y < 0) { p.sp.visible = false; p.liv = 0; }
  }
  for (const g of moln) { g.position.x += g.userData.v * dt; if (g.position.x > 220) g.position.x = -220; }
  const v = tid / 4;
  anka.position.set(DAMM.x + Math.cos(v) * 7, 0.6, DAMM.z + Math.sin(v) * 7);
  anka.rotation.y = -v - Math.PI;
}

// ---------- Kameror och delad skärm ----------
const oversikt = new THREE.PerspectiveCamera(50, 1, 1, 800);
const tmp = new THREE.Vector3();

function foljKamera(s, dt) {
  const fx = Math.cos(s.vinkel), fz = Math.sin(s.vinkel);
  tmp.set(s.x - fx * 10, 4.6, s.z - fz * 10);
  if (!s.kameraKlar) { s.kamera.position.copy(tmp); s.kameraKlar = true; }
  else s.kamera.position.lerp(tmp, mjuk(dt, 5));
  s.kamera.lookAt(s.x + fx * 7, 1.6, s.z + fz * 7);
  s.kamera.fov = 66 + (s.fart / MAXFART) * 6;
}

// [x, y, bredd, höjd] i CSS-pixlar, y räknat nerifrån (som WebGL)
function vyer(antal, b, h) {
  if (antal <= 1) return [[0, 0, b, h]];
  if (antal === 2) return [[0, h / 2, b, h / 2], [0, 0, b, h / 2]];
  return [[0, h / 2, b / 2, h / 2], [b / 2, h / 2, b / 2, h / 2], [0, 0, b / 2, h / 2], [b / 2, 0, b / 2, h / 2]];
}

let hudNyckel = '';
function rita(dt, tid) {
  const b = innerWidth, h = innerHeight;
  const aktiva = [...spelare.values()].filter(s => !s.borta);
  const rutor = vyer(aktiva.length, b, h);
  renderer.shadowMap.needsUpdate = true;

  rutor.forEach(([x, y, w, hh], i) => {
    let kamera;
    const s = aktiva[i];
    if (s) { foljKamera(s, dt); kamera = s.kamera; }
    else {   // ingen spelare i rutan: kameran svävar runt banan
      const v = tid * 0.08;
      oversikt.position.set(Math.cos(v) * 150, 85, Math.sin(v) * 120);
      oversikt.lookAt(0, 0, 0);
      kamera = oversikt;
    }
    kamera.aspect = w / hh; kamera.updateProjectionMatrix();
    renderer.setViewport(x, y, w, hh); renderer.setScissor(x, y, w, hh);
    renderer.render(scen, kamera);
  });

  const nyckel = rutor.map(r => r.join(',')).join('|') + aktiva.map(s => s.id).join();
  if (nyckel !== hudNyckel) { hudNyckel = nyckel; placeraHud(aktiva, rutor); }
  visaMeddelanden();
}

// ---------- HUD och lobby ----------
const hud = document.getElementById('hud');
const lobby = document.getElementById('lobby');
function uppdateraHud() {
  hud.innerHTML = '';
  for (const s of spelare.values()) {
    if (s.borta) continue;
    const el = document.createElement('div');
    el.className = 'ruta'; el.dataset.id = s.id;
    el.innerHTML = `<div class="spelare"><span class="prick" style="background:${s.djur.farg}"></span>⭐ ${s.stjarnor}` +
      `<span class="varv">🏁 ${Math.min(s.varv, ANTAL_VARV)}/${ANTAL_VARV}</span></div><div class="meddelande"></div>`;
    hud.appendChild(el);
    s.hudMeddelande = el.querySelector('.meddelande'); s.hudText = null;
  }
  hudNyckel = '';
  const aktiva = [...spelare.values()].filter(s => !s.borta).length;
  lobby.classList.toggle('liten', aktiva > 0);
  lobby.classList.toggle('full', aktiva >= MAX_SPELARE);
}
function placeraHud(aktiva, rutor) {
  aktiva.forEach((s, i) => {
    const el = hud.querySelector(`[data-id="${CSS.escape(s.id)}"]`);
    if (!el || !rutor[i]) return;
    const [x, y, w, hh] = rutor[i];
    Object.assign(el.style, { left: x + 'px', top: (innerHeight - y - hh) + 'px', width: w + 'px', height: hh + 'px' });
  });
}

function meddelandeFor(s) {
  if (lage === 'vantar') return '📯 Tuta för att starta!';
  if (lage === 'nedrakning') return String(3 - Math.floor(lageTid));
  if (lage !== 'kor') return '';
  if (s.klar) return s.malTid < 4 ? `${MEDALJ[s.placering] || '🏅'} MÅL!` : '';
  if (lageTid < 1) return 'KÖR!';
  if (s.varvTid > 0) return s.varv === ANTAL_VARV - 1 ? 'Sista varvet!' : `Varv ${s.varv + 1}!`;
  return '';
}
function visaMeddelanden() {
  for (const s of spelare.values()) {
    if (!s.hudMeddelande) continue;
    const text = meddelandeFor(s);
    if (text === s.hudText) continue;
    s.hudText = text;
    const el = s.hudMeddelande;
    el.textContent = text;
    el.style.color = s.djur.farg;
    el.classList.remove('pop'); void el.offsetWidth; if (text) el.classList.add('pop');
  }
}

function sattStatus(text) { document.getElementById('status').textContent = text; }

function visaQR(url, kod) {
  document.getElementById('kod').textContent = kod;
  document.getElementById('lank').textContent = url;
  if (typeof qrcode === 'undefined') return;
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  document.getElementById('qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
}

// ---------- Nätverk ----------
let peer = null;
function nyKod() {
  const bokstaver = 'ABCDEFGHJKLMNPRSTUVXYZ';
  return Array.from({ length: 4 }, () => bokstaver[Math.floor(Math.random() * bokstaver.length)]).join('');
}

function startaNat() {
  if (typeof Peer === 'undefined') { sattStatus('Kunde inte ladda nätverksdelen. Testa med piltangenterna!'); return; }
  const kod = nyKod();
  const url = new URL('kontroll.html?rum=' + kod, location.href).href;
  peer = new Peer(PREFIX + kod);

  peer.on('open', () => {
    visaQR(url, kod);
    sattStatus(location.protocol === 'file:'
      ? 'Obs: sidan körs som fil. Lägg den på GitHub Pages för att mobilen ska nå den.'
      : 'Redo! Skanna koden med mobilen.');
  });

  peer.on('connection', conn => {
    let s = null;
    conn.on('data', data => {
      if (!data || typeof data !== 'object') return;
      if (data.t === 'hej') {
        s = laggTillSpelare(String(data.id || conn.peer).slice(0, 40), conn);
        if (!s) { conn.send({ t: 'fullt' }); setTimeout(() => conn.close(), 500); return; }
        conn.send({ t: 'du', typ: s.djur.typ, namn: s.djur.namn, farg: s.djur.farg, stjarnor: s.stjarnor,
          varv: s.varv, placering: s.placering, lage, antalVarv: ANTAL_VARV });
      } else if (!s) {
        return;
      } else if (data.t === 's') {
        s.malStyr = klamp(Number(data.v) || 0, -1, 1);
      } else if (data.t === 'tut') {
        tuta(s);
      }
    });
    conn.on('close', () => { if (s && s.conn === conn) { s.borta = true; s.bortaTid = 0; s.malStyr = 0; uppdateraHud(); } });
  });

  peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  peer.on('error', e => {
    if (e.type === 'unavailable-id') { peer.destroy(); startaNat(); }
    else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') {
      sattStatus('Hittar inte nätet… försöker igen.');
      setTimeout(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect(); }, 3000);
    } else console.warn('PeerJS:', e.type, e);
  });
}

// ---------- Tangentbord (för att testa utan mobil) ----------
const tangenter = new Set();
const tangentStyr = () => (tangenter.has('ArrowRight') ? 1 : 0) - (tangenter.has('ArrowLeft') ? 1 : 0);
addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
    e.preventDefault();
    const s = laggTillSpelare('tangentbord', null);
    if (!s) return;
    if (e.key === ' ' && !e.repeat) tuta(s);
    tangenter.add(e.key);
    s.malStyr = tangentStyr();
  }
});
addEventListener('keyup', e => {
  tangenter.delete(e.key);
  const s = spelare.get('tangentbord');
  if (s) s.malStyr = tangentStyr();
});

// ---------- Start ----------
function anpassaStorlek() { renderer.setSize(innerWidth, innerHeight, false); hudNyckel = ''; }
addEventListener('resize', anpassaStorlek);
anpassaStorlek();
startaNat();

Object.assign(window, { spelare, laggTillSpelare, tuta, nyttLopp, N, hamtaLage: () => lage });   // för felsökning i konsolen

let senast = performance.now();
function loop(nu) {
  const dt = klamp((nu - senast) / 1000, 0, 0.05); senast = nu;
  uppdatera(dt, nu / 1000); rita(dt, nu / 1000);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
