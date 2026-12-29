# Airflow Studio 6.0 · Başlangıç ve doğrulama

[Windows uygulaması](AirflowStudio.exe) · [Çevrimdışı HTML](pc_airflow_studio.html) · [Kullanım kılavuzu](pcCaseAirflow/studio/KILAVUZ.md) · [Mühendislik raporu](Airflow_Studio_6_Dogrulama.pdf)

[12 ekran kartı · ön ve arka](Airflow_Studio_6_Ekran_Kartlari.jpg) · [12 kasa · panel ve iç görünüm](Airflow_Studio_6_Kasa_Detaylari.jpg)

3B donanım kütüphanesinde model adını arayın ve parçayı sürükleyerek çevirin. Ürün ailesine göre hazırlanan gövdeler, kapaklar, kablolar ve fanlar yaklaşık görünümlerdir. Örneklerdeki fanlar ve donanım temsili olarak takıldı. [ROG Strix 4090](https://rog.asus.com/graphics-cards/graphics-cards/rog-strix/rog-strix-rtx4090-o24g-gaming-model/) ve [PNY VERTO 4070 SUPER](https://www.pny.com/pny-geforce-rtx-4070-super-12-gb-verto-oc-edition-dual-fan) için üretici görsellerinden de yararlanıldı. Astral hava soğutmalı kartın arka fanı görsel ayrıntıdır; katalogdaki soğutma türü ve hesaplar korunur. Görünüm değişiklikleri fiziksel montajı, üretici fan desteğini veya sıcaklıkları doğrulamaz. Kasa STEP modelleri ve CFD girdileri korunmuştur.

1. EXE'yi veya HTML dosyasını açın. Windows donanım sorguları ve canlı sensör kaydı için EXE gerekir.
2. **Profiller → İçe aktar** ile [O11D EVO RGB ve RTX 4090](O11D_RTX4090_Studio6.json) örneğini yükleyin. **Dijital ikiz → Kasa CFD** sayfasında taslağın arşiv girdisiyle eşleşip eşleşmediğini kontrol edin. Taslak değişiklikleri yeni bir OpenFOAM çözümü başlatmaz.
3. [Kasa görsellerinden](Airflow_Studio_6_Kasalar.jpg) bir model seçip [ilgili profili](Airflow_Studio_6_Profiller/README.md) açabilirsiniz. Dört sistem 510 W, diğer on sistem 300 W kullanır. Karşılaştırma yaparken aynı donanımı, yükü ve oda sıcaklığını koruyun.

## Alt fanları takma

**Kasa → Antec Flux Pro → Fan düzeni → PSU üstü · 3 × 120 mm → Giriş yap** ile üç fanı birlikte etkinleştirin. Alt arka, Alt orta ve Alt ön satırlarından her birinin yönünü, modelini ve hızını ayrı değiştirebilirsiniz. Geri al, toplu işlemi tek adımda geri çevirir. Yeni yuvalar boş gelir. Kasa seçimi ve fan ayarları JSON profiline kaydedilir.

[FLUX PRO teknik tablosunda](https://www.antec.com/product/case/flux-pro) PSU kapağı üstünde üç 120 mm yuva, ayrıca tabanda iki 120 veya 140 mm yuva vardır. Uygulamanın tek alt sırası PSU kapağını temsil eder. Diğer kasalarda iki çap seçeneği varsa **Alt arka → Katalogdan fan seç** üzerinden sıra çapını değiştirebilirsiniz. Yuva merkezleri ve çevredeki parçalarla uyum yaklaşık hesaplanır.

Alt sıra verisi eksik olan şablonlarda **Fan düzeni → Alt fan yuvalarını ayarla** ile 1–3 adet 120 veya 140 mm yuva tanımlayın. Bu özel sıra profilinize kaydedilir ve kasa değiştirince sıfırlanır. Dış ölçülere sığması, kasada montaj delikleri veya yeterli iç boşluk bulunduğunu garanti etmez. **Standart önizleme** seçeneği özel sırayı kaldırır.

## Hangi sonuca ne kadar güvenilebilir?

- **Üretici geometrisi:** [14 STEP montajı](pcCaseAirflow/studio/Database/README.md) sadeleştirildi. [Parça sınırı denetimi](pcCaseAirflow/validation/CAD6.md) 1.933 katıyı kapsar. Vida eksenlerinin tamamı veya üretim toleransları fiziksel olarak ölçülmedi. CAD verilerinin yeniden dağıtım izni doğrulanmadı.
- **Ölçülmüş fan verisi:** [P12 Max karşılaştırması](pcCaseAirflow/validation/SONUCLAR.md) 80 laboratuvar noktasını içerir. Üretici eğrisi devre göre ölçeklendiğinde basınç RMSE değeri 4,512 Pa oldu. Bu değer tüm kasanın ölçüm hatası olarak kullanılamaz.
- **Sayısal deney:** [14 ilk çözüm ve 12 kontrol](pcCaseAirflow/validation/assemblies6/README.md) içinde beş sistemde en az bir çözüm eşiği geçti. Diğer dokuz sistemin son adım sonuçları yalnızca tanı içindir. O11D referansında kaba ve ince ağ arasında GPU bloğu ortalaması 8,42 °C değişti. Sayısal ağın etkisi giderilemedi.
- **Fiziksel deney:** Referans sistemin kalibre edilmiş sıcaklık, debi veya ses kayıtları yok. [Canlı kayıt ve kalibrasyon](pcCaseAirflow/studio/KILAVUZ.md#a-ve-b-ölçümlerini-kaydetme) sentetik girişlerle sınandı. Ekrandaki hızlı model tahminleri, CFD blok ortalamaları ve yonga sensör okumaları farklı büyüklüklerdir.

## Kapsam

Temel araçlar; donanım kataloğu, yerleşim ve uyumluluk denetimleri, fan ve radyatör düzenleri, hız eğrileri, mühendislik editörü, yerel STL/GLB modelleri, 3B akış kesitleri, karşılaştırma, profil aktarımı ve OpenFOAM girdilerini içerir. [Kılavuz](pcCaseAirflow/studio/KILAVUZ.md) her aracı ayrı açıklar.

| Kademe | Uygulama ve sınırlar |
|---|---|
| 7 · Ağ ve yakınsama | Son 200 iterasyonun altı denklemi, farklı ağlar ve gevşetme deneyleri incelenir. GPU bloğu için ağ bağımsızlığı sağlanamadı. |
| 8 · Kasalar | 100 ayrıntılı kasa hedefinin 14'ünde STEP montajı, ayrıca 113 kasada üretici fan tablosuna dayalı yaklaşık yerleşim var. |
| 9 · Fanlar | Yedi ARCTIC eğrisi ve bir Cybenetics ölçüm dizisi var. Kanat profilleri, kaçak ve fan etkileşimleri kısmen tahminidir. |
| 10 · İç bileşenler | CPU, GPU, bellek, VRM ve güç kaynağı için yaklaşık geometri ve sıcaklık hesapları kullanılır. |
| 11 · Akış ve ısı | OpenFOAM k–ω SST çözümü basitleştirilmiş katılar ve sabit fan debileri kullanır. Isı hesabı sabit akış alanında yapılır. Tam CAD üzerinde iki yönlü bağlaşım yoktur. |
| 12 · Kalibrasyon | A deneyinden düzeltme çıkarılır, B deneyinde hata karşılaştırılır. Gerçek kayıt için iki güç, iki sıcaklık kanalı ve ayrı oda ölçümü gerekir. |
| 13 · Görüntü | Stüdyo ışığı, gölge, malzeme, kesit, patlatılmış görünüm ve [4K çıktı](Airflow_Studio_6_O11D.png) bulunur. İç donanımlar ve dijital ekranlar temsilîdir. |
| 14 · Kablo ve hortum | Güzergâh, uzunluk ve büküm denetimleri ile tarayıcıdaki akış engelleri modellenir. Kutu CFD modeli bu yolları içermez. |
| 15 · Özel devre | D5/DDC, iki radyatör ve seri/paralel bloklar ayrı bir hesapta karşılaştırılır. Pompa ara eğrileri tahminidir. |
| 16–18 · Ortam, ses ve toz | Nem, rakım, geri emiş, yüzeyler, rezonans ve aylık filtre yükleri yaklaşık modellerdir. |
| 19 · Windows | WMI ile bileşen adları okunur. Sıcaklık ve güç kanalları çalışan sensör sağlayıcısına bağlıdır. Kasa ve fan yönünü kullanıcı doğrular. |
| 20 · Optimizasyon | Fan yerleri, yönler ve hızlar denenir. Satın alma danışmanı envanter ve kullanıcı girdileriyle çalışır. Canlı piyasa fiyatı yoktur. |
| 21 · Rapor | [Profil raporu](Airflow_Studio_6_O11D.pdf) hızlı tahminleri, [mühendislik raporu](Airflow_Studio_6_Dogrulama.pdf) deneyleri ve sınırlamaları gösterir. |

## Dosyalar ve tekrar denetimi

[Excel kataloğu](Airflow_Studio_6_Marka_Model.xlsx) · [CSV](Airflow_Studio_6_Marka_Model.csv) · [Kaynaklar ve kullanım hakları](pcCaseAirflow/studio/Database/README.md) · [Deneyleri tekrarlama](pcCaseAirflow/validation/README.md) · [SHA-256 listesi](Airflow_Studio_6_SHA256.txt)

Kök klasörde `python pcCaseAirflow/release_check.py` teslim dosyalarını kayıtlı listeyle karşılaştırır. Bu denetim dosyaların değişip değişmediğini gösterir; fiziksel doğrulama sağlamaz.
