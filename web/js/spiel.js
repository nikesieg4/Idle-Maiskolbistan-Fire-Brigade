/* Idle Maiskolbistan Fire Brigade – Spiellogik (Zustand, Wirtschaft, Einsätze)
 * Maiskolbisoft
 */
import {
  ETAGEN, FAHRZEUGE, EINSAETZE, AUSBAUTEN, ORDEN, STADTTEILE,
  ERTRAG_MEILENSTEINE, ZYKLUS_MEILENSTEINE,
} from './daten.js';

export const SPEICHER_SCHLUESSEL = 'ifb-stand-1';
const MAX_OFFENE_EINSAETZE = 5;

/* ---------------- Ereignisse ---------------- */
const horcher = new Map();
export function auf(name, fn) {
  if (!horcher.has(name)) horcher.set(name, new Set());
  horcher.get(name).add(fn);
  return () => horcher.get(name).delete(fn);
}
export function melde(name, daten) {
  const s = horcher.get(name);
  if (s) s.forEach((fn) => { try { fn(daten); } catch (e) { console.error(e); } });
}

/* ---------------- Zustand ---------------- */
export function neuerStand() {
  return {
    version: 1,
    koerner: 0,
    taler: 0,
    ansehen: 0,
    etagen: ETAGEN.map((e, i) => ({
      id: e.id,
      frei: i === 0,
      stufe: i === 0 ? 1 : 0,
      manager: false,
      gefuellt: 0,          // fertige Zyklen, die abgeholt werden können
      zyklus: 0,            // Fortschritt im laufenden Zyklus (Sekunden)
    })),
    fahrzeuge: { lhf: { stufe: 1, status: 'halle', rest: 0, auftrag: null } },
    ausbauten: {},
    orden: {},
    einsaetze: [],
    naechsterEinsatz: 6,
    boostBis: 0,
    boostFreiAb: 0,
    statistik: {
      gesamtVerdient: 0,
      verdientSeitUmzug: 0,
      einsaetze: 0,
      umzuege: 0,
      tipps: 0,
      spielzeit: 0,
      start: Date.now(),
    },
    einstellungen: { ton: false, kamera: true },
    zuletzt: Date.now(),
  };
}

export let zustand = neuerStand();

export function setzeStand(neu) {
  zustand = pruefeStand(neu);
  melde('neu-geladen', zustand);
}

/* Alte/fremde Stände auf das aktuelle Format bringen */
export function pruefeStand(s) {
  const frisch = neuerStand();
  if (!s || typeof s !== 'object') return frisch;
  const z = Object.assign(frisch, s);
  z.statistik = Object.assign(frisch.statistik, s.statistik || {});
  z.einstellungen = Object.assign(frisch.einstellungen, s.einstellungen || {});
  // Etagen abgleichen (neue Etagen können nachträglich dazukommen)
  z.etagen = ETAGEN.map((e, i) => {
    const alt = (s.etagen || []).find((x) => x && x.id === e.id) || {};
    return {
      id: e.id,
      frei: alt.frei != null ? !!alt.frei : i === 0,
      stufe: Math.max(0, Math.floor(alt.stufe || (i === 0 ? 1 : 0))),
      manager: !!alt.manager,
      gefuellt: Math.max(0, Math.min(200, alt.gefuellt || 0)),
      zyklus: Math.max(0, alt.zyklus || 0),
    };
  });
  // Fahrzeuge prüfen
  const fz = {};
  for (const f of FAHRZEUGE) {
    const alt = (s.fahrzeuge || {})[f.id];
    if (alt) fz[f.id] = { stufe: Math.max(1, Math.floor(alt.stufe || 1)), status: 'halle', rest: 0, auftrag: null };
  }
  if (!fz.lhf) fz.lhf = { stufe: 1, status: 'halle', rest: 0, auftrag: null };
  z.fahrzeuge = fz;
  z.einsaetze = Array.isArray(s.einsaetze) ? s.einsaetze.filter((e) => e && EINSAETZE.some((x) => x.id === e.art)).slice(0, 12) : [];
  z.einsaetze.forEach((e) => { if (e.status === 'laufend') { e.status = 'offen'; e.fahrzeug = null; } });
  z.koerner = Math.max(0, Number(s.koerner) || 0);
  z.taler = Math.max(0, Math.floor(Number(s.taler) || 0));
  z.ansehen = Math.max(0, Math.floor(Number(s.ansehen) || 0));
  return z;
}

