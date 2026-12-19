// Tuta & Kör – spelskärmen (körs på datorn/TV:n)
// Telefonerna ansluter via PeerJS (WebRTC) och skickar styrning + tut.
'use strict';

const PREFIX = 'tuta-kor-v1-';
const W = 1600, H = 900;                     // spelvärldens storlek
const BANA = { cx: 800, cy: 480, rx: 610, ry: 300, bredd: 140 };
const MAX_SPELARE = 4;

const DJUR = [
  { typ: 'nyckelpiga', namn: 'Nyckelpigan', farg: '#ef476f', tut: 520 },
  { typ: 'groda',      namn: 'Grodan',      farg: '#3ccf8e', tut: 330 },
  { typ: 'bi',         namn: 'Biet',        farg: '#ffc94a', tut: 660 },
  { typ: 'val',        namn: 'Valen',       farg: '#4cc9f0', tut: 250 },
];

// ---------- Hjälpfunktioner ----------
let fro = 7;
function slump() { fro = (fro * 16807) % 2147483647; return (fro - 1) / 2147483646; }
const klamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ritaRundRekt = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

function avstandTillBana(x, y) {
  const dx = (x - BANA.cx) / BANA.rx, dy = (y - BANA.cy) / BANA.ry;
  const r = Math.hypot(dx, dy) || 0.0001;
  const lokalR = Math.hypot(x - BANA.cx, y - BANA.cy) / r;
  return Math.abs(r - 1) * lokalR;
}
function punktPaBana(t) {
  return { x: BANA.cx + BANA.rx * Math.cos(t), y: BANA.cy + BANA.ry * Math.sin(t) };
}

// ---------- Värld: hinder och dekor ----------
const hinder = [];   // cirklar som bilarna studsar mot
const dekor = [];
(function byggVarld() {
  hinder.push({ x: 800, y: 480, r: 120, typ: 'damm' });
  const trad = [[560, 470], [1050, 430], [700, 360], [930, 600], [170, 120], [1450, 110],
                [120, 820], [1500, 830], [1540, 470], [60, 470]];
  for (const [x, y] of trad) hinder.push({ x, y, r: 38, typ: 'trad' });
  for (let i = 0; i < 140; i++) {
    const x = slump() * W, y = slump() * H;
    if (avstandTillBana(x, y) < BANA.bredd / 2 + 12) continue;
    if (hinder.some(h => Math.hypot(h.x - x, h.y - y) < h.r + 14)) continue;
    dekor.push({ x, y, farg: ['#fff', '#ffd6e8', '#ffe066', '#c8b6ff'][Math.floor(slump() * 4)], s: 4 + slump() * 4 });
  }
})();

const moln = Array.from({ length: 5 }, (_, i) => ({ x: i * 380, y: 60 + slump() * 760, s: 0.7 + slump() * 0.7, v: 12 + slump() * 14 }));

// ---------- Canvas ----------
const canvas = document.getElementById('spel');
const ctx = canvas.getContext('2d');
let skala = 1, offX = 0, offY = 0, dpr = 1;
let bakgrund = null;

function anpassaStorlek() {
  dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  skala = Math.min(innerWidth / W, innerHeight / H);
  offX = (innerWidth - W * skala) / 2;
  offY = (innerHeight - H * skala) / 2;
  ritaBakgrund();
}

