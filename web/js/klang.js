/* Kurze Töne über die Web-Audio-Schnittstelle – keine Dateien, kein Nachladen.
 * Standardmäßig aus; wird im Menü eingeschaltet. */
import { zustand, auf } from './spiel.js';

let hof = null;
let staerke = null;

function start() {
  if (hof) return hof;
  const H = window.AudioContext || window.webkitAudioContext;
  if (!H) return null;
  try {
    hof = new H();
    staerke = hof.createGain();
    staerke.gain.value = 0.22;
    staerke.connect(hof.destination);
  } catch (f) { hof = null; }
  return hof;
}

function an() { return zustand.einstellungen && zustand.einstellungen.ton; }

function ton(frequenz, dauer, art = 'sine', lautheit = 1, verzug = 0) {
  if (!an()) return;
  const h = start();
  if (!h) return;
  if (h.state === 'suspended') h.resume().catch(() => {});
  const o = h.createOscillator();
  const g = h.createGain();
  o.type = art;
  o.frequency.value = frequenz;
  const t = h.currentTime + verzug;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.3 * lautheit), t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  o.connect(g); g.connect(staerke);
  o.start(t);
  o.stop(t + dauer + 0.02);
}

export function klangAnbinden() {
  // Erst nach einer Berührung darf Ton laufen (Browserregel)
  const wecken = () => { if (an()) start(); };
  window.addEventListener('pointerdown', wecken, { once: false, passive: true });

  auf('abgeholt', () => { ton(880, 0.09, 'triangle'); ton(1320, 0.08, 'triangle', 0.7, 0.05); });
  auf('etage-ausgebaut', () => { ton(520, 0.1, 'square', 0.5); ton(780, 0.12, 'square', 0.5, 0.08); });
  auf('etage-frei', () => { [523, 659, 784, 1047].forEach((f, i) => ton(f, 0.16, 'triangle', 0.8, i * 0.09)); });
  auf('ausgeruekt', () => { for (let i = 0; i < 4; i++) { ton(740, 0.18, 'sawtooth', 0.35, i * 0.34); ton(560, 0.18, 'sawtooth', 0.35, i * 0.34 + 0.17); } });
  auf('einsatz-fertig', () => { [659, 988].forEach((f, i) => ton(f, 0.18, 'triangle', 0.9, i * 0.1)); });
  auf('orden', () => { [784, 1047, 1319].forEach((f, i) => ton(f, 0.22, 'sine', 1, i * 0.12)); });
  auf('boost', () => { for (let i = 0; i < 6; i++) { ton(880, 0.14, 'square', 0.3, i * 0.26); ton(660, 0.14, 'square', 0.3, i * 0.26 + 0.13); } });
  auf('fahrzeug-neu', () => { ton(330, 0.2, 'sawtooth', 0.6); ton(440, 0.25, 'sawtooth', 0.6, 0.15); });
  auf('umzug', () => { [523, 659, 784, 1047, 1319].forEach((f, i) => ton(f, 0.25, 'sine', 1, i * 0.14)); });
}
