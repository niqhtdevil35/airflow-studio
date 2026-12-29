import csv,math,collections
from catalog_rows import BASE, catalog, mounts
import xlsxwriter
d=catalog()
data=d['out']
multi='Amazon Basics|Athena Power|Axiom Nova|be quiet!|Broadway Com Corp|Cooler Master|Deco Gear|Empire Gaming|FSP Group|Fractal Design|Gelid Solutions|Geometric Future|Golden Field|High Power|Iceberg Thermal|In Win|Lian Li|Mars Gaming|Neo Forza|PC Cooler|PC Power & Cooling|SK Hynix|Silicon Power|Solid Gear|Super Flower|Super Talent|Yate Loon|Zero Infinity'.split('|')
aliases={'Asus':'ASUS','Arctic':'ARCTIC','Deepcool':'DeepCool','SeaSonic':'Seasonic','Silverstone':'SilverStone','Maxsun':'MAXSUN','Onix':'ONIX','KFA2/GALAX':'GALAX/KFA2'}
generic='Studio şablonu'
def brand(m):
    n=m['name']
    if n.split(' ')[0] in 'Özel 480 Standart Kapalı Ters Açık Panoramik Mini-ITX Full'.split():return generic
    a=next((p for p in multi if n==p or n.startswith(p+' ')),n.split()[0])
    return aliases.get(a,a)
def source(m):return {'Ponce':'Marcos Ponce'}.get(m.get('origin'),m.get('origin','Studio'))
def group(k,m):return ('aio' if m['type']=='aio' else 'air') if k=='cooler' else k
groups={'case':'Kasalar','gpu':'Ekran kartları','air':'Hava soğutucular','aio':'Sıvı soğutucular','fan':'Fanlar','board':'Anakartlar','psu':'Güç kaynakları','ram':'RAM kitleri','cpu':'İşlemciler'}
rows={k:[] for k in groups}
for k,ls in data.items():
    for m in ls:rows[group(k,m)].append(m)
for ls in rows.values():ls.sort(key=lambda m:(brand(m)==generic,brand(m).casefold(),m['name'].casefold(),m.get('grade','D')))
def feature(k,m):
    if k=='case':return [m.get('form'),m['depth'],m['height'],m['width'],m.get('maxGPU'),m.get('maxCPU'),mounts(m),m.get('step')]
    if k=='gpu':return [m.get('chip'),m.get('length'),m.get('thick'),m.get('breadth'),m.get('tdp_watts')]
    if k=='air':return [dict(twin='Çift kule',flat='Alçak profil',single='Tek kule').get(m.get('tower'),'Studio'),m.get('depth'),m.get('default_rpm')]
    if k=='aio':return [m['radiator_size'],m['fan_count'],m.get('radLength'),m.get('radDepth')]
    if k=='fan':return [m['size'],m['max_rpm'],m['max_cfm'],{True:'Evet',False:'Hayır'}.get(m.get('pwm'))]
    if k=='board':return [m['socket'],m['form'],m['slots']]
    if k=='psu':return [m['watts'],m['form'],m.get('eff')]
    if k=='ram':
        gb=float(m['name'].rsplit('×',1)[1].split()[0])
        return ['DDR'+str(m['ddr']),m['speed'],m['count'],gb,m['count']*gb]
    return [m['game_watts'],m['tdp_watts']]
