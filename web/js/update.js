/* Selbstaktualisierung
 * – Im Browser/PWA: version.json prüfen, Dienst-Arbeiter erneuern, Hinweis zeigen.
 * – In der Android-App: die Hülle (MKAPP) prüft Inhalts- und APK-Updates.
 */
import { meldung, dialog } from './ui.js';

const VERSIONS_DATEI = './version.json';
let aktuell = null;

export async function start() {
  window.AKTUALISIERUNG = { pruefen };
  // Version anzeigen
  try {
    const v = await hole();
    if (v) {
      aktuell = v;
      window.SPIEL_VERSION = v.spielVersion || window.SPIEL_VERSION;
      window.INHALT_VERSION = v.inhaltVersion;
    }
  } catch (e) { /* offline */ }

  // In der App: Hülle prüft selbst (Inhalt + APK)
  if (window.MKAPP) {
    window.addEventListener('mkapp-update', (ev) => {
      const d = ev.detail || {};
      if (d.art === 'inhalt-fertig') {
        dialog({
          titel: 'Neue Spielversion geladen',
          text: '<p>Version <b>' + (d.version || '') + '</b> ist heruntergeladen. Beim nächsten Start ist sie aktiv – oder jetzt neu laden.</p>',
          knoepfe: [
            { text: 'Jetzt neu laden', art: 'knopf-gold', fn: () => location.reload() },
            { text: 'Später', art: 'knopf-linie', fn: () => {} },
          ],
        });
      } else if (d.art === 'apk-gefunden') {
        meldung('Neue App-Version ' + (d.version || '') + ' verfügbar.', 'gut');
      }
    });
    try { window.MKAPP.updatePruefen(false); } catch (e) { /* alte Hülle */ }
    return;
  }

  // PWA: alle 10 Minuten nachsehen
  pruefen(false);
  setInterval(() => pruefen(false), 600000);
}

async function hole() {
  const a = await fetch(VERSIONS_DATEI + '?t=' + Date.now(), { cache: 'no-store' });
  if (!a.ok) return null;
  return a.json();
}

export async function pruefen(manuell) {
  if (window.MKAPP) {
    try { window.MKAPP.updatePruefen(!!manuell); } catch (e) { meldung('Update-Prüfung nicht möglich.', ''); }
    return;
  }
  if (!location.protocol.startsWith('http')) {
    if (manuell) meldung('Updates gibt es nur online.', '');
    return;
  }
  let neu = null;
  try { neu = await hole(); } catch (e) { /* offline */ }
  if (!neu) { if (manuell) meldung('Keine Verbindung – später nochmal.', ''); return; }
  const alt = aktuell;
  aktuell = neu;
  if (alt && neu.inhaltVersion > alt.inhaltVersion) {
    await erneuern();
    dialog({
      titel: 'Neue Version ' + (neu.spielVersion || ''),
      text: '<p>Es gibt eine neuere Fassung des Spiels. Dein Spielstand bleibt erhalten.</p>'
        + (neu.hinweis ? '<p>' + String(neu.hinweis).slice(0, 300) + '</p>' : ''),
      knoepfe: [
        { text: 'Jetzt neu laden', art: 'knopf-gold', fn: () => location.reload() },
        { text: 'Später', art: 'knopf-linie', fn: () => {} },
      ],
    });
  } else if (manuell) {
    meldung('Das Spiel ist aktuell (Version ' + (neu.spielVersion || '?') + ').', 'gut');
  }
}

async function erneuern() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const r = await navigator.serviceWorker.getRegistration();
    if (r) { await r.update(); if (r.waiting) r.waiting.postMessage({ art: 'uebernehmen' }); }
  } catch (e) { /* egal */ }
}
