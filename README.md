# Idle Feuerwache Maisburg

Ein **Idle-Aufbauspiel in 3D** von **Maiskolbisoft**, dem Spielestudio der
[Republik Maiskolbistan](https://maiskolbistan.app): Du übernimmst die
Feuerwache Maisburg-Mitte und baust sie Etage für Etage aus – mit
Fahrzeugen nach **Berliner Vorbild**, Einsätzen in der Hauptstadt Maisburg,
Managern, Ausbauten und Orden.

Das Spiel ist im gleichen Aufbau gehalten wie *Idle Bank Tycoon* und
*Idle Fire Station*: ein aufgeschnittenes Haus, das man senkrecht
durchblättert, eine Etagenkarte unten, Reiter für Wache, Fahrzeuge,
Personal, Einsätze und Orden.

| Zweck | Wo |
| --- | --- |
| Handyspiel (APK, mit Autoupdate) | GitHub-Release des Repos, siehe unten |
| Browserspiel (GitHub Pages, auch als App installierbar) | `https://nikesieg4.github.io/Idle-Maiskolbistan-Fire-Brigade/` |

## Spielen

1. **Etage antippen** und mit *Ausbauen* die Stufe erhöhen – jede Stufe
   bringt mehr Körner je Takt.
2. **Goldene Blase antippen**, um fertige Körner einzusammeln.
3. **Fahrzeuge kaufen** und unter *Einsätze* zu den Notrufen schicken.
4. **Manager einstellen** – dann sammelt die Etage von allein, auch offline.
   Die Disponentin in der Leitstelle schickt Fahrzeuge selbstständig raus.
5. **Neue Wache beziehen** (Prestige): Fortschritt zurücksetzen gegen
   *Ansehen*, das dauerhaft +5 % Ertrag je Punkt bringt.

Währungen: **Körner** (K) als Spielwährung, **Goldtaler** aus Orden und
Einsätzen, **Ansehen** aus Umzügen. Kein Maisdollar – so schreibt es die
Studio-Regel für Maiskolbisoft-Spiele vor.

## Fahrzeugpark (Berliner Feuerwehr als Vorbild)

LHF 10/6 · DLK 23/12 · RTW · NEF · ELW 1 · TLF 24/50 · RW · GW-Gefahrgut ·
WLF mit Abrollbehälter · TM 50 · GTLF 10000 · FwK 50 · Löschboot ·
FLF Panther. Jedes Fahrzeug ist als eigener Bauplan in 3D gebaut, mit
Blaulicht, Konturstreifen und Aufschrift.

## Aufbau des Repos

| Ordner | Inhalt |
| --- | --- |
| `web/` | Das ganze Spiel: HTML, CSS, JavaScript-Module, three.js (mitgeliefert), Schriften, Bilder. Wird unverändert auf GitHub Pages veröffentlicht **und** in die APK gepackt. |
| `android/` | Android-Hülle (Kotlin, WebView) mit Autoupdate |
| `.github/workflows/` | `veroeffentlichen.yml` (Pages + APK + Release), `pruefen.yml` (Prüfung bei Pull Requests) |
| `werkzeuge/` | Hilfsskripte: lokal starten, Version hochzählen, Signaturschlüssel erzeugen |
| `docs/` | Dokumentation, u. a. [Autoupdate](docs/autoupdate.md), [Einrichtung](docs/kali-einrichten.md) |

### Dateien im Spiel

```
web/js/daten.js        Etagen, Fahrzeuge, Einsätze, Ausbauten, Orden, Zahlenformat
web/js/spiel.js        Spiellogik: Wirtschaft, Einsätze, Prestige, Taktgeber
web/js/szene.js        3D-Szene: Haus, Kamera, Tag/Nacht, Fahrzeugausfahrt
web/js/bauteile.js     Bauteile: Material, Möbel, Figuren, Stadt, Straße
web/js/fahrzeuge3d.js  Baupläne der Berliner Fahrzeuge
web/js/ui.js           Oberfläche: Kopfleiste, Etagenkarte, Blätter, Dialoge
web/js/speichern.js    Spielstand, Offline-Verdienst, Maiskolbisoft-Konto
web/js/update.js       Versionsprüfung (Browser und App)
```

## Lokal ausprobieren

```bash
werkzeuge/lokal-starten.sh
```

Dann `http://127.0.0.1:8099` öffnen. Es wird nichts gebaut und nichts
installiert – das Spiel ist reines JavaScript ohne Bau-Schritt.

## APK bauen

Schritt für Schritt für einen frischen Linux-Rechner (Kali, Debian,
Ubuntu): [docs/kali-einrichten.md](docs/kali-einrichten.md). Wer Java 17
und das Android-SDK schon hat:

```bash
cd android && ./gradlew assembleRelease
```

Das Spiel aus `web/` wird dabei automatisch in die App kopiert
(Gradle-Aufgabe `spielKopieren`). Ergebnis:
`android/app/build/outputs/apk/release/app-release.apk` (rund 2,3 MB).

Ohne hinterlegten Schlüssel wird mit dem Testschlüssel signiert. Für
echte Veröffentlichungen einmalig einen Schlüssel erzeugen:

```bash
werkzeuge/schluessel-erzeugen.sh
```

und die vier angezeigten Werte als GitHub-Secrets hinterlegen
(`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORT`,
`ANDROID_SCHLUESSEL_NAME`, `ANDROID_SCHLUESSEL_PASSWORT`).

## Autoupdate

Die App aktualisiert sich **in zwei Stufen**, ausführlich beschrieben in
[docs/autoupdate.md](docs/autoupdate.md):

1. **Spieldateien** (`web.zip`): neue Etagen, Fahrzeuge, Fehlerbehebungen –
   die App lädt sie im Hintergrund, prüft die SHA-256-Summe und spielt sie
   ein. Keine Neuinstallation, der Spielstand bleibt.
2. **App selbst** (`.apk`): nur nötig, wenn sich die Hülle ändert. Die App
   bietet die neue Fassung an, lädt sie und startet die Installation.

Gesteuert wird das über `web/version.json`:

```bash
werkzeuge/version-hochzaehlen.sh inhalt "Neue Etage Höhenrettung"   # nur Spieldateien
werkzeuge/version-hochzaehlen.sh app    "Hülle aktualisiert"        # auch neue APK
```

Nach dem Stand auf `main` erzeugt GitHub Actions Pages-Seite, `web.zip`,
`update.json` und das Release mit der APK.

## Einmalige Einrichtung im Repo

1. **Pages einschalten:** Einstellungen > Pages > *Source: GitHub Actions*.
2. **Signaturschlüssel** anlegen und als Secrets hinterlegen (siehe oben).
3. Stand auf `main` bringen – der Rest läuft automatisch.

## Rechtliches

Herausgeber: Staat Maiskolbistan, vertreten durch Präsident Felix Kühn,
Berlin. Kontakt: maiskolbistan@proton.me

Das Spiel ist eine Erfindung der Mikronation Maiskolbistan. Die Fahrzeuge
sind der Berliner Feuerwehr nachempfunden; es besteht keine Verbindung zur
Berliner Feuerwehr, und es werden keine ihrer Kennzeichen verwendet.
