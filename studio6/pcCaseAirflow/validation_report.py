"""Create the Turkish engineering report from the shipped archives and the 4K render."""
import csv
import json
import os
from pathlib import Path
from io import BytesIO

import pymupdf as pdf
from PIL import Image
from cad6_check import check
from case6_series import summary, FIELDS

ROOT = Path(__file__).resolve().parent
ARCHIVE = ROOT/'validation'
OUT = ROOT.parent/'Airflow_Studio_6_Dogrulama.pdf'
FONT = Path(os.environ.get('WINDIR','C:/Windows'))/'Fonts'
fonts = [FONT/'segoeui.ttf', FONT/'segoeuib.ttf']
if not all(p.exists() for p in fonts):
    fonts = [Path('/usr/share/fonts/truetype/dejavu')/f'DejaVuSans{suffix}.ttf' for suffix in ('','-Bold')]
metrics = [pdf.Font(fontfile=str(p)) for p in fonts]
ink, muted, teal, rust, pale = [(0.065,.15,.23),(.27,.35,.43),(.0,.40,.40),(.65,.24,.07),(.925,.95,.96)]
doc = pdf.open()


def fmt(v,n=2):
    return f'{v:,.{n}f}'.translate(str.maketrans(',.','.,'))


def text(x,y,s,size=10,bold=False,color=ink,right=False):
    w = metrics[bold].text_length(s,fontsize=size)
    if right: x-=w
    if x<0 or x+w>563 or y>820: raise ValueError(s)
    page.insert_text((x,y),s,fontname='BodyB' if bold else 'Body',fontsize=size,color=color)


def note(y,s,color=muted):
    line=''
    for word in s.split():
        if metrics[0].text_length(line+' '+word,fontsize=10)>508:
            text(42,y,line,color=color); y+=15; line=''
        line=(line+' '+word).strip()
    text(42,y,line,color=color)
    return y+15


def line(y):
    page.draw_line((42,y),(553,y),color=(.77,.83,.86),width=.6)


def start(title,sub):
    global page
    page=doc.new_page(width=595,height=842)
    for tag,file in zip(['Body','BodyB'],fonts):page.insert_font(fontname=tag,fontfile=str(file))
    text(42,44,'AIRFLOW STUDIO   /   6.0',10,True,teal)
    text(553,44,'MÜHENDİSLİK RAPORU     29.12.2026',9,True,muted,True)
    line(57);text(42,95,title,23,True);text(42,118,sub,10,False,muted)
    line(790);text(42,809,'Sayısal deneyler ve kaynak denetimi   /   Airflow Studio 6.0',9,False,muted)
    text(553,809,f'{len(doc):02d}   /   04',9,True,teal,True)


def table(y,cols,rows,dy=24):
    for i,row in enumerate(rows):
        if not i: page.draw_rect((42,y-15,553,y+7),fill=pale,color=None)
        for j,(x,s) in enumerate(zip(cols,row)):
            color=teal if not i or s=='Geçti' else rust if s=='Geçemedi' else ink
            text(x,y,s,9,not i or s in ('Geçti','Geçemedi'),color,j>0)
        if i:line(y+8)
        y+=dy


def graphic(file):
    pic=Image.open(file).convert('RGBA');pic=pic.crop(pic.getbbox());pic.thumbnail((1024,600),Image.Resampling.LANCZOS)
    bg=Image.new('RGB',pic.size,'#0d1721');bg.paste(pic,mask=pic.getchannel('A'))
    stream=BytesIO();bg.save(stream,format='JPEG',quality=95)
    page.draw_rect((42,141,553,412),color=None,fill=(13/255,23/255,33/255))
    page.insert_image((48,151,547,402),stream=stream.getvalue())


