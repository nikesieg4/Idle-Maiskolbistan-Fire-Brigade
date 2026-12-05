/* Start, Eingabe (Ziehen, Tippen, Zoom) und Taktgeber */
import { ETAGEN } from './daten.js';
import * as S from './spiel.js';
import * as Szene from './szene.js';
import * as UI from './ui.js';
import { laden, speichern, taktSpeichern, wiederEinstieg, offlineText, kontoAnbinden } from './speichern.js';
import { klangAnbinden } from './klang.js';

window.SPIEL_VERSION = '1.0.0';
window.SZENE = Szene; window.LOGIK = S;   // für Entwicklung und Tests

const leinwand = document.getElementById('welt');
const ladeSchirm = document.getElementById('laden');
const ladeText = document.getElementById('laden-text');

function schritt(text) { if (ladeText) ladeText.textContent = text; }

async function start() {
  schritt('Spielstand wird geladen …');
  const ergebnis = laden();

  schritt('Wache wird gebaut …');
  await neuerRahmen();
  try {
    Szene.starte(leinwand);
  } catch (fehler) {
    console.error(fehler);
    ladeSchirm.innerHTML = '<div style="max-width:420px;text-align:center"><h1 style="font-size:22px">3D geht hier nicht</h1>'
      + '<p style="color:#B4AEA2;font-size:14px">Dieses Gerät oder dieser Browser unterstützt kein WebGL. '
      + 'Bitte einen neueren Browser benutzen oder die Hardwarebeschleunigung einschalten.</p></div>';
    return;
  }

  schritt('Fahrzeuge werden eingewiesen …');
  await neuerRahmen();
  UI.starteUI();
  klangAnbinden();
  eingabeAnbinden();
  kontoAnbinden(document.getElementById('knopf-konto'));

  window.addEventListener('ifb-kein-konto', () => {
    UI.dialog({
      titel: 'Maiskolbisoft-Konto',
      text: '<p>Mit einem Maiskolbisoft-Konto läuft dein Fortschritt auf allen Geräten mit.</p>'
        + '<p>Das Konto braucht eine Internetverbindung. Öffne das Spiel dafür unter '
        + '<b>maiskolbisoft</b> im Browser oder starte die App mit Netz.</p>',
      knoepfe: [{ text: 'Alles klar', art: 'knopf-gold', fn: () => {} }],
    });
  });

  ladeSchirm.classList.add('weg');
  setTimeout(() => ladeSchirm.remove(), 500);

  // Offline-Verdienst zeigen
  const text = offlineText(ergebnis.offline);
  if (text) {
    UI.dialog({
      titel: 'Willkommen zurück!',
      text: '<p>' + text + '</p><p>Die Wachabteilung hat gut gearbeitet.</p>',
      knoepfe: [{ text: 'Körner einstreichen', art: 'knopf-gold', fn: () => {} }],
    });
  } else if (ergebnis.neu) {
    UI.dialog({
      titel: 'Willkommen bei der Feuerwehr Maisburg!',
      text: '<p>Du übernimmst die <b>Feuerwache Maisburg-Mitte</b>. Unten steht ein LHF 10/6 – das Berliner Standardfahrzeug.</p>'
        + '<p><b>1.</b> Etage antippen und <b>Ausbauen</b> drücken.<br>'
        + '<b>2.</b> Die goldene Blase antippen, um Körner abzuholen.<br>'
        + '<b>3.</b> Unter <b>Einsätze</b> Fahrzeuge zu Notrufen schicken.<br>'
        + '<b>4.</b> Manager einstellen – dann läuft alles von allein.</p>',
      knoepfe: [{ text: 'Dienst beginnen', art: 'knopf-gold', fn: () => {} }],
    });
  }

  // Inhalts-Updates (nur online / in der App)
  import('./update.js').then((m) => m.start()).catch(() => {});

  taktGeber();
}

function neuerRahmen() { return new Promise((f) => requestAnimationFrame(() => f())); }

/* ------------------------------------------------------------------ *
 * Eingabe                                                            *
 * ------------------------------------------------------------------ */
