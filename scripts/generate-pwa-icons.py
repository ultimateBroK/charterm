import subprocess
import os

# Original SVG design:
# - Original 'C' mark and chart line coordinates
# - Original background gradient (#10201C -> #05100D)
# - NO inner rounded square frame rect
# - Arrow / chart line HAS original glow filter restored

svg_content = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="512" height="512">
  <defs>
    <!-- Main gradient for the C -->
    <linearGradient id="cGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#00f7be"/>
      <stop offset="100%" stop-color="#008b6e"/>
    </linearGradient>

    <!-- Background gradient -->
    <linearGradient id="bgGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10201C" stop-opacity="1"/>
      <stop offset="100%" stop-color="#05100D" stop-opacity="1"/>
    </linearGradient>

    <!-- Chart line gradient -->
    <linearGradient id="chartGradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#00c59c"/>
      <stop offset="50%" stop-color="#00e0af"/>
      <stop offset="100%" stop-color="#00ffcc"/>
    </linearGradient>

    <!-- Arrow glow filter -->
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="0.8" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>

  <!-- Full bleed background rect -->
  <rect width="32" height="32" fill="url(#bgGradient)"/>

  <!-- Stylized 'C' mark (exact original paths, no inner frame, arrow glows) -->
  <g transform="translate(16, 16) scale(0.7) translate(-16, -16)">
    <path d="M 22 12.5 C 22 9.5, 19.5 7.5, 16 7.5 C 12.5 7.5, 10 9.5, 10 12.5 L 10 19.5 C 10 22.5, 12.5 24.5, 16 24.5 C 19.5 24.5, 22 22.5, 22 19.5"
          fill="none"
          stroke="url(#cGradient)"
          stroke-width="3.2"
          stroke-linecap="round"
          stroke-linejoin="round"/>

    <polyline points="13,18 17,17 20,14 24,10 27,7"
            fill="none"
            stroke="url(#chartGradient)"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            filter="url(#glow)"/>

    <polyline points="27,7 25,7 27,7 27,9"
            fill="none"
            stroke="#00ffcc"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"/>
  </g>
</svg>
'''

public_dir = "public"

# Write master SVG files
svg_master_path = os.path.join(public_dir, "android-chrome-512x512.svg")
svg_maskable_path = os.path.join(public_dir, "android-chrome-512x512-maskable.svg")
svg_192_path = os.path.join(public_dir, "android-chrome-192x192.svg")
svg_192_maskable_path = os.path.join(public_dir, "android-chrome-192x192-maskable.svg")
favicon_svg_path = os.path.join(public_dir, "favicon.svg")

for path in [svg_master_path, svg_maskable_path, svg_192_path, svg_192_maskable_path, favicon_svg_path]:
    with open(path, "w", encoding="utf-8") as f:
        f.write(svg_content)

print("Saved SVG master files.")

# Sizes to render into PNGs
png_targets = [
    ("android-chrome-512x512.png", 512, 512),
    ("android-chrome-512x512-maskable.png", 512, 512),
    ("android-chrome-192x192.png", 192, 192),
    ("android-chrome-192x192-maskable.png", 192, 192),
    ("apple-touch-icon-180x180.png", 180, 180),
    ("apple-touch-icon-152x152.png", 152, 152),
    ("apple-touch-icon.png", 180, 180),
    ("favicon-128x128.png", 128, 128),
    ("favicon-96x96.png", 96, 96),
    ("favicon-64x64.png", 64, 64),
    ("favicon-48x48.png", 48, 48),
    ("favicon-32x32.png", 32, 32),
    ("favicon-16x16.png", 16, 16),
]

for filename, w, h in png_targets:
    out_path = os.path.join(public_dir, filename)
    cmd = ["rsvg-convert", "-w", str(w), "-h", str(h), svg_master_path, "-o", out_path]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode == 0:
        print(f"Generated {filename} ({w}x{h})")
    else:
        print(f"Error generating {filename}: {res.stderr}")

