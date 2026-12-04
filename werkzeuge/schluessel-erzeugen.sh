#!/usr/bin/env bash
# Erzeugt den Signaturschlüssel für die APK und zeigt den Wert für das
# GitHub-Secret ANDROID_KEYSTORE_BASE64 an.
#
# WICHTIG: Der Schlüssel gehört NICHT ins Repo. Ohne denselben Schlüssel
# kann eine neue APK nicht über eine bestehende Installation gelegt werden –
# dann funktioniert das Autoupdate nicht.
set -euo pipefail

ZIEL="${1:-$HOME/maiskolbisoft-feuerwache.jks}"
NAME="${2:-feuerwache}"

if [ -f "$ZIEL" ]; then
  echo "Es gibt schon einen Schlüssel: $ZIEL"
  echo "Diesen weiter benutzen (nicht neu erzeugen!)."
else
  echo "Schlüssel wird erzeugt: $ZIEL"
  keytool -genkeypair -v \
    -keystore "$ZIEL" \
    -alias "$NAME" \
    -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=Maiskolbisoft, OU=Spiele, O=Republik Maiskolbistan, L=Berlin, C=DE"
fi

echo
echo "Diese vier Secrets im Repo hinterlegen"
echo "(Einstellungen > Secrets and variables > Actions):"
echo
echo "ANDROID_KEYSTORE_BASE64   (der folgende lange Text)"
echo "ANDROID_KEYSTORE_PASSWORT (das Passwort des Schlüsselspeichers)"
echo "ANDROID_SCHLUESSEL_NAME   $NAME"
echo "ANDROID_SCHLUESSEL_PASSWORT (das Passwort des Schlüssels)"
echo
echo "----- ANDROID_KEYSTORE_BASE64 -----"
base64 -w0 "$ZIEL"
echo
echo "-----------------------------------"
