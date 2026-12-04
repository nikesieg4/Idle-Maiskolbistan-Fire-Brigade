/* 3D-Fahrzeuge der Feuerwehr Maisburg – Baupläne nach Berliner Vorbild.
 * Alle Fahrzeuge schauen mit der Nase nach +Z (zur Ausfahrt).
 */
import * as THREE from './vendor/three.module.min.js';
import { box, rohr, kasten, zylinder, mat, FARBEN, schriftTextur } from './bauteile.js';

const ROT = 0xC8102E;       // RAL 3000 ähnlich (Berliner Feuerwehr)
const WEISS = 0xF4F4F2;
const SCHWARZ = 0x1C1E22;
const GLAS = 0x27404E;

function rad(x, y, z, r = 0.45, b = 0.26) {
  const g = new THREE.Group();
  const reifen = new THREE.Mesh(zylinder(r, b, 12), mat(SCHWARZ));
  reifen.rotation.z = Math.PI / 2;
  g.add(reifen);
  const felge = new THREE.Mesh(zylinder(r * 0.55, b + 0.03, 10), mat(0xB9BEC4));
  felge.rotation.z = Math.PI / 2;
  g.add(felge);
  g.position.set(x, y, z);
  return g;
}

function achse(g, z, breite, r = 0.45, doppelt = false) {
  const x = breite / 2 - 0.08;
  if (doppelt) {
    g.add(rad(-x, r, z, r, 0.22), rad(-x + 0.24, r, z, r, 0.22));
    g.add(rad(x, r, z, r, 0.22), rad(x - 0.24, r, z, r, 0.22));
  } else {
    g.add(rad(-x, r, z, r), rad(x, r, z, r));
  }
}

/** Blaulichtbalken; liefert die Materialien zum Blinken */
function blaulicht(g, y, z, breite, lichter) {
  const traeger = box(breite * 0.8, 0.07, 0.22, 0x2B2F36, 0, y, z);
  g.add(traeger);
  for (const sx of [-breite * 0.3, breite * 0.3]) {
    const m = new THREE.MeshBasicMaterial({ color: 0x1030A0 });
    const l = new THREE.Mesh(kasten(breite * 0.22, 0.14, 0.2), m);
    l.position.set(sx, y + 0.1, z);
    g.add(l);
    lichter.push(m);
  }
  // Frontblitzer
  for (const sx of [-breite * 0.34, breite * 0.34]) {
    const m = new THREE.MeshBasicMaterial({ color: 0x0A1C60 });
    const l = new THREE.Mesh(kasten(0.2, 0.09, 0.05), m);
    l.position.set(sx, y - 0.9, z + 0.4);
    g.add(l);
    lichter.push(m);
  }
}

function aufschrift(g, breite, laenge, y, text = 'FEUERWEHR') {
  const tex = schriftTextur(text, '#C8102E', '#FFFFFF');
  for (const seite of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(laenge * 0.62, 0.34),
      new THREE.MeshBasicMaterial({ map: tex, transparent: false }));
    m.position.set(seite * (breite / 2 + 0.012), y, 0);
    m.rotation.y = seite * Math.PI / 2;
    g.add(m);
  }
}

function streifen(g, breite, laenge, y) {
  // weiß-roter Konturstreifen an den Seiten
  for (const seite of [-1, 1]) {
    const s = box(0.015, 0.1, laenge * 0.9, WEISS, seite * (breite / 2 + 0.008), y, 0);
    g.add(s);
  }
  g.add(box(breite * 0.96, 0.1, 0.015, WEISS, 0, y, laenge / 2 + 0.008));
}

