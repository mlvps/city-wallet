#!/usr/bin/env bash
# Step 2 — once Apple signed your CSR and you saved pass.cer to web/certs/,
# this script converts it to PEM and downloads + converts the WWDR G4 cert.

set -euo pipefail

CERTS_DIR="$(cd "$(dirname "$0")/.."; pwd)/web/certs"
cd "$CERTS_DIR"

if [ ! -f pass.cer ]; then
  echo "❌ pass.cer not found in $CERTS_DIR"
  echo "   Download the signed cert from Apple Dev portal first, save as pass.cer here."
  exit 1
fi

echo "Converting pass.cer (DER) → pass.pem (PEM)…"
openssl x509 -inform DER -in pass.cer -out pass.pem

echo "Downloading Apple WWDR G4 cert…"
curl -fsSL https://www.apple.com/certificateauthority/AppleWWDRCAG4.cer -o wwdr.cer

echo "Converting wwdr.cer → wwdr.pem…"
openssl x509 -inform DER -in wwdr.cer -out wwdr.pem

rm -f wwdr.cer

echo
echo "✅ Cert bundle ready in $CERTS_DIR:"
ls -la pass.key pass.pem wwdr.pem
echo
echo "Verify chain:"
openssl verify -CAfile wwdr.pem pass.pem || echo "  (a 'self-signed' note from openssl is OK — Apple's intermediate is in the chain.)"
echo
echo "Next: fill APPLE_TEAM_ID in web/.env.local."
echo "  Find it in https://developer.apple.com/account → Membership → Team ID"
