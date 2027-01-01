#!/usr/bin/env bash
set -euo pipefail
PROJECT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONF=dc0212b9.conf
DEST="/etc/nginx/conf.d/$CONF"
if [[ -e "$DEST" || -L "$DEST" ]]; then
  [[ "$(readlink -f "$DEST")" == "$PROJECT/deploy/$CONF" ]] || { echo 'Refusing to replace another site.' >&2; exit 1; }
else
  sudo -n ln -s "$PROJECT/deploy/$CONF" "$DEST"
fi
sudo -n nginx -t
sudo -n systemctl reload nginx