function eingabeAnbinden() {
  let zieht = false;
  let bewegt = false;
  let startY = 0, startX = 0, startFokus = 0;
  const zeiger = new Map();
  let startAbstand = 0;

  const proEtage = () => Math.max(60, window.innerHeight * 0.22);

  leinwand.addEventListener('pointerdown', (ev) => {
    leinwand.setPointerCapture?.(ev.pointerId);
    zeiger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (zeiger.size === 1) {
      zieht = true; bewegt = false;
      startY = ev.clientY; startX = ev.clientX;
      startFokus = Szene.fokusGenau();
    } else if (zeiger.size === 2) {
      const p = [...zeiger.values()];
      startAbstand = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    }
  });

  leinwand.addEventListener('pointermove', (ev) => {
    if (!zeiger.has(ev.pointerId)) return;
    zeiger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (zeiger.size >= 2) {
      const p = [...zeiger.values()];
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (startAbstand > 10) {
        Szene.zoome(startAbstand / Math.max(10, d));
        startAbstand = d;
      }
      bewegt = true;
      return;
    }
    if (!zieht) return;
    const dy = ev.clientY - startY;
    const dx = ev.clientX - startX;
    if (Math.abs(dy) > 8 || Math.abs(dx) > 10) bewegt = true;
    Szene.setzeFokus(startFokus + dy / proEtage());
  });

  function hoch(ev) {
    zeiger.delete(ev.pointerId);
    if (zeiger.size === 0 && zieht) {
      zieht = false;
      if (!bewegt) tipp(ev.clientX, ev.clientY);
    }
  }
  leinwand.addEventListener('pointerup', hoch);
  leinwand.addEventListener('pointercancel', hoch);
  leinwand.addEventListener('pointerleave', (ev) => { if (zeiger.size <= 1) { zeiger.delete(ev.pointerId); zieht = false; } });

  leinwand.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    if (ev.ctrlKey) Szene.zoome(ev.deltaY > 0 ? 1.08 : 0.93);
    else Szene.scrolle(ev.deltaY > 0 ? -0.5 : 0.5);
  }, { passive: false });

  window.addEventListener('resize', () => Szene.passeGroesseAn());
  window.addEventListener('orientationchange', () => setTimeout(() => Szene.passeGroesseAn(), 250));

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowUp') Szene.scrolle(1);
    if (ev.key === 'ArrowDown') Szene.scrolle(-1);
    if (ev.key === '+') Szene.zoome(0.9);
    if (ev.key === '-') Szene.zoome(1.1);
    if (ev.key === ' ') { const b = S.allesAbholen(); if (b > 0) UI.flieger('+' + b.toFixed(0)); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) speichern(true);
    else {
      const o = wiederEinstieg();
      const t = offlineText(o);
      if (t) UI.meldung('Zurück! ' + t.replace(/<[^>]+>/g, ''), 'gut');
      S.zustand.zuletzt = Date.now();
    }
  });
  window.addEventListener('pagehide', () => speichern(true));
  window.addEventListener('beforeunload', () => speichern(true));
}

function tipp(x, y) {
  const t = Szene.etageUnter(x, y);
  if (!t) return;
  const s = S.etageStand(t.id);
  const i = ETAGEN.findIndex((e) => e.id === t.id);
  if (s && s.frei && s.gefuellt > 0) {
    const betrag = S.abholen(t.id);
    UI.flieger('+' + Math.round(betrag).toLocaleString('de-DE') + ' K', { x, y });
    return;
  }
  Szene.setzeFokus(i);
}

/* ------------------------------------------------------------------ *
 * Taktgeber                                                          *
 * ------------------------------------------------------------------ */
function taktGeber() {
  let letzte = performance.now();
  function rahmen(jetzt) {
    const dt = Math.min(0.5, (jetzt - letzte) / 1000);
    letzte = jetzt;
    S.takt(dt);
    Szene.takt(dt);
    UI.aktualisiere(dt);
    taktSpeichern(dt);
    requestAnimationFrame(rahmen);
  }
  requestAnimationFrame(rahmen);
}

/* Dienst-Arbeiter für Offline-Betrieb (nur im Browser, nicht in der App:
   dort liefert die Hülle die Dateien selbst aus) */
if ('serviceWorker' in navigator && !window.MKAPP && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

start();
