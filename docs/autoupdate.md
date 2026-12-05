# Autoupdate der App

Die Android-App ist eine schlanke Hülle um das Spiel. Damit neue
Spielstände, Etagen oder Fehlerbehebungen schnell bei den Spielern
ankommen, aktualisiert sie sich selbst – in zwei Stufen.

## Warum zwei Stufen?

| Stufe | Was sich ändert | Was der Spieler merkt |
| --- | --- | --- |
| **Inhalt** (`web.zip`) | Alles im Ordner `web/`: Spiellogik, 3D, Oberfläche, Bilder | Hinweis „Neue Version geladen“, einmal neu laden – fertig |
| **App** (`.apk`) | Die Hülle selbst (Android-Code, Rechte, Symbol) | Rückfrage, dann Installation wie bei jeder App |

Fast alle Änderungen sind Inhalt. Die APK muss nur selten neu.

## Woher weiß die App davon?

Aus `update.json` auf der Pages-Seite:

```
https://nikesieg4.github.io/Idle-Maiskolbistan-Fire-Brigade/update.json
```

```json
{
  "spielVersion": "1.0.1",
  "versionName": "1.0.1",
  "versionCode": 1,
  "inhaltVersion": 2,
  "apk": "https://github.com/.../releases/download/v1.0.1-1/idle-feuerwache-1.0.1.apk",
  "apkSha256": "…",
  "inhalt": "https://nikesieg4.github.io/Idle-Maiskolbistan-Fire-Brigade/web.zip",
  "inhaltSha256": "…",
  "hinweis": "Was ist neu",
  "stand": "2026-12-04"
}
```

Die Datei wird bei jeder Veröffentlichung von GitHub Actions erzeugt
(`.github/workflows/veroeffentlichen.yml`) – niemand pflegt sie von Hand.

## Ablauf in der App

1. Beim Start (höchstens alle 6 Stunden, im Menü jederzeit von Hand)
   liest `Aktualisierer.kt` die `update.json`.
2. Ist `inhaltVersion` größer als die eingebaute, lädt die App `web.zip`,
   prüft die **SHA-256-Summe**, entpackt es nach `files/web-neu`
   (mit Schutz gegen Pfade außerhalb des Ordners) und tauscht erst dann
   um, wenn `index.html` wirklich vorhanden ist.
3. Ist `versionCode` größer als die der App, fragt die App, lädt die APK
   nach `externalCacheDir/updates`, prüft die Summe und startet die
   Installation über einen `FileProvider`. Fehlt die Erlaubnis
   „Unbekannte Quellen“, wird der Spieler zur passenden Einstellung
   geschickt.

## Warum bleibt der Spielstand erhalten?

Die Spieldateien werden **immer** unter derselben Herkunft ausgeliefert:

```
https://appassets.androidplatform.net/spiel/…
```

Das macht `WebViewAssetLoader` zusammen mit `Inhalt.kt`: Erst wird im
heruntergeladenen Ordner `files/web` nachgesehen, sonst in den
App-Assets. Da sich die Herkunft nie ändert, bleibt der `localStorage`
mit dem Spielstand nach jedem Update bestehen.

## Browser und PWA

Im Browser prüft `web/js/update.js` dieselbe Datei und erneuert den
Dienst-Arbeiter (`sw.js`), dessen Zwischenspeichername bei jeder
Veröffentlichung neu gesetzt wird. Danach erscheint der Hinweis
„Neue Version“ mit einem Knopf zum Neuladen.

## Veröffentlichen

```bash
werkzeuge/version-hochzaehlen.sh inhalt "Neue Etage Höhenrettung"
git commit -am "Neue Etage Höhenrettung" && git push
```

GitHub Actions baut daraufhin APK, Release, `web.zip`, `update.json` und
die Pages-Seite. Spieler bekommen die Änderung beim nächsten Start.

## Wichtig: immer derselbe Signaturschlüssel

Android installiert eine neue APK nur über eine alte, wenn beide mit
**demselben Schlüssel** signiert sind. Deshalb:

- Schlüssel einmal mit `werkzeuge/schluessel-erzeugen.sh` erzeugen,
- sicher aufbewahren und als GitHub-Secrets hinterlegen,
- niemals ins Repo legen (`.gitignore` sperrt `*.jks` und `*.keystore`).

Ohne hinterlegten Schlüssel baut die Werkbank mit dem Testschlüssel –
solche APKs sind zum Ausprobieren gedacht, nicht zum Verteilen.
