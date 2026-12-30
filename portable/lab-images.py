"""Convert original Chrome exports into offline thumbnails and documentation plates."""
import json
import sys
from pathlib import Path
from PIL import Image

src = Path(sys.argv[1])
gallery = Path('studio8/gallery')
photos = Path('docs/hardware/images')
photos.mkdir(exist_ok=True)
background = '#0c141f'


def image(name):
    return Image.open(src / (name + '.png')).convert('RGBA')


def plate(name, frame=None):
    source = image(name)
    if frame:
        source = source.crop(frame)
    source.thumbnail((2560, 1440), Image.Resampling.LANCZOS)
    result = Image.new('RGB', (2560, 1440), background)
    result.paste(source, ((2560-source.width)//2, (1440-source.height)//2), source)
    return result


def save(name, result):
    result.save(photos / (name+'.webp'), quality=91, method=6)


for row in json.loads((gallery / 'showcase.json').read_bytes()):
    key = row['id']
    middle = json.loads(Path(f'studio8/profiles/{key}.json').read_bytes())['studio']['fans'].get('bottom_mid')
    for suffix in (['', '-toggle'] if middle and not middle.get('locked') and not middle.get('rad') else ['']):
        source = image(key + suffix)
        source = source.crop(source.getbbox())
        source.thumbnail((740, 680), Image.Resampling.LANCZOS)
        source.save(gallery / (key+suffix+'.webp'), quality=82, method=6)
    save(key, plate(key))

for key in ['cover', 'workshop', 'glass', 'angled', 'tilt', 'riser']:
    save(key, plate(key))
pair = Image.new('RGB', (2560, 1440), background)
for i, key in enumerate(['flagship', 'vertical']):
    pair.paste(plate(key).crop((400, 0, 2160, 1440)).resize((1265,1035), Image.Resampling.LANCZOS), (i*1280, 202))
save('pair', pair)
save('bracket', plate('vertical', (730, 610, 3290, 2050)))
