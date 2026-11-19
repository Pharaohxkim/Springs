#!/usr/bin/env bash
# Downloads the variable-weight font files used by the PDF renderer.
# Called once for local dev; Dockerfile does the same at build time.

set -euo pipefail

FONT_DIR="$(dirname "$0")/../backend/app/templates/fonts"
mkdir -p "$FONT_DIR"

curl -fsSL -o "$FONT_DIR/Fraunces.ttf" \
  "https://github.com/google/fonts/raw/main/ofl/fraunces/Fraunces%5BSOFT%2CWONK%2Copsz%2Cwght%5D.ttf"
curl -fsSL -o "$FONT_DIR/PublicSans.ttf" \
  "https://github.com/google/fonts/raw/main/ofl/publicsans/PublicSans%5Bwght%5D.ttf"
curl -fsSL -o "$FONT_DIR/JetBrainsMono.ttf" \
  "https://github.com/google/fonts/raw/main/ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf"

echo "✓ Fonts downloaded to $FONT_DIR"