/* ---------------- Nachschlagen ---------------- */
export const etageDaten = (id) => ETAGEN.find((e) => e.id === id);
export const fahrzeugDaten = (id) => FAHRZEUGE.find((f) => f.id === id);
export const einsatzDaten = (id) => EINSAETZE.find((e) => e.id === id);
export const etageStand = (id) => zustand.etagen.find((e) => e.id === id);

/* ---------------- Multiplikatoren ---------------- */
export function ansehenBonus() { return 1 + 0.05 * zustand.ansehen; }

export function ausbauBonus(feld) {
  let b = 0;
  for (const a of AUSBAUTEN) if (zustand.ausbauten[a.id] && a.wirkung[feld]) b += a.wirkung[feld];
  return b;
}

export function boostAktiv() { return Date.now() < zustand.boostBis; }

export function ertragsMultiplikator() {
  return ansehenBonus() * (1 + ausbauBonus('ertrag')) * (boostAktiv() ? 2 : 1);
}
export function tempoMultiplikator() { return 1 + ausbauBonus('tempo') + (boostAktiv() ? 0.5 : 0); }
export function einsatzMultiplikator() {
  return ansehenBonus() * (1 + ausbauBonus('ertrag')) * (1 + ausbauBonus('einsatz')) * (boostAktiv() ? 2 : 1);
}
export function offlineStunden() { return 3 + ausbauBonus('offline'); }

function meilensteinFaktor(stufe, liste) {
  let f = 1;
  for (const m of liste) if (stufe >= m) f *= 2;
  return f;
}

/* ---------------- Etagen-Wirtschaft ---------------- */
export function etageErtrag(id) {
  const d = etageDaten(id); const s = etageStand(id);
  if (!d || !s || !s.frei || s.stufe <= 0) return 0;
  return d.basisErtrag * s.stufe * meilensteinFaktor(s.stufe, ERTRAG_MEILENSTEINE) * ertragsMultiplikator();
}

export function etageZyklus(id) {
  const d = etageDaten(id); const s = etageStand(id);
  if (!d || !s) return 1;
  const f = meilensteinFaktor(s.stufe, ZYKLUS_MEILENSTEINE);
  return Math.max(0.35, (d.basisZyklus / f) / tempoMultiplikator());
}

export function etageKosten(id, anzahl = 1) {
  const d = etageDaten(id); const s = etageStand(id);
  if (!d || !s) return Infinity;
  if (!s.frei) return d.basisKosten;
  let summe = 0; let stufe = Math.max(1, s.stufe);
  for (let i = 0; i < anzahl; i++) {
    summe += Math.max(10, d.basisKosten || 100) * Math.pow(d.kostenFaktor, stufe - 1) * 0.6;
    stufe++;
  }
  return Math.ceil(summe);
}

export function wieVieleBezahlbar(id, grenze = 100) {
  let n = 0; let rest = zustand.koerner; const d = etageDaten(id); const s = etageStand(id);
  if (!d || !s || !s.frei) return 0;
  let stufe = Math.max(1, s.stufe);
  while (n < grenze) {
    const k = Math.max(10, d.basisKosten || 100) * Math.pow(d.kostenFaktor, stufe - 1) * 0.6;
    if (k > rest) break;
    rest -= k; stufe++; n++;
  }
  return n;
}

export function etageFreischalten(id) {
  const d = etageDaten(id); const s = etageStand(id);
  if (!d || !s || s.frei) return false;
  if (zustand.koerner < d.basisKosten) return false;
  zustand.koerner -= d.basisKosten;
  s.frei = true; s.stufe = 1; s.zyklus = 0;
  melde('etage-frei', id);
  melde('aenderung');
  return true;
}

export function etageAusbauen(id, anzahl = 1) {
  const s = etageStand(id);
  if (!s || !s.frei) return 0;
  let gemacht = 0;
  for (let i = 0; i < anzahl; i++) {
    const k = etageKosten(id, 1);
    if (zustand.koerner < k) break;
    zustand.koerner -= k; s.stufe += 1; gemacht++;
  }
  if (gemacht) { melde('etage-ausgebaut', { id, anzahl: gemacht }); melde('aenderung'); }
  return gemacht;
}

export function managerKosten(id) {
  const d = etageDaten(id);
  return d ? d.manager.kosten : Infinity;
}

