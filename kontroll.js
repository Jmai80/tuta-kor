// Tuta & Kör – kontrollen (körs på mobilen/iPaden)
'use strict';

const PREFIX = 'tuta-kor-v1-';
const $ = id => document.getElementById(id);

function lagra(nyckel, varde) { try { if (varde === undefined) return localStorage.getItem(nyckel); localStorage.setItem(nyckel, varde); } catch (e) { return null; } }
let klientId = lagra('tutakor-id');
if (!klientId) { klientId = Math.random().toString(36).slice(2, 12); lagra('tutakor-id', klientId); }

let rum = (new URLSearchParams(location.search).get('rum') || '').toUpperCase().replace(/[^A-Z]/g, '');
if (rum.length !== 4) $('kodRuta').style.display = '';

function visa(vy) { document.querySelectorAll('.vy').forEach(v => v.classList.toggle('aktiv', v.id === vy)); }
function fel(text) { $('felText').textContent = text; visa('fel'); }

// ---------- Låst liggande läge ----------
// En webbsida kan inte låsa skärmen på iPhone. I stället bestämmer vi vid start hur
// telefonen hålls ("hallVinkel") och använder det hela tiden:
//  - styrningen räknas alltid i det läget, så den hoppar inte om skärmen vänder sig
//  - om skärmen ändå vänder sig vrider vi tillbaka sidan med CSS så den står rätt
let hallVinkel = null;      // 0 = stående, 90/270 = liggande (samma skala som skärmens vinkel)
let senastUpp = null;       // senaste "upp"-riktning i telefonens koordinater

function normVinkel(v) { return ((Math.round(v / 90) * 90) % 360 + 360) % 360; }
function skarmVinkel() {
  if (screen.orientation && typeof screen.orientation.angle === 'number') return normVinkel(screen.orientation.angle);
  return normVinkel(typeof window.orientation === 'number' ? window.orientation : 0);
}

function valjHallning() {
  const skarm = skarmVinkel();
  if (skarm % 180 !== 0 || !senastUpp) {
    hallVinkel = skarm;          // skärmen ligger redan ner: lita på den
  } else {
    // skärmen står upp (t.ex. rotationslås på): se efter hur telefonen faktiskt hålls
    const { ux, uy } = senastUpp;
    if (Math.abs(ux) > 0.45 && Math.abs(ux) > Math.abs(uy)) hallVinkel = ux > 0 ? 90 : 270;
    else hallVinkel = skarm;
  }
  vridSidan();
}

function vridSidan() {
  const rot = $('rot');
  const hall = hallVinkel === null ? skarmVinkel() : hallVinkel;
  const r = normVinkel(hall - skarmVinkel());
  const b = innerWidth, h = innerHeight, tvars = r % 180 !== 0;
  rot.style.width = (tvars ? h : b) + 'px';
  rot.style.height = (tvars ? b : h) + 'px';
  rot.style.transform = `translate(-50%, -50%) rotate(${r === 270 ? -90 : r}deg)`;
  rot.classList.toggle('portratt', tvars ? b > h : h > b);
}
function vridSnart() { vridSidan(); setTimeout(vridSidan, 250); setTimeout(vridSidan, 700); }
addEventListener('resize', vridSnart);
addEventListener('orientationchange', vridSnart);
if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', vridSnart);
vridSidan();

// ---------- Styrning ----------
let styr = 0;               // -1 (vänster) … 1 (höger)
let raLutning = null;       // senaste rå-värdet från sensorn
let nollPunkt = null;       // kalibrering: "så här är rakt fram"
let omvand = lagra('tutakor-omvand') === '1';
let lage = 'luta';          // 'luta' eller 'knappar'
let fickSensor = false;
let pilVarde = 0;

