# Airflow Studio 6.0 donanım verisi

`hardware.json` çevrimdışı veri kopyasıdır. `hardware.js`, `catalog.json` içindeki eski şablonları ve ek kaynakları bir arada dizinler. Aynı ürün farklı varyant veya kaynaklarla listelenebilir. Kayıt sayısı piyasadaki benzersiz ürün veya CAD dosyası sayısı olarak yorumlanmamalıdır.

| Kategori | Seçilebilir kayıt | Üretici bağlantılı | A / B / C / D |
|---|---:|---:|---:|
| Kasa | 2.796 | 169 | 14 / 0 / 101 / 2.681 |
| Ekran kartı | 4.686 | 107 | 0 / 0 / 372 / 4.314 |
| Hava soğutucu | 1.336 | 65 | 0 / 0 / 65 / 1.271 |
| Sıvı soğutucu | 1.027 | 135 | 0 / 1 / 95 / 931 |
| Kasa fanı | 1.107 | 115 | 0 / 1 / 114 / 992 |
| Anakart | 4.902 | 0 | 0 / 0 / 0 / 4.902 |
| Güç kaynağı | 3.070 | 0 | 0 / 0 / 0 / 3.070 |
| RAM kiti | 5.054 | 0 | 0 / 0 / 0 / 5.054 |
| Toplam | 23.978 | 591 | 14 / 2 / 747 / 23.215 |

Soğutucuların 1.027'si AIO sınıfında; buna dört fanlı 480 mm şablon dahildir. Kalan 1.336 kayıt hava soğutma ve ters kule şablonlarını içerir. Küçük kasalar için 77 sınır tablosu ayrıca tutulur. İşlemci seçimi eski Studio listesini kullanır.

## Kaynaklar ve dönüşümler