export function managerEinstellen(id) {
  const d = etageDaten(id); const s = etageStand(id);
  if (!d || !s || !s.frei || s.manager) return false;
  if (zustand.koerner < d.manager.kosten) return false;
  zustand.koerner -= d.manager.kosten;
  s.manager = true;
  melde('manager', id); melde('aenderung');
  return true;
}

/* Abholen: eine Etage oder alle */
export function abholen(id) {
  const s = etageStand(id);
  if (!s || s.gefuellt <= 0) return 0;
  const betrag = s.gefuellt * etageErtrag(id);
  s.gefuellt = 0;
  verdiene(betrag);
  zustand.statistik.tipps++;
  melde('abgeholt', { id, betrag });
  return betrag;
}

export function allesAbholen() {
  let summe = 0;
  for (const s of zustand.etagen) if (s.gefuellt > 0) summe += abholen(s.id);
  return summe;
}

export function verdiene(betrag) {
  if (!(betrag > 0)) return;
  zustand.koerner += betrag;
  zustand.statistik.gesamtVerdient += betrag;
  zustand.statistik.verdientSeitUmzug += betrag;
}

/* ---------------- Fahrzeuge ---------------- */
export function fahrzeugKosten(id) {
  const d = fahrzeugDaten(id); const s = zustand.fahrzeuge[id];
  if (!d) return Infinity;
  if (!s) return d.basisKosten;
  return Math.ceil(d.basisKosten * Math.pow(d.stufenFaktor, s.stufe) * 0.45 + 50 * s.stufe);
}

export function fahrzeugErtrag(id) {
  const d = fahrzeugDaten(id); const s = zustand.fahrzeuge[id];
  if (!d || !s) return 0;
  return d.basisErtrag * s.stufe * meilensteinFaktor(s.stufe, ERTRAG_MEILENSTEINE);
}

export function fahrzeugKaufen(id) {
  const d = fahrzeugDaten(id);
  if (!d || zustand.fahrzeuge[id]) return false;
  const halle = etageStand(d.halle);
  if (!halle || !halle.frei) return false;
  if (zustand.koerner < d.basisKosten) return false;
  zustand.koerner -= d.basisKosten;
  zustand.fahrzeuge[id] = { stufe: 1, status: 'halle', rest: 0, auftrag: null };
  melde('fahrzeug-neu', id); melde('aenderung');
  return true;
}

export function fahrzeugAusbauen(id) {
  const s = zustand.fahrzeuge[id];
  if (!s) return false;
  const k = fahrzeugKosten(id);
  if (zustand.koerner < k) return false;
  zustand.koerner -= k; s.stufe++;
  melde('fahrzeug-ausgebaut', id); melde('aenderung');
  return true;
}

export function freieFahrzeuge() {
  return Object.keys(zustand.fahrzeuge).filter((id) => zustand.fahrzeuge[id].status === 'halle');
}

/* ---------------- Einsätze ---------------- */
let einsatzZaehler = 1;

function einsatzStufeGrenze() {
  // Welche Einsatz-Stufen kommen? Abhängig von freien Etagen
  const frei = zustand.etagen.filter((e) => e.frei).length;
  return Math.min(6, 1 + Math.floor(frei / 2));
}

export function neuerEinsatz() {
  if (zustand.einsaetze.length >= MAX_OFFENE_EINSAETZE) return null;
  const grenze = einsatzStufeGrenze();
  let moeglich = EINSAETZE.filter((e) => e.stufe <= grenze);
  // Meistens einen Notruf schicken, den die Wache auch fahren kann
  const koennen = new Set();
  for (const id of Object.keys(zustand.fahrzeuge)) {
    const d = fahrzeugDaten(id);
    if (d) d.klasse.forEach((k) => koennen.add(k));
  }
  const machbar = moeglich.filter((e) => koennen.has(e.klasse));
  if (machbar.length && Math.random() < 0.8) moeglich = machbar;
  const art = moeglich[Math.floor(Math.random() * moeglich.length)];
  const e = {
    uid: 'e' + (einsatzZaehler++) + '-' + Math.floor(Math.random() * 1e6),
    art: art.id,
    ort: STADTTEILE[Math.floor(Math.random() * STADTTEILE.length)],
    status: 'offen',
    rest: 0,
    fahrzeug: null,
    verfall: 150,
  };
  zustand.einsaetze.push(e);
  melde('einsatz-neu', e);
  return e;
}