function ritaBakgrund() {
  const s = skala * dpr;
  bakgrund = document.createElement('canvas');
  bakgrund.width = Math.ceil(W * s); bakgrund.height = Math.ceil(H * s);
  const c = bakgrund.getContext('2d');
  c.scale(s, s);

  const g = c.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 950);
  g.addColorStop(0, '#9be38f'); g.addColorStop(1, '#6fc067');
  c.fillStyle = g; c.fillRect(0, 0, W, H);

  // gräsfläckar
  fro = 99;
  c.fillStyle = 'rgba(255,255,255,0.07)';
  for (let i = 0; i < 60; i++) { c.beginPath(); c.ellipse(slump() * W, slump() * H, 30 + slump() * 60, 14 + slump() * 20, 0, 0, Math.PI * 2); c.fill(); }

  // banan
  c.lineWidth = BANA.bredd + 16; c.strokeStyle = '#e9c98f';
  c.beginPath(); c.ellipse(BANA.cx, BANA.cy, BANA.rx, BANA.ry, 0, 0, Math.PI * 2); c.stroke();
  c.lineWidth = BANA.bredd; c.strokeStyle = '#fbe7c2'; c.stroke();
  c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.setLineDash([26, 22]); c.stroke(); c.setLineDash([]);

  // start/mål-linje (rutig) längst ner på banan
  const sy = BANA.cy + BANA.ry - BANA.bredd / 2;
  for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) {
    c.fillStyle = (i + j) % 2 ? '#3b2c4a' : '#fff';
    c.fillRect(BANA.cx - 20 + j * 20, sy + i * 20, 20, 20);
  }

  // blommor
  for (const d of dekor) {
    c.fillStyle = d.farg;
    for (let k = 0; k < 5; k++) { const a = k * 1.2566; c.beginPath(); c.arc(d.x + Math.cos(a) * d.s, d.y + Math.sin(a) * d.s, d.s * 0.7, 0, 7); c.fill(); }
    c.fillStyle = '#ffb703'; c.beginPath(); c.arc(d.x, d.y, d.s * 0.6, 0, 7); c.fill();
  }

  // hinder
  for (const h of hinder) {
    if (h.typ === 'damm') {
      c.fillStyle = '#5bb6e8'; c.beginPath(); c.arc(h.x, h.y, h.r + 8, 0, 7); c.fill();
      c.fillStyle = '#8fd8ff'; c.beginPath(); c.arc(h.x, h.y, h.r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 4;
      for (const [dx, dy, rr] of [[-30, -20, 22], [35, 25, 16], [10, -55, 12]]) { c.beginPath(); c.arc(h.x + dx, h.y + dy, rr, 3.6, 5.8); c.stroke(); }
      // näckros
      c.fillStyle = '#4caf50'; c.beginPath(); c.arc(h.x + 45, h.y - 40, 16, 0.4, 6); c.lineTo(h.x + 45, h.y - 40); c.fill();
      c.fillStyle = '#ffafcc'; c.beginPath(); c.arc(h.x + 48, h.y - 42, 6, 0, 7); c.fill();
    } else {
      c.fillStyle = 'rgba(0,0,0,0.15)'; c.beginPath(); c.ellipse(h.x + 8, h.y + 12, h.r, h.r * 0.8, 0, 0, 7); c.fill();
      c.fillStyle = '#2f9e44'; c.beginPath(); c.arc(h.x, h.y, h.r, 0, 7); c.fill();
      c.fillStyle = '#51cf66';
      for (const [dx, dy, rr] of [[-10, -10, 20], [12, -4, 16], [-2, 12, 15]]) { c.beginPath(); c.arc(h.x + dx, h.y + dy, rr, 0, 7); c.fill(); }
      c.fillStyle = '#ff6b6b';
      for (const [dx, dy] of [[-14, 4], [10, -16], [16, 14]]) { c.beginPath(); c.arc(h.x + dx, h.y + dy, 4, 0, 7); c.fill(); }
    }
  }
}

// ---------- Ljud ----------
let ljud = null;
function vaknaLjud() {
  if (!ljud) { try { ljud = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
  if (ljud.state === 'suspended') ljud.resume();
  document.getElementById('ljud').style.display = 'none';
}
addEventListener('pointerdown', vaknaLjud);
addEventListener('keydown', vaknaLjud);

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
};

// ---------- Spelare ----------
const spelare = new Map();   // klientId -> spelare
const BIL_R = 30;

function startPosition(index) {
  const p = punktPaBana(Math.PI / 2);
  return { x: p.x - 60 - index * 75, y: p.y + (index % 2 ? 28 : -28) };
}

function laggTillSpelare(klientId, conn) {
  if (spelare.has(klientId)) {
    const s = spelare.get(klientId);
    s.conn = conn; s.borta = false; s.bortaTid = 0;
    return s;
  }
  if (spelare.size >= MAX_SPELARE) return null;
  const upptagna = new Set([...spelare.values()].map(s => s.djur.typ));
  const djur = DJUR.find(d => !upptagna.has(d.typ));
  const pos = startPosition(spelare.size);
  const s = { id: klientId, conn, djur, x: pos.x, y: pos.y, vinkel: 0, styr: 0, malStyr: 0,
    stjarnor: 0, tutTid: 0, stuns: 0, borta: false, bortaTid: 0, gungTid: Math.random() * 10 };
  spelare.set(klientId, s);
  ljudEffekt.hej();
  for (let i = 0; i < 30; i++) partikel(s.x, s.y, djur.farg);
  uppdateraHud();
  return s;
}

function skicka(s, data) { try { if (s.conn && s.conn.open) s.conn.send(data); } catch (e) {} }

function tuta(s) {
  s.tutTid = 0.9;
  ljudEffekt.tut(s.djur.tut);
}

// ---------- Stjärnor och partiklar ----------
const stjarnor = [];
function nyStjarna() {
  for (let forsok = 0; forsok < 30; forsok++) {
    const p = punktPaBana(Math.random() * Math.PI * 2);
    const x = p.x + (Math.random() - 0.5) * 70, y = p.y + (Math.random() - 0.5) * 70;
    const forNara = [...spelare.values()].some(s => Math.hypot(s.x - x, s.y - y) < 200) ||
                    stjarnor.some(st => Math.hypot(st.x - x, st.y - y) < 120);
    if (!forNara) return { x, y, fas: Math.random() * 6, ny: 0 };
  }
  const p = punktPaBana(Math.random() * Math.PI * 2);
  return { x: p.x, y: p.y, fas: 0, ny: 0 };
}
for (let i = 0; i < 7; i++) stjarnor.push(nyStjarna());

const partiklar = [];
function partikel(x, y, farg) {
  const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 260;
  partiklar.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, liv: 1, farg,
    rot: Math.random() * 6, form: Math.random() < 0.5 ? 'stjarna' : 'konfetti' });
}

