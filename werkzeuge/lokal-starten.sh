#!/usr/bin/env bash
# Spiel lokal im Browser ausprobieren: http://127.0.0.1:8099
set -euo pipefail
cd "$(dirname "$0")/../web"
echo "Spiel läuft auf http://127.0.0.1:8099 – mit Strg+C beenden."
python3 -m http.server 8099