export function passendeFahrzeuge(uid) {
  const e = zustand.einsaetze.find((x) => x.uid === uid);
  if (!e) return [];
  const art = einsatzDaten(e.art);
  return freieFahrzeuge().filter((id) => fahrzeugDaten(id).klasse.includes(art.klasse));
}

export function ausruecken(uid, fahrzeugId) {
  const e = zustand.einsaetze.find((x) => x.uid === uid);
  if (!e || e.status !== 'offen') return false;
  const art = einsatzDaten(e.art);
  let id = fahrzeugId;
  if (!id) {
    const passend = passendeFahrzeuge(uid);
    if (!passend.length) return false;
    // bestes passendes Fahrzeug nehmen
    id = passend.sort((a, b) => fahrzeugErtrag(b) - fahrzeugErtrag(a))[0];
  }
  const f = zustand.fahrzeuge[id];
  if (!f || f.status !== 'halle') return false;
  if (!fahrzeugDaten(id).klasse.includes(art.klasse)) return false;
  f.status = 'fahrt';
  f.rest = fahrzeugDaten(id).fahrtzeit / Math.max(0.5, tempoMultiplikator());
  f.auftrag = uid;
  e.status = 'laufend';
  e.fahrzeug = id;
  e.rest = art.dauer / (1 + ausbauBonus('einsatztempo'));
  melde('ausgeruekt', { uid, fahrzeug: id });
  melde('aenderung');
  return true;
}

function einsatzFertig(e) {
  const art = einsatzDaten(e.art);
  const f = zustand.fahrzeuge[e.fahrzeug];
  const betrag = fahrzeugErtrag(e.fahrzeug) * art.ertrag * einsatzMultiplikator();
  verdiene(betrag);
  zustand.statistik.einsaetze++;
  if (Math.random() < 0.06) zustand.taler += 1;
  if (f) { f.status = 'rueck'; f.rest = fahrzeugDaten(e.fahrzeug).fahrtzeit / Math.max(0.5, tempoMultiplikator()); f.auftrag = null; }
  zustand.einsaetze = zustand.einsaetze.filter((x) => x.uid !== e.uid);
  melde('einsatz-fertig', { einsatz: e, betrag });
  melde('aenderung');
  return betrag;
}

/* ---------------- Boost ---------------- */
export function boostStarten() {
  const jetzt = Date.now();
  if (jetzt < zustand.boostFreiAb) return false;
  zustand.boostBis = jetzt + 60000;
  zustand.boostFreiAb = jetzt + 360000;
  melde('boost'); melde('aenderung');
  return true;
}

/* ---------------- Ausbauten ---------------- */
export function ausbauKaufen(id) {
  const a = AUSBAUTEN.find((x) => x.id === id);
  if (!a || zustand.ausbauten[id]) return false;
  if (zustand.koerner < a.kosten) return false;
  zustand.koerner -= a.kosten;
  zustand.ausbauten[id] = true;
  melde('ausbau', id); melde('aenderung');
  return true;
}

/* ---------------- Orden ---------------- */
export function ordenPruefen() {
  const neu = [];
  for (const o of ORDEN) {
    if (zustand.orden[o.id]) continue;
    let ok = false;
    try { ok = o.pruef(zustand); } catch (e) { ok = false; }
    if (ok) { zustand.orden[o.id] = true; zustand.taler += o.taler; neu.push(o); }
  }
  if (neu.length) { melde('orden', neu); melde('aenderung'); }
  return neu;
}

/* ---------------- Prestige: neue Wache beziehen ---------------- */
export function ansehenGewinn() {
  return Math.floor(Math.sqrt(Math.max(0, zustand.statistik.verdientSeitUmzug) / 2.5e6));
}

export function umziehen() {
  const gewinn = ansehenGewinn();
  if (gewinn < 1) return 0;
  const behalten = {
    ansehen: zustand.ansehen + gewinn,
    taler: zustand.taler,
    orden: zustand.orden,
    statistik: Object.assign({}, zustand.statistik, { verdientSeitUmzug: 0, umzuege: zustand.statistik.umzuege + 1 }),
    einstellungen: zustand.einstellungen,
  };
  const neu = neuerStand();
  Object.assign(neu, behalten);
  zustand = neu;
  melde('umzug', gewinn);
  melde('neu-geladen', zustand);
  melde('aenderung');
  return gewinn;
}

