#!/usr/bin/env bash
set -euo pipefail

SERVICE_NAME="${1:-worldgames}"

echo "[*] Installing frontend dependencies & building..."
cd frontend
npm install --no-audit --no-fund
NODE_OPTIONS="--max-old-space-size=1024" npm run build
cd ..

if [ -d "venv" ]; then
  echo "[*] Installing backend requirements in venv..."
  ./venv/bin/pip install -q -r requirements.txt || true
elif [ -d ".venv" ]; then
  echo "[*] Installing backend requirements in .venv..."
  ./.venv/bin/pip install -q -r requirements.txt || true
fi

echo "[*] Restarting backend service ($SERVICE_NAME)..."
if command -v systemctl >/dev/null 2>&1 && [ "$(systemctl show -p LoadState --value "$SERVICE_NAME.service" 2>/dev/null)" = loaded ]; then
  sudo systemctl restart "$SERVICE_NAME"
  systemctl is-active --quiet "$SERVICE_NAME"
elif command -v pm2 >/dev/null 2>&1 && pm2 describe "$SERVICE_NAME" >/dev/null 2>&1; then
  pm2 restart "$SERVICE_NAME" --update-env
else
  echo "[!] Service '$SERVICE_NAME' not matched in systemd or pm2 — set VPS_SERVICE_NAME secret if needed."
  exit 1
fi

echo "[+] World Games deployment complete."