cols={'case':['Kasa türü','Derinlik (mm)','Yükseklik (mm)','Genişlik (mm)','GPU sınırı (mm)','Kule sınırı (mm)'],'gpu':['Grafik işlemci','Uzunluk (mm)','Kalınlık (mm)','Genişlik (mm)','Model yükü (W)'],'air':['Kule şablonu','Yükseklik (mm)','Devir (RPM)'],'aio':['Sınıf (mm)','Fan sayısı','Uzunluk (mm)','Kalınlık (mm)'],'fan':['Çap (mm)','Azami RPM','Debi (CFM)','PWM'],'board':['Soket','Form faktörü','RAM yuvası'],'psu':['Güç (W)','Form faktörü','Verimlilik'],'ram':['Nesil','Hız (MT/s)','Modül sayısı','Modül (GB)','Toplam (GB)'],'cpu':['Oyun yükü (W)','Tam yük (W)']}
cols['case']+=['Panel ve çap sınırları','STEP kaynağı']
base=str(BASE)
w=xlsxwriter.Workbook(base+'.xlsx',{'strings_to_formulas':False,'strings_to_urls':False})
def fmt(**args):return w.add_format(dict(font_name='Calibri',font_size=11,valign='vcenter')|args)
title=fmt(bold=True,font_size=16,bg_color='#102538',font_color='#FFFFFF',indent=1)
note=fmt(bg_color='#E3F2F4',font_color='#164658',text_wrap=True,indent=1)
head=fmt(bold=True,bg_color='#126679',font_color='white',indent=1)
link=fmt(bold=True,font_color='#006780',underline=1,bg_color='#E9F7F7',indent=1)
em=fmt(bold=True,font_color='#006B64',bg_color='#D4F2E8',align='center')
body=[fmt(bg_color=c,font_color='#19334B',indent=1,text_wrap=True) for c in ['#FFFFFF','#F1F6F9']]
def page(name,t,n,widths,headers,freeze=1):
    s=w.add_worksheet(name);s.hide_gridlines(2);s.set_zoom(90);s.set_landscape();s.fit_to_pages(1,0);s.repeat_rows(0,3);s.set_tab_color('#15868B' if name not in ['Özet','Markalar'] else '#ED974E');s.set_default_row(22)
    for i,width in enumerate(widths):s.set_column(i,i,width)
    end=next(i for i in range(len(widths)) if sum(widths[:i+1])>=104)
    s.merge_range(0,0,0,end,t,title);s.set_row(0,37);s.merge_range(1,0,1,end,n,note);s.set_row(1,39)
    if name!='Özet':s.write_url(2,0,"internal:'Özet'!A1",link,'← Özet')
    s.write_row(3,0,headers,head);s.set_row(3,28);s.freeze_panes(4,freeze)
    return s
def write(s,i,a):
    s.write_row(i,0,a,body[i%2]);
    if len(a)>1 and type(a[1])==str and len(a[1])>62:s.set_row(i,20*math.ceil(len(a[1])/62))
def go(s,i,k):s.write_url(i,0,"internal:'"+k+"'!A1",link,k)
counts={k:collections.Counter(map(brand,ls)) for k,ls in rows.items()}
keys=list(groups)[:-1];brands=sorted(set().union(*(counts[k].keys() for k in keys))-{generic},key=str.casefold)
total=sum(len(rows[k]) for k in keys)
grades=collections.Counter(m.get('grade','D') for k in keys for m in rows[k])
sources=sum(bool(m.get('source')) for k in keys for m in rows[k])
panels=sum(bool(m.get('limits')) for m in rows['case'])
summary=page('Özet','Airflow Studio 6.0   /   Marka ve model listesi','Bir kategori adına tıklayın. Sütun başlıklarından marka ve teknik özellikleri filtreleyin. Üretici bağlantıları, yayımlanan alanlar ve kayıt kimlikleri tablonun sağındadır.',[28,15,14,15,15,22],['Kategori','Kayıt','Marka','A / B / C','D sınıfı','Genel şablon¹'])
for i,k in enumerate(keys,4):
    c=sum(m.get('grade','D') in 'ABC' for m in rows[k]);print(groups[k],len(rows[k]),len(counts[k].keys()-{generic}),c)
    write(summary,i,['',len(rows[k]),len(counts[k].keys()-{generic}),c,len(rows[k])-c,counts[k][generic]]);go(summary,i,groups[k])
summary.write_row(12,0,['Katalog toplamı',total,len(brands),total-grades['D'],grades['D'],sum(counts[k][generic] for k in keys)],head)
summary.merge_range(22,0,22,5,f"A: sadeleştirilmiş üretici CAD modeli ({grades['A']}). B: teknik çizim ({grades['B']}). C: yayımlanmış dış ölçüler ({grades['C']}). {sources} kayıtta üretici bağlantısı var. İç geometri çoğunlukla tahminidir.",note);summary.set_row(22,42)
summary.merge_range(23,0,23,5,f'{panels} kasada fan sınırları listelenir. Çap seçenekleri alternatif olabilir. Adet bilgisi vida merkezlerini doğrulamaz. Üretici CAD dosyalarının yeniden dağıtım koşullarını kontrol edin.',note);summary.set_row(23,42)
print('brands',len(brands))
for i,(key,desc) in enumerate([('Markalar','Marka başına kategori dağılımı ve kayıt sayısı.'),('İşlemciler','Ana menüde 4 işlemci ve 1 özel CPU seçeneği. Katalog toplamına dahil değil.'),('Küçük kasalar','77 kompakt kasa için ayrı uyumluluk tablosu. Katalog toplamına dahil değil.')],14):
    go(summary,i,key);summary.merge_range(i,1,i,5,desc,body[i%2]);summary.set_row(i,29)