/* ---------------- Taktgeber ---------------- */
export function takt(dt) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 2);
  zustand.statistik.spielzeit += dt;

  // Etagen: Zyklen laufen
  for (const s of zustand.etagen) {
    if (!s.frei || s.stufe <= 0) continue;
    const dauer = etageZyklus(s.id);
    s.zyklus += dt;
    let fertig = 0;
    while (s.zyklus >= dauer && fertig < 80) { s.zyklus -= dauer; fertig++; }
    if (fertig > 0) {
      if (s.manager) verdiene(fertig * etageErtrag(s.id));
      else s.gefuellt = Math.min(60, s.gefuellt + fertig);
    }
  }

  // Fahrzeuge unterwegs
  for (const id of Object.keys(zustand.fahrzeuge)) {
    const f = zustand.fahrzeuge[id];
    if (f.status === 'fahrt' || f.status === 'rueck') {
      f.rest -= dt;
      if (f.rest <= 0) {
        if (f.status === 'fahrt') { f.status = 'einsatz'; f.rest = 0; }
        else { f.status = 'halle'; f.rest = 0; melde('fahrzeug-zurueck', id); }
      }
    }
  }

  // Einsätze
  for (const e of [...zustand.einsaetze]) {
    if (e.status === 'laufend') {
      const f = zustand.fahrzeuge[e.fahrzeug];
      if (!f) { e.status = 'offen'; e.fahrzeug = null; continue; }
      if (f.status === 'einsatz') {
        e.rest -= dt;
        if (e.rest <= 0) einsatzFertig(e);
      }
    } else {
      e.verfall -= dt;
      if (e.verfall <= 0) {
        zustand.einsaetze = zustand.einsaetze.filter((x) => x.uid !== e.uid);
        melde('einsatz-weg', e);
      }
    }
  }

  // Neue Notrufe
  zustand.naechsterEinsatz -= dt;
  if (zustand.naechsterEinsatz <= 0) {
    const leit = etageStand('leitstelle');
    const schnell = leit && leit.frei ? 1 + Math.min(3, leit.stufe / 40) : 1;
    zustand.naechsterEinsatz = (9 + Math.random() * 10) / schnell;
    neuerEinsatz();
  }

  // Automatisches Ausrücken, wenn die Leitstelle einen Manager hat
  const leit = etageStand('leitstelle');
  if (leit && leit.frei && leit.manager) {
    for (const e of zustand.einsaetze) {
      if (e.status !== 'offen') continue;
      const passend = passendeFahrzeuge(e.uid);
      if (passend.length) ausruecken(e.uid, null);
    }
  }

  ordenPruefen();
}

/* ---------------- Offline-Verdienst ---------------- */
export function offlineVerdienst(sekunden) {
  const max = offlineStunden() * 3600;
  const dt = Math.max(0, Math.min(sekunden, max));
  if (dt < 30) return { betrag: 0, dauer: dt, einsaetze: 0 };
  let betrag = 0;
  for (const s of zustand.etagen) {
    if (!s.frei || !s.manager || s.stufe <= 0) continue;
    betrag += (dt / etageZyklus(s.id)) * etageErtrag(s.id) * 0.6;
  }
  // Einsätze laufen offline nur mit Leitstellen-Manager weiter
  let einsaetze = 0;
  const leit = etageStand('leitstelle');
  if (leit && leit.frei && leit.manager) {
    const ids = Object.keys(zustand.fahrzeuge);
    for (const id of ids) {
      const d = fahrzeugDaten(id);
      const runde = d.fahrtzeit * 2 + 45;
      const n = dt / runde;
      einsaetze += n;
      betrag += n * fahrzeugErtrag(id) * 2.2 * einsatzMultiplikator() * 0.5;
    }
  }
  if (betrag > 0) {
    verdiene(betrag);
    zustand.statistik.einsaetze += Math.floor(einsaetze);
  }
  return { betrag, dauer: dt, einsaetze: Math.floor(einsaetze) };
}

/* Ertrag pro Sekunde (für die Anzeige) */
export function ertragProSekunde() {
  let p = 0;
  for (const s of zustand.etagen) {
    if (!s.frei || s.stufe <= 0) continue;
    if (s.manager) p += etageErtrag(s.id) / etageZyklus(s.id);
  }
  return p;
}
