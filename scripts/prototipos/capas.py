"""Recorta as miniaturas: python3 scripts/prototipos/capas.py <pasta com os png>."""

import sys
from pathlib import Path

from PIL import Image

ART = Path(__file__).resolve().parents[2] / "apps/web/src/art"
(ART / "mini").mkdir(exist_ok=True)
for f in sorted(Path(sys.argv[1]).glob("*.png")):
    im = Image.open(f).convert("RGB")
    if f.stem.endswith("-larga"):
        nome = f.stem.removesuffix("-larga").replace("_", "-")
        im.save(ART / f"jogo-{nome}.webp", quality=84, method=6)
        continue
    x = (im.width - im.height) // 2
    mini = im.crop((x, 0, x + im.height, im.height)).resize((240, 240), Image.LANCZOS)
    mini.save(ART / "mini" / f"{f.stem}.webp", quality=84, method=6)
