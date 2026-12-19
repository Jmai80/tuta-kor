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

// ---------- Styrning ----------
let styr = 0;               // -1 (vänster) … 1 (höger)
let raLutning = null;       // senaste rå-värdet från sensorn
let nollPunkt = null;       // kalibrering: "så här är rakt fram"
let omvand = lagra('tutakor-omvand') === '1';
let lage = 'luta';          // 'luta' eller 'knappar'
let fickSensor = false;
let pilVarde = 0;

function skarmVinkel() {
  if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
  return typeof window.orientation === 'number' ? window.orientation : 0;
}

function narOrientering(e) {
  if (e.beta == null || e.gamma == null) return;
  fickSensor = true;
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  // "upp"-riktningen uttryckt i telefonens egna koordinater
  const ux = -Math.sin(g) * Math.cos(b), uy = Math.sin(b);
  const v = skarmVinkel() * Math.PI / 180;
  // skärmens högerriktning i telefonens koordinater
  const hx = Math.cos(v), hy = -Math.sin(v);
  raLutning = -(ux * hx + uy * hy);          // > 0 när högra kanten lutar nedåt
  if (nollPunkt === null) nollPunkt = raLutning;
}

function beraknaStyr() {
  if (lage === 'knappar' || raLutning === null) return pilVarde;
  let v = (raLutning - nollPunkt) / 0.5;      // ca 30 graders lutning = fullt utslag
  if (omvand) v = -v;
  if (Math.abs(v) < 0.08) v = 0;
  return Math.max(-1, Math.min(1, v));
}

function sattLage(nytt) {
  lage = nytt;
  $('pilar').classList.toggle('syns', lage === 'knappar');
  $('lage').textContent = lage === 'knappar' ? 'Luta' : 'Knappar';
  $('info').textContent = lage === 'knappar' ? 'Håll in pilarna för att svänga' : 'Luta mobilen för att svänga';
  $('rakt').style.display = $('byt').style.display = lage === 'knappar' ? 'none' : '';
}

// pilknappar
document.querySelectorAll('.pil').forEach(knapp => {
  const ned = e => { e.preventDefault(); pilVarde = Number(knapp.dataset.v); knapp.classList.add('tryckt'); };
  const upp = e => { e.preventDefault(); if (pilVarde === Number(knapp.dataset.v)) pilVarde = 0; knapp.classList.remove('tryckt'); };
  knapp.addEventListener('pointerdown', ned);
  knapp.addEventListener('pointerup', upp);
  knapp.addEventListener('pointercancel', upp);
  knapp.addEventListener('pointerleave', upp);
});

$('rakt').onclick = () => { nollPunkt = raLutning; };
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
        $('stjarnor').textContent = '⭐ ' + (data.stjarnor || 0);
        visa('spel');
      } else if (data.t === 'stjarnor') {
        $('stjarnor').textContent = '⭐ ' + data.n;
        $('stjarnor').classList.remove('pop'); void $('stjarnor').offsetWidth; $('stjarnor').classList.add('pop');
        if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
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
  $('ansikte').style.transform = `rotate(${styr * 35}deg)`;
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
let vakenLas = null;
async function hallVaken() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') vakenLas = await navigator.wakeLock.request('screen'); } catch (e) {}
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
  addEventListener('deviceorientation', narOrientering);
  setTimeout(() => { if (!fickSensor) sattLage('knappar'); }, 1500);

  hallVaken();
  try { if (document.documentElement.requestFullscreen && !/iPhone|iPad/.test(navigator.userAgent)) await document.documentElement.requestFullscreen(); } catch (e) {}
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) {}
  anslut();
};
$('igen').onclick = () => { nollPunkt = null; anslut(); };
sattLage('luta');
