/* Oberfläche: Kopfleiste, Etagenkarte, Blätter, Meldungen, Dialoge */
import {
  ETAGEN, FAHRZEUGE, AUSBAUTEN, ORDEN, FAHRZEUG_KLASSEN,
  zahl, koerner, zeit,
} from './daten.js';
import * as S from './spiel.js';
import * as Szene from './szene.js';

const e = (id) => document.getElementById(id);
let el = {};
let menge = 1;
let offenesBlatt = null;
let blasen = new Map();
let letzteWerte = {};
let zeichnenFaellig = 0;

const SINNE = {
  halle: 'i-lkw', umkleide: 'i-jacke', werkstatt: 'i-werkzeug', kueche: 'i-topf',
  ruheraum: 'i-bett', sport: 'i-hantel', leitstelle: 'i-telefon', ausbildung: 'i-schule',
  technik: 'i-werkzeug', hoehe: 'i-leiter', leitung: 'i-mappe', dach: 'i-flagge',
};
function symbol(name, klasse = 'sym') {
  return '<svg class="' + klasse + '" aria-hidden="true"><use href="#' + name + '"/></svg>';
}

export function starteUI() {
  el = {
    hud: e('hud'),
    koerner: e('anzeige-koerner'), proSekunde: e('anzeige-pro-sekunde'),
    taler: e('anzeige-taler'), ansehen: e('anzeige-ansehen'),
    band: e('band'), bandText: e('band-text'),
    blasen: e('blasen'),
    karte: e('etagenkarte'),
    ekEyebrow: e('ek-eyebrow'), ekName: e('ek-name'), ekStufe: e('ek-stufe'),
    ekText: e('ek-text'), ekFortschritt: e('ek-fortschritt'), ekBalkenText: e('ek-balken-text'),
    ekErtrag: e('ek-ertrag'), ekTakt: e('ek-takt'), ekProSek: e('ek-prosek'),
    ekAusbauen: e('ek-ausbauen'), ekMenge: e('ek-menge'), ekKosten: e('ek-kosten'),
    ekManager: e('ek-manager'), ekManagerName: e('ek-manager-name'), ekManagerKosten: e('ek-manager-kosten'),
    reiter: e('reiter'),
    blattHuelle: e('blatt-huelle'), blatt: e('blatt-inhalt'), blattTitel: e('blatt-titel'),
    meldungen: e('meldungen'),
    dialogHuelle: e('dialog-huelle'), dialogTitel: e('dialog-titel'),
    dialogText: e('dialog-text'), dialogKnoepfe: e('dialog-knoepfe'),
    boostText: e('boost-text'), knopfBoost: e('knopf-boost'), knopfAlles: e('knopf-alles'),
    einsatzPunkt: e('einsatz-punkt'),
  };

  // Reiter
  el.reiter.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => blattOeffnen(b.dataset.blatt));
  });
  e('blatt-zu').addEventListener('click', blattSchliessen);
  el.blattHuelle.addEventListener('click', (ev) => { if (ev.target === el.blattHuelle) blattSchliessen(); });

  // Mengenwahl
  document.querySelectorAll('.mengen button').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.mengen button').forEach((x) => x.classList.remove('aktiv'));
      b.classList.add('aktiv');
      menge = b.dataset.menge === 'max' ? 'max' : Number(b.dataset.menge);
      el.ekMenge.textContent = menge === 'max' ? 'Max' : '×' + menge;
      aktualisiereKarte(true);
    });
  });

  // Etagenkarte
  el.ekAusbauen.addEventListener('click', () => {
    const id = aktuelleEtage();
    const s = S.etageStand(id);
    if (!s.frei) {
      if (S.etageFreischalten(id)) {
        meldung('Etage „' + S.etageDaten(id).name + '“ freigeschaltet!', 'gut');
        Szene.setzeFokus(ETAGEN.findIndex((x) => x.id === id));
      } else meldung('Dafür fehlen noch Körner.', 'feuer');
      return;
    }
    const n = menge === 'max' ? Math.max(1, S.wieVieleBezahlbar(id)) : menge;
    const gemacht = S.etageAusbauen(id, n);
    if (!gemacht) meldung('Nicht genug Körner.', 'feuer');
    else {
      Szene.leuteAnpassen(id);
      flieger('Stufe ' + S.etageStand(id).stufe);
    }
    aktualisiereKarte(true);
  });

  el.ekManager.addEventListener('click', () => {
    const id = aktuelleEtage();
    const s = S.etageStand(id);
    if (!s || !s.frei) return;
    if (s.manager) { meldung('Diese Etage läuft schon von allein.', 'gut'); return; }
    if (S.managerEinstellen(id)) meldung(S.etageDaten(id).manager.name + ' übernimmt die Etage.', 'gut');
    else meldung('Nicht genug Körner für diesen Dienstposten.', 'feuer');
    aktualisiereKarte(true);
  });

  // Werkzeuge
  el.knopfAlles.addEventListener('click', () => {
    const betrag = S.allesAbholen();
    if (betrag > 0) flieger('+' + koerner(betrag));
    else meldung('Es liegt nichts zum Abholen bereit.', '');
  });
  el.knopfBoost.addEventListener('click', () => {
    if (S.boostStarten()) meldung('Sirene! Doppelter Ertrag für 60 Sekunden.', 'feuer');
    else meldung('Die Sirene braucht noch eine Pause.', '');
  });
  e('knopf-hoch').addEventListener('click', () => Szene.scrolle(1));
  e('knopf-runter').addEventListener('click', () => Szene.scrolle(-1));
  e('knopf-menue').addEventListener('click', menueOeffnen);

  // Ereignisse aus dem Spiel
  S.auf('einsatz-fertig', ({ einsatz, betrag }) => {
    const d = S.einsatzDaten(einsatz.art);
    meldung('„' + d.name + '“ in ' + einsatz.ort + ' erledigt: +' + koerner(betrag), 'gut');
  });
  S.auf('orden', (neu) => {
    for (const o of neu) meldung('Orden erhalten: ' + o.name + ' (+' + o.taler + ' Taler)', 'gut');
  });
  S.auf('einsatz-neu', (x) => {
    const d = S.einsatzDaten(x.art);
    if (d.stufe >= 4) meldung('Großalarm: ' + d.name + ' in ' + x.ort, 'feuer');
  });
  S.auf('aenderung', () => { zeichnenFaellig = 1; });

  el.hud.hidden = false;
  aktualisiereKarte(true);
}

