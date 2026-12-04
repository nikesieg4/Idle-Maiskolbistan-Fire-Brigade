/* Speichern, Laden, Offline-Verdienst und Maiskolbisoft-Konto */
import * as S from './spiel.js';
import { koerner, zeit } from './daten.js';

const SCHLUESSEL = S.SPEICHER_SCHLUESSEL;
let letztesSpeichern = 0;
let schmutzig = false;

export function laden() {
  let roh = null;
  try { roh = localStorage.getItem(SCHLUESSEL); } catch (e) { /* kein Speicher */ }
  if (!roh) { S.setzeStand(S.neuerStand()); return { neu: true, offline: null }; }
  let daten = null;
  try { daten = JSON.parse(roh); } catch (e) { daten = null; }
  if (!daten) { S.setzeStand(S.neuerStand()); return { neu: true, offline: null }; }
  const zuletzt = Number(daten.zuletzt) || Date.now();
  S.setzeStand(daten);
  const weg = Math.max(0, (Date.now() - zuletzt) / 1000);
  const offline = weg > 60 ? S.offlineVerdienst(weg) : null;
  return { neu: false, offline, weg };
}

export function speichern(sofort = false) {
  const jetzt = Date.now();
  if (!sofort && jetzt - letztesSpeichern < 4000) { schmutzig = true; return; }
  letztesSpeichern = jetzt;
  schmutzig = false;
  S.zustand.zuletzt = jetzt;
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(S.zustand));
  } catch (e) { /* voll oder verboten */ }
}

export function taktSpeichern(dt) {
  if (schmutzig || Date.now() - letztesSpeichern > 15000) speichern(false);
}

/** Beim Zurückkommen (App war im Hintergrund) nachrechnen */
export function wiederEinstieg() {
  const weg = Math.max(0, (Date.now() - (S.zustand.zuletzt || Date.now())) / 1000);
  if (weg < 60) return null;
  return S.offlineVerdienst(weg);
}

export function offlineText(o) {
  if (!o || o.betrag <= 0) return null;
  return 'Während deiner Abwesenheit (' + zeit(o.dauer) + ') hat die Wache <b>' + koerner(o.betrag) + '</b> erwirtschaftet'
    + (o.einsaetze ? ' und <b>' + o.einsaetze + '</b> Einsätze gefahren' : '') + '.';
}

/* ---------------- Maiskolbisoft-Konto ---------------- */
/* konto.js und intro.js liegen im Worker maiskolbisoft. Sie werden nur
 * online geladen; in der App (file:// bzw. appassets) läuft das Spiel ohne Konto. */
export function kontoAnbinden(knopf) {
  if (!window.MKS) {
    knopf.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('ifb-kein-konto'));
    });
    return false;
  }
  try {
    window.MKS.knopf(knopf);
    window.MKS.synchron({
      spiel: 'idle-feuerwache',
      schluessel: [SCHLUESSEL],
      istLeer: () => {
        try {
          const d = JSON.parse(localStorage.getItem(SCHLUESSEL) || 'null');
          if (!d) return true;
          return (d.statistik && d.statistik.gesamtVerdient < 500) && (d.etagen || []).filter((e) => e.frei).length <= 1;
        } catch (e) { return true; }
      },
    });
    return true;
  } catch (e) {
    console.warn('Konto nicht verfügbar', e);
    return false;
  }
}
