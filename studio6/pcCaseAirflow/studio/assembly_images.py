"""Publish the 4K captures produced by verify-twin.cjs and build the contact sheet."""
import csv
import json
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
PROFILES = ROOT/'Airflow_Studio_6_Profiller'


def publish(source):
    with (ROOT/'Airflow_Studio_6_Marka_Model.csv').open(encoding='utf-8-sig', newline='') as f:
        models = [(r[3],r[-1]) for r in csv.reader(f,delimiter=';') if r[4]=='A']
    keys = {json.loads(p.read_bytes())['studio']['case']:p.stem for p in PROFILES.glob('*.json')}
    if set(keys) != {key for _, key in models} or len(keys) != len(models):
        raise ValueError('Profile and CAD catalogue mismatch')
    out = PROFILES/'4K'
    out.mkdir(exist_ok=True)
    canvas = Image.new('RGB',(1440,300*((len(keys)+3)//3)),'#0d1721')
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype('segoeui.ttf',19)
    except OSError:
        font = ImageFont.truetype('DejaVuSans.ttf',19)
    for i,(name,key) in enumerate(models):
        file = source/(key+'.png')
        with Image.open(file) as image:
            pic = image.convert('RGBA')
        bounds = pic.getbbox()
        if pic.size != (3840,2160) or not bounds or min(bounds[:2])<=0 or bounds[2]>=3840 or bounds[3]>=2160:
            raise ValueError('Invalid or cropped scene: '+name)
        shutil.copyfile(file,out/(keys[key]+'.png'))
        pic.thumbnail((480,270),Image.Resampling.LANCZOS)
        x,y = (i%3)*480,(i//3)*300
        canvas.paste(pic,(x,y),pic)
        draw.text((x+20,y+267),name,font=font,fill='#e0faff')
    draw.multiline_text((len(keys)%3*480+36,len(keys)//3*300+106),
                        f'Airflow Studio 6.0\n{len(keys)} LIAN LI STEP montajı\nÖrnek parça yerleşimleri',
                        font=font,fill='#e0faff')
    canvas.save(ROOT/'Airflow_Studio_6_Kasalar.jpg',quality=94)
    print(len(models),'4K captures OK')


if __name__=='__main__':
    publish(Path(sys.argv[1]))