function aktuelleEtage() {
  const i = Math.max(0, Math.min(ETAGEN.length - 1, Szene.fokusEtage()));
  return ETAGEN[i].id;
}

/* ------------------------------------------------------------------ *
 * Laufende Anzeige                                                   *
 * ------------------------------------------------------------------ */
let seit = 0;
export function aktualisiere(dt) {
  seit += dt;
  if (seit > 0.1) { seit = 0; kopfAktualisieren(); aktualisiereKarte(false); blasenAktualisieren(); }
  if (zeichnenFaellig > 0) {
    zeichnenFaellig -= dt;
    if (zeichnenFaellig <= 0 && offenesBlatt) zeichneBlatt(offenesBlatt);
  }
}

function setzeText(knoten, wert) {
  if (letzteWerte[knoten.id] === wert) return;
  letzteWerte[knoten.id] = wert;
  knoten.textContent = wert;
}

function kopfAktualisieren() {
  setzeText(el.koerner, koerner(S.zustand.koerner));
  setzeText(el.proSekunde, zahl(S.ertragProSekunde()) + ' K/s');
  setzeText(el.taler, zahl(S.zustand.taler));
  setzeText(el.ansehen, String(S.zustand.ansehen) + (S.zustand.ansehen ? ' (+' + Math.round((S.ansehenBonus() - 1) * 100) + '%)' : ''));

  // Einsatzband
  const laufend = S.zustand.einsaetze.filter((x) => x.status === 'laufend');
  const offen = S.zustand.einsaetze.filter((x) => x.status === 'offen');
  if (laufend.length) {
    const x = laufend[0];
    const d = S.einsatzDaten(x.art);
    el.band.hidden = false;
    setzeText(el.bandText, d.name + ' · ' + x.ort + ' · ' + S.fahrzeugDaten(x.fahrzeug).kuerzel + ' · ' + zeit(x.rest));
  } else if (offen.length) {
    const d = S.einsatzDaten(offen[0].art);
    el.band.hidden = false;
    setzeText(el.bandText, 'Notruf: ' + d.name + ' in ' + offen[0].ort + ' – Fahrzeug schicken!');
  } else {
    el.band.hidden = true;
  }
  el.einsatzPunkt.hidden = !offen.length;

  // Boost
  const jetzt = Date.now();
  if (S.boostAktiv()) {
    el.knopfBoost.classList.add('bereit');
    setzeText(el.boostText, Math.ceil((S.zustand.boostBis - jetzt) / 1000) + ' s');
  } else if (jetzt < S.zustand.boostFreiAb) {
    el.knopfBoost.classList.remove('bereit');
    setzeText(el.boostText, Math.ceil((S.zustand.boostFreiAb - jetzt) / 1000) + ' s');
  } else {
    el.knopfBoost.classList.add('bereit');
    setzeText(el.boostText, 'Sirene');
  }
  const wasDa = S.zustand.etagen.some((x) => x.gefuellt > 0);
  el.knopfAlles.classList.toggle('bereit', wasDa);
}

