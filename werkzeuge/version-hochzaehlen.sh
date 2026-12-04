#!/usr/bin/env bash
# Zählt die Version hoch. Beides steuert das Autoupdate:
#   inhaltVersion -> App lädt neue Spieldateien (web.zip), keine Neuinstallation
#   versionCode   -> App bietet eine neue APK zur Installation an
#
# Aufruf:
#   werkzeuge/version-hochzaehlen.sh inhalt "Was ist neu"     (nur Spieldateien)
#   werkzeuge/version-hochzaehlen.sh app    "Was ist neu"     (auch neue APK)
set -euo pipefail
cd "$(dirname "$0")/.."

ART="${1:-inhalt}"
HINWEIS="${2:-}"
DATEI=web/version.json

VN=$(jq -r '.spielVersion' "$DATEI")
VC=$(jq -r '.versionCode' "$DATEI")
IV=$(jq -r '.inhaltVersion' "$DATEI")

IV=$((IV + 1))
TEIL3=${VN##*.}
VORNE=${VN%.*}
if [ "$ART" = "app" ]; then
  VC=$((VC + 1))
fi
VN="$VORNE.$((TEIL3 + 1))"

jq --arg vn "$VN" --argjson vc "$VC" --argjson iv "$IV" \
   --arg stand "$(date -u +%Y-%m-%d)" --arg hinweis "$HINWEIS" \
   '.spielVersion=$vn | .versionCode=$vc | .inhaltVersion=$iv | .stand=$stand
    | .hinweis=(if $hinweis == "" then .hinweis else $hinweis end)' \
   "$DATEI" > "$DATEI.neu" && mv "$DATEI.neu" "$DATEI"

echo "Neue Version:"
cat "$DATEI"
