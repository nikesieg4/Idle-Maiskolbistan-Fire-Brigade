/* 3D-Szene: aufgeschnittene Feuerwache Maisburg-Mitte
 * Senkrecht scrollbare Etagen wie in Idle Bank Tycoon / Idle Fire Station.
 */
import * as THREE from './vendor/three.module.min.js';
import { ETAGEN, FAHRZEUGE } from './daten.js';
import { zustand, etageStand, etageDaten, fahrzeugDaten, melde, auf } from './spiel.js';
import {
  FARBEN, box, rohr, mat, kasten, figur, figurTakt, moebel, stadt, strasse,
  laterne, hallentor, schriftTextur,
} from './bauteile.js';
import { baueFahrzeug, blaulichtTakt } from './fahrzeuge3d.js';

export const BREITE = 11;
export const TIEFE = 10;
export const ETAGE_H = 3.4;

let renderer, scene, camera, uhr;
let gebaeude, huelle, etagenGruppen = [], bauplatz, stadtGruppe, strasseGruppe;
let fahrzeugObjekte = new Map();   // id -> { gruppe, halle, platz }
let figuren = [];
let laternen = [];
let verkehr = [];
let sonne, himmelLicht, fuellLicht;
let fokus = 0;                     // Fokus-Etage (Fließkommazahl)
let zielFokus = 0;
let abstand = 23, zielAbstand = 23;
let tagzeit = 0.28;                // 0..1 (0.25 = Mittag)
let laufzeit = 0;
let treffer = [];                  // unsichtbare Flächen zum Antippen
let bereit = false;
let qualitaet = 1;
let flagge = null;

export function istBereit() { return bereit; }

/* ------------------------------------------------------------------ *
 * Aufbau                                                             *
 * ------------------------------------------------------------------ */
export function starte(leinwand) {
  renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
  qualitaet = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(qualitaet);
  renderer.setSize(leinwand.clientWidth, leinwand.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xBFD9EE, 70, 190);
  uhr = new THREE.Clock();

  camera = new THREE.PerspectiveCamera(42, leinwand.clientWidth / Math.max(1, leinwand.clientHeight), 0.3, 320);

  himmelLicht = new THREE.HemisphereLight(0xDCEBFA, 0x6B6257, 0.95);
  scene.add(himmelLicht);
  sonne = new THREE.DirectionalLight(0xFFF3DC, 1.15);
  sonne.position.set(14, 26, 20);
  scene.add(sonne);
  fuellLicht = new THREE.DirectionalLight(0xBFD4E8, 0.42);
  fuellLicht.position.set(-16, 10, 14);
  scene.add(fuellLicht);

  // Himmel als großer Verlaufs-Hintergrund
  const himmel = new THREE.Mesh(
    new THREE.SphereGeometry(230, 16, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { oben: { value: new THREE.Color(0x3E8FD0) }, unten: { value: new THREE.Color(0xD6ECFB) } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 oben; uniform vec3 unten; varying float h; void main(){ gl_FragColor = vec4(mix(unten, oben, clamp(h*1.1+0.12,0.0,1.0)), 1.0); }',
    }),
  );
  himmel.name = 'himmel';
  scene.add(himmel);

  // Boden
  const boden = box(400, 0.3, 400, 0x6E7A63, 0, -0.3, 0);
  scene.add(boden);

  stadtGruppe = stadt();
  scene.add(stadtGruppe);
  strasseGruppe = strasse(BREITE);
  scene.add(strasseGruppe);

  for (const x of [-BREITE / 2 - 4, BREITE / 2 + 4, -BREITE / 2 - 20, BREITE / 2 + 20]) {
    const l = laterne(x, 12.4);
    laternen.push(l);
    scene.add(l);
  }
  baueVerkehr();

  gebaeude = new THREE.Group();
  scene.add(gebaeude);
  baueEtagen();
  baueFahrzeuge();

  bereit = true;
  passeGroesseAn();
  zielFokus = fokus = 0;
  setzeKamera(1);

  auf('etage-frei', () => { baueEtagen(); baueFahrzeuge(); });
  auf('fahrzeug-neu', () => baueFahrzeuge());
  auf('neu-geladen', () => { baueEtagen(); baueFahrzeuge(); });
  auf('etage-ausgebaut', ({ id }) => leuteAnpassen(id));
  return { scene, camera, renderer };
}