// ---------- Uppdatering ----------
function uppdatera(dt) {
  for (const s of spelare.values()) {
    s.gungTid += dt;
    if (s.borta) {
      s.bortaTid += dt;
      if (s.bortaTid > 45) { spelare.delete(s.id); uppdateraHud(); }
      continue;
    }
    s.styr += (s.malStyr - s.styr) * Math.min(1, dt * 10);
    const paVag = avstandTillBana(s.x, s.y) < BANA.bredd / 2 + 6;
    const fart = paVag ? 190 : 125;
    s.vinkel += s.styr * 2.7 * dt;
    s.x += Math.cos(s.vinkel) * fart * dt;
    s.y += Math.sin(s.vinkel) * fart * dt;
    s.tutTid = Math.max(0, s.tutTid - dt);
    s.stuns = Math.max(0, s.stuns - dt * 3);

    // kanterna
    let studs = false;
    if (s.x < BIL_R) { s.x = BIL_R; s.vinkel = Math.PI - s.vinkel; studs = true; }
    if (s.x > W - BIL_R) { s.x = W - BIL_R; s.vinkel = Math.PI - s.vinkel; studs = true; }
    if (s.y < BIL_R) { s.y = BIL_R; s.vinkel = -s.vinkel; studs = true; }
    if (s.y > H - BIL_R) { s.y = H - BIL_R; s.vinkel = -s.vinkel; studs = true; }

    // träd och damm
    for (const h of hinder) {
      const dx = s.x - h.x, dy = s.y - h.y, d = Math.hypot(dx, dy), min = h.r + BIL_R - 6;
      if (d < min) {
        const nx = dx / d, ny = dy / d;
        s.x = h.x + nx * min; s.y = h.y + ny * min;
        const vx = Math.cos(s.vinkel), vy = Math.sin(s.vinkel), p = vx * nx + vy * ny;
        if (p < 0) { s.vinkel = Math.atan2(vy - 2 * p * ny, vx - 2 * p * nx); studs = true; }
      }
    }
    if (studs && s.stuns < 0.3) { s.stuns = 1; ljudEffekt.boing(); }

    // stjärnor
    for (let i = 0; i < stjarnor.length; i++) {
      const st = stjarnor[i];
      if (st.ny < 1) continue;
      if (Math.hypot(st.x - s.x, st.y - s.y) < 50) {
        s.stjarnor++;
        for (let k = 0; k < 18; k++) partikel(st.x, st.y, k % 2 ? '#ffd43b' : s.djur.farg);
        ljudEffekt.pling();
        skicka(s, { t: 'stjarnor', n: s.stjarnor });
        stjarnor[i] = nyStjarna();
        uppdateraHud();
      }
    }
  }

  // bilar knuffar mjukt på varandra
  const lista = [...spelare.values()].filter(s => !s.borta);
  for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
    const a = lista[i], b = lista[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    if (d < BIL_R * 2) {
      const tryck = (BIL_R * 2 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * tryck; a.y -= ny * tryck; b.x += nx * tryck; b.y += ny * tryck;
      if (a.stuns < 0.3 && b.stuns < 0.3) { a.stuns = b.stuns = 1; ljudEffekt.boing(); }
    }
  }

  for (const st of stjarnor) { st.fas += dt * 3; st.ny = Math.min(1, st.ny + dt * 2); }
  for (const p of partiklar) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.vx *= 0.98; p.liv -= dt * 0.9; p.rot += dt * 6; }
  for (let i = partiklar.length - 1; i >= 0; i--) if (partiklar[i].liv <= 0) partiklar.splice(i, 1);
  for (const m of moln) { m.x += m.v * dt; if (m.x > W + 200) { m.x = -200; m.y = 60 + Math.random() * 760; } }
}