function aktualisiereKarte(ganz) {
  const id = aktuelleEtage();
  const d = S.etageDaten(id); const s = S.etageStand(id);
  if (!d || !s) return;
  const i = ETAGEN.findIndex((x) => x.id === id);
  el.karte.hidden = false;
  setzeText(el.ekEyebrow, s.frei ? (i === ETAGEN.length - 1 ? 'Dach' : 'Etage ' + (i + 1)) : 'Bauplatz');
  setzeText(el.ekName, d.name);
  setzeText(el.ekText, d.text);

  if (!s.frei) {
    setzeText(el.ekStufe, '–');
    el.ekFortschritt.style.width = '0%';
    setzeText(el.ekBalkenText, 'Noch nicht gebaut');
    setzeText(el.ekErtrag, koerner(d.basisErtrag));
    setzeText(el.ekTakt, zeit(d.basisZyklus));
    setzeText(el.ekProSek, koerner(d.basisErtrag / d.basisZyklus));
    el.ekAusbauen.querySelector('span').textContent = 'Freischalten';
    setzeText(el.ekKosten, koerner(d.basisKosten));
    el.ekAusbauen.disabled = S.zustand.koerner < d.basisKosten;
    el.ekManager.disabled = true;
    setzeText(el.ekManagerName, 'Manager');
    setzeText(el.ekManagerKosten, 'gesperrt');
    return;
  }

  setzeText(el.ekStufe, String(s.stufe));
  const dauer = S.etageZyklus(id);
  el.ekFortschritt.style.width = Math.min(100, (s.zyklus / dauer) * 100) + '%';
  setzeText(el.ekBalkenText, s.gefuellt > 0 ? s.gefuellt + '× fertig – antippen!' : (s.manager ? 'läuft automatisch' : zeit(dauer - s.zyklus) + ' bis fertig'));
  setzeText(el.ekErtrag, koerner(S.etageErtrag(id)));
  setzeText(el.ekTakt, zeit(dauer));
  setzeText(el.ekProSek, koerner(S.etageErtrag(id) / dauer));

  const n = menge === 'max' ? Math.max(1, S.wieVieleBezahlbar(id)) : menge;
  const kosten = S.etageKosten(id, n);
  el.ekAusbauen.querySelector('span').innerHTML = 'Ausbauen <i>' + (menge === 'max' ? '×' + S.wieVieleBezahlbar(id) : '×' + n) + '</i>';
  setzeText(el.ekKosten, koerner(kosten));
  el.ekAusbauen.disabled = S.zustand.koerner < kosten;

  if (s.manager) {
    setzeText(el.ekManagerName, d.manager.name.split(' ').slice(-1)[0]);
    setzeText(el.ekManagerKosten, 'im Dienst');
    el.ekManager.disabled = true;
  } else {
    setzeText(el.ekManagerName, 'Manager');
    setzeText(el.ekManagerKosten, koerner(d.manager.kosten));
    el.ekManager.disabled = S.zustand.koerner < d.manager.kosten;
  }
}