function narOrientering(e) {
  if (e.beta == null || e.gamma == null) return;
  fickSensor = true;
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  // "upp"-riktningen uttryckt i telefonens egna koordinater
  const ux = -Math.sin(g) * Math.cos(b), uy = Math.sin(b);
  senastUpp = { ux, uy };
  if (hallVinkel === null) valjHallning();
  const v = hallVinkel * Math.PI / 180;
  const hx = Math.cos(v), hy = -Math.sin(v);  // högerriktningen för den som håller telefonen
  raLutning = -(ux * hx + uy * hy);           // > 0 när högra kanten lutar nedåt
  if (nollPunkt === null) nollPunkt = raLutning;
}

function beraknaStyr() {
  if (lage === 'knappar' || raLutning === null) return pilVarde;
  let v = (raLutning - nollPunkt) / 0.5;      // ca 30 graders lutning = fullt utslag
  if (omvand) v = -v;
  if (Math.abs(v) < 0.08) v = 0;
  return Math.max(-1, Math.min(1, v));
}

// ---------- Texter på skärmen ----------
let spelLage = 'vantar', varv = 0, antalVarv = 3, stjarnor = 0, placering = 0;
const MEDALJ = ['', '🥇', '🥈', '🥉', '🏅'];
function uppdateraText() {
  let info;
  if (spelLage === 'vantar') info = '📯 Tryck på TUTA för att starta!';
  else if (spelLage === 'nedrakning') info = 'Gör dig redo…';
  else if (spelLage === 'slut') info = '📯 Tryck på TUTA för att köra igen!';
  else if (placering) info = (MEDALJ[placering] || '🏅') + ' I mål! Bra kört!';
  else info = lage === 'knappar' ? 'Håll in pilarna för att svänga' : 'Luta mobilen för att svänga';
  $('info').textContent = info;
  $('info').classList.toggle('viktig', spelLage !== 'kor' || !!placering);
  $('stjarnor').textContent = `⭐ ${stjarnor}   🏁 ${Math.min(varv, antalVarv)}/${antalVarv}`;
}

function sattLage(nytt) {
  lage = nytt;
  $('pilar').classList.toggle('syns', lage === 'knappar');
  $('lage').textContent = lage === 'knappar' ? 'Luta' : 'Knappar';
  $('rakt').style.display = $('byt').style.display = lage === 'knappar' ? 'none' : '';
  uppdateraText();
}

document.querySelectorAll('.pil').forEach(knapp => {
  const ned = e => { e.preventDefault(); pilVarde = Number(knapp.dataset.v); knapp.classList.add('tryckt'); };
  const upp = e => { e.preventDefault(); if (pilVarde === Number(knapp.dataset.v)) pilVarde = 0; knapp.classList.remove('tryckt'); };
  knapp.addEventListener('pointerdown', ned);
  knapp.addEventListener('pointerup', upp);
  knapp.addEventListener('pointercancel', upp);
  knapp.addEventListener('pointerleave', upp);
});

$('rakt').onclick = () => { nollPunkt = null; hallVinkel = null; };   // nästa sensorvärde blir "rakt fram"
$('byt').onclick = () => { omvand = !omvand; lagra('tutakor-omvand', omvand ? '1' : '0'); };
$('lage').onclick = () => sattLage(lage === 'luta' ? 'knappar' : 'luta');

// ---------- Nätverk ----------
let peer = null, conn = null;
let senastSkickat = 0, senastSkickTid = 0;

function skicka(data) { try { if (conn && conn.open) conn.send(data); } catch (e) {} }