/* Außenhülle: Sockel, Seitenwände, Dachkante, Schriftzug.
 * Sie wächst mit den freigeschalteten Etagen mit. */
function baueHuelle() {
  if (huelle) { gebaeude.remove(huelle); }
  huelle = new THREE.Group();
  gebaeude.add(huelle);
  const frei = Math.max(1, zustand.etagen.filter((e) => e.frei).length);
  const h = Math.min(ETAGEN.length, frei + 1) * ETAGE_H;
  // Sockel
  huelle.add(box(BREITE + 1.2, 0.5, TIEFE + 1.0, 0x8A8178, 0, 0.0, -0.2));
  // Rückwand
  huelle.add(box(BREITE + 0.6, h + 0.6, 0.35, 0xE4DCCD, 0, h / 2, -TIEFE / 2 - 0.15));
  // Seitenwände
  for (const seite of [-1, 1]) {
    huelle.add(box(0.35, h + 0.6, TIEFE + 0.3, 0xE9E1D2, seite * (BREITE / 2 + 0.17), h / 2, 0));
    // roter Streifen außen
    huelle.add(box(0.4, 0.5, TIEFE + 0.34, FARBEN.rot, seite * (BREITE / 2 + 0.18), 1.1, 0));
  }
  // Schriftzug FEUERWEHR über der Halle
  const schild = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 0.62),
    new THREE.MeshBasicMaterial({ map: schriftTextur('FEUERWEHR', '#B0263A', '#F3DE95') }),
  );
  schild.position.set(0, ETAGE_H - 0.14, TIEFE / 2 + 0.24);
  huelle.add(schild);
  huelle.add(box(BREITE + 0.3, 0.72, 0.18, 0x2B0509, 0, ETAGE_H - 0.14, TIEFE / 2 + 0.16));
  // Blaues Blinklicht über der Ausfahrt
  const ampelchen = box(0.5, 0.2, 0.14, 0x4C7BFF, BREITE / 2 - 0.8, ETAGE_H - 0.14, TIEFE / 2 + 0.26, { leuchtet: true });
  huelle.add(ampelchen);
}

function etageY(i) { return i * ETAGE_H; }