function kabine(g, breite, zVorn, hoehe = 1.0, basis = 0.85, farbe = ROT) {
  // Fahrerhaus mit Fenstern
  g.add(box(breite, hoehe, 1.9, farbe, 0, basis + hoehe / 2, zVorn - 0.95));
  g.add(box(breite * 0.96, hoehe * 0.42, 0.06, GLAS, 0, basis + hoehe * 0.72, zVorn + 0.01));
  for (const seite of [-1, 1]) {
    g.add(box(0.05, hoehe * 0.4, 1.3, GLAS, seite * (breite / 2 - 0.01), basis + hoehe * 0.7, zVorn - 1.0));
    g.add(box(0.16, 0.22, 0.05, 0x3A3F46, seite * (breite / 2 + 0.07), basis + hoehe * 0.8, zVorn - 0.1));
  }
  // Stoßstange, Scheinwerfer, Kühlergrill
  g.add(box(breite + 0.08, 0.3, 0.25, 0xD8D2C4, 0, 0.6, zVorn + 0.06));
  for (const seite of [-1, 1]) g.add(box(0.3, 0.18, 0.06, 0xFFF6D8, seite * (breite / 2 - 0.3), 0.95, zVorn + 0.04, { leuchtet: true }));
  g.add(box(breite * 0.6, 0.22, 0.05, 0x2B2F36, 0, basis + 0.12, zVorn + 0.03));
}

function aufbau(g, breite, laenge, hoehe, zMitte, farbe = ROT) {
  g.add(box(breite, hoehe, laenge, farbe, 0, 0.85 + hoehe / 2, zMitte));
  // Rollladen-Fächer an den Seiten
  for (const seite of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      g.add(box(0.03, hoehe * 0.56, laenge * 0.4, 0xDFDAD2,
        seite * (breite / 2 + 0.015), 0.85 + hoehe * 0.42, zMitte + (i ? laenge * 0.23 : -laenge * 0.23)));
    }
  }
  // Dachkasten
  g.add(box(breite * 0.75, 0.16, laenge * 0.75, 0x9AA3A8, 0, 0.85 + hoehe + 0.08, zMitte));
}

/* ------------------------------------------------------------------ *
 * Baupläne                                                            *
 * ------------------------------------------------------------------ */
