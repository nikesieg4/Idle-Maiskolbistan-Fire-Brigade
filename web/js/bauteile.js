/* Bauteile für die 3D-Feuerwache: Material, Möbel, Figuren, Stadt
 * Alles aus einfachen Körpern – damit es auch auf älteren Handys läuft.
 */
import * as THREE from './vendor/three.module.min.js';

export const FARBEN = {
  wand: 0xEDE6DA,
  wandDunkel: 0xD8CFC0,
  boden: 0x8C8378,
  bodenHalle: 0x46514B,
  decke: 0xF4EFE6,
  rot: 0xB0263A,
  rotHell: 0xC8102E,
  gold: 0xE3A50C,
  creme: 0xF3DE95,
  stahl: 0x9AA3A8,
  dunkel: 0x24262E,
  holz: 0x8B5E34,
  glas: 0xA8CBE0,
  blau: 0x1E6BD8,
  weiss: 0xF4F4F2,
  gruen: 0x2E7D4F,
  asphalt: 0x3A3B40,
  gehweg: 0x6E6A66,
};

const mats = new Map();
export function mat(farbe, opt = {}) {
  const key = farbe + '|' + JSON.stringify(opt);
  if (mats.has(key)) return mats.get(key);
  let m;
  if (opt.leuchtet) {
    m = new THREE.MeshBasicMaterial({ color: farbe, transparent: !!opt.alpha, opacity: opt.alpha ?? 1 });
  } else {
    m = new THREE.MeshLambertMaterial({
      color: farbe,
      transparent: !!opt.alpha,
      opacity: opt.alpha ?? 1,
      emissive: opt.emissive ?? 0x000000,
      side: opt.beidseitig ? THREE.DoubleSide : THREE.FrontSide,
    });
  }
  mats.set(key, m);
  return m;
}