/** Eine Etage bauen (Boden, Wände, Möbel, Leute) */
function baueEtage(i) {
  const d = ETAGEN[i];
  const s = etageStand(d.id);
  const g = new THREE.Group();
  g.position.y = etageY(i);
  const istHalle = !!d.stellplaetze;

  // Bodenplatte
  g.add(box(BREITE, 0.28, TIEFE, istHalle ? FARBEN.bodenHalle : FARBEN.boden, 0, -0.14, 0));
  // Deckenplatte
  g.add(box(BREITE + 0.1, 0.22, TIEFE + 0.1, 0xDCD4C6, 0, ETAGE_H - 0.11, 0));
  // Rückwand innen
  g.add(box(BREITE - 0.1, ETAGE_H - 0.3, 0.12, istHalle ? 0xDAD3C6 : FARBEN.wand, 0, (ETAGE_H - 0.3) / 2, -TIEFE / 2 + 0.1));
  // Seitenwände innen
  for (const seite of [-1, 1]) {
    g.add(box(0.12, ETAGE_H - 0.3, TIEFE - 0.4, FARBEN.wand, seite * (BREITE / 2 - 0.1), (ETAGE_H - 0.3) / 2, -0.1));
  }
  // Fensterband in der Rückwand (außer Halle)
  if (!istHalle) {
    g.add(box(BREITE - 3.0, 1.1, 0.07, FARBEN.glas, 0, ETAGE_H * 0.58, -TIEFE / 2 + 0.17, { alpha: 0.55 }));
    for (let k = 0; k < 4; k++) g.add(box(0.1, 1.15, 0.1, FARBEN.wandDunkel, -4.5 + k * 3.0, ETAGE_H * 0.58, -TIEFE / 2 + 0.17));
  }
  // Vorderkante + Stützen
  g.add(box(BREITE + 0.3, 0.3, 0.3, 0xD6CDBE, 0, ETAGE_H - 0.15, TIEFE / 2 + 0.05));
  for (const seite of [-1, 1]) g.add(box(0.3, ETAGE_H, 0.3, 0xDDD4C4, seite * (BREITE / 2 + 0.05), ETAGE_H / 2, TIEFE / 2 + 0.05));

  // Deckenlampen
  for (const sx of [-4.4, 0, 4.4]) {
    const l = box(1.8, 0.08, 0.3, 0xFFF6E0, sx, ETAGE_H - 0.3, -0.4, { leuchtet: true });
    l.userData.lampe = true;
    g.add(l);
  }

  // Etagenschild an der Seitenwand
  const schild = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.46),
    new THREE.MeshBasicMaterial({ map: schriftTextur(d.kurz.toUpperCase(), '#2B0509', '#E3A50C') }),
  );
  schild.position.set(-BREITE / 2 + 0.2, ETAGE_H - 0.75, 1.6);
  schild.rotation.y = Math.PI / 2;
  g.add(schild);

  // Rutschstange durch die Etage (Feuerwache!)
  if (i > 0) {
    g.add(rohr(0.08, ETAGE_H, FARBEN.gold, BREITE / 2 - 1.6, ETAGE_H / 2, TIEFE / 2 - 1.3, 8));
  }

  // Treppe nach oben (Andeutung)
  if (i < ETAGEN.length - 1) {
    for (let k = 0; k < 7; k++) {
      g.add(box(1.3, 0.12, 0.34, 0xB8AFA2, -BREITE / 2 + 1.2, 0.2 + k * 0.42, TIEFE / 2 - 1.0 - k * 0.34));
    }
  }

  // Hallentore und Stellplätze
  const plaetze = [];
  if (istHalle) {
    const n = d.stellplaetze;
    const breitePlatz = (BREITE - 1.2) / n;
    for (let k = 0; k < n; k++) {
      const x = -BREITE / 2 + 0.6 + breitePlatz * (k + 0.5);
      // Markierung auf dem Boden
      g.add(box(breitePlatz - 0.5, 0.02, TIEFE - 1.6, 0x3B4A43, x, 0.01, -0.2));
      g.add(box(breitePlatz - 0.6, 0.02, 0.12, FARBEN.gold, x, 0.02, -TIEFE / 2 + 1.0));
      // Tor (hochgezogen)
      const tor = hallentor(Math.min(3.6, breitePlatz - 0.3), ETAGE_H - 0.5);
      tor.position.set(x, 0, TIEFE / 2 - 0.06);
      tor.userData.tor.scale.y = 0.16;
      tor.userData.tor.position.y = ETAGE_H - 0.95;
      g.add(tor);
      plaetze.push({ x, z: -0.4 });
    }
  }

  // Möbel
  const m = moebel(d.typ, BREITE, TIEFE);
  g.add(m.gruppe);

  // Dach-Aufbauten
  if (d.dach) {
    const turm = new THREE.Group();
    turm.add(box(3.0, 7.0, 3.0, 0xE4DCCD, 0, 3.5, 0));
    turm.add(box(3.3, 0.3, 3.3, FARBEN.rot, 0, 7.1, 0));
    for (let k = 0; k < 3; k++) turm.add(box(0.9, 1.2, 0.08, FARBEN.glas, 0, 1.4 + k * 2.0, 1.52, { alpha: 0.6 }));
    turm.position.set(-BREITE / 2 + 2.6, ETAGE_H, -1.6);
    g.add(turm);
    // Fahnenmast mit Flagge Rot-Gold-Rot
    const mast = rohr(0.08, 6.0, 0xD8D2C4, BREITE / 2 - 1.8, ETAGE_H + 3.0, -1.0, 8);
    g.add(mast);
    const fl = new THREE.Group();
    fl.add(box(0.7, 1.2, 0.04, 0x7A0F1A, 0.35, 0, 0));
    fl.add(box(0.7, 1.2, 0.04, 0xC9A227, 1.05, 0, 0));
    fl.add(box(0.7, 1.2, 0.04, 0x7A0F1A, 1.75, 0, 0));
    fl.position.set(BREITE / 2 - 1.75, ETAGE_H + 5.2, -1.0);
    g.add(fl);
    flagge = fl;
    // Antennen
    for (const sx of [1.0, 2.0]) g.add(rohr(0.04, 2.4, 0x9AA3A8, sx, ETAGE_H + 1.2, -3.0, 6));
  }

  // Trefferfläche zum Antippen
  const tf = new THREE.Mesh(kasten(BREITE, ETAGE_H - 0.3, TIEFE), new THREE.MeshBasicMaterial({ visible: false }));
  tf.position.set(0, (ETAGE_H - 0.3) / 2, 0);
  tf.userData.etage = d.id;
  g.add(tf);
  treffer.push(tf);

  g.userData = { id: d.id, index: i, wege: m.wege, plaetze, leute: [] };
  return g;
}