const BAUPLAENE = {
  loeschfahrzeug(lichter) {
    const g = new THREE.Group(); const b = 2.4;
    g.add(box(b - 0.2, 0.3, 7.0, SCHWARZ, 0, 0.7, 0));
    kabine(g, b, 3.4, 1.15);
    aufbau(g, b, 4.0, 1.5, -0.6);
    achse(g, 2.5, b); achse(g, -2.0, b);
    blaulicht(g, 2.15, 2.5, b, lichter);
    streifen(g, b, 7.0, 1.15);
    aufschrift(g, b, 7.0, 1.55);
    // Schlauchhaspel hinten
    const haspel = rohr(0.3, 1.4, 0xD8D2C4, 0, 1.4, -2.7, 10); haspel.rotation.z = Math.PI / 2;
    g.add(haspel);
    // Leiter auf dem Dach
    g.add(box(0.12, 0.08, 3.2, 0xD0D0CC, -0.75, 2.5, -0.6), box(0.12, 0.08, 3.2, 0xD0D0CC, 0.75, 2.5, -0.6));
    for (let i = 0; i < 7; i++) g.add(box(1.6, 0.05, 0.08, 0xD0D0CC, 0, 2.5, -2.0 + i * 0.47));
    return g;
  },
  tanklöschfahrzeug(lichter) {
    const g = new THREE.Group(); const b = 2.5;
    g.add(box(b - 0.2, 0.34, 8.2, SCHWARZ, 0, 0.72, 0));
    kabine(g, b, 4.0, 1.15);
    aufbau(g, b, 5.0, 1.75, -1.0);
    achse(g, 3.0, b); achse(g, -1.6, b, 0.45, true); achse(g, -2.9, b, 0.45, true);
    blaulicht(g, 2.2, 3.1, b, lichter);
    streifen(g, b, 8.2, 1.2);
    aufschrift(g, b, 8.2, 1.65);
    // Wasserwerfer auf dem Dach
    const werfer = new THREE.Group();
    werfer.add(rohr(0.14, 0.5, 0x9AA3A8, 0, 0.25, 0, 8));
    const lauf = rohr(0.1, 1.1, 0xB9BEC4, 0, 0.55, 0.3, 8); lauf.rotation.x = Math.PI / 2.6; werfer.add(lauf);
    werfer.position.set(0, 2.68, 0.6);
    g.add(werfer);
    return g;
  },
  kastenwagen(lichter) {
    const g = new THREE.Group(); const b = 2.2;
    g.add(box(b - 0.2, 0.26, 6.2, SCHWARZ, 0, 0.58, 0));
    g.add(box(b, 1.9, 4.2, WEISS, 0, 1.65, -0.8));
    g.add(box(b - 0.02, 1.1, 1.9, WEISS, 0, 1.3, 2.2));
    g.add(box(b * 0.95, 0.75, 0.06, GLAS, 0, 1.6, 3.14));
    for (const seite of [-1, 1]) g.add(box(0.05, 0.6, 1.1, GLAS, seite * (b / 2 - 0.01), 1.55, 2.3));
    // roter Streifen (RTW-Look)
    g.add(box(b + 0.02, 0.4, 4.2, ROT, 0, 1.1, -0.8));
    g.add(box(b + 0.02, 0.4, 1.9, ROT, 0, 1.1, 2.2));
    for (const seite of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.3), new THREE.MeshBasicMaterial({ map: schriftTextur('FEUERWEHR', '#C8102E', '#FFFFFF') }));
      m.position.set(seite * (b / 2 + 0.014), 1.1, -0.8); m.rotation.y = seite * Math.PI / 2;
      g.add(m);
    }
    g.add(box(b + 0.06, 0.26, 0.22, 0xD8D2C4, 0, 0.5, 3.1));
    for (const seite of [-1, 1]) g.add(box(0.28, 0.16, 0.06, 0xFFF6D8, seite * (b / 2 - 0.3), 0.82, 3.1, { leuchtet: true }));
    achse(g, 2.2, b, 0.4); achse(g, -1.7, b, 0.4);
    blaulicht(g, 2.68, 2.1, b, lichter);
    return g;
  },
  kombi(lichter) {
    const g = new THREE.Group(); const b = 2.0;
    g.add(box(b, 0.75, 4.9, WEISS, 0, 0.72, 0));
    g.add(box(b - 0.12, 0.72, 3.0, WEISS, 0, 1.44, -0.4));
    g.add(box(b - 0.14, 0.5, 0.06, GLAS, 0, 1.46, 1.12));
    g.add(box(b - 0.14, 0.5, 0.06, GLAS, 0, 1.46, -1.92));
    for (const seite of [-1, 1]) g.add(box(0.05, 0.45, 2.6, GLAS, seite * (b / 2 - 0.07), 1.44, -0.4));
    g.add(box(b + 0.02, 0.3, 4.9, ROT, 0, 0.78, 0));
    achse(g, 1.7, b, 0.36); achse(g, -1.5, b, 0.36);
    for (const seite of [-1, 1]) g.add(box(0.3, 0.14, 0.06, 0xFFF6D8, seite * (b / 2 - 0.3), 0.7, 2.44, { leuchtet: true }));
    blaulicht(g, 1.9, 0.2, b, lichter);
    return g;
  },
  drehleiter(lichter) {
    const g = new THREE.Group(); const b = 2.5;
    g.add(box(b - 0.2, 0.32, 8.6, SCHWARZ, 0, 0.7, 0));
    kabine(g, b, 4.2, 1.1);
    g.add(box(b, 0.9, 5.2, ROT, 0, 1.3, -1.2));
    for (const seite of [-1, 1]) g.add(box(0.03, 0.5, 2.0, 0xDFDAD2, seite * (b / 2 + 0.015), 1.3, -1.2));
    achse(g, 3.1, b); achse(g, -2.6, b, 0.45, true);
    blaulicht(g, 2.1, 3.3, b, lichter);
    streifen(g, b, 8.6, 1.0);
    aufschrift(g, b, 8.6, 1.42);
    // Drehkranz + Leitersatz
    const dreh = new THREE.Group();
    dreh.add(rohr(0.7, 0.25, 0x9AA3A8, 0, 0, 0, 12));
    const leiter = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const l = 6.4 - i * 0.6;
      leiter.add(box(0.1, 0.1, l, 0xD8D2C4, -0.42 + i * 0.04, 0.12 + i * 0.14, -1.0 + i * 0.3));
      leiter.add(box(0.1, 0.1, l, 0xD8D2C4, 0.42 - i * 0.04, 0.12 + i * 0.14, -1.0 + i * 0.3));
      for (let s = 0; s < 8; s++) leiter.add(box(0.8, 0.04, 0.07, 0xC3C8CE, 0, 0.12 + i * 0.14, -1.0 + i * 0.3 - l / 2 + 0.4 + s * (l / 8)));
    }
    // Rettungskorb
    const korb = new THREE.Group();
    korb.add(box(1.3, 0.1, 0.8, 0xD8D2C4, 0, 0, 0));
    for (const [sx, sz] of [[-0.6, 0], [0.6, 0], [0, -0.38], [0, 0.38]]) korb.add(box(sx ? 0.06 : 1.3, 0.75, sz ? 0.06 : 0.8, 0xD8D2C4, sx, 0.38, sz, { alpha: 0.9 }));
    korb.position.set(0, 0.2, -4.3);
    leiter.add(korb);
    leiter.rotation.x = -0.06;
    dreh.add(leiter);
    dreh.position.set(0, 1.85, -1.4);
    g.add(dreh);
    g.userData.dreh = dreh;
    g.userData.leiter = leiter;
    return g;
  },
  ruestwagen(lichter) {
    const g = new THREE.Group(); const b = 2.5;
    g.add(box(b - 0.2, 0.32, 7.4, SCHWARZ, 0, 0.72, 0));
    kabine(g, b, 3.6, 1.15);
    aufbau(g, b, 4.4, 1.9, -0.8);
    achse(g, 2.6, b); achse(g, -2.2, b, 0.45, true);
    blaulicht(g, 2.25, 2.7, b, lichter);
    streifen(g, b, 7.4, 1.2);
    aufschrift(g, b, 7.4, 1.7);
    // Ladekran hinten
    const kran = new THREE.Group();
    kran.add(rohr(0.22, 0.9, 0x9AA3A8, 0, 0.45, 0, 10));
    const arm = box(0.26, 0.26, 2.6, 0xD8D2C4, 0, 1.1, -0.8); arm.rotation.x = 0.5; kran.add(arm);
    kran.position.set(0, 2.75, -2.9);
    g.add(kran);
    // Lichtmast
    const mast = rohr(0.12, 1.6, 0xB9BEC4, -0.9, 3.4, 0.6, 8);
    g.add(mast);
    g.add(box(0.7, 0.2, 0.18, 0xFFF6D8, -0.9, 4.25, 0.6, { leuchtet: true }));
    return g;
  },
  wechsellader(lichter) {
    const g = new THREE.Group(); const b = 2.5;
    g.add(box(b - 0.2, 0.34, 8.4, SCHWARZ, 0, 0.72, 0));
    kabine(g, b, 4.1, 1.15);
    // Abrollbehälter
    g.add(box(b, 2.1, 5.0, 0xC9CDD2, 0, 2.0, -1.2));
    g.add(box(b + 0.04, 0.5, 5.0, ROT, 0, 1.3, -1.2));
    for (let i = 0; i < 4; i++) g.add(box(b + 0.02, 0.1, 0.1, 0x9AA3A8, 0, 1.2 + i * 0.5, -1.2));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.4), new THREE.MeshBasicMaterial({ map: schriftTextur('ABROLLBEHÄLTER', '#C8102E', '#FFFFFF') }));
    m.position.set(b / 2 + 0.03, 1.3, -1.2); m.rotation.y = Math.PI / 2; g.add(m);
    // Hakenarm
    g.add(box(0.2, 0.2, 2.0, 0x6B7076, 0, 1.15, 1.6));
    achse(g, 3.1, b); achse(g, -1.9, b, 0.45, true); achse(g, -3.2, b, 0.45, true);
    blaulicht(g, 2.2, 3.2, b, lichter);
    return g;
  },
  teleskopmast(lichter) {
    const g = new THREE.Group(); const b = 2.5;
    g.add(box(b - 0.2, 0.34, 10.0, SCHWARZ, 0, 0.72, 0));
    kabine(g, b, 4.8, 1.1);
    g.add(box(b, 0.95, 6.4, ROT, 0, 1.32, -1.4));
    achse(g, 3.7, b); achse(g, 2.4, b); achse(g, -3.0, b, 0.45, true); achse(g, -4.2, b, 0.45, true);
    blaulicht(g, 2.1, 3.9, b, lichter);
    streifen(g, b, 10.0, 1.05);
    aufschrift(g, b, 10.0, 1.45);
    // Teleskoparm (eingefahren)
    const arm = new THREE.Group();
    arm.add(rohr(0.8, 0.3, 0x9AA3A8, 0, 0, 0, 12));
    for (let i = 0; i < 3; i++) arm.add(box(0.8 - i * 0.12, 0.7 - i * 0.1, 7.0 - i * 0.8, i % 2 ? 0xD8D2C4 : 0xC3C8CE, 0, 0.5, -1.4 + i * 0.4));
    const korb = box(1.4, 0.95, 0.9, 0xD8D2C4, 0, 0.6, -5.0, { alpha: 0.92 });
    arm.add(korb);
    arm.position.set(0, 1.95, -1.6);
    g.add(arm);
    g.userData.dreh = arm;
    return g;
  },
  kran(lichter) {
    const g = new THREE.Group(); const b = 2.6;
    g.add(box(b - 0.2, 0.4, 10.6, SCHWARZ, 0, 0.78, 0));
    kabine(g, b, 5.1, 1.1);
    g.add(box(b, 0.8, 6.8, ROT, 0, 1.35, -1.6));
    achse(g, 4.0, b); achse(g, 2.7, b); achse(g, -3.2, b, 0.5, true); achse(g, -4.5, b, 0.5, true);
    blaulicht(g, 2.1, 4.2, b, lichter);
    aufschrift(g, b, 10.6, 1.45);
    // Kranoberwagen mit Gittermast
    const ober = new THREE.Group();
    ober.add(box(2.2, 1.1, 2.6, ROT, 0, 0.55, 0));
    ober.add(box(1.0, 0.9, 1.0, GLAS, -0.8, 0.9, 1.0));
    const mast = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      mast.add(box(0.14, 0.14, 9.0, 0xD8D2C4, i < 2 ? -0.3 : 0.3, i % 2 ? 0.3 : -0.3, 0));
    }
    for (let s = 0; s < 9; s++) {
      mast.add(box(0.74, 0.08, 0.08, 0xC3C8CE, 0, 0.3, -4.0 + s), box(0.74, 0.08, 0.08, 0xC3C8CE, 0, -0.3, -4.0 + s));
    }
    mast.position.set(0, 1.4, -3.4);
    mast.rotation.x = -0.14;
    ober.add(mast);
    ober.position.set(0, 1.75, -1.0);
    g.add(ober);
    g.userData.dreh = ober;
    // Abstützungen
    for (const seite of [-1, 1]) for (const z of [1.0, -3.0]) g.add(box(0.5, 0.3, 0.6, 0x9AA3A8, seite * (b / 2 + 0.2), 0.85, z));
    return g;
  },
  boot(lichter) {
    const g = new THREE.Group(); const b = 2.5;
    // Zugmaschine
    g.add(box(b - 0.2, 0.3, 4.6, SCHWARZ, 0, 0.7, 2.6));
    kabine(g, b, 4.6, 1.15);
    achse(g, 3.6, b); achse(g, 1.4, b);
    blaulicht(g, 2.15, 3.7, b, lichter);
    // Trailer
    g.add(box(2.3, 0.2, 6.4, 0x5E6670, 0, 0.78, -2.6));
    achse(g, -4.4, 2.3, 0.4, true);
    // Löschboot
    const boot = new THREE.Group();
    const rumpf = box(2.0, 0.85, 6.0, ROT, 0, 0.42, 0);
    boot.add(rumpf);
    boot.add(box(2.06, 0.18, 6.0, WEISS, 0, 0.82, 0));
    boot.add(box(1.5, 0.9, 2.4, WEISS, 0, 1.3, -0.6));
    boot.add(box(1.4, 0.45, 0.06, GLAS, 0, 1.45, 0.62));
    boot.add(rohr(0.08, 1.6, 0xD8D2C4, 0, 2.5, -0.9, 8));
    const werfer = rohr(0.1, 0.9, 0xB9BEC4, 0, 2.9, -0.4, 8); werfer.rotation.x = Math.PI / 2.4; boot.add(werfer);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.34), new THREE.MeshBasicMaterial({ map: schriftTextur('MAISKOLBEN', '#C8102E', '#FFFFFF') }));
    m.position.set(1.02, 0.45, 0.6); m.rotation.y = Math.PI / 2; boot.add(m);
    boot.position.set(0, 0.95, -2.6);
    g.add(boot);
    return g;
  },
  flugfeld(lichter) {
    const g = new THREE.Group(); const b = 2.9;
    g.add(box(b - 0.2, 0.45, 10.2, SCHWARZ, 0, 0.85, 0));
    // Panther-Kabine: breit, vorne, viel Glas
    g.add(box(b, 1.3, 2.6, 0xC8A500, 0, 1.75, 3.6));
    g.add(box(b * 0.95, 0.8, 0.08, GLAS, 0, 1.95, 4.88));
    for (const seite of [-1, 1]) g.add(box(0.06, 0.7, 2.0, GLAS, seite * (b / 2 - 0.01), 1.9, 3.6));
    g.add(box(b, 1.9, 6.4, 0xC8A500, 0, 2.0, -1.2));
    g.add(box(b + 0.04, 0.4, 6.4, ROT, 0, 1.35, -1.2));
    achse(g, 3.4, b, 0.62); achse(g, 1.6, b, 0.62); achse(g, -2.4, b, 0.62); achse(g, -4.1, b, 0.62);
    blaulicht(g, 3.05, 3.4, b, lichter);
    aufschrift(g, b, 10.2, 1.35);
    // Dachwerfer + Stoßstangenwerfer
    const w = new THREE.Group();
    w.add(rohr(0.18, 0.5, 0x9AA3A8, 0, 0.25, 0, 10));
    const lauf = rohr(0.12, 1.8, 0xB9BEC4, 0, 0.6, 0.8, 8); lauf.rotation.x = Math.PI / 2.3; w.add(lauf);
    w.position.set(0, 2.98, 0.4);
    g.add(w);
    const sw = rohr(0.1, 1.2, 0xB9BEC4, 0, 1.1, 5.4, 8); sw.rotation.x = Math.PI / 2; g.add(sw);
    return g;
  },
};

/** Fahrzeug bauen. Liefert Group mit userData.lichter (Materialien) */
export function baueFahrzeug(bauplan, farbe) {
  const lichter = [];
  const bau = BAUPLAENE[bauplan] || BAUPLAENE.loeschfahrzeug;
  const g = bau(lichter);
  g.userData.lichter = lichter;
  g.userData.blinkt = false;
  // Fahrzeugfarbe tauschen, wenn vom Bauplan abweichend (z. B. FLF gelb)
  if (farbe && farbe !== 0xC8102E) {
    g.traverse((k) => {
      if (k.isMesh && k.material && k.material.color && k.material.color.getHex() === 0xC8102E) {
        k.material = mat(farbe);
      }
    });
  }
  return g;
}

/** Blaulicht/Lauflicht animieren */
export function blaulichtTakt(g, t) {
  const l = g.userData.lichter;
  if (!l || !l.length) return;
  const an = g.userData.blinkt;
  for (let i = 0; i < l.length; i++) {
    if (!an) { l[i].color.setHex(i < 2 ? 0x16246E : 0x0A1240); continue; }
    const phase = Math.sin(t * 16 + i * 1.7) > 0.2;
    l[i].color.setHex(phase ? 0x4C7BFF : 0x16246E);
  }
}
