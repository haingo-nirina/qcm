#!/usr/bin/env bash
# Synchronise les variables d'environnement de prod vers les Secrets GitHub,
# une variable = un secret, puis relance le déploiement.
#
# Sources (jamais dans git) : ~/qcm-prod/backend.env et ~/qcm-prod/frontend.env
# Usage : ./scripts/sync-secrets.sh            (synchronise + redéploie)
#         ./scripts/sync-secrets.sh --sans-deploiement
set -euo pipefail

DOSSIER="${QCM_PROD_DIR:-$HOME/qcm-prod}"

for app in backend frontend; do
  fichier="$DOSSIER/$app.env"
  [ -f "$fichier" ] || { echo "Fichier introuvable : $fichier" >&2; exit 1; }

  echo "→ Secrets $app depuis $fichier"
  gh secret set --env-file "$fichier"

  # Liste des clés (sans valeurs) : indique au workflow quelles variables vont dans quel .env
  cles=$(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$fichier" | cut -d= -f1 | tr '\n' ' ' | sed 's/ $//')
  nom="$(echo "$app" | tr '[:lower:]' '[:upper:]')_KEYS"
  gh variable set "$nom" --body "$cles"
  echo "  $nom = $cles"
done

if [ "${1:-}" != "--sans-deploiement" ]; then
  echo "→ Redéploiement (branche main) avec les nouvelles valeurs"
  gh workflow run ci-cd.yml --ref main
  echo "  Suivi : gh run watch"
fi