const geoCache = new Map();
export function kasten(b, h, t) {
  const key = `k${b.toFixed(3)},${h.toFixed(3)},${t.toFixed(3)}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(b, h, t));
  return geoCache.get(key);
}
export function zylinder(r, h, seiten = 10) {
  const key = `z${r.toFixed(3)},${h.toFixed(3)},${seiten}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.CylinderGeometry(r, r, h, seiten));
  return geoCache.get(key);
}
export function kugel(r, seiten = 8) {
  const key = `s${r.toFixed(3)},${seiten}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.SphereGeometry(r, seiten, Math.max(4, seiten / 2)));
  return geoCache.get(key);
}

/** Schnell ein Kasten-Mesh bauen */
export function box(b, h, t, farbe, x = 0, y = 0, z = 0, opt = {}) {
  const m = new THREE.Mesh(kasten(b, h, t), mat(farbe, opt));
  m.position.set(x, y, z);
  return m;
}
export function rohr(r, h, farbe, x = 0, y = 0, z = 0, seiten = 10, opt = {}) {
  const m = new THREE.Mesh(zylinder(r, h, seiten), mat(farbe, opt));
  m.position.set(x, y, z);
  return m;
}

/* ------------------------------------------------------------------ *
 * Textur-Werkstatt (Canvas)                                          *
 * ------------------------------------------------------------------ */
function leinwand(b, h) {
  const c = document.createElement('canvas');
  c.width = b; c.height = h;
  return { c, g: c.getContext('2d') };
}
function textur(c, wiederholen) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (wiederholen) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wiederholen[0], wiederholen[1]); }
  t.anisotropy = 2;
  return t;
}

let schriftTexturen = new Map();
/** Weiße Aufschrift auf farbigem Grund – z. B. FEUERWEHR auf der Fahrzeugseite */
export function schriftTextur(text, grund = '#C8102E', farbe = '#FFFFFF') {
  const key = text + grund + farbe;
  if (schriftTexturen.has(key)) return schriftTexturen.get(key);
  const { c, g } = leinwand(256, 64);
  g.fillStyle = grund; g.fillRect(0, 0, 256, 64);
  g.fillStyle = farbe;
  g.font = 'bold 30px system-ui, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.letterSpacing = '3px';
  g.fillText(text, 128, 34);
  const t = textur(c);
  schriftTexturen.set(key, t);
  return t;
}

let fassadeTex = null;
/** Berliner Altbau-Fassade mit Fenstern */
export function fassadeTextur() {
  if (fassadeTex) return fassadeTex;
  const { c, g } = leinwand(128, 128);
  g.fillStyle = '#C9BBA7'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#BCAE9A';
  for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 3);
  for (let y = 8; y < 128; y += 32) {
    for (let x = 10; x < 128; x += 30) {
      g.fillStyle = '#4A525C'; g.fillRect(x, y, 16, 20);
      g.fillStyle = '#E8E2D6'; g.fillRect(x - 2, y + 20, 20, 3);
    }
  }
  fassadeTex = textur(c, [1, 1]);
  return fassadeTex;
}

let fensterNachtTex = null;
export function fensterNachtTextur() {
  if (fensterNachtTex) return fensterNachtTex;
  const { c, g } = leinwand(128, 128);
  g.fillStyle = '#000000'; g.fillRect(0, 0, 128, 128);
  for (let y = 8; y < 128; y += 32) {
    for (let x = 10; x < 128; x += 30) {
      if (Math.random() < 0.45) {
        g.fillStyle = Math.random() < 0.3 ? '#FFD27A' : '#FFE9B0';
        g.fillRect(x, y, 16, 20);
      }
    }
  }
  fensterNachtTex = textur(c, [1, 1]);
  return fensterNachtTex;
}

/* ------------------------------------------------------------------ *
 * Figuren: Feuerwehrleute                                            *
 * ------------------------------------------------------------------ */
const HAUT = [0xE8B38A, 0xC98A5E, 0x8D5A33, 0xF0C9A8];
export function figur(opt = {}) {
  const g = new THREE.Group();
  const jacke = opt.jacke ?? 0x23303C;
  const haut = HAUT[Math.floor(Math.random() * HAUT.length)];
  // Beine
  const beine = box(0.26, 0.42, 0.2, 0x1B2430, 0, 0.21, 0);
  g.add(beine);
  // Rumpf
  const rumpf = box(0.34, 0.46, 0.24, jacke, 0, 0.66, 0);
  g.add(rumpf);
  // Reflexstreifen
  g.add(box(0.345, 0.05, 0.245, 0xF3DE95, 0, 0.6, 0, { emissive: 0x3A3415 }));
  // Arme
  const armL = box(0.09, 0.4, 0.12, jacke, -0.21, 0.66, 0);
  const armR = box(0.09, 0.4, 0.12, jacke, 0.21, 0.66, 0);
  g.add(armL, armR);
  // Kopf
  const kopf = new THREE.Mesh(kugel(0.14, 8), mat(haut));
  kopf.position.set(0, 1.0, 0);
  g.add(kopf);
  // Helm (Feuerwehr: in Berlin golden/weiß, hier messing)
  if (opt.helm !== false) {
    const helm = new THREE.Mesh(kugel(0.165, 8), mat(opt.helmFarbe ?? 0xC9A227));
    helm.scale.set(1, 0.72, 1.12);
    helm.position.set(0, 1.06, 0.01);
    g.add(helm);
    g.add(box(0.3, 0.03, 0.1, opt.helmFarbe ?? 0xC9A227, 0, 1.0, 0.13));
  }
  g.userData.teile = { beine, armL, armR, rumpf, kopf };
  g.scale.setScalar(opt.groesse ?? 1);
  return g;
}

/** Figur laufen lassen (Arme/Beine schwingen) */
export function figurTakt(f, t, geht) {
  const p = f.userData.teile;
  if (!p) return;
  if (geht) {
    const s = Math.sin(t * 9);
    p.armL.rotation.x = s * 0.7;
    p.armR.rotation.x = -s * 0.7;
    f.position.y = f.userData.basisY + Math.abs(Math.sin(t * 9)) * 0.035;
  } else {
    p.armL.rotation.x *= 0.9; p.armR.rotation.x *= 0.9;
    f.position.y = f.userData.basisY;
  }
}

/* ------------------------------------------------------------------ *
 * Möbel je Raumtyp                                                   *
 * ------------------------------------------------------------------ */
function spind(x, z, farbe = 0x9A2430) {
  const g = new THREE.Group();
  g.add(box(0.6, 1.8, 0.45, farbe, 0, 0.9, 0));
  g.add(box(0.03, 1.7, 0.02, 0x2B2B2B, 0, 0.9, 0.235));
  g.add(box(0.1, 0.1, 0.03, FARBEN.gold, 0.18, 1.0, 0.24));
  g.position.set(x, 0, z);
  return g;
}

function bett(x, z, drehung = 0) {
  const g = new THREE.Group();
  g.add(box(0.95, 0.22, 2.0, 0x6E7681, 0, 0.3, 0));
  g.add(box(0.9, 0.16, 1.9, 0xF2EDE2, 0, 0.47, 0));
  g.add(box(0.85, 0.1, 0.5, 0xB0263A, 0, 0.56, -0.6));
  g.add(box(0.5, 0.12, 0.3, 0xFFFFFF, 0, 0.56, 0.75));
  g.add(box(0.98, 0.5, 0.08, 0x4E5660, 0, 0.3, -1.0));
  g.position.set(x, 0, z);
  g.rotation.y = drehung;
  return g;
}

function tisch(x, z, b = 1.6, t = 0.9, farbe = 0x9C7148) {
  const g = new THREE.Group();
  g.add(box(b, 0.08, t, farbe, 0, 0.76, 0));
  const bx = b / 2 - 0.1; const bz = t / 2 - 0.1;
  for (const [sx, sz] of [[-bx, -bz], [bx, -bz], [-bx, bz], [bx, bz]]) g.add(box(0.08, 0.76, 0.08, 0x6B6B6B, sx, 0.38, sz));
  g.position.set(x, 0, z);
  return g;
}

function stuhl(x, z, drehung = 0) {
  const g = new THREE.Group();
  g.add(box(0.42, 0.06, 0.42, 0x2F3A45, 0, 0.45, 0));
  g.add(box(0.42, 0.5, 0.06, 0x2F3A45, 0, 0.7, -0.18));
  for (const [sx, sz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) g.add(box(0.05, 0.45, 0.05, 0x8A8A8A, sx, 0.22, sz));
  g.position.set(x, 0, z);
  g.rotation.y = drehung;
  return g;
}

function bildschirm(x, y, z, b = 0.9, h = 0.55, drehung = 0) {
  const g = new THREE.Group();
  g.add(box(b, h, 0.05, 0x15171C, 0, 0, 0));
  const s = box(b - 0.08, h - 0.08, 0.01, 0x2B6FA8, 0, 0, 0.032, { leuchtet: true });
  s.userData.flimmert = true;
  g.add(s);
  g.position.set(x, y, z);
  g.rotation.y = drehung;
  return g;
}

function pflanze(x, z) {
  const g = new THREE.Group();
  g.add(rohr(0.17, 0.3, 0xA0522D, 0, 0.15, 0, 8));
  const b = new THREE.Mesh(kugel(0.34, 7), mat(0x2E7D4F));
  b.position.y = 0.62; b.scale.set(1, 1.25, 1);
  g.add(b);
  g.position.set(x, 0, z);
  return g;
}

/** Rollladen-Hallentor */
export function hallentor(breite, hoehe) {
  const g = new THREE.Group();
  const tor = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    tor.add(box(breite, hoehe / 9 - 0.025, 0.1, i % 2 ? 0xE2E2DF : 0xD2D2CE, 0, hoehe / 9 * (i + 0.5), 0));
  }
  const fenster = box(breite * 0.8, 0.3, 0.12, FARBEN.glas, 0, hoehe * 0.74, 0.01, { alpha: 0.8 });
  tor.add(fenster);
  g.add(tor);
  g.userData.tor = tor;
  g.userData.hoehe = hoehe;
  // Rahmen
  g.add(box(0.12, hoehe + 0.2, 0.22, FARBEN.rot, -breite / 2 - 0.06, (hoehe + 0.2) / 2, 0));
  g.add(box(0.12, hoehe + 0.2, 0.22, FARBEN.rot, breite / 2 + 0.06, (hoehe + 0.2) / 2, 0));
  g.add(box(breite + 0.36, 0.16, 0.22, FARBEN.rot, 0, hoehe + 0.18, 0));
  return g;
}

/** Möblierung einer Etage. Liefert { gruppe, wege: [[x,z],...] } */
export function moebel(typ, breite, tiefe) {
  const g = new THREE.Group();
  const wege = [];
  const linksX = -breite / 2 + 1.1;
  const rechtsX = breite / 2 - 1.1;

  switch (typ) {
    case 'halle':
    case 'technik':
    case 'hoehe': {
      // Werkbank hinten, Schlauchregale, Hydrantenschrank
      g.add(box(breite - 1.6, 0.8, 0.5, 0x6C737B, 0, 0.4, -tiefe / 2 + 0.4));
      g.add(box(breite - 1.6, 0.06, 0.52, 0xB9BEC4, 0, 0.83, -tiefe / 2 + 0.4));
      for (let i = 0; i < 5; i++) {
        g.add(rohr(0.22, 0.14, i % 2 ? 0xD8D2C4 : 0xBFB8A8, -breite / 2 + 1.0 + i * 0.55, 1.05, -tiefe / 2 + 0.42, 10));
      }
      g.add(box(0.7, 1.1, 0.3, FARBEN.rot, rechtsX, 0.55, -tiefe / 2 + 0.3));
      g.add(box(0.5, 0.5, 0.06, FARBEN.weiss, rechtsX, 0.75, -tiefe / 2 + 0.47));
      wege.push([-breite / 2 + 1.5, tiefe / 2 - 1.2], [breite / 2 - 1.5, tiefe / 2 - 1.2]);
      break;
    }
    case 'umkleide': {
      for (let i = 0; i < 7; i++) g.add(spind(-breite / 2 + 1.0 + i * 0.68, -tiefe / 2 + 0.5));
      g.add(box(2.6, 0.12, 0.4, 0x8B5E34, 1.5, 0.45, 0.6));
      for (const [sx] of [[0.4], [2.6]]) g.add(box(0.1, 0.45, 0.38, 0x6B6B6B, sx, 0.22, 0.6));
      // Atemschutzgeräte auf Regal
      g.add(box(3.0, 0.1, 0.5, 0x7A7F86, rechtsX - 1.2, 1.3, -tiefe / 2 + 0.4));
      for (let i = 0; i < 4; i++) g.add(box(0.3, 0.55, 0.22, 0x2B2F36, rechtsX - 2.4 + i * 0.75, 1.63, -tiefe / 2 + 0.4));
      wege.push([-1.5, tiefe / 2 - 1.3], [2.5, tiefe / 2 - 1.3]);
      break;
    }
    case 'werkstatt': {
      g.add(box(breite - 2.5, 0.85, 0.7, 0x5E6670, -0.5, 0.42, -tiefe / 2 + 0.5));
      g.add(box(breite - 2.5, 0.07, 0.74, 0xC3C8CE, -0.5, 0.86, -tiefe / 2 + 0.5));
      // Werkzeugtafel
      g.add(box(3.2, 1.2, 0.06, 0xB0263A, -0.5, 1.8, -tiefe / 2 + 0.12));
      for (let i = 0; i < 8; i++) g.add(box(0.1, 0.5, 0.05, 0xDDDDDD, -1.8 + i * 0.4, 1.8, -tiefe / 2 + 0.17));
      // Schlauchwaschanlage
      g.add(box(1.6, 1.3, 1.0, 0x3F5E52, rechtsX - 0.4, 0.65, -0.4));
      g.add(rohr(0.5, 0.2, 0xD8D2C4, rechtsX - 0.4, 1.45, -0.4, 12));
      wege.push([-2.0, tiefe / 2 - 1.2], [1.8, tiefe / 2 - 1.2]);
      break;
    }
    case 'kueche': {
      // Küchenzeile
      g.add(box(breite / 2, 0.9, 0.65, 0xE6E1D6, linksX + 1.6, 0.45, -tiefe / 2 + 0.45));
      g.add(box(breite / 2, 0.08, 0.68, 0x3C4650, linksX + 1.6, 0.93, -tiefe / 2 + 0.45));
      g.add(box(0.6, 0.5, 0.5, 0x9AA3A8, linksX + 0.2, 1.2, -tiefe / 2 + 0.45));
      g.add(box(0.8, 1.9, 0.6, 0xC3C8CE, linksX - 0.6, 0.95, -tiefe / 2 + 0.45));
      g.add(tisch(1.6, 0.4, 2.4, 1.1));
      g.add(stuhl(0.7, 1.2, 0), stuhl(2.5, 1.2, 0), stuhl(0.7, -0.4, Math.PI), stuhl(2.5, -0.4, Math.PI));
      g.add(pflanze(rechtsX, tiefe / 2 - 0.8));
      wege.push([-3.0, tiefe / 2 - 1.2], [0.4, tiefe / 2 - 1.4]);
      break;
    }
    case 'ruheraum': {
      g.add(bett(linksX + 0.4, -tiefe / 2 + 1.3), bett(linksX + 2.1, -tiefe / 2 + 1.3), bett(rechtsX - 1.2, -tiefe / 2 + 1.3));
      g.add(box(0.5, 0.55, 0.45, 0x8B5E34, linksX + 1.25, 0.28, -tiefe / 2 + 0.6));
      g.add(rohr(0.1, 0.35, FARBEN.gold, linksX + 1.25, 0.72, -tiefe / 2 + 0.6, 8, { leuchtet: true }));
      g.add(pflanze(rechtsX, tiefe / 2 - 0.9));
      wege.push([-2.0, tiefe / 2 - 1.1], [2.4, tiefe / 2 - 1.1]);
      break;
    }
    case 'sport': {
      // Laufband
      const lauf = new THREE.Group();
      lauf.add(box(0.9, 0.2, 1.8, 0x2B2F36, 0, 0.12, 0));
      lauf.add(box(0.8, 0.05, 1.5, 0x15171C, 0, 0.24, 0.05));
      lauf.add(box(0.9, 0.9, 0.08, 0x5E6670, 0, 0.6, -0.85));
      lauf.position.set(linksX + 0.4, 0, -tiefe / 2 + 1.4);
      g.add(lauf);
      // Hantelbank
      g.add(box(0.5, 0.12, 1.5, 0xB0263A, 0.6, 0.5, -0.2));
      for (const sx of [0.45, 0.75]) g.add(box(0.08, 0.5, 0.08, 0x6B6B6B, sx, 0.25, -0.2));
      const stange = rohr(0.04, 1.6, 0x9AA3A8, 0.6, 1.0, -0.8, 8); stange.rotation.z = Math.PI / 2; g.add(stange);
      for (const sx of [-0.1, 1.3]) { const sch = rohr(0.26, 0.12, 0x2B2F36, sx, 1.0, -0.8, 12); sch.rotation.z = Math.PI / 2; g.add(sch); }
      // Gewichtsständer
      g.add(box(1.6, 0.8, 0.5, 0x3C4650, rechtsX - 0.6, 0.4, -tiefe / 2 + 0.5));
      for (let i = 0; i < 4; i++) { const h = rohr(0.16, 0.5, 0x15171C, rechtsX - 1.2 + i * 0.4, 0.9, -tiefe / 2 + 0.5, 10); h.rotation.z = Math.PI / 2; g.add(h); }
      // Spiegel
      g.add(box(3.0, 1.8, 0.06, 0xB8D4E4, 1.0, 1.2, -tiefe / 2 + 0.1, { alpha: 0.75 }));
      wege.push([-1.2, tiefe / 2 - 1.2], [2.6, tiefe / 2 - 1.2]);
      break;
    }
    case 'leitstelle': {
      // Pultreihe mit Bildschirmen
      g.add(box(breite - 3.0, 0.75, 0.9, 0x3C4650, 0, 0.38, -tiefe / 2 + 0.8));
      g.add(box(breite - 3.0, 0.07, 0.95, 0x2B2F36, 0, 0.78, -tiefe / 2 + 0.8));
      for (let i = 0; i < 4; i++) g.add(bildschirm(-2.7 + i * 1.8, 1.15, -tiefe / 2 + 0.65, 1.0, 0.6));
      // Große Wandkarte von Maisburg
      const karte = box(5.4, 2.0, 0.07, 0x16313F, 0, 2.0, -tiefe / 2 + 0.1, { leuchtet: true });
      g.add(karte);
      for (let i = 0; i < 12; i++) {
        g.add(box(0.12, 0.12, 0.02, i % 3 ? 0x4FB3F0 : 0xFF5B4A, -2.4 + (i % 6) * 0.9, 1.5 + Math.floor(i / 6) * 0.8, -tiefe / 2 + 0.15, { leuchtet: true }));
      }
      g.add(stuhl(-2.2, -tiefe / 2 + 1.7, Math.PI), stuhl(0.4, -tiefe / 2 + 1.7, Math.PI));
      wege.push([-3.0, tiefe / 2 - 1.3], [2.8, tiefe / 2 - 1.3]);
      break;
    }
    case 'ausbildung': {
      g.add(box(5.0, 1.6, 0.08, 0x1F3A2E, 0, 1.6, -tiefe / 2 + 0.1));
      g.add(box(4.6, 0.06, 0.04, 0xF3DE95, 0, 1.3, -tiefe / 2 + 0.15, { leuchtet: true }));
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        g.add(tisch(-2.4 + c * 2.0, -0.6 + r * 1.5, 1.5, 0.6, 0x9C7148));
        g.add(stuhl(-2.4 + c * 2.0, -0.2 + r * 1.5, Math.PI));
      }
      wege.push([-3.4, tiefe / 2 - 1.1], [3.0, tiefe / 2 - 1.1]);
      break;
    }
    case 'leitung': {
      g.add(tisch(-1.4, -tiefe / 2 + 1.2, 2.2, 1.1, 0x6B4A2E));
      g.add(stuhl(-1.4, -tiefe / 2 + 2.0, Math.PI));
      g.add(bildschirm(-1.4, 1.1, -tiefe / 2 + 0.9, 0.9, 0.55));
      g.add(box(2.4, 2.0, 0.45, 0x6B4A2E, rechtsX - 0.6, 1.0, -tiefe / 2 + 0.35));
      for (let i = 0; i < 3; i++) g.add(box(2.2, 0.06, 0.4, 0x8B5E34, rechtsX - 0.6, 0.5 + i * 0.55, -tiefe / 2 + 0.35));
      for (let i = 0; i < 9; i++) g.add(box(0.12, 0.34, 0.3, [0xB0263A, 0x1F4E8C, 0x1E6B3A][i % 3], rechtsX - 1.5 + (i % 5) * 0.32, 0.72 + Math.floor(i / 5) * 0.55, -tiefe / 2 + 0.35));
      g.add(pflanze(linksX - 0.3, tiefe / 2 - 1.0));
      // Wappen an der Wand
      const w = box(0.7, 0.9, 0.05, FARBEN.rot, 1.9, 1.9, -tiefe / 2 + 0.1);
      g.add(w);
      g.add(box(0.3, 0.3, 0.03, FARBEN.gold, 1.9, 1.95, -tiefe / 2 + 0.14));
      wege.push([-3.0, tiefe / 2 - 1.2], [2.0, tiefe / 2 - 1.2]);
      break;
    }
    case 'dach': {
      // Schlauchturm steht separat; hier Übungsfläche
      g.add(box(2.2, 0.3, 2.2, 0x5E6670, rechtsX - 1.4, 0.15, -tiefe / 2 + 1.6));
      for (let i = 0; i < 4; i++) g.add(rohr(0.07, 1.8, 0x9AA3A8, rechtsX - 2.3 + i * 0.6, 1.05, -tiefe / 2 + 1.6, 8));
      g.add(box(0.8, 1.6, 0.5, 0x8B5E34, linksX + 0.5, 0.8, -tiefe / 2 + 1.0));
      wege.push([-2.0, tiefe / 2 - 1.4], [1.4, tiefe / 2 - 1.4]);
      break;
    }
    default:
      wege.push([-2, tiefe / 2 - 1.2], [2, tiefe / 2 - 1.2]);
  }
  if (!wege.length) wege.push([-2, tiefe / 2 - 1.2], [2, tiefe / 2 - 1.2]);
  return { gruppe: g, wege };
}

/* ------------------------------------------------------------------ *
 * Stadt Maisburg als Kulisse                                         *
 * ------------------------------------------------------------------ */
export function stadt() {
  const g = new THREE.Group();
  const fassade = fassadeTextur();
  const nacht = fensterNachtTextur();
  const nachtTeile = [];

  function haus(x, z, b, h, t, farbe) {
    const grp = new THREE.Group();
    const mTag = new THREE.MeshLambertMaterial({ color: farbe, map: fassade.clone() });
    mTag.map.repeat.set(Math.max(1, Math.round(b / 3)), Math.max(1, Math.round(h / 3)));
    mTag.map.needsUpdate = true;
    const k = new THREE.Mesh(kasten(b, h, t), mTag);
    k.position.set(0, h / 2, 0);
    grp.add(k);
    // Nachtfenster als zweite, leuchtende Hülle
    const mNacht = new THREE.MeshBasicMaterial({ map: nacht.clone(), transparent: true, opacity: 0 });
    mNacht.map.repeat.set(Math.max(1, Math.round(b / 3)), Math.max(1, Math.round(h / 3)));
    mNacht.map.needsUpdate = true;
    const kn = new THREE.Mesh(kasten(b + 0.04, h, t + 0.04), mNacht);
    kn.position.set(0, h / 2, 0);
    grp.add(kn);
    nachtTeile.push(mNacht);
    // Dach
    grp.add(box(b + 0.3, 0.3, t + 0.3, 0x6E6A66, 0, h + 0.15, 0));
    grp.position.set(x, 0, z);
    return grp;
  }

  // Blockrand links und rechts der Wache
  let x = -9.5;
  const zufall = (() => { let s = 7; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; })();
  while (x > -46) {
    const b = 6 + zufall() * 5;
    const h = 9 + zufall() * 13;
    g.add(haus(x - b / 2, -3 - zufall() * 2, b, h, 8 + zufall() * 3, [0xC9BBA7, 0xD8C9B0, 0xB9A992, 0xCFC2AE][Math.floor(zufall() * 4)]));
    x -= b + 0.6;
  }
  x = 9.5;
  while (x < 46) {
    const b = 6 + zufall() * 5;
    const h = 9 + zufall() * 13;
    g.add(haus(x + b / 2, -3 - zufall() * 2, b, h, 8 + zufall() * 3, [0xC9BBA7, 0xD8C9B0, 0xB9A992, 0xCFC2AE][Math.floor(zufall() * 4)]));
    x += b + 0.6;
  }
  // Häuserzeile gegenüber (hinter der Straße)
  x = -42;
  while (x < 44) {
    const b = 7 + zufall() * 6;
    const h = 11 + zufall() * 16;
    g.add(haus(x + b / 2, 58 + zufall() * 5, b, h, 10 + zufall() * 4, [0xC9BBA7, 0xD8C9B0, 0xB9A992][Math.floor(zufall() * 3)]));
    x += b + 1.0;
  }
  // Fernsehturm-Silhouette (Maisburger Wahrzeichen)
  const turm = new THREE.Group();
  turm.add(rohr(0.9, 34, 0xD8D2C4, 0, 17, 0, 10));
  const kugelT = new THREE.Mesh(kugel(2.6, 10), mat(0xB9BEC4));
  kugelT.position.y = 36; turm.add(kugelT);
  turm.add(box(0.5, 10, 0.5, 0xD0D0CC, 0, 43, 0));
  turm.add(box(5.6, 0.6, 5.6, 0xA8AEB4, 0, 34.2, 0));
  turm.position.set(-30, 0, 86);
  g.add(turm);

  g.userData.nachtTeile = nachtTeile;
  return g;
}

/* Straße und Vorplatz */
export function strasse(breite) {
  const g = new THREE.Group();
  // Vorplatz (Rampe vor der Halle)
  g.add(box(breite + 6, 0.12, 9, 0x53555C, 0, -0.06, 8.0));
  // Fahrbahn
  g.add(box(120, 0.12, 9, FARBEN.asphalt, 0, -0.07, 17.5));
  // Mittelstreifen
  for (let i = -58; i < 58; i += 4) g.add(box(2.2, 0.02, 0.18, 0xE8E2D6, i, -0.005, 17.5));
  // Gehwege
  g.add(box(120, 0.2, 2.2, FARBEN.gehweg, 0, -0.02, 12.0));
  g.add(box(120, 0.2, 2.2, FARBEN.gehweg, 0, -0.02, 23.0));
  // Rot-weiße Sperrfläche vor der Halle
  for (let i = 0; i < 7; i++) g.add(box(1.1, 0.02, 7.6, i % 2 ? 0xE8E2D6 : 0xB0263A, -3.6 + i * 1.2, 0.005, 7.6));
  // Ampel/Rundumleuchte an der Ausfahrt
  const mast = new THREE.Group();
  mast.add(rohr(0.1, 4.2, 0x5E6670, 0, 2.1, 0, 8));
  mast.add(box(0.5, 1.2, 0.3, 0x2B2F36, 0, 4.4, 0));
  const rot = box(0.26, 0.26, 0.06, 0xFF4433, 0, 4.78, 0.17, { leuchtet: true });
  rot.userData.ampel = true;
  mast.add(rot);
  mast.add(box(0.26, 0.26, 0.06, 0x3A2A22, 0, 4.4, 0.17));
  mast.add(box(0.26, 0.26, 0.06, 0x24341F, 0, 4.02, 0.17));
  mast.position.set(breite / 2 + 1.4, 0, 11.2);
  g.add(mast);
  g.userData.ampel = rot;
  return g;
}

/* Laternen */
export function laterne(x, z) {
  const g = new THREE.Group();
  g.add(rohr(0.09, 5.0, 0x4A4F56, 0, 2.5, 0, 8));
  g.add(box(0.7, 0.14, 0.3, 0x4A4F56, 0.3, 5.0, 0));
  const licht = box(0.5, 0.1, 0.24, 0xFFE9B0, 0.55, 4.9, 0, { leuchtet: true });
  g.add(licht);
  g.userData.licht = licht;
  g.position.set(x, 0, z);
  return g;
}