function anslut() {
  visa('ansluter');
  $('anslutText').textContent = 'Ansluter till ' + rum + '…';
  if (typeof Peer === 'undefined') return fel('Kunde inte ladda spelet. Kolla att mobilen har internet.');
  if (peer) { try { peer.destroy(); } catch (e) {} }
  peer = new Peer();
  const timeout = setTimeout(() => fel('Hittade inte den stora skärmen. Är koden rätt, och är spelet öppet där?'), 15000);

  peer.on('open', () => {
    conn = peer.connect(PREFIX + rum);
    conn.on('open', () => { skicka({ t: 'hej', id: klientId }); });
    conn.on('data', data => {
      if (data.t === 'du') {
        clearTimeout(timeout);
        document.documentElement.style.setProperty('--farg', data.farg);
        document.querySelector('meta[name=theme-color]').content = data.farg;
        stjarnor = data.stjarnor || 0; varv = data.varv || 0; placering = data.placering || 0;
        if (data.antalVarv) antalVarv = data.antalVarv;
        if (data.lage) spelLage = data.lage;
        uppdateraText();
        visa('spel');
      } else if (data.t === 'stjarnor') {
        stjarnor = data.n; uppdateraText();
        $('stjarnor').classList.remove('pop'); void $('stjarnor').offsetWidth; $('stjarnor').classList.add('pop');
        if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
      } else if (data.t === 'varv') {
        varv = data.n; uppdateraText();
        if (navigator.vibrate) navigator.vibrate(120);
      } else if (data.t === 'mal') {
        placering = data.placering; uppdateraText();
        if (navigator.vibrate) navigator.vibrate([80, 60, 80, 60, 200]);
      } else if (data.t === 'lage') {
        spelLage = data.lage;
        if (spelLage === 'nedrakning') { varv = 0; stjarnor = 0; placering = 0; }
        uppdateraText();
      } else if (data.t === 'fullt') {
        clearTimeout(timeout);
        fel('Det är redan fullt med bilar. Vänta tills någon är klar!');
      }
    });
    conn.on('close', () => { clearTimeout(timeout); fel('Tappade kontakten med den stora skärmen.'); });
  });
  peer.on('error', e => {
    clearTimeout(timeout);
    if (e.type === 'peer-unavailable') fel('Hittade inget spel med koden ' + rum + '. Är spelet öppet på den stora skärmen?');
    else fel('Något gick fel med nätet (' + e.type + ').');
  });
}

// skicka styrningen ca 30 gånger i sekunden
setInterval(() => {
  styr = beraknaStyr();
  $('ansikte').style.transform = `rotate(${styr * 70}deg)`;
  const nu = performance.now();
  if (Math.abs(styr - senastSkickat) > 0.02 || nu - senastSkickTid > 300) {
    skicka({ t: 's', v: Math.round(styr * 100) / 100 });
    senastSkickat = styr; senastSkickTid = nu;
  }
}, 33);

// tuta!
const tutKnapp = $('tuta');
tutKnapp.addEventListener('pointerdown', e => {
  e.preventDefault();
  skicka({ t: 'tut' });
  tutKnapp.classList.add('tryckt');
  if (navigator.vibrate) navigator.vibrate(30);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(h => tutKnapp.addEventListener(h, () => tutKnapp.classList.remove('tryckt')));

// ---------- Håll skärmen vaken ----------
async function hallVaken() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') hallVaken(); });

// ---------- Start ----------
$('startKnapp').onclick = async () => {
  if (rum.length !== 4) {
    rum = $('kodInput').value.toUpperCase().replace(/[^A-Z]/g, '');
    if (rum.length !== 4) { $('kodInput').focus(); return; }
  }
  // iPhone/iPad kräver att man ger lov till lutningssensorn
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const svar = await DeviceOrientationEvent.requestPermission();
      if (svar !== 'granted') sattLage('knappar');
    }
  } catch (e) { sattLage('knappar'); }
  hallVaken();
  // Android: helskärm + riktigt lås av skärmen. iPhone stödjer inte detta, där sköter vridSidan() det.
  try { if (document.documentElement.requestFullscreen && !/iPhone|iPad|Macintosh/.test(navigator.userAgent)) await document.documentElement.requestFullscreen(); } catch (e) {}
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) {}
  // lyssna på lutningen först nu, så att hållningen bestäms när skärmen har lagt sig
  setTimeout(() => addEventListener('deviceorientation', narOrientering), 300);
  setTimeout(() => { if (!fickSensor) sattLage('knappar'); }, 1800);
  anslut();
};
$('igen').onclick = () => { nollPunkt = null; anslut(); };
sattLage('luta');
