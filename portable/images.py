"""Prepare transparent WebP previews from the application's 4K PNG exports."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageEnhance

root = Path(__file__).resolve().parents[1] / 'studio8' / 'gallery'
names = []
for model in json.loads((root / 'models.json').read_bytes()):
    name = model['id']
    names.append(name)
    mid = json.loads((root.parent / 'profiles' / (name + '.json')).read_bytes())['studio']['fans'].get('bottom_mid')
    if mid and not mid.get('rad') and not mid.get('locked'):
        names.append(name + '-toggle')
for name in names:
    with Image.open(Path(sys.argv[1]) / (name + '.png')) as source:
        if source.size != (3840, 2160) or source.mode != 'RGBA':
            raise ValueError(f'Expected a transparent 4K product image: {name}')
        image = source.crop(source.getbbox())
        image.thumbnail((960, 1024), Image.Resampling.LANCZOS)
        # Improve legibility through the glass without changing the geometry.
        image = ImageEnhance.Contrast(image).enhance(1.36)
        image = ImageEnhance.Color(image).enhance(1.3)
        image.save(root / (name + '.webp'), quality=88, method=6)
