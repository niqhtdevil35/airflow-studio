from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,sys
root=Path(__file__).resolve().parents[2]
p=Path(sys.argv[1])
for k,title,file in [('gpu','Ekran kartları   /   Fan yüzü ve arka plaka','Ekran_Kartlari'),('case','Kasalar   /   Ön ve yan paneller','Kasa_Detaylari')]:
    cards=k=='gpu';names=json.loads((p/(k+'.json')).read_text(encoding='utf8'))
    assert len(names)==12
    w,h,cols=(1220,351,2) if cards else (660,689,3)
    collage=Image.new('RGB',(w*cols,100+h*(len(names)//cols)),'#101720');d=ImageDraw.Draw(collage)
    font=lambda size:ImageFont.truetype('segoeui.ttf',size)
    d.text((26,18),title,font=font(36),fill='#e9f5ff');d.text((28,66),'Airflow Studio 6.0   /   Yaklaşık 3B modeller · Temsili donanım ve fan yerleşimi',font=font(19),fill='#92b3ca')
    for i,name in enumerate(names):
        x,y=i%cols*w,100+i//cols*h
        for j in range(2 if cards else 1):
            im=Image.open(p/f'{k}{i}-{j}.png').convert('RGB');im.thumbnail((600,300) if cards else (640,640),Image.Resampling.LANCZOS)
            collage.paste(im,(x+10+600*j,y+42))
        d.text((x+20,y+4),name.split(' · VCG')[0],font=font(23),fill='#cde3f4')
    collage.save(root/f'Airflow_Studio_6_{file}.jpg',quality=96,subsampling=0)
    collage.thumbnail((1480,1420));collage.save(p/(k+'-check.jpg'),quality=93)
