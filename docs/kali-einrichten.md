# Auf dem eigenen Rechner einrichten (Kali / Debian / Ubuntu)

Alle Befehle für einen frischen Kali-Laptop. Zwei Teile: **Spiel im Browser
spielen** (zwei Minuten, nichts zu installieren) und **APK bauen**
(einmalig etwa 1,5 GB Download für das Android-SDK).

## 1. Spiel holen und im Browser spielen

```bash
sudo apt update && sudo apt install -y git python3
```

```bash
git clone https://github.com/nikesieg4/Idle-Maiskolbistan-Fire-Brigade.git
cd Idle-Maiskolbistan-Fire-Brigade
```

```bash
werkzeuge/lokal-starten.sh
```

Dann `http://127.0.0.1:8099` im Browser öffnen. Es wird nichts gebaut: das
Spiel ist reines JavaScript. Mit Strg+C beenden.

Ein einfacher Dateiaufruf (`file:///…/web/index.html`) funktioniert **nicht**
– das Spiel benutzt ES-Module, die einen Webserver brauchen.

## 2. APK bauen

### 2.1 Java 17

```bash
sudo apt install -y openjdk-17-jdk unzip
```

Prüfen:

```bash
java -version
```

Es muss 17 oder neuer sein. Steht eine andere Fassung voran:

```bash
sudo update-alternatives --config java
```

### 2.2 Android-SDK (ohne Android Studio)

```bash
mkdir -p ~/Android/sdk && cd ~/Android/sdk
```

```bash
curl -Lo ct.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
```

Die Werkzeuge müssen in `cmdline-tools/latest/` liegen, das Archiv
packt sie eine Ebene höher aus – darum das Verschieben:

```bash
unzip -q ct.zip -d entpackt && mkdir -p cmdline-tools && mv entpackt/cmdline-tools cmdline-tools/latest && rm -rf entpackt ct.zip
```

Pfade dauerhaft setzen:

```bash
echo 'export ANDROID_HOME=$HOME/Android/sdk' >> ~/.bashrc
echo 'export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools' >> ~/.bashrc
source ~/.bashrc
```

Lizenzen bestätigen und die drei benötigten Pakete holen:

```bash
yes | sdkmanager --licenses
```

```bash
sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"
```

### 2.3 Bauen

```bash
cd ~/Idle-Maiskolbistan-Fire-Brigade/android && ./gradlew assembleRelease
```

Der erste Lauf lädt Gradle 8.11.1 und das Android-Gradle-Plugin
(einige hundert MB) und dauert je nach Leitung 5–15 Minuten. Danach
liegt die Datei hier:

```
android/app/build/outputs/apk/release/app-release.apk
```

Das Spiel aus `web/` wird dabei automatisch in die App kopiert
(Gradle-Aufgabe `spielKopieren`). Ohne eigenen Schlüssel wird mit dem
Testschlüssel signiert – zum Selbstbenutzen genügt das.

## 3. Aufs Handy bringen

Mit Kabel, Entwickleroptionen und USB-Debugging am Handy aktiviert:

`adb` kam mit `platform-tools` aus Schritt 2.2 schon mit:

```bash
adb devices
```

Zeigt das Handy (einmal am Gerät "USB-Debugging zulassen" bestätigen),
dann:

```bash
adb install -r ~/Idle-Maiskolbistan-Fire-Brigade/android/app/build/outputs/apk/release/app-release.apk
```

Ohne Kabel: die APK auf das Handy kopieren und dort antippen. Android
fragt dann nach der Erlaubnis, Apps aus unbekannten Quellen zu
installieren.

## 4. Eigener Signaturschlüssel (nur für Veröffentlichungen)

Nötig, damit sich die App später **über eine bestehende Installation**
legen kann – also für das Autoupdate. Einmalig:

```bash
werkzeuge/schluessel-erzeugen.sh
```

Der Schlüssel landet in `~/maiskolbisoft-feuerwache.jks` und darf **nie**
ins Repo. Zum lokalen Bauen `android/schluessel.properties` anlegen:

```bash
printf 'pfad=%s/maiskolbisoft-feuerwache.jks\npasswort=DEINPASSWORT\nname=feuerwache\nschluesselPasswort=DEINPASSWORT\n' "$HOME" > ~/Idle-Maiskolbistan-Fire-Brigade/android/schluessel.properties
```

Für GitHub Actions stattdessen die vier Werte als Secrets hinterlegen,
die das Skript ausgibt.

## Wenn etwas klemmt

| Meldung | Grund und Abhilfe |
|---|---|
| `SDK location not found` | `ANDROID_HOME` ist nicht gesetzt – neue Shell öffnen oder `source ~/.bashrc` |
| `Failed to install the following SDK components` | Lizenzen fehlen: `yes \| sdkmanager --licenses` |
| `Unsupported class file major version` | zu neues oder zu altes Java – Java 17 wählen |
| `Permission denied: ./gradlew` | `chmod +x android/gradlew` |
| Schwarzes Bild in der App | WebView veraltet: Android System WebView im Play Store aktualisieren |