/** Baustellen-Platzhalter über der obersten freien Etage */
function baueBauplatz(i) {
  const g = new THREE.Group();
  g.position.y = etageY(i);
  g.add(box(BREITE, 0.2, TIEFE, 0x7E756B, 0, -0.1, 0, { alpha: 0.95 }));
  // Gerüst
  for (const sx of [-BREITE / 2 + 0.5, -2.5, 2.5, BREITE / 2 - 0.5]) {
    for (const sz of [-TIEFE / 2 + 0.6, TIEFE / 2 - 0.6]) {
      g.add(rohr(0.07, 2.6, 0xC9A227, sx, 1.3, sz, 6));
    }
  }
  for (const sz of [-TIEFE / 2 + 0.6, TIEFE / 2 - 0.6]) {
    g.add(box(BREITE - 0.8, 0.07, 0.07, 0xC9A227, 0, 1.2, sz));
    g.add(box(BREITE - 0.8, 0.07, 0.07, 0xC9A227, 0, 2.4, sz));
  }
  // Baumaterial
  g.add(box(1.6, 0.5, 1.0, 0xB08968, -4.0, 0.25, 0.6));
  g.add(box(1.0, 0.7, 1.0, 0x9AA3A8, 3.4, 0.35, -1.2));
  // Schild
  const schild = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 0.9),
    new THREE.MeshBasicMaterial({ map: schriftTextur('BAUPLATZ', '#E3A50C', '#2B0509') }),
  );
  schild.position.set(0, 1.5, TIEFE / 2 - 0.4);
  g.add(schild);
  const tf = new THREE.Mesh(kasten(BREITE, 2.6, TIEFE), new THREE.MeshBasicMaterial({ visible: false }));
  tf.position.set(0, 1.3, 0);
  tf.userData.etage = ETAGEN[i].id;
  tf.userData.bauplatz = true;
  g.add(tf);
  treffer.push(tf);
  return g;
}

/** Alle freien Etagen (neu) bauen */
export function baueEtagen() {
  for (const g of etagenGruppen) { gebaeude.remove(g); entsorge(g); }
  if (bauplatz) { gebaeude.remove(bauplatz); entsorge(bauplatz); bauplatz = null; }
  etagenGruppen = [];
  treffer = [];
  figuren = [];

  ETAGEN.forEach((d, i) => {
    const s = etageStand(d.id);
    if (!s || !s.frei) return;
    const g = baueEtage(i);
    gebaeude.add(g);
    etagenGruppen.push(g);
    leuteAnpassen(d.id);
  });
  baueHuelle();
  const naechste = ETAGEN.findIndex((d) => { const s = etageStand(d.id); return s && !s.frei; });
  if (naechste >= 0) {
    bauplatz = baueBauplatz(naechste);
    gebaeude.add(bauplatz);
  }
  melde('szene-neu');
}