/* Körner-Blasen über fertigen Etagen */
function blasenAktualisieren() {
  const fokus = Szene.fokusEtage();
  for (const [id, knoten] of blasen) {
    const s = S.etageStand(id);
    const i = ETAGEN.findIndex((x) => x.id === id);
    if (!s || s.gefuellt <= 0 || Math.abs(i - fokus) > 2) { knoten.remove(); blasen.delete(id); }
  }
  for (const s of S.zustand.etagen) {
    if (!s.frei || s.gefuellt <= 0) continue;
    const i = ETAGEN.findIndex((x) => x.id === s.id);
    if (Math.abs(i - fokus) > 2) continue;
    let knoten = blasen.get(s.id);
    if (!knoten) {
      knoten = document.createElement('button');
      knoten.className = 'blase';
      knoten.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const betrag = S.abholen(s.id);
        const p = Szene.punktAufEtage(s.id, 2.2);
        if (betrag > 0) flieger('+' + koerner(betrag), p);
      });
      el.blasen.appendChild(knoten);
      blasen.set(s.id, knoten);
    }
    knoten.innerHTML = symbol('i-korn') + '<span>' + koerner(s.gefuellt * S.etageErtrag(s.id)) + '</span>';
    const p = Szene.punktAufEtage(s.id, 2.1, 2.0);
    if (p && p.sichtbar) {
      knoten.style.left = Math.max(60, Math.min(window.innerWidth - 70, p.x)) + 'px';
      knoten.style.top = Math.max(100, Math.min(window.innerHeight - 220, p.y)) + 'px';
      knoten.hidden = false;
    } else knoten.hidden = true;
  }
}

/* ------------------------------------------------------------------ *
 * Blätter                                                            *
 * ------------------------------------------------------------------ */
const TITEL = { wache: 'Wache', fahrzeuge: 'Fahrzeugpark', personal: 'Personal', einsaetze: 'Einsätze', orden: 'Orden & Wache' };

export function blattOeffnen(name) {
  offenesBlatt = name;
  el.blattTitel.textContent = TITEL[name] || name;
  el.blattHuelle.hidden = false;
  el.reiter.querySelectorAll('button').forEach((b) => b.classList.toggle('aktiv', b.dataset.blatt === name));
  zeichneBlatt(name);
}
export function blattSchliessen() {
  offenesBlatt = null;
  el.blattHuelle.hidden = true;
  el.reiter.querySelectorAll('button').forEach((b) => b.classList.remove('aktiv'));
}

function zeile({ sinn, titel, text, werte, marken, knoepfe, gesperrt, balken }) {
  const z = document.createElement('div');
  z.className = 'zeile' + (gesperrt ? ' gesperrt' : '');
  const s = document.createElement('div'); s.className = 'sinn'; s.innerHTML = symbol(sinn); z.appendChild(s);
  const m = document.createElement('div'); m.className = 'mitte';
  const h = document.createElement('h3'); h.textContent = titel; m.appendChild(h);
  if (marken && marken.length) {
    const mk = document.createElement('div');
    mk.innerHTML = marken.map((x) => '<span class="marke ' + (x.art || '') + '">' + x.text + '</span>').join('');
    mk.style.marginTop = '3px';
    m.appendChild(mk);
  }
  if (text) { const p = document.createElement('p'); p.textContent = text; m.appendChild(p); }
  if (werte) { const w = document.createElement('div'); w.className = 'werte'; w.innerHTML = werte; m.appendChild(w); }
  if (balken != null) {
    const b = document.createElement('div'); b.className = 'balken-klein';
    const i = document.createElement('i'); i.style.width = Math.max(0, Math.min(100, balken)) + '%';
    b.appendChild(i); m.appendChild(b);
  }
  z.appendChild(m);
  const t = document.createElement('div'); t.className = 'tat';
  for (const k of (knoepfe || [])) {
    const b = document.createElement('button');
    b.className = 'knopf knopf-klein ' + (k.art || 'knopf-linie');
    b.innerHTML = '<span>' + k.text + '</span>' + (k.unten ? '<small>' + k.unten + '</small>' : '');
    b.disabled = !!k.gesperrt;
    b.addEventListener('click', k.fn);
    t.appendChild(b);
  }
  z.appendChild(t);
  return z;
}

function abschnitt(text) {
  const d = document.createElement('div');
  d.className = 'abschnitt';
  d.textContent = text;
  return d;
}
function hinweis(text) {
  const d = document.createElement('div');
  d.className = 'hinweis';
  d.innerHTML = text;
  return d;
}

