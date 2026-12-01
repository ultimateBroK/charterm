#!/usr/bin/env bash
# Rebuild docs/legal/luat-hinh-su-2026.html from its markdown source.
# Usage: bash scripts/rebuild-legal.sh [--shot]
set -euo pipefail
cd "$(dirname "$0")/.."

SK="$HOME/.hermes/skills/standalone-html-page/scripts"
PAGE="docs/legal/luat-hinh-su-2026.html"
SIB="docs/trading-guide/prop-firms-4way-2026.html"

python3 scripts/build_legal_page.py
# A rebuild writes the head from scratch and drops the font payload; lift the
# verified sibling payload and drop the subsets this page never renders.
python3 "$SK/lift_fonts.py" "$PAGE" "$SIB"
python3 "$SK/slim_fonts.py" "$PAGE"
python3 "$SK/verify_page.py" "$PAGE" \
  --expect "section[id]" --expect "table" --expect ".tier" --expect ".tlr" \
  --expect ".brow" --expect ".ch" --expect ".kcell" \
  --expect-eq "section[id]=10" --expect-eq ".tier=3" --expect-eq ".tlr=4" \
  --expect-eq ".brow=6" --expect-eq ".kcell=5"

if [ "${1:-}" = "--shot" ]; then
  python3 "$SK/verify_page.py" "$PAGE" --freeze "$PWD/.tmp-legal-frozen.html" \
    --shot "$PWD/.tmp-legal-full.png" >/dev/null
  echo "frozen: $PWD/.tmp-legal-frozen.html  shot: $PWD/.tmp-legal-full.png"
fi