function entsorge(g) {
  g.traverse((k) => {
    if (k.isMesh) {
      if (k.geometry && !k.geometry.userData.geteilt) { /* geteilte Geometrien bleiben */ }
    }
  });
}

/** Figuren einer Etage an die Stufe anpassen */
export function leuteAnpassen(id) {
  const g = etagenGruppen.find((x) => x.userData.id === id);
  if (!g) return;
  const d = etageDaten(id); const s = etageStand(id);
  const soll = Math.min(6, (d.personal || 2) + Math.floor(Math.min(4, s.stufe / 25)));
  const leute = g.userData.leute;
  while (leute.length > soll) { const f = leute.pop(); g.remove(f); figuren = figuren.filter((x) => x !== f); }
  while (leute.length < soll) {
    const jacke = [0x23303C, 0x2B3A47, 0x8E2231, 0x1F2A36][leute.length % 4];
    const f = figur({ jacke, helm: Math.random() < 0.55, groesse: 0.95 + Math.random() * 0.12 });
    const wege = g.userData.wege;
    const a = wege[Math.floor(Math.random() * wege.length)];
    const b = wege[Math.floor(Math.random() * wege.length)];
    f.position.set(a[0], 0, a[1]);
    f.userData.basisY = 0;
    f.userData.von = new THREE.Vector3(a[0], 0, a[1]);
    f.userData.nach = new THREE.Vector3(b[0] + (Math.random() - 0.5) * 2.5, 0, b[1] + (Math.random() - 0.5) * 1.2);
    f.userData.t = Math.random();
    f.userData.pause = Math.random() * 3;
    f.userData.tempo = 0.5 + Math.random() * 0.5;
    g.add(f);
    leute.push(f);
    figuren.push(f);
  }
}

/* ------------------------------------------------------------------ *
 * Fahrzeuge                                                          *
 * ------------------------------------------------------------------ */
export function baueFahrzeuge() {
  // alte entfernen
  for (const [id, o] of fahrzeugObjekte) { if (o.gruppe.parent) o.gruppe.parent.remove(o.gruppe); }
  fahrzeugObjekte.clear();

  const belegt = new Map();
  for (const d of FAHRZEUGE) {
    if (!zustand.fahrzeuge[d.id]) continue;
    const etg = etagenGruppen.find((g) => g.userData.id === d.halle);
    if (!etg) continue;
    const plaetze = etg.userData.plaetze || [];
    const n = belegt.get(d.halle) || 0;
    if (n >= plaetze.length) continue;          // Halle voll – Fahrzeug steht „ausgelagert“
    belegt.set(d.halle, n + 1);
    const g = baueFahrzeuge_eines(d);
    scene.add(g);
    fahrzeugObjekte.set(d.id, {
      gruppe: g,
      etageIndex: etg.userData.index,
      platz: plaetze[n],
      richtung: n % 2 ? 1 : -1,
    });
  }
}

function baueFahrzeuge_eines(d) {
  const g = baueFahrzeug(d.bauplan, d.farbe);
  g.userData.art = d.id;
  return g;
}