function zeichneBlatt(name) {
  const c = el.blatt;
  const scroll = c.scrollTop;
  c.textContent = '';
  if (name === 'wache') zeichneWache(c);
  if (name === 'fahrzeuge') zeichneFahrzeuge(c);
  if (name === 'personal') zeichnePersonal(c);
  if (name === 'einsaetze') zeichneEinsaetze(c);
  if (name === 'orden') zeichneOrden(c);
  c.scrollTop = scroll;
}

function zeichneWache(c) {
  c.appendChild(abschnitt('Etagen'));
  ETAGEN.forEach((d, i) => {
    const s = S.etageStand(d.id);
    const offen = s.frei;
    c.appendChild(zeile({
      sinn: SINNE[d.typ] || 'i-wache',
      titel: (i + 1) + '. ' + d.name,
      text: d.text,
      gesperrt: !offen,
      marken: offen ? [
        { text: 'Stufe ' + s.stufe },
        s.manager ? { text: 'Manager', art: 'gruen' } : { text: 'ohne Manager', art: 'rot' },
      ] : [{ text: 'Bauplatz', art: 'rot' }],
      werte: offen
        ? koerner(S.etageErtrag(d.id)) + ' je ' + zeit(S.etageZyklus(d.id)) + ' &middot; <b>' + koerner(S.etageErtrag(d.id) / S.etageZyklus(d.id)) + '/s</b>'
        : 'Freischalten für ' + koerner(d.basisKosten),
      knoepfe: offen ? [{
        text: 'Ausbauen',
        unten: koerner(S.etageKosten(d.id, 1)),
        art: 'knopf-gold',
        gesperrt: S.zustand.koerner < S.etageKosten(d.id, 1),
        fn: () => { S.etageAusbauen(d.id, menge === 'max' ? Math.max(1, S.wieVieleBezahlbar(d.id)) : menge); Szene.leuteAnpassen(d.id); zeichneBlatt('wache'); },
      }, {
        text: 'Hin',
        art: 'knopf-linie',
        fn: () => { Szene.setzeFokus(i); blattSchliessen(); },
      }] : [{
        text: 'Bauen',
        unten: koerner(d.basisKosten),
        art: 'knopf-gruen',
        gesperrt: S.zustand.koerner < d.basisKosten,
        fn: () => {
          if (S.etageFreischalten(d.id)) { meldung('Etage „' + d.name + '“ gebaut!', 'gut'); Szene.setzeFokus(i); }
          zeichneBlatt('wache');
        },
      }],
    }));
  });

  c.appendChild(abschnitt('Dauerhafte Ausbauten'));
  for (const a of AUSBAUTEN) {
    const hat = !!S.zustand.ausbauten[a.id];
    c.appendChild(zeile({
      sinn: hat ? 'i-haken' : 'i-stern',
      titel: a.name,
      text: a.text,
      gesperrt: hat,
      werte: hat ? 'gekauft' : 'Kosten: ' + koerner(a.kosten),
      knoepfe: hat ? [] : [{
        text: 'Kaufen', unten: koerner(a.kosten), art: 'knopf-gold',
        gesperrt: S.zustand.koerner < a.kosten,
        fn: () => { if (S.ausbauKaufen(a.id)) meldung(a.name + ' gekauft!', 'gut'); zeichneBlatt('wache'); },
      }],
    }));
  }
}

