"""Prepare release artwork from promo.mjs Chrome captures, preserving camera aspect."""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

src, dest, font = map(Path, sys.argv[1:4])
dest.mkdir(exist_ok=True, parents=True)
meta = json.loads((src/'capture.json').read_bytes())
inventory = []
bg = '#0b111a'


def image(key):
    return Image.open(src/f'{key}.png').convert('RGBA')


def save(key, im, filename, use):
    path = dest/filename
    im.save(path, quality=91, method=6)
    inventory.append(dict(meta[key], file=filename, width=im.width, height=im.height,
                          bytes=path.stat().st_size, use=use))


def place(canvas, im, rect):
    x, y, w, h = rect
    im.thumbnail((w, h), Image.Resampling.LANCZOS)
    canvas.paste(im,(x+(w-im.width)//2,y+(h-im.height)//2),im)


def title(canvas, x, y, size):
    draw = ImageDraw.Draw(canvas)
    face = ImageFont.truetype(str(font),size)
    draw.text((x,y),'Poyraz',font=face,fill='#eff8ff')
    draw.text((x,y+size),'Flow',font=face,fill='#48e2ed')


for key in ['product','flow']:
    frame = Image.new('RGB',(2560,1440),bg)
    shot = image(key).crop((430,0,3410,2160))
    if key=='flow':
        # Retain the full assembly, remove only the export caption in the left margin.
        ImageDraw.Draw(shot).rectangle((0,2028,1370,2160),fill=bg)
    place(frame,shot,(740,46,1820,1348))
    title(frame,156,420,213)
    save(key,frame,key+'.webp','Cover A' if key=='product' else 'Cover B')
    frame.resize((480,270), Image.Resampling.LANCZOS).save(src/(key+'-480.png'))
    if key=='flow':
        save(key,frame.resize((1600,900),Image.Resampling.LANCZOS),'hero.webp','README and release')

social=Image.new('RGB',(1280,640),bg)
title(social,82,170,113)
place(social,image('product').crop((520,0,3320,2160)),(474,34,770,572))
save('product',social,'social.png','GitHub social preview')
pair=Image.new('RGB',(1920,900),bg)
for i,key in enumerate(['product','vertical']):
    place(pair,image(key).crop((520,0,3320,2160)),(i*960,0,960,870))
save('vertical',pair,'orientation.webp','flagship (left) / vertical (right), same camera')
for key in ('bracket','editor','gallery','rpm950','profiles','mount','limit','workshop','glass','point','pair'):
    im=image(key)
    if key=='bracket':
        frame=Image.new('RGB',(1920,1080),'#182330')
        place(frame,im.crop(im.getbbox()),(40,45,1840,990))
        im=frame
    save(key,im.convert('RGB'),key+'.webp','Guide and product gallery')
inventory.append(dict(meta['tour'],file='Poyraz-Flow-8.mp4',width=1600,height=900,
                      bytes=(src/'Poyraz-Flow-8.mp4').stat().st_size,use='Release; 12 fps, 10 s, orbit to A/B'))
for record in inventory:
    record['lighting'] = record['style']
    if record['file'] in ('workshop.webp','glass.webp','bracket.webp'):
        record['camera'] = 'workshop rear' if record['file']=='bracket.webp' else 'workshop preview'
        record['lighting'] = 'workshop'
(dest/'media.json').write_text(json.dumps(inventory,indent=2)+'\n',encoding='utf8',newline='\n')
video = inventory[-1]
data = (src/video['file']).read_bytes()
(src/'video.json').write_text(json.dumps([dict(video, sha256=hashlib.sha256(data).hexdigest())], indent=2)+'\n',
                              encoding='utf8', newline='\n')