/* Position eines Fahrzeugs aus dem Spielzustand berechnen */
function fahrzeugSetzen(id, o, dt) {
  const f = zustand.fahrzeuge[id];
  const d = fahrzeugDaten(id);
  const g = o.gruppe;
  const hy = etageY(o.etageIndex);
  const bx = o.platz.x; const bz = o.platz.z;
  const fahrtzeit = Math.max(1, d.fahrtzeit);
  const sichtbar = f.status !== 'einsatz';
  g.visible = sichtbar;
  g.userData.blinkt = f.status !== 'halle';
  if (!sichtbar) return;

  if (f.status === 'halle') {
    g.position.set(bx, hy, bz);
    g.rotation.y = 0;
    return;
  }
  let p = 1 - Math.max(0, Math.min(1, f.rest / fahrtzeit));
  if (f.status === 'rueck') p = 1 - p;   // Rückweg = gleicher Pfad, rückwärts

  // Abschnitt 1 (0–0.3): aus der Halle auf den Vorplatz
  // Abschnitt 2 (0.3–0.5): mit dem Fahrzeugaufzug auf Straßenniveau
  // Abschnitt 3 (0.5–1.0): über die Straße davon
  if (p < 0.3) {
    const q = p / 0.3;
    g.position.set(bx, hy, bz + q * (7.6 - bz));
    g.rotation.y = 0;
  } else if (p < 0.5) {
    const q = (p - 0.3) / 0.2;
    g.position.set(bx, hy * (1 - q), 7.6);
    g.rotation.y = 0;
  } else {
    const q = (p - 0.5) / 0.5;
    const zq = Math.min(1, q * 2.2);
    const z = 7.6 + zq * (17.5 - 7.6);
    const x = bx + Math.max(0, q - 0.35) / 0.65 * 60 * o.richtung;
    g.position.set(x, 0, z);
    g.rotation.y = THREE.MathUtils.lerp(0, o.richtung > 0 ? -Math.PI / 2 : Math.PI / 2, Math.min(1, Math.max(0, (q - 0.1) / 0.3)));
  }
}

/* Ziviler Verkehr auf der Straße */
function baueVerkehr() {
  const farben = [0x2F4F7F, 0xB0B4B8, 0x2E7D4F, 0x8E2231, 0xE3C84A, 0x3A3F46];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const farbe = farben[i % farben.length];
    const lang = i % 3 === 0 ? 5.4 : 4.2;
    g.add(box(1.9, 0.6, lang, farbe, 0, 0.62, 0));
    g.add(box(1.75, 0.55, lang * 0.5, farbe, 0, 1.15, -0.2));
    g.add(box(1.6, 0.4, 0.05, 0x27404E, 0, 1.18, lang * 0.25 - 0.2));
    for (const seite of [-1, 1]) for (const z of [lang / 2 - 1.1, -lang / 2 + 1.1]) {
      const r = rohr(0.34, 0.2, 0x1C1E22, seite * 0.95, 0.34, z, 10);
      r.rotation.z = Math.PI / 2;
      g.add(r);
    }
    const nachRechts = i % 2 === 0;
    g.rotation.y = nachRechts ? Math.PI / 2 : -Math.PI / 2;
    g.position.set(-60 + i * 22, 0, nachRechts ? 19.6 : 15.4);
    g.userData = { tempo: (nachRechts ? 1 : -1) * (5 + Math.random() * 4) };
    verkehr.push(g);
    scene.add(g);
  }
}

/* ------------------------------------------------------------------ *
 * Kamera                                                             *
 * ------------------------------------------------------------------ */
export function maxFokus() {
  const frei = zustand.etagen.filter((e) => e.frei).length;
  return Math.max(0, frei - 1 + 0.6);
}
export function setzeFokus(wert, sofort = false) {
  zielFokus = Math.max(-0.25, Math.min(maxFokus(), wert));
  if (sofort) { fokus = zielFokus; setzeKamera(1); }
}
export function fokusEtage() { return Math.round(fokus); }
export function fokusGenau() { return zielFokus; }
export function scrolle(delta) { setzeFokus(zielFokus + delta); }
export function zoome(faktor) { zielAbstand = Math.max(13, Math.min(42, zielAbstand * faktor)); }

let bildAnteil = 0.17;    // wie weit das Haus über die Etagenkarte rutscht (Anteil der Bildhöhe)
let seitVersatz = 0;      // im Querformat nach rechts, damit links die Etagenkarte Platz hat
function setzeKamera(anteil) {
  fokus += (zielFokus - fokus) * anteil;
  abstand += (zielAbstand - abstand) * anteil;
  const y = etageY(fokus) + 1.7;
  const gier = 0.30;
  camera.position.set(
    Math.sin(gier) * abstand * 0.9,
    y + abstand * 0.22,
    Math.cos(gier) * abstand,
  );
  const sichtHoehe = 2 * abstand * Math.tan(camera.fov * Math.PI / 360);
  camera.lookAt(seitVersatz, y - sichtHoehe * bildAnteil, -0.5);
}