function zeichneFahrzeuge(c) {
  c.appendChild(hinweis('Alle Fahrzeuge sind der <b>Berliner Feuerwehr</b> nachgebaut: LHF, DLK, RTW, NEF, ELW, TLF, RW, GW-Gefahrgut, WLF mit Abrollbehälter, Teleskopmast, GTLF, Feuerwehrkran, Löschboot und Flugfeldlöschfahrzeug.'));
  for (const d of FAHRZEUGE) {
    const s = S.zustand.fahrzeuge[d.id];
    const halle = S.etageStand(d.halle);
    const halleFrei = halle && halle.frei;
    const zustandText = s ? ({
      halle: 'in der Halle', fahrt: 'auf Anfahrt', einsatz: 'im Einsatz', rueck: 'auf Rückfahrt',
    })[s.status] : '';
    c.appendChild(zeile({
      sinn: s ? 'i-lkw' : 'i-schloss',
      titel: d.kuerzel,
      text: d.name + ' – ' + d.text,
      gesperrt: !s,
      marken: (s
        ? [{ text: 'Stufe ' + s.stufe }, { text: zustandText, art: s.status === 'halle' ? 'gruen' : 'rot' }]
        : [...d.klasse.map((k) => ({ text: FAHRZEUG_KLASSEN[k], art: 'blau' })),
           { text: S.etageDaten(d.halle).kurz, art: halleFrei ? '' : 'rot' }]),
      werte: s
        ? 'Einsatzertrag: <b>' + koerner(S.fahrzeugErtrag(d.id) * S.einsatzMultiplikator()) + '</b> &middot; Anfahrt ' + zeit(d.fahrtzeit) + ' &middot; Besatzung ' + d.besatzung
        : (halleFrei ? 'Kauf: ' + koerner(d.basisKosten) : 'Braucht erst die Etage „' + S.etageDaten(d.halle).name + '“'),
      knoepfe: s ? [{
        text: 'Ausbauen', unten: koerner(S.fahrzeugKosten(d.id)), art: 'knopf-gold',
        gesperrt: S.zustand.koerner < S.fahrzeugKosten(d.id),
        fn: () => { S.fahrzeugAusbauen(d.id); zeichneBlatt('fahrzeuge'); },
      }] : [{
        text: 'Kaufen', unten: koerner(d.basisKosten), art: 'knopf-gruen',
        gesperrt: !halleFrei || S.zustand.koerner < d.basisKosten,
        fn: () => {
          if (S.fahrzeugKaufen(d.id)) meldung(d.kuerzel + ' steht in der Halle!', 'gut');
          zeichneBlatt('fahrzeuge');
        },
      }],
    }));
  }
}

function zeichnePersonal(c) {
  c.appendChild(hinweis('Ein Manager übernimmt eine Etage: Der Ertrag wird dann <b>automatisch</b> eingesammelt – auch wenn das Spiel geschlossen ist. Die Leitstelle schickt mit Manager die Fahrzeuge selbst zu den Notrufen.'));
  ETAGEN.forEach((d, i) => {
    const s = S.etageStand(d.id);
    c.appendChild(zeile({
      sinn: s.manager ? 'i-helm' : (s.frei ? 'i-person' : 'i-schloss'),
      titel: d.manager.name,
      text: d.name + (d.id === 'leitstelle' ? ' – schickt Fahrzeuge automatisch raus' : ''),
      gesperrt: !s.frei,
      marken: [s.manager ? { text: 'im Dienst', art: 'gruen' } : { text: 'offen', art: 'rot' }],
      werte: s.manager ? 'sammelt ' + koerner(S.etageErtrag(d.id) / S.etageZyklus(d.id)) + '/s ein' : 'Kosten: ' + koerner(d.manager.kosten),
      knoepfe: s.manager || !s.frei ? [] : [{
        text: 'Einstellen', unten: koerner(d.manager.kosten), art: 'knopf-gold',
        gesperrt: S.zustand.koerner < d.manager.kosten,
        fn: () => { if (S.managerEinstellen(d.id)) meldung(d.manager.name + ' fängt an!', 'gut'); zeichneBlatt('personal'); },
      }],
    }));
  });
}