def generate():
    data=summary();cad=check()
    assert data==json.loads((ARCHIVE/'series6.json').read_bytes())
    controls=[e['control'] for e in data if 'control' in e]
    passed=sum(e['converged'] for e in data+controls)
    start('Kasa akışı ve ısı transferi','LIAN LI O11D EVO RGB   /   Ryzen 5 7600   /   GeForce RTX 4090   /   Liquid Freezer III 360')
    graphic(ROOT.parent/'Airflow_Studio_6_O11D.png')
    text(42,432,'Şekil 1    Studio sahnesi. Kasa üretici STEP montajından, iç bileşenler yaklaşık geometrilerden üretildi.',9,False,muted)
    for x,n,label in [(42,len(cad),'STEP montajı'),(211,sum(r[1] for r in cad),'Paketlenen katı'),(391,sum(r[2] for r in cad),'Üçgen')]:
        text(x,480,fmt(n,0),21,True,teal);text(x,498,label,10,False,muted)
    line(517);text(42,548,'Geometri kontrolü',14,True)
    note(570,f'Her katının altı sınır düzlemi sadeleştirmeden önce ve sonra karşılaştırıldı. En büyük dışa taşma {fmt(max(r[5] for r in cad))} mm, içe çekilme {fmt(max(r[6] for r in cad))} mm oldu. Bu kontrol delik konumlarını, tüm yüzeylerin biçimini veya fiziksel montajı doğrulamaz.')
    text(42,644,'Sonuçların kullanım sınırı',14,True)
    note(667,f'{len(data)} örnekten {passed} tanesinde en az bir akış çözümü yakınsama eşiğini sağladı. GPU bloğunun sıcaklığı ağ çözünürlüğüne duyarlı kaldı. Referans sistemde bağımsız sıcaklık, ses ve debi ölçümleri yok. Hesaplanan değerler ürün performansı garantisi vermez.',rust)
    text(42,760,'Kaynaklar: studio/Database/README.md   ·   validation/CAD6.md   ·   validation/SONUCLAR.md',9,False,muted)

    start('Örnek sistemlerin yakınsaması','OpenFOAM 1912   /   simpleFoam   /   k–ω SST   /   uzun kenarda 36 hücre   /   sabit fan debileri')
    note(150,'Tablo, son 200 iterasyonda altı denklemin en yüksek ilk artığını gösterir. Her değer 0,00001 altında kalmalıdır. İlk seri 1.500 iterasyon, gerekirse kontrol 4.500 iterasyon ve daha düşük gevşetme katsayıları kullanır.')
    rows=[['Kasa','Hücre¹','W','İlk seri','Kontrol','Eşik²']]
    for e in data:
        r=e['result'];control=e.get('control')
        rows.append([e['input']['name'].removeprefix('Lian Li '),fmt(r['air'],0),fmt(r['heat_W'],0),f"{e['peak']:.3e}",
                     f"{control['peak']:.3e}" if control else '—','Geçti' if (control or e)['converged'] else 'Geçemedi'])
    table(218,[49,267,306,380,465,545],rows)
    note(589,'¹ Hava hücreleri.   ² En az bir seri eşiği geçtiyse “Geçti” yazılır. İlk seri geçtiğinde kontrol yapılmadı. O11D kontrolünde aynı girdiye sahip relax6-36 arşivi kullanıldı.')
    text(42,647,'Denge ve yeniden hesaplama',14,True)
    err=max(e['result']['imbalance'] for e in data+controls)
    note(671,f'{len(data)+len(controls)} kayıtta ısı çözümü arşivlenmiş akılardan tekrar hesaplandı. En büyük bağıl debi dengesizliği %{fmt(100*err,4)} oldu. Enerji dengesi yerel sıcaklıkların doğruluğunu göstermez. Donanımlar ve yükler farklı olduğundan kasalar bu tabloyla sıralanamaz.')
    text(42,760,'Deney tabloları, günlükler, artıklar ve kesitler: validation/assemblies6/README.md',9,False,muted)

    start('Ağ çözünürlüğünün etkisi','O11D EVO RGB   /   510 W   /   9 panel fanı   /   giriş havası 22,13 °C   /   4.500 iterasyon')
    trials=[]
    for n in [26,36,38,48]:
        d=ARCHIVE/f'long6-{n}'; r=json.loads((d/'result.json').read_bytes())
        with (d/'residuals.csv').open() as src: tail=list(csv.DictReader(src))[-200:]
        peak=max(float(t[k]) for t in tail for k in FIELDS)
        trials.append((n,r['air'],r['solid_avg_C']['gpu'],r['outlet_C'],peak))
    text(42,159,'GPU bloğu ortalaması  /  °C',13,True)
    for v in (48,51,54,57,60):
        y=357-(v-48)*14;page.draw_line((78,y),(545,y),color=pale);text(68,y+3,str(v),9,False,muted,True)
    points=[(103+(n-26)*19,357-(gpu-48)*14) for n,_,gpu,_,_ in trials]
    page.draw_polyline(points,color=teal,width=1.8)
    for (x,y),(n,_,gpu,_,peak) in zip(points,trials):
        color=teal if peak<1e-5 else rust
        page.draw_circle((x,y),4,fill=color,color=None);text(x-11,y+(19 if n==38 else -10),fmt(gpu),9,True,color)
        text(x-6,376,str(n),9,False,muted)
    text(42,400,'Uzun kenardaki hücre sayısı. 36 hücreli ağ artık eşiğini geçemedi.',9,False,muted)
    rows=[['Ağ','Hava hücresi','Tepe artık','Eşik','Çıkış °C','GPU bloğu °C']]
    for n,a,g,o,p in trials:rows.append([str(n),fmt(a,0),f'{p:.3e}','Geçti' if p<1e-5 else 'Geçemedi',fmt(o,3),fmt(g,3)])
    table(445,[49,192,278,359,437,545],rows)
    text(42,594,'Yakınsama ve ağ bağımsızlığı',14,True)
    note(617,f'26 ve 48 hücreli ağların ikisi de yakınsadı. GPU bloğu ortalamaları arasındaki fark {fmt(trials[-1][2]-trials[0][2])} °C oldu. Çıkış havasının benzer sıcaklıkta olması bu farkı ortadan kaldırmaz. Ağ bağımsızlığı gösterilemedi.',rust)
    note(693,'Kutu geometrisinde hava akışı önce çözülür; katı ve hava sıcaklıkları daha sonra sabit akış alanında hesaplanır. PSU iç fanı çözülmedi. Blok sıcaklıkları yonga sensörüyle doğrudan karşılaştırılamaz.')
    text(42,760,'Kaynaklar: validation/long6-26, long6-36, long6-38 ve long6-48   ·   case6_heat.py',9,False,muted)

    start('Fan basıncı ve laboratuvar verisi','ARCTIC P12 Max Black   /   Cybenetics 26FN83A   /   10 hız ayarı   /   80 çalışma noktası')
    fan=json.loads((ARCHIVE/'p12-max-comparison.json').read_bytes());overall=fan['overall']
    note(150,'Üreticinin 3.300 RPM eğrisi her ölçümün gerçek mil devrine ölçeklendi. Fark, tahmin eksi ölçümdür. Basınç hataları paskal cinsindendir. RMSE, ortalama kare hatanın kareköküdür.')
    text(42,219,'Hız ayarına göre RMSE  /  Pa',13,True)
    for j in range(10):
        setting=(j+1)*10;errors=[r['error'] for r in fan['rows'] if r['setting']==setting];assert len(errors)==8
        rms=(sum(v*v for v in errors)/len(errors))**.5;y=251+j*25
        text(42,y,'%'+str(setting),10);page.draw_rect((95,y-9,95+50*rms,y+1),fill=teal,color=None)
        text(545,y,fmt(rms,3),10,True,ink,True)
    line(500)
    for x,k,label in [(42,'bias','Ortalama fark'),(207,'rmse','RMSE'),(375,'peak','En büyük mutlak fark')]:
        text(x,539,fmt(overall[k],3)+' Pa',17,True,teal);text(x,557,label,10,False,muted)
    note(602,'En büyük sapma %100 ayarında, 0 CFM ve 2.751 RPM’de görüldü. Laboratuvar tek fanı ölçtü. Bu sonuç kasa içindeki debi, ses veya sıcaklık için bir hata sınırı sağlamaz.')
    note(672,'Fiziksel kalibrasyon için aynı sistemde iki ayrı yük deneyine ihtiyaç vardır. Sensör kayıt akışı sentetik verilerle sınandı. Yerel ölçüm alınamadığı için bu raporda kalibrasyon uygulanmadı.',rust)
    text(42,760,'Kaynaklar: support.arctic.de/p12-max/docs   ·   cybenetics.com/evaluations/fans/83/',9,False,muted)
    doc.set_metadata({'title':'Airflow Studio 6.0 · Sayısal doğrulama','author':'Airflow Studio'})
    doc.subset_fonts();doc.save(OUT,garbage=4,deflate=True)


if __name__=='__main__':generate()
