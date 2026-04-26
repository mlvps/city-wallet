#!/usr/bin/env bash
# Step 1 — generate the Pass signing key + CSR locally.
# Output: web/certs/pass.key  (private key — keep)
#         web/certs/pass.csr  (upload this to Apple Dev portal)
#
# Usage:  EMAIL=you@example.com bash scripts/01-make-csr.sh

set -euo pipefail

EMAIL="${EMAIL:-melv.m@gmx.at}"
CERTS_DIR="$(cd "$(dirname "$0")/.."; pwd)/web/certs"
mkdir -p "$CERTS_DIR"
cd "$CERTS_DIR"

if [ -f pass.key ]; then
  echo "pass.key already exists — refusing to overwrite. Delete it first if you really want a new one."
  exit 1
fi

openssl req -new -newkey rsa:2048 -nodes \
  -keyout pass.key \
  -out pass.csr \
  -subj "/emailAddress=$EMAIL/CN=City Wallet Pass/C=AT"

chmod 600 pass.key
echo
echo "✅  Generated:"
echo "    $CERTS_DIR/pass.key   (KEEP, never commit)"
echo "    $CERTS_DIR/pass.csr   (UPLOAD this file to Apple Dev portal)"
echo
echo "Next steps:"
echo "  1. Open https://developer.apple.com/account/resources/identifiers/list/passTypeId"
echo "  2. Click your Pass Type ID  →  Configure  →  Create Certificate"
echo "  3. Pass Type ID Certificate name = anything ('City Wallet Pass' is fine)"
echo "  4. Choose 'Upload a Certificate Signing Request'  →  upload pass.csr"
echo "  5. Continue  →  Download  →  save as pass.cer  →  put it in $CERTS_DIR"
echo "  6. Then run: bash scripts/02-finish-certs.sh"