function zeichneEinsaetze(c) {
  const leit = S.etageStand('leitstelle');
  if (!leit.frei || !leit.manager) {
    c.appendChild(hinweis('Tipp: Mit der Etage <b>Leitstelle</b> und der Disponentin Kolbe rücken die Fahrzeuge <b>von allein</b> aus.'));
  }
  if (!S.zustand.einsaetze.length) c.appendChild(hinweis('Gerade ist es ruhig in Maisburg. Der nächste Notruf kommt in ' + zeit(S.zustand.naechsterEinsatz) + '.'));
  for (const x of S.zustand.einsaetze) {
    const d = S.einsatzDaten(x.art);
    const passend = S.passendeFahrzeuge(x.uid);
    if (x.status === 'laufend') {
      const f = S.fahrzeugDaten(x.fahrzeug);
      const fs = S.zustand.fahrzeuge[x.fahrzeug];
      const phase = fs.status === 'fahrt' ? 'Anfahrt' : fs.status === 'einsatz' ? 'im Einsatz' : 'Rückfahrt';
      c.appendChild(zeile({
        sinn: 'i-sirene',
        titel: d.name,
        text: x.ort + ' · ' + d.text,
        marken: [{ text: f.kuerzel, art: 'blau' }, { text: phase, art: 'rot' }],
        werte: 'noch ' + zeit(x.rest) + ' · Ertrag ' + koerner(S.fahrzeugErtrag(x.fahrzeug) * d.ertrag * S.einsatzMultiplikator()),
        balken: 100 - (x.rest / (d.dauer / (1 + S.ausbauBonus('einsatztempo')))) * 100,
        knoepfe: [],
      }));
    } else {
      c.appendChild(zeile({
        sinn: 'i-telefon',
        titel: d.name,
        text: x.ort + ' · ' + d.text,
        marken: [{ text: 'Stufe ' + d.stufe }, { text: FAHRZEUG_KLASSEN[d.klasse], art: 'blau' }],
        werte: passend.length
          ? 'Frei: ' + passend.map((id) => S.fahrzeugDaten(id).kuerzel).join(', ')
          : 'Kein passendes Fahrzeug frei (' + FAHRZEUG_KLASSEN[d.klasse] + ')',
        balken: (x.verfall / 150) * 100,
        knoepfe: [{
          text: 'Ausrücken', art: 'knopf-rot',
          gesperrt: !passend.length,
          fn: () => {
            if (S.ausruecken(x.uid, null)) {
              meldung('Fahrzeug rückt aus nach ' + x.ort + '!', 'feuer');
              zeichneBlatt('einsaetze');
            }
          },
        }],
      }));
    }
  }
}

function zeichneOrden(c) {
  // Prestige
  const gewinn = S.ansehenGewinn();
  c.appendChild(abschnitt('Neue Wache beziehen'));
  c.appendChild(zeile({
    sinn: 'i-wache',
    titel: 'Umzug in eine neue Wache',
    text: 'Etagen, Fahrzeuge und Körner werden zurückgesetzt. Dafür gibt es Ansehen: jeder Punkt bringt dauerhaft +5 % Ertrag. Orden und Taler bleiben.',
    marken: [{ text: 'Ansehen ' + S.zustand.ansehen }, { text: '+' + Math.round((S.ansehenBonus() - 1) * 100) + '% Ertrag', art: 'gruen' }],
    werte: gewinn > 0 ? 'Jetzt: <b>+' + gewinn + ' Ansehen</b>' : 'Verdiene mehr Körner für den ersten Ansehenspunkt.',
    knoepfe: [{
      text: 'Umziehen', unten: '+' + gewinn + ' Ansehen', art: 'knopf-rot', gesperrt: gewinn < 1,
      fn: () => dialog({
        titel: 'Neue Wache beziehen?',
        text: '<p>Du bekommst <b>+' + gewinn + ' Ansehen</b> (dauerhaft +' + (gewinn * 5) + ' % Ertrag).</p><p>Zurückgesetzt werden: Körner, Etagen, Fahrzeuge, Manager und Ausbauten. Orden, Taler und Ansehen bleiben.</p>',
        knoepfe: [
          { text: 'Ja, umziehen', art: 'knopf-rot', fn: () => { const g = S.umziehen(); meldung('Neue Wache bezogen: +' + g + ' Ansehen!', 'gut'); Szene.setzeFokus(0, true); zeichneBlatt('orden'); } },
          { text: 'Abbrechen', art: 'knopf-linie', fn: () => {} },
        ],
      }),
    }],
  }));

  c.appendChild(abschnitt('Orden'));
  for (const o of ORDEN) {
    const hat = !!S.zustand.orden[o.id];
    c.appendChild(zeile({
      sinn: hat ? 'i-orden' : 'i-punkt',
      titel: o.name,
      text: o.text,
      gesperrt: !hat,
      marken: [{ text: '+' + o.taler + ' Taler', art: hat ? 'gruen' : '' }],
      knoepfe: [],
    }));
  }

  c.appendChild(abschnitt('Statistik'));
  const st = S.zustand.statistik;
  c.appendChild(hinweis(
    'Gesamt verdient: <b>' + koerner(st.gesamtVerdient) + '</b><br>'
    + 'Seit dem Umzug: <b>' + koerner(st.verdientSeitUmzug) + '</b><br>'
    + 'Einsätze gefahren: <b>' + zahl(st.einsaetze) + '</b><br>'
    + 'Umzüge: <b>' + st.umzuege + '</b> · Antippen: <b>' + zahl(st.tipps) + '</b><br>'
    + 'Spielzeit: <b>' + zeit(st.spielzeit) + '</b><br>'
    + 'Offline-Verdienst: bis <b>' + S.offlineStunden() + ' Stunden</b>',
  ));
}

