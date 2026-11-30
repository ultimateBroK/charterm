#!/usr/bin/env bash
# Rebuild the 4-firm page from its markdown source and re-embed the fonts.
# Usage: bash scripts/rebuild-prop-firms.sh
set -euo pipefail
cd "$(dirname "$0")/.."

SK="$HOME/.hermes/skills/standalone-html-page/scripts"
PAGE="docs/trading-guide/prop-firms-4way-2026.html"

python3 scripts/build_prop_firms_page.py
# Re-running the builder wipes <style id="embedded-fonts">, so lift the verified
# payload back out of the sibling essay page every time.
python3 "$SK/lift_fonts.py" "$PAGE" docs/trading-guide/prop-firm-playbook-2026.html
python3 "$SK/slim_fonts.py" "$PAGE"
python3 "$SK/verify_page.py" "$PAGE" \
  --expect "section[id]" --expect "table" --expect ".lrow" --expect ".kcell" \
  --expect ".brow" --expect ".qcard" --expect-eq "section[id]=10"