for i,text in enumerate(['¹ Genel şablonlar, markasız Studio seçenekleridir ve kayıt toplamına dahildir. Bir model farklı varyant veya kaynaklarla birden fazla satırda yer alabilir.','Marka, kayıt adından çıkarıldı; büyük/küçük harf ve yaygın yazım farkları birleştirildi. Marka toplamında her marka yalnızca bir kez sayıldı.','C: yayımlanmış dış ölçüler. D: kısmi veya tahmini ölçüler ve Studio şablonları. Sınıflar geometriyi belirtir. Simülasyon girdileri ve güçler tahmini olabilir. Boş hücre: veri yok.','Kaynaklar: Studio, PC Part Dataset (MIT, '+d['versions']['parts']+'), Marcos Ponce (CC BY 4.0, GPU '+d['versions']['cards']+', SFF '+d['versions']['compact']+'). Kişisel tarayıcı kayıtları dahil değildir.'],18):summary.merge_range(i,0,i,5,text,note);summary.set_row(i,36)
s=page('Markalar','Markalar   /   Kategori dağılımı','Her sayı o markaya ait katalog kayıtlarını gösterir. İşlemci menüsü ve küçük kasa kontrolü ayrı tutulur. Toplam sütunuyla sıralayabilirsiniz.',[25,14]+[max(15,len(groups[k])+6) for k in keys],['Marka','Toplam']+[groups[k] for k in keys]);
for i,b in enumerate(brands+[generic],4):
    a=[counts[k][b] for k in keys];write(s,i,[b,sum(a)]+[n or None for n in a])
s.autofilter(3,0,i,len(keys)+1)
with open(base+'.csv','w',encoding='utf-8-sig',newline='') as f:
    cf=csv.writer(f,delimiter=';');cf.writerow(['Bölüm','Kategori','Marka','Uygulamadaki ad','Geometri','Kaynak','Üretici','Yayımlanan alanlar','Panel ve çap sınırları','STEP kaynağı','Kayıt kimliği'])
    for k,label in groups.items():
        cpu=k=='cpu';headers=['Marka','Uygulamadaki ad']+cols[k]+([] if cpu else ['Geometri'])+['Kaynak','Üretici','Yayımlanan alanlar','Kayıt kimliği']
        widths=[25,72]+[max(len(c)+6,29 if c in ['Grafik işlemci','Kasa türü'] else 17) for c in cols[k]]+([] if cpu else [16])+[24,24,67,33]
        if k=='case':widths[8]=62
        s=page(label,label+'   /   '+f'{len(rows[k]):,}'.replace(',','.')+' kayıt',('İşlemci menüsündeki ayrı seçenekler. Güçler Studio simülasyon girdileridir.' if cpu else 'A: CAD • B: teknik çizim • C: yayımlanmış dış ölçüler • D: yaklaşık veya eksik ölçüler. Sınıflar yalnız geometri içindir. Aynı ürün birden fazla kaynakta bulunabilir.'),widths,headers,2)
        for i,m in enumerate(rows[k],4):
            g=m.get('grade','D') if not cpu else ''
            a=[brand(m),m['name']];z=[source(m),m.get('source',''),', '.join(m.get('published',[])),m['id']];write(s,i,a+feature(k,m)+([g] if g else [])+z)
            if g and g in 'ABC':s.write(i,len(headers)-5,g,em)
            if z[1]:s.write_url(i,len(headers)-3,z[1],link,'Ürün sayfası');s.set_row(i,48)
            if m.get('step'):s.write_url(i,9,m['step'],link,'STEP dosyası')
            if m.get('limits'):s.set_row(i,76)
            cf.writerow(['İşlemci menüsü' if cpu else 'Katalog',label]+a+[g]+z[:-1]+[mounts(m),m.get('step',''),m['id']])
        s.autofilter(3,0,i,len(headers)-1)
    headers=['Marka','Kasa adı','Durum','Hacim (L)','Anakart','PSU','CPU sınırı (mm)','Düzen sayısı','Kayıt kimliği']
    s=page('Küçük kasalar','Küçük kasalar   /   77 uyumluluk kaydı','Bu modeller küçük kasa kontrolündeki sınır tablolarıdır. Düzenlere göre GPU sınırlarını uygulamada Katalog → Küçük kasa kontrolü bölümünden inceleyin.',[26,72,18,15,33,30,20,18,36],headers,2)
    for i,m in enumerate(sorted(d['compact'],key=lambda m:(m['maker'].casefold(),m['name'].casefold())),4):
        a=[m['maker'],m['name']];write(s,i,a+['Katalog' if m['status']=='current' else 'Arşiv',m['volume_l'],m['motherboard'],m['psu'],m.get('cooler_height_max_mm'),len(m['configs']),m['id']]);cf.writerow(['Uyumluluk','Küçük kasalar']+a+['','Marcos Ponce','','','','',m['id']])
    s.autofilter(3,0,i,len(headers)-1)
w.close()
