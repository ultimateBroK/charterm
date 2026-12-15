#!/usr/bin/env bash
# Rebuild the Price Action & Market Structure page from its markdown source,
# then re-embed the fonts (lifted from a verified sibling) and probe the page.
# Usage: bash scripts/rebuild-price-action.sh
set -euo pipefail
cd "$(dirname "$0")/.."

SK="$HOME/.hermes/profiles/trader/skills/standalone-html-page/scripts"
PAGE="docs/trading-guide/price-action-market-structure.html"

python3 scripts/build_price_action_page.py
# Re-running the builder wipes <style id="embedded-fonts">, so lift the verified
# payload back out of the sibling page every time.
python3 "$SK/lift_fonts.py" "$PAGE" docs/trading-guide/vest-markets-guide-2026.html
python3 "$SK/slim_fonts.py" "$PAGE"
python3 "$SK/verify_page.py" "$PAGE" \
  --expect "section[id]" --expect "table" --expect ".qcard" --expect ".kcell" \
  --expect ".panel" --expect "ul.check" --expect "pre.code" --expect-eq "section[id]=6"