export function passeGroesseAn() {
  if (!renderer) return;
  const c = renderer.domElement;
  const b = c.clientWidth || window.innerWidth;
  const h = c.clientHeight || window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualitaet));
  renderer.setSize(b, h, false);
  camera.aspect = b / Math.max(1, h);
  // Im Hochformat weiter weg, damit das Haus ganz ins Bild passt
  const hoch = h > b;
  camera.fov = hoch ? 48 : 40;
  camera.updateProjectionMatrix();
  bildAnteil = hoch ? 0.17 : 0.04;
  seitVersatz = hoch ? 0 : -3.2;
  // Abstand so wählen, dass das Haus quer ganz ins Bild passt und
  // immer mehrere Etagen zu sehen sind
  const tanV = Math.tan(camera.fov * Math.PI / 360);
  const quer = (BREITE + (hoch ? 8.4 : 7.0)) / (2 * tanV * camera.aspect);
  const hoch_ = (ETAGE_H * (hoch ? 4.0 : 5.2)) / (2 * tanV);
  zielAbstand = Math.max(14, Math.min(70, Math.max(quer, hoch_)));
}

/* Bildschirmposition einer Etage (für Körner-Blasen und Marken) */
export function punktAufEtage(id, hoehe = 1.8, xVersatz = 0) {
  const i = ETAGEN.findIndex((e) => e.id === id);
  if (i < 0 || !camera) return null;
  const v = new THREE.Vector3(xVersatz, etageY(i) + hoehe, TIEFE / 2 - 0.5);
  v.project(camera);
  const c = renderer.domElement;
  return {
    x: (v.x * 0.5 + 0.5) * c.clientWidth,
    y: (-v.y * 0.5 + 0.5) * c.clientHeight,
    sichtbar: v.z < 1,
  };
}

/* Antippen: welche Etage? */
const strahl = new THREE.Raycaster();
export function etageUnter(x, y) {
  if (!camera) return null;
  const c = renderer.domElement;
  const p = new THREE.Vector2((x / c.clientWidth) * 2 - 1, -(y / c.clientHeight) * 2 + 1);
  strahl.setFromCamera(p, camera);
  const tr = strahl.intersectObjects(treffer, false);
  if (!tr.length) return null;
  return { id: tr[0].object.userData.etage, bauplatz: !!tr[0].object.userData.bauplatz };
}

/* ------------------------------------------------------------------ *
 * Tag und Nacht                                                      *
 * ------------------------------------------------------------------ */
function tagNacht(dt) {
  tagzeit = (tagzeit + dt / 420) % 1;     // 7 Minuten je Tag
  const sonnenWinkel = tagzeit * Math.PI * 2;
  const hoehe = Math.sin(sonnenWinkel - Math.PI / 2) * 0.5 + 0.5;   // 0 Nacht … 1 Mittag
  const tag = Math.max(0, Math.min(1, (hoehe - 0.18) / 0.5));
  sonne.position.set(Math.cos(sonnenWinkel) * 30, 6 + hoehe * 34, 18 + Math.sin(sonnenWinkel) * 12);
  sonne.intensity = 0.25 + tag * 1.0;
  sonne.color.setHSL(0.09 + tag * 0.05, 0.55 - tag * 0.3, 0.55 + tag * 0.35);
  himmelLicht.intensity = 0.32 + tag * 0.66;
  fuellLicht.intensity = 0.14 + tag * 0.3;
  const himmel = scene.getObjectByName('himmel');
  if (himmel) {
    himmel.material.uniforms.oben.value.setHSL(0.6, 0.55, 0.08 + tag * 0.42);
    himmel.material.uniforms.unten.value.setHSL(0.58 - (1 - tag) * 0.06, 0.4 + (1 - tag) * 0.2, 0.12 + tag * 0.72);
  }
  if (scene.fog) scene.fog.color.setHSL(0.58, 0.35, 0.1 + tag * 0.65);
  // Fenster und Laternen an, wenn es dunkel wird
  const nacht = 1 - tag;
  for (const m of stadtGruppe.userData.nachtTeile) m.opacity = nacht * 0.95;
  for (const l of laternen) l.userData.licht.material.color.setScalar(0.25 + nacht * 0.75);
  gebaeude.traverse((k) => {
    if (k.userData && k.userData.lampe) k.material.color.setRGB(1, 0.96 - nacht * 0.04, 0.88 - nacht * 0.08);
  });
  renderer.setClearColor(new THREE.Color().setHSL(0.58, 0.4, 0.1 + tag * 0.6));
}