- Doc Oliver, [PC Part Dataset](https://github.com/docyx/pc-part-dataset), [MIT lisansı](LICENSE.txt). Yerel veri özeti `b9cddbb70ef9`. Örnek süzgeçler: 25–155 L kule kasalar, 100–500 mm belirli GPU aileleri, 120/140 mm fanlar, ATX/SFX PSU, DDR4/DDR5 kitler. Adlar sadeleştirildi, paket tekrarları ayıklandı, aralıkların üst ucu alındı. Fiyat ve stok izlenmiyor.
- Marcos Ponce, [GPU Dimensions](https://marcosponce.com/sff-gpu-dimensions-database/), `2026-11-16` sürümünden 304 kart; [SFF Case Dimensions](https://marcosponce.com/data/sff-case-dimensions/), `v2026-12-24.1`. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Alanlar seçildi, birimler ve eksen sırası Studio'ya uyarlandı, kaynak kalitesi geometrik sınıfa dönüştürüldü. Tek veya ikincil kaynak işaretli kartlar D sınıfındadır.
- Üretici bağlantılı 591 kayıt 554 ayrı URL kullanır. `verified5.json` içinde 434 ürün, `gpu5.json` içinde SKU ile ayrıştırılan 105 PNY ve Sapphire kart vardır. Kalan 52 kayıt `hardware.js` ve `evidence.js` içindeki elle seçilmiş referanslardır. `published` doğrudan yayımlanan, `scaled` çizimden ölçeklenen, `calculated` hesaplanan veya eksen sırası varsayılan alanları gösterir. Üretici bağlantısı tek başına A/B/C sınıfı sağlamaz. Örneğin radyatör ölçüsü eksik AIO'lar ve eksen sırası belirsiz kasalar D kalır. 96 AIO'nun radyatör dış ölçüsü mevcuttur.
- ARCTIC [P12 Max](https://www.arctic.de/media/3e/53/14/1715586303/Spec_Sheet_P12_Max_Black+White_EN.pdf) göbeği ve vida aralığı çizimden yaklaşık alınmıştır. 1 mmH₂O = 9,80665 Pa. Serbest debi ve kapalı çıkış basıncı iki ayrı çalışma koşuluna aittir. [Liquid Freezer III 360](https://www.arctic.de/media/16/63/19/1708429821/Spec_Sheet_Liquid_Freezer_III_360_Black_EN.pdf) çiziminde 397,5 mm; montaj hesabında katalogdaki 398 mm kullanılır.
- [Galahad II LCD](https://lian-li.com/product/galahad-ii-lcd/) 280 standart GA2ALCD28B/W için kalınlık 30 mm'dir. TL Wireless 280'in 28 mm değeri bu kayda uygulanmaz. HydroShift II LCD-C için 450 ve 475 mm hortumların toplamı sürtünmede, kısa olanı montaj kontrolünde kullanılır. Antec için kablo ve disk kafesi koşulu belirtilen PSU uzunlukları genel sınır olarak alınmaz. C7 ARGB'de toplam AIO kalınlığı 52 mm'yi aşınca üreticinin 280 mm GPU sınırı uygulanır.

Model ölçüleri bulunmadığında kasa hacminden oranlarla dış kutu hesaplanır. GPU kalınlığı, genişliği, fan düzeni ve güç sınıfı, soğutucu kulesi, RAM yüksekliği ve PSU derinliği gibi eksik alanlar şablondan gelir. Kanat ve fin profilleri, RGB, bağlantılar ve kablo yolları çoğunlukla temsilidir. A ve B geometri sınıfları da deneysel performans güvencesi vermez. Dışarıdan verilen STL/GLB dosyaları yerelde saklanır.

## Üretici montajları

100 ayrıntılı kasa hedefinin 14'ü için üretici STEP montajı işlendi. Sağdaki sayılar yan kapak takılıyken sadeleştirilmiş yüzeyi gösterir. Fanlar, eklentiler ve iç parçalar ayrıca modellenebilir. Bir kasaya ait teknik özellikler aynı ailedeki diğer kasalara otomatik aktarılmaz. [Örnek profiller, 4K görseller ve CFD girdileri](../../../Airflow_Studio_6_Profiller/README.md).

| Üretici sayfası | Girdi | STEP katısı | Üçgen |
|---|---|---:|---:|
| [O11D EVO RGB](https://lian-li.com/product/o11d-evo-rgb/) | `lian.step` | 257 | 130.202 |
| [O11 Vision Compact](https://lian-li.com/product/o11-vision-compact/) | `compact.step` | 394 | 83.772 |
| [O11 Vision](https://lian-li.com/product/o11-vision/) | `vision.step` | 340 | 89.054 |
| [O11 Dynamic EVO XL](https://lian-li.com/product/o11-dynamic-evo-xl/) | `xl11.step` | 323 | 132.109 |
| [LANCOOL 207](https://lian-li.com/product/lancool-207/) | `l207.step` | 270 | 64.161 |
| [LANCOOL 207 Digital](https://lian-li.com/product/lancool-207-digital/) | `d207.step` | 148 | 64.077 |
| [LANCOOL 217](https://lian-li.com/product/lancool-217/) | `l217.step` | 458 | 154.042 |
| [A3-mATX](https://lian-li.com/product/a3-matx/) | `a3.step` | 150 | 43.038 |
| [Vector V100](https://lian-li.com/product/vector-v100/) | `v100.step` | 181 | 79.871 |
| [SUP01](https://lian-li.com/product/sup-01/) | `sup01.step` | 228 | 101.130 |
| [LANCOOL 217 INF](https://lian-li.com/product/lancool-217-inf/) | `inf217.step` | 318 | 102.524 |
| [O11D MINI V2](https://lian-li.com/product/o11-dynamic-mini-v2/) | `mini2.step` | 212 | 102.750 |
| [O11 VISION-M](https://lian-li.com/product/o11-vision-m/) | `vm.step` | 159 | 61.191 |
| [O11 VISION-M Digital](https://lian-li.com/product/o11-vision-m/) | `vmd.step` | 287 | 63.899 |

[Dönüşüm denetimi](../../validation/CAD6.md): STEP montajlarındaki 3.725 katının 1.933'ü, toplam 1.271.820 üçgenle paketlendi. Küçük parçalar ve ayrıca modellenen aksesuarlar elenebilir. `python step_audit.py KLASÖR` iki CAD dosyasını ve katıların denetim kaydını birlikte oluşturur. `python ../cad6_check.py KLASÖR` açılmış STEP dosyalarının özetlerini, her katının altı sınırını, indeksleri ve üçgen alanlarını denetler. Kenarların içe çekilmesine karşı daha çok üçgen korunur. Bu kontroller her deliğin veya montaj noktasının doğru olduğunu kanıtlamaz.

Doğrudan STEP bağlantıları [Excel](../../../Airflow_Studio_6_Marka_Model.xlsx) ve [CSV](../../../Airflow_Studio_6_Marka_Model.csv) dosyalarında bulunur. İlk satır için `step_case.py`, diğer 13 satır için `python step_modern.py KLASÖR` kullanılır. Açılmış dosya adları yukarıdaki gibi olmalıdır. [Dönüşüm betiği](../step_modern.py) her dosyanın SHA-256 değerini, katı sayısını, eksen eşlemesini, mm ötelemeyi, kapak ve çıkarılan parçaların listesini içerir. Sadeleştirme delikleri kapatabilir. Ahşap, sac delik deseni, cam ve aydınlatma görsel yaklaşımlardır. Tüm CAD modelleri için yeniden dağıtım izni ayrıca kontrol edilmelidir.

`python mounts6.py KLASÖR --check` kayıtlı üretici sayfalarından 116 kasa için 645 panel/çap sınırını yeniden çıkarır. STEP kasalarının ürün tablolarıyla birleştirilince uygulamada **127 kasa ve 715 pozitif panel/çap seçeneği** vardır. Kesişen modeller bir kez sayılır. STEP dışındaki 113 kasa için **Dijital ikiz → 3B görünüm** üzerinden parametrik düzen seçilebilir. Bunların 86'sı C, 27'si D sınıfındadır. Yuva adedi tek başına radyatör desteğini veya vida konumlarını kanıtlamaz. Vida merkezlerinin ayrı kontrolü O11D EVO RGB'nin aşağıdaki yuvaları içindir.

- **SUP01:** GPU ön panelde dik, stok sıra ve radyatör egzozu ayrı yan braketlerdedir. Dış arka giriş fanı akış modelinde arka sınıra yansıtılır. Stok fan için 1.800 RPM, 68,88 CFM ve 2,56 mmH₂O yayımlandı. 28 mm kalınlık STEP'ten ölçüldü. AIO hortumları anakartın üstünden ikinci bölmeye geçer; gerçek bağlantı payını elle kontrol edin.
- **LANCOOL 217:** Ön sırada 120/140 mm alternatifleri modellenir. Örtü için 410,9 mm yaklaşık merkez hacmi kullanılır. ATX için soğutucu merkezinde örnek montajın 78 mm delik düzeni, GPU'da ikinci genişleme yuvası varsayılır. Bu konumlar her anakarta özgü ölçülmedi.
- **217 INF:** [Ön çift](https://lian-li.com/wp-content/uploads/2025/10/217_INF_036a.webp) 170 × 30 mm, 1.500 RPM, 142,56 CFM, 3,34 mmH₂O, 34,3 dBA; [arka](https://lian-li.com/wp-content/uploads/2025/10/217_INF_037a.webp) 140 × 30 mm, 1.900 RPM, 81,30 CFM, 2,4 mmH₂O, 33,8 dBA. Envanter optimizasyonu 170 mm çifti korur. Üst radyatör ve fan kalınlığı toplamı 85 mm altında kalmalıdır. Örtü altındaki 2 × 120 mm seçenek tabloda yer alır; fiziksel sıra örtü üstündedir.
- **O11D MINI V2:** 39 numaralı katının eğimli düzlemi ve üreticinin 10° değeri taban fanlarına uygulanır. OpenFOAM kutu modeli girişi düz tabana yansıtır. 280 mm üst radyatör, Micro ATX veya Mini ITX kartın 20,32 mm aşağı alınmasını gerektirir. Standart sürümde stok fan yoktur. Örnek profil ilave fan kullanır.
- **O11 VISION-M ve Digital:** İkinci bölmenin 140 mm fanı STEP katısı 18'e göre yerleştirilir. Performans eğrisi standart 140 mm tahminidir. İki ek 120 mm yuva aynı bölmede yatay sıradadır. Yan 240 mm radyatör yalnız Digital tablosunda listelenir. İki bölmenin fanları düz sınırda örtüşürse kutu CFD dışa aktarımı durur.
- **Dijital ekranlar:** O11 VISION-M Digital için 274 numaralı katı, 9,2 inç ve 1.920 × 462; LANCOOL 207 Digital için 112 numaralı katı, 6 inç ve yatay 1.600 × 720 kullanıldı. Sahne hızlı modelin tahminlerini gösterir. Ekran ısısı ve kontrol yazılımı modellenmedi. 217 INF ayna halkaları ve O11D ışık şeritleri temsilîdir.

## Fan ve pompa verileri

- [ARCTIC destek sayfası](https://support.arctic.de/p12-max/docs) ve diğer altı ürünün XLSX tabloları: P12, P14, P12 Max, P14 Max, P12 PWM PST, P14 PWM PST, P12 Slim PWM PST. [Ham tablolar, kaynak URL'leri ve SHA-256 değerleri](curves6.json) korunur. CFD girdilerindeki P–Q uçları katalog anma değerlerinden farklı olabilir. P12 Slim'in tekrar eden debisi yalnızca çözüm kopyasında birleştirilir.
- [Cybenetics 26FN83A](https://www.cybenetics.com/evaluations/fans/83/): ARCTIC P12 Max Black AC12000083. On hız ayarında 80 debi/basınç/RPM/A/W satırı ve 12 PWM/RPM/dBA noktası. Ölçüm belirsizliği debi için `2√(1,8200² + (0,0123176 Q)²)` CFM, basınç için ±0,6727 Pa. En yakın hız tablosunun noktaları devir oranıyla, basınç oranının karesiyle, güç küpüyle ölçeklenir. Ses yalnız 772–3332 RPM aralığında tablodan ara değer alır. Kasa içi performans ve harmonikler ayrıca ölçülmelidir.
- `python fan_curves.py KLASÖR` için `openpyxl`, yedi ürün koduyla adlandırılmış `.xlsx` dosyası ve `cyb83.htm` gerekir. Dinamik HTML değiştiğinde ölçüm satırlarını ayrıca karşılaştırın.
- [EK D5 G3 PWM](https://www.ekwb.com/shop/ek-loop-d5-g3-pwm-motor): 3,9 m, 1.500 L/saat, 23 W. [EK DDC 4.2 PWM](https://www.ekwb.com/shop/ek-loop-ddc-4-2-pwm-motor): 5,2 m, 1.000 L/saat, 20 W; üretici sayfasında ürün ömrü sonu işaretli. Sıvı sınırı 60 °C. Maksimum basma ve serbest debi ayrı uç koşullardır. Ara pompa eğrileri ölçülmedi.

## O11D EVO RGB geometrisi

Kaynak: [LIAN LI ürün sayfası → Downloads](https://lian-li.com/product/o11d-evo-rgb/) ve [STP dosyası](https://drive.google.com/file/d/1PqB5eRnAlHXovdO5F1egd22iUrRemxWA/view), 6 Şubat 2024 tarihli CATIA V5 AP203 dışa aktarımı. STEP SHA-256: `dc0e5c9f3eadaacc53e9b97ec25816f9b54914108337e654608d58e4ed255540`. CAD verisinin hakları LIAN LI'ye aittir. Kamuya açık indirmenin türetilmiş modeli yeniden dağıtma hakkı verdiği doğrulanmadı. HTML, EXE, STL veya `o11.json` dosyasını yayımlamadan önce izin koşullarını kontrol edin. Yukarıdaki veri kümesi lisansları CAD'i kapsamaz.

`studio` dizininde `cadquery-ocp-novtk` 8, `numpy` ve `fast-simplification` kurulu Python ile `python step_case.py model.stp` çalıştırılabilir. Dönüşüm 257 katıyı, yan panel ölçüsünü ve parça sırasını kontrol eder. Başlangıçta 976.132 üçgen vardır. 8 mm'den küçük parçalar elenir; kalan yüzeyler sadeleştirilip 0,02 mm adımla kodlanır. Bu adım montaj hassasiyeti anlamına gelmez. Tüm gruplar açıkken 130.202 üçgen kalır. Yan fan takıldığında disk plakaları ve bağlantıları gizlenir. Ana hacim üreticinin 478 × 471 × 290 mm derinlik, yükseklik ve genişliğini kullanır. STEP'teki çıkıntılar bu hacmi aşabilir.

Studio eksenleri mm cinsinden `(236,5 − z; y + 17,5; x + 136)`. Ray uçları 10, 86, 129 ve 131 numaralı katıların silindirik yüzeylerinden çıkarılır. `compatibility.js` karşılıklı ray merkezlerini ve her vida için boyuna aralığı 1 mm toleransla kontrol eder. Üst/alt 120 ve 140, yan/arka 120 mm için uygulanır. Ayarlanabilir raylarda orta konum seçimi, oturma düzlemleri, anakart ve cihaz konumları yaklaşık kalır. Sadeleştirme ve hücre boyutu ince açıklıkları kapatabilir.

## Kaynak denetimi

`studio` dizininde `python check_evidence.py KLASÖR` ile kaydedilmiş sayfaları denetleyin. Her `https*.txt` dosyasında ilk satır son URL, ikinci satır HTML etiketleri, script ve stiller çıkarılıp boşlukları sadeleştirilmiş metindir. `--download` yeni, boş bir hedef oluşturur ve `requests` ile sayfaları yeniden ister. Güncel metin değişebilir; farklar inceleme gerektirir. Üretici sayfalarının tam metni dağıtıma dahil edilmedi.

539 kayıt için 513 ayrı URL ve normalleştirilmiş metnin SHA-256 değeri yerel kopyayla eşleşti. 105 GPU satırının tümü yeniden çıkarılıp karşılaştırıldı. Diğer ürünlerde denetim kayıt adı, kimlik, metin özeti ve seçili ek alanları kapsar. `--extend` eşleşen sayfalardan Antec ve LIAN LI ek alanlarını günceller. `python gpu_evidence.py KLASÖR aday.json` ile aday kartları ayrı dosyaya çıkarabilirsiniz. Sürüm veya varyant farkını incelemeden mevcut dosyaların üzerine yazmayın. Bu denetimler üretici verisinin bağımsız cihaz ölçümüyle karşılaştırılmasını içermez.

## Güncelleme

Excel ve CSV için Node.js ile `xlsxwriter` ve `openpyxl` kurulu Python gerekir. `studio` içinde `python export_catalog.py` ardından `python verify_catalog.py` çalıştırın. `catalog_rows.mjs` uygulamanın güncel dizinini okur. Denetim V6 tesliminin sayımlarını, tüm ad/kimlik çiftlerini ve montaj tablolarını karşılaştırır. 250 marka kayıt adlarından türetilmiştir. Beş CPU seçeneği ve 77 küçük kasa kaydıyla birlikte 24.060 satır vardır.

Normal HTML/EXE kullanımı ağ bağlantısı gerektirmez. Yenileme öncesi profil JSON'larını, yerel kataloğu, `hardware.json` ve mevcut uygulamayı yedekleyin. Node.js 22.12+, Python 3, Windows'ta PowerShell 7 ve .NET Framework derleyicisi gerekir. İlk kurulumda `studio` dizininde `npm ci` çalıştırın.

- [Katalog_Guncelle.cmd](../../Katalog_Guncelle.cmd) veya `npm run catalog` ağ üzerinden listeleri yeniler, testleri çalıştırır, başarılı olursa iki HTML dosyasını ve EXE'yi derler. Başlangıçta kendiliğinden çalışmaz.
- Yalnız veri için `python update_catalog.py`, çevrimdışı test için `npm test`, yalnız HTML için `npm run build`, Windows paketi için `npm run desktop` kullanın. Veri indirici lisans etiketlerini ve asgari kayıt sayılarını denetler; JSON dosyasını geçici dosya üzerinden değiştirir. Test veya derleme başarısızsa kaynak verisini yedekten geri alabilirsiniz.
- `v4_` kimlikleri kaynak, kategori ve ürün adından, `v5_gpu_` kimlikleri üretici SKU'sundan, `local_` kimlikleri özel kayıt içeriğinden türetilir. Ürün adının veya kaynağın değişmesi eski bir kimliği geçersiz kılabilir. Genel katalog güncellemesi CAD, üretici kayıtları veya Excel dosyasını yenilemez.