/* ------------------------------------------------------------------ *
 * Meldungen, Flieger, Dialoge, Menü                                  *
 * ------------------------------------------------------------------ */
export function meldung(text, art = '') {
  const d = document.createElement('div');
  d.className = 'meldung ' + art;
  d.textContent = text;
  el.meldungen.appendChild(d);
  setTimeout(() => { d.classList.add('weg'); setTimeout(() => d.remove(), 420); }, 2600);
  while (el.meldungen.children.length > 4) el.meldungen.firstChild.remove();
}

export function flieger(text, punkt) {
  const d = document.createElement('div');
  d.className = 'flieger';
  d.textContent = text;
  const p = punkt || { x: window.innerWidth / 2, y: window.innerHeight * 0.52 };
  d.style.left = p.x + 'px';
  d.style.top = p.y + 'px';
  el.blasen.appendChild(d);
  setTimeout(() => d.remove(), 1150);
}

export function dialog({ titel, text, knoepfe }) {
  el.dialogTitel.textContent = titel;
  el.dialogText.innerHTML = text;
  el.dialogKnoepfe.textContent = '';
  for (const k of knoepfe) {
    const b = document.createElement('button');
    b.className = 'knopf ' + (k.art || 'knopf-gold');
    b.textContent = k.text;
    b.addEventListener('click', () => { el.dialogHuelle.hidden = true; k.fn && k.fn(); });
    el.dialogKnoepfe.appendChild(b);
  }
  el.dialogHuelle.hidden = false;
}

function menueOeffnen() {
  const ein = S.zustand.einstellungen;
  dialog({
    titel: 'Idle Feuerwache Maisburg',
    text: '<p>Ein Spiel von <b>Maiskolbisoft</b>, Republik Maiskolbistan. Du baust die Feuerwache Maisburg-Mitte Etage für Etage aus – mit Fahrzeugen nach Berliner Vorbild.</p>'
      + '<p><b>So geht es:</b> Etagen antippen und ausbauen, Manager einstellen, Fahrzeuge kaufen und zu den Notrufen schicken. Mit „Neue Wache“ bekommst du Ansehen und wirst dauerhaft schneller.</p>'
      + '<p>Stand wird im Gerät gespeichert' + (window.MKS ? ' und mit dem Maiskolbisoft-Konto abgeglichen' : '') + '.</p>'
      + '<p style="font-size:12px;color:#8E887D">Version <span id="menue-version">–</span> · Impressum: Staat Maiskolbistan, vertreten durch Präsident Felix Kühn, Berlin · Kontakt: maiskolbistan@proton.me</p>',
    knoepfe: [
      { text: 'Ton ' + (ein.ton ? 'ausschalten' : 'einschalten'), art: 'knopf-linie', fn: () => { ein.ton = !ein.ton; S.melde('aenderung'); meldung('Ton ' + (ein.ton ? 'an' : 'aus'), ''); } },
      { text: 'Nach Updates suchen', art: 'knopf-linie', fn: () => { if (window.AKTUALISIERUNG) window.AKTUALISIERUNG.pruefen(true); else meldung('Updates gibt es nur in der App oder online.', ''); } },
      { text: 'Spielstand löschen', art: 'knopf-linie', fn: () => dialog({
        titel: 'Wirklich löschen?',
        text: '<p>Der ganze Fortschritt auf diesem Gerät wird gelöscht. Das lässt sich nicht rückgängig machen.</p>',
        knoepfe: [
          { text: 'Ja, alles löschen', art: 'knopf-rot', fn: () => { localStorage.removeItem(S.SPEICHER_SCHLUESSEL); location.reload(); } },
          { text: 'Abbrechen', art: 'knopf-linie', fn: () => {} },
        ],
      }) },
      { text: 'Weiterspielen', art: 'knopf-gold', fn: () => {} },
    ],
  });
  const v = document.getElementById('menue-version');
  if (v) v.textContent = (window.SPIEL_VERSION || '1.0.0');
}