// ---------- Rita ----------
function ritaStjarnForm(c, x, y, r, rot = 0) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.48 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

function ritaBil(c, s) {
  const d = s.djur;
  c.save();
  c.translate(s.x, s.y);
  c.globalAlpha = s.borta ? 0.4 : 1;

  // skugga
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.beginPath(); c.ellipse(5, 8, 40, 30, s.vinkel, 0, 7); c.fill();

  c.rotate(s.vinkel);
  const studs = Math.sin(s.stuns * 12) * s.stuns * 0.18;
  const gung = s.borta ? 0 : Math.sin(s.gungTid * 14) * 0.03;
  c.scale(1 + studs, 1 - studs + gung);
  c.rotate(s.styr * 0.12);

  // hjul
  c.fillStyle = '#3b2c4a';
  for (const [x, y] of [[-20, -26], [16, -26], [-20, 20], [16, 20]]) { ritaRundRekt(c, x - 2, y, 16, 7, 3); c.fill(); }

  // vingar (bi) / fena (val)
  if (d.typ === 'bi') {
    c.fillStyle = 'rgba(255,255,255,0.8)';
    const flax = Math.sin(s.gungTid * 40) * 0.25;
    c.beginPath(); c.ellipse(-6, -26, 18, 10, -0.5 + flax, 0, 7); c.fill();
    c.beginPath(); c.ellipse(-6, 26, 18, 10, 0.5 - flax, 0, 7); c.fill();
  }
  if (d.typ === 'val') {
    c.fillStyle = '#2a9dc9';
    c.beginPath(); c.moveTo(-28, 0); c.lineTo(-46, -16); c.quadraticCurveTo(-40, 0, -46, 16); c.closePath(); c.fill();
  }

  // kropp
  c.fillStyle = d.farg;
  ritaRundRekt(c, -32, -23, 64, 46, 22); c.fill();
  c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.12)'; c.stroke();

  c.save(); ritaRundRekt(c, -32, -23, 64, 46, 22); c.clip();
  if (d.typ === 'nyckelpiga') {
    c.fillStyle = '#3b2c4a';
    c.beginPath(); c.arc(32, 0, 20, 0, 7); c.fill();
    c.fillRect(-32, -1.5, 52, 3);
    for (const [x, y] of [[-16, -12], [-16, 12], [0, -14], [0, 14], [-26, 0]]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
  } else if (d.typ === 'bi') {
    c.fillStyle = '#3b2c4a';
    for (const x of [-22, -6, 10]) c.fillRect(x, -23, 7, 46);
  } else if (d.typ === 'groda') {
    c.fillStyle = 'rgba(255,255,255,0.25)';
    for (const [x, y, r] of [[-14, -8, 6], [-4, 10, 4], [-20, 10, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  } else if (d.typ === 'val') {
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.ellipse(-4, 0, 18, 10, 0, 0, 7); c.fill();
  }
  c.restore();

  // ögon (grodan har stora ögon som sticker ut)
  const stora = d.typ === 'groda';
  const ogonX = stora ? 20 : 18, ogonY = stora ? 15 : 10, ogonR = stora ? 10 : 8;
  for (const sida of [-1, 1]) {
    c.fillStyle = stora ? d.farg : '#fff';
    if (stora) { c.beginPath(); c.arc(ogonX, sida * ogonY, ogonR + 3, 0, 7); c.fill(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ogonX, sida * ogonY, ogonR, 0, 7); c.fill();
    c.fillStyle = '#3b2c4a'; c.beginPath(); c.arc(ogonX + 3, sida * ogonY + s.styr * 3, ogonR * 0.55, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ogonX + 4.5, sida * ogonY - 2 + s.styr * 3, ogonR * 0.2, 0, 7); c.fill();
  }
  // kinder och leende
  if (d.typ !== 'nyckelpiga') {
    c.fillStyle = 'rgba(255,120,150,0.55)';
    c.beginPath(); c.arc(24, -19, 4, 0, 7); c.fill(); c.beginPath(); c.arc(24, 19, 4, 0, 7); c.fill();
  }
  c.strokeStyle = d.typ === 'nyckelpiga' ? '#fff' : '#3b2c4a'; c.lineWidth = 2.5; c.lineCap = 'round';
  c.beginPath(); c.arc(24, 0, 7, -1.1, 1.1); c.stroke();

  c.restore();

  // "TUT!"-bubbla
  if (s.tutTid > 0) {
    const t = 0.9 - s.tutTid, pop = Math.min(1, t * 8) * (1 + Math.sin(t * 25) * 0.06);
    c.save();
    c.translate(s.x, s.y - 62); c.scale(pop, pop);
    c.fillStyle = '#fff'; c.strokeStyle = d.farg; c.lineWidth = 4;
    ritaRundRekt(c, -48, -24, 96, 44, 22); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-8, 19); c.lineTo(0, 32); c.lineTo(8, 19); c.fill();
    c.fillStyle = d.farg; c.font = 'bold 30px "Trebuchet MS", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TUT!', 0, -1);
    c.restore();
  }
}

function rita() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#5daa56'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const s = skala * dpr;
  ctx.setTransform(s, 0, 0, s, offX * dpr, offY * dpr);
  ctx.drawImage(bakgrund, 0, 0, W, H);

  for (const st of stjarnor) {
    const r = Math.max(1, 22 * st.ny + Math.sin(st.fas) * 2 * st.ny);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(st.x + 4, st.y + 16, 16 * st.ny, 6 * st.ny, 0, 0, 7); ctx.fill();
    const y = st.y - 6 + Math.sin(st.fas) * 5;
    ctx.fillStyle = '#ffd43b'; ctx.strokeStyle = '#f59f00'; ctx.lineWidth = 3;
    ritaStjarnForm(ctx, st.x, y, r, Math.sin(st.fas * 0.5) * 0.2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3b2c4a';
    if (st.ny > 0.8) { ctx.beginPath(); ctx.arc(st.x - 5, y + 1, 2.2, 0, 7); ctx.arc(st.x + 5, y + 1, 2.2, 0, 7); ctx.fill(); }
  }

  const sorterade = [...spelare.values()].sort((a, b) => a.y - b.y);
  for (const sp of sorterade) ritaBil(ctx, sp);

  for (const p of partiklar) {
    ctx.globalAlpha = Math.max(0, p.liv); ctx.fillStyle = p.farg;
    if (p.form === 'stjarna') { ritaStjarnForm(ctx, p.x, p.y, 7, p.rot); ctx.fill(); }
    else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-5, -3, 10, 6); ctx.restore(); }
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (const m of moln) {
    for (const [dx, dy, r] of [[0, 0, 40], [40, 8, 32], [-38, 10, 28], [10, -20, 30]]) {
      ctx.beginPath(); ctx.arc(m.x + dx * m.s, m.y + dy * m.s, r * m.s, 0, 7); ctx.fill();
    }
  }
}

// ---------- HUD och lobby ----------
const hud = document.getElementById('hud');
const lobby = document.getElementById('lobby');
function uppdateraHud() {
  hud.innerHTML = '';
  for (const s of spelare.values()) {
    const el = document.createElement('div');
    el.className = 'spelare' + (s.borta ? ' borta' : '');
    el.innerHTML = `<span class="prick" style="background:${s.djur.farg}"></span>⭐ ${s.stjarnor}`;
    hud.appendChild(el);
  }
  lobby.classList.toggle('liten', spelare.size > 0);
  lobby.classList.toggle('full', spelare.size >= MAX_SPELARE);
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
        conn.send({ t: 'du', typ: s.djur.typ, namn: s.djur.namn, farg: s.djur.farg, stjarnor: s.stjarnor });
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
addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
    e.preventDefault();
    const s = laggTillSpelare('tangentbord', null);
    if (!s) return;
    if (e.key === ' ' && !e.repeat) tuta(s);
    tangenter.add(e.key);
    s.malStyr = (tangenter.has('ArrowRight') ? 1 : 0) - (tangenter.has('ArrowLeft') ? 1 : 0);
  }
});
addEventListener('keyup', e => {
  tangenter.delete(e.key);
  const s = spelare.get('tangentbord');
  if (s) s.malStyr = (tangenter.has('ArrowRight') ? 1 : 0) - (tangenter.has('ArrowLeft') ? 1 : 0);
});

// ---------- Start ----------
addEventListener('resize', anpassaStorlek);
anpassaStorlek();
startaNat();
let senast = performance.now();
function loop(nu) {
  const dt = klamp((nu - senast) / 1000, 0, 0.05); senast = nu;
  uppdatera(dt); rita();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