/* ------------------------------------------------------------------ *
 * Takt                                                               *
 * ------------------------------------------------------------------ */
export function takt(dt) {
  if (!bereit) return;
  laufzeit += dt;
  setzeKamera(Math.min(1, dt * 6));
  tagNacht(dt);

  // Leute laufen
  for (const f of figuren) {
    const u = f.userData;
    if (u.pause > 0) { u.pause -= dt; figurTakt(f, laufzeit, false); continue; }
    u.t += dt * u.tempo * 0.26;
    if (u.t >= 1) {
      u.t = 0;
      u.von.copy(u.nach);
      const g = f.parent;
      const wege = (g && g.userData.wege) || [[-2, 2], [2, 2]];
      const z = wege[Math.floor(Math.random() * wege.length)];
      u.nach.set(z[0] + (Math.random() - 0.5) * 3.0, 0, z[1] + (Math.random() - 0.5) * 1.4);
      u.pause = Math.random() * 2.5;
    }
    f.position.x = THREE.MathUtils.lerp(u.von.x, u.nach.x, u.t);
    f.position.z = THREE.MathUtils.lerp(u.von.z, u.nach.z, u.t);
    const dx = u.nach.x - u.von.x; const dz = u.nach.z - u.von.z;
    if (Math.abs(dx) + Math.abs(dz) > 0.05) f.rotation.y = Math.atan2(dx, dz);
    figurTakt(f, laufzeit, true);
  }

  // Fahrzeuge
  for (const [id, o] of fahrzeugObjekte) {
    fahrzeugSetzen(id, o, dt);
    blaulichtTakt(o.gruppe, laufzeit);
    // Drehleiter/Teleskop/Kran drehen beim Einsatz leicht
    const dreh = o.gruppe.userData.dreh;
    if (dreh) dreh.rotation.y = Math.sin(laufzeit * 0.4) * 0.12;
  }

  // Verkehr
  for (const v of verkehr) {
    v.position.x += v.userData.tempo * dt;
    if (v.userData.tempo > 0 && v.position.x > 70) v.position.x = -70;
    if (v.userData.tempo < 0 && v.position.x < -70) v.position.x = 70;
  }

  // Flagge wehen
  if (flagge) flagge.rotation.y = Math.sin(laufzeit * 1.2) * 0.12;

  // Bildschirme flimmern
  if (Math.floor(laufzeit * 3) % 7 === 0) {
    gebaeude.traverse((k) => {
      if (k.userData && k.userData.flimmert) k.material.color.setHSL(0.56, 0.5, 0.35 + Math.random() * 0.2);
    });
  }

  // Ampel an der Ausfahrt rot, wenn ein Fahrzeug ausrückt
  const raus = [...fahrzeugObjekte.keys()].some((id) => zustand.fahrzeuge[id] && zustand.fahrzeuge[id].status !== 'halle');
  const ampel = strasseGruppe.userData.ampel;
  if (ampel) ampel.material.color.setHex(raus ? 0xFF4433 : 0x3A2A22);

  renderer.render(scene, camera);
}
