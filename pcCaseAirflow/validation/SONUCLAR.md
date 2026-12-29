# Airflow Studio 6.0 · Sayısal deneyler · 29 Aralık 2026

## Kasa deneyi: O11D EVO RGB ve RTX 4090

**GPU bloğunun hesaplanan sıcaklığı ağa duyarlı.** Referans serisinde kaba ağdan ince ağa geçince ortalama 49,36 °C'den 57,78 °C'ye çıktı. İki ağ da artık eşiğini sağladı. Bu nedenle tek bir GPU sıcaklığına güvenmek veya bu değeri yonga sensörüyle karşılaştırmak uygun olmaz.

[Girdi](case6.json) · [Çözücü, varsayımlar ve tekrar komutları](README.md#kasa-deneyini-tekrarlama) · [Örnek profil](../../O11D_RTX4090_Studio6.json) · [A4 rapor](../../Airflow_Studio_6_O11D.pdf)

Dokuz fanın debileri hızlı modelden alınarak sabit tutuldu. OpenFOAM 1912 `simpleFoam` k–ω SST çözümü, kutu biçimindeki katıların çevresindeki havayı kapsıyor. Isı hesabında bu akış alanı sabit tutuldu. Giriş 22,13383 °C; yükler GPU 369 W, CPU 65 W, anakart ve RAM 25 W, PSU kaybı 51 W. Tarayıcıdaki üçgen CAD yüzeylerinden ayrı bir ağ kullanıldı.

### Ağ ve yakınsama

Kaba, orta ve ince ağlarda sırasıyla 9.418, 24.481 ve 57.777 akışkan hücresi var. **Eşik**: Son 200 iterasyonun her birinde p, Ux, Uy, Uz, k ve ω denklemlerinin tüm ilk artıkları 10⁻⁵ altında olmalı. Tablodaki en yüksek artık bu 1.200 değer arasından alınır. Basınç aralığı tüm alandaki en yüksek ve en düşük basınç arasındaki farktır. ΔQ/Q sütunu bağıl debi dengesizliğidir.

| Seri ve ağ | En yüksek artık | Eşik | ΔQ/Q | Basınç aralığı (Pa) | Çıkış (°C) | GPU bloğu (°C) |
|---|---:|---|---:|---:|---:|---:|
| [1.500 · kaba](dim6-26/result.json) | 2,87e−8 | Geçti | 3,05e−10 | 6,324 | 30,5721 | 49,3633 |
| [1.500 · orta](dim6-36/result.json) | 7,00e−5 | Geçemedi | 1,86e−8 | 9,324 | 30,5108 | 53,7467 |
| [1.500 · ince](dim6-48/result.json) | 1,83e−3 | Geçemedi | 1,53e−5 | 14,318 | 30,5626 | 57,7940 |
| [4.500 · kaba](long6-26/result.json) | 1,37e−8 | Geçti | 3,59e−12 | 6,324 | 30,5721 | 49,3633 |
| [4.500 · orta](long6-36/result.json) | 6,95e−5 | Geçemedi | 1,53e−8 | 9,324 | 30,5108 | 53,7467 |
| [4.500 · ince](long6-48/result.json) | 3,63e−6 | Geçti | 3,10e−8 | 14,372 | 30,5626 | 57,7839 |
| [Kontrol · kaba](relax6-26/result.json) | 1,17e−8 | Geçti | 6,02e−10 | 7,035 | 30,5721 | 49,4051 |
| [Kontrol · orta](relax6-36/result.json) | 1,72e−8 | Geçti | 6,56e−10 | 9,878 | 30,5191 | 53,9083 |
| [Kontrol · ince](relax6-48/result.json) | 2,36e−3 | Geçemedi | 8,70e−6 | 15,607 | 30,5634 | 57,8154 |
| [4.500 · ek ağ (38)](long6-38/result.json) | 5,41e−6 | Geçti | 1,40e−7 | 11,374 | 30,5369 | 53,3660 |

- **İterasyon sayısı:** İnce ağın son p artığı 1.500 → 4.500 iterasyonda 1,25e−3 → 2,06e−6 oldu. Aynı ağda GPU ortalaması 0,0101 °C azaldı. Orta ağın son p artığı 6,46e−5 düzeyinde kaldı.
- **Gevşetme deneyi:** 4.500 iterasyonda p/U/k/ω katsayıları 0,24/0,56/0,50/0,50 yerine 0,15/0,38/0,35/0,35 seçildi. Orta ağda yakınsama iyileşti, GPU ortalaması 0,16 °C arttı. İnce ağda artık büyüdü. Her iki seride de en az bir ağ eşiği geçemedi. Uygulama ve PDF ilk seriyi referans alır; **Kasa CFD → Çözücü ayarı** ile ayrı kontrol serisi açılır.
- **Ek ağ:** 38 × 37 × 23 hücrenin 28.622'si akışkan. Referans ayarlarında giriş 0,05040865 m³/s, çıkış 0,05040866 m³/s. [Artık geçmişi](long6-38/residuals.csv) eşiği geçti. Uygulamadaki 26/38/48 karşılaştırması diğer iki ağı referans serisinden alır. 38'den 48'e çıkınca GPU bloğu ortalaması 4,42 °C yükseldi. Bu üç çözümde de artık eşiği sağlanmasına rağmen ağ bağımsızlığı gösterilemedi. 36 çözünürlüklü deney referans serisinde korunur.
- **Denge ve yeniden hesaplama:** On deneyde `Mesh OK.` alındı ve 510 W giriş ile çıkış arasındaki fark 10⁻⁶ W'ın altında kaldı. Yedi uzun deneyin tüm artıkları saklanan günlüklerle karşılaştırıldı; sıkıştırılmış akılardan sıcaklık alanı ve kesit tekrar hesaplandı. Çıkışın yakın olması enerji dengesi ve benzer toplam debilerden beklenir. Bu kontrol yerel sıcaklık hatasını sınırlamaz.
- **Sınırlar:** PSU fanı çözülmedi. Referans PSU blok ortalamaları 111,33 / 100,08 / 87,40 °C; bu değerler gerçek PSU çalışma sıcaklığı olarak kullanılmamalı. İlk `case6-*` ve `fins6-*` serileri eski ısı girişi ve fan kabulleriyle saklanan ön deneylerdir. Bu tablonun karşılaştırmasına alınmadı.

### 14 örnek sistemde yakınsama

[İlk seri ve kontroller](assemblies6/README.md) · [Kasa geometrisi denetimi](CAD6.md) · [Çevrimdışı sonuçlar ve kesitler](series6.json)

14 profilin her birinde `checkMesh` geçti. Uzun kenarı 36 hücre olan tek ağda 1.500 iterasyon sonunda LANCOOL 207 ve 207 Digital eşiği sağladı. Kalan 12 profilin 4.500 iterasyonluk düşük gevşetme kontrolünde O11D EVO RGB, O11 Dynamic EVO XL ve Vector V100 geçti. O11D için `relax6-36` aynı girdiyi kullandığından tekrar sayılmadı. **5 profilde en az bir seri eşiği sağladı. Kalan 9 profilin sıcaklıkları yakınsamamış son adım değerleridir.** 217 INF kontrolünün son basınç artığı 8,72×10⁻⁶ olsa da 4.322. adımda 1,059×10⁻⁵ görüldü. VISION-M ile Digital sürümünün kutu modelleri ekran yükünü içermediği için aynı sonuçları verdi.

14 ilk çözüm ile 12 kontrol toplam 75.000 iterasyon içerir. 26 kaydın tamamında çözücü günlüğü ve saklanan akılar denetlendi, ısı hesabı ve kesit yeniden üretildi. En büyük bağıl debi dengesizliği %0,1702 (SUP01, ilk seri), ısı giriş ve çıkışı arasındaki en büyük mutlak fark 2,48×10⁻¹¹ W oldu. Bunlar sayısal denge kontrolleridir. Örneklerin 10'u 300 W, 4'ü 510 W yük kullanır. Aynı donanım, fanlar ve yüklerle fiziksel deney yapılmadan bu çıktılarla kasa sıralaması yapılamaz.

### P12 Max: üretici eğrisi ve laboratuvar ölçümü

[ARCTIC CFD tablosu](https://support.arctic.de/p12-max/docs) · [Cybenetics 26FN83A](https://www.cybenetics.com/evaluations/fans/83/) · [Ham veriler](../studio/Database/curves6.json) · [80 noktanın sonuçları](p12-max-comparison.json) · [Bağımsız NumPy hesabı](../tests/test_fan_comparison.py)

ARCTIC'in 3.300 RPM için verdiği sekiz nokta kullanıldı. Debi sütununda `C=0.95` yazıyor; yayımlanan debiye ikinci kez katsayı uygulanmadı. Cybenetics'in P12 Max Black AC12000083 ölçümünde aynı hız ayarında bile mil devri yükle değişiyor. Her satır için `r = RPM / 3300` alınarak `Q/r` debisinde doğrusal ara değer hesaplandı. Basınç farkı `9,80665 × (r² × P_ARCTIC(Q/r) − P_ölçüm)` Pa. Tüm noktalar eğri aralığında. Katsayılar laboratuvar verisine uydurulmadı. Negatif ölçümler korundu.

| Hız ayarı | Ortalama fark (Pa) | Ortalama mutlak fark (Pa) | RMSE (Pa) | En büyük mutlak fark (Pa) |
|---:|---:|---:|---:|---:|
| %10 | −0,344 | 0,568 | 0,711 | 1,465 |
| %20 | −0,561 | 0,907 | 1,104 | 2,164 |
| %30 | −0,959 | 1,506 | 1,828 | 3,398 |
| %40 | −1,332 | 2,073 | 2,567 | 4,817 |
| %50 | −1,853 | 2,744 | 3,456 | 6,394 |
| %60 | −2,389 | 3,548 | 4,326 | 8,069 |
| %70 | −2,974 | 4,066 | 5,064 | 9,417 |
| %80 | −3,468 | 4,759 | 5,828 | 10,599 |
| %90 | −3,979 | 5,372 | 6,606 | 12,349 |
| %100 | −4,693 | 6,211 | 7,618 | 14,022 |
| **80 nokta** | **−2,255** | **3,175** | **4,512** | **14,022** |

En büyük sapma %100 ayarında, 0 CFM ve 2.751 RPM'de görüldü. Ölçeklenmiş değer 36,19 Pa, ölçüm 50,21 Pa. Üretici eğrisini devirle ölçeklemek bu çalışma noktasında basıncı düşük tahmin ediyor. Cybenetics basınç belirsizliğini ±0,6727 Pa, debi belirsizliğini `2√(1,8200² + (0,0123176 Q)²)` CFM olarak bildiriyor. Her satırın ağırlığı eşit. Debi, devir ve test düzeneği etkileri birleştirilmedi. RMSE kasa debisine veya sıcaklığına uygulanabilecek bir doğruluk sınırı sağlamaz.

### Bağımsız kasa deneyleri

- [Basic Tutorials, 16 Eylül 2024 — O11D EVO RGB](https://basic-tutorials.com/reviews/hardware-reviews/lian-li-o11-dynamic-evo-rgb/): Ryzen 7 7800X3D, MSI B650 Tomahawk, Radeon RX 6900 XT, NZXT Kraken 360 ve ARCTIC P12 PWM. CPU/GPU boşta **48/52 °C**, Diablo 4 sırasında **71/78 °C**. Bunlar yayımlanan mutlak sıcaklıklar. Bu deneye Studio'nun 22 °C oda varsayımı uygulanmadı.
- [GamersNexus, 21 Ekim 2024 — LANCOOL 207](https://gamersnexus.net/cases/lian-li-lancool-207-airflow-case-review-cable-management-build-quality-benchmarks): CPU ve GPU fanları sabitken kasa fanları 1 m'de 27 dBA'ya ayarlandı. Yükte **ortama göre artış** tüm CPU çekirdeklerinde +41 °C, P çekirdeklerinde +44 °C, GPU'da +42 °C, bellekte +47 °C ve sıcak noktada +55 °C. Tam hızda ölçülen 41,6 dBA ayrı bir koşuldur.

Donanım, yük, sensör konumu ve ortam tanımları farklı olduğu için iki yayınla RTX 4090 profiline hata veya kalibrasyon katsayısı hesaplanmadı.

### Fiziksel doğrulama durumu

Üretici geometrileri, laboratuvarda ölçülen tek fan eğrileri ve programın sayısal testleri ayrı kanıtlardır. Kasa üzerinde bağımsız boyut, debi, sıcaklık veya ses ölçümleri bulunmuyor. CSV kalibrasyon algoritması yapay örneklerle sınandı. İki ayrı deney kimliği kullanmak tek başına fiziksel bağımsızlığı güvence altına almaz. Yeni ölçümde ürün varyantı, kasa kapakları, filtre durumu, fan devirleri, ısı yükü, ölçüm konumu, cihaz kalibrasyonu ve belirsizliği kayıt altında tutulmalı.

Planlanan kabul sınırları: kasa ±1 mm, vida merkezleri ±0,5 mm, devir ±%2, debi ±%10, CPU/GPU ±3 °C, sıvı ±2 °C ve ses ±3 dBA. Bu sınırların sağlandığı gösterilmedi.

## Önceki rotor deneyleri

**Basınç için ağdan bağımsız bir sonuç elde edilemedi.** Beş kanatlı örnek rotorda aynı giriş koşullarıyla ağ inceltildiğinde statik basınç artışı SST modelinde 0,656 Pa'dan 2,151 Pa'a çıktı. İki ağda da giriş ve çıkış debileri yakındı. Sabit giriş hızından dolayı bu denge fanın serbest debisini ölçmez. Deneyler tek fan kanalını kapsar. Kasa sıcaklığı veya belirli bir ürünün performansı bu sonuçlardan çıkarılamaz.

[Yöntem, sınır koşulları ve tekrarlama komutları](README.md) · [Örnek rotor](../config/rotor_example.json) · [Editörden alınan rotor](rotor-cleaneditor5/input.json)

## Düzeltilmiş kanat yüzeyleri: 7 çözüm

Her satırın bağlantısı doğrudan çözücü alanlarından hesaplanan sonuçları açar. `Δp` çıkış eksi giriş statik basıncıdır. Akı farkı `|Qçıkış / Qgiriş − 1|`, artık ise son basınç çözümüne girerken kaydedilen değerdir. Tüm bu ağlarda `checkMesh` kanat yüzeyleri için sıfır sorunlu nokta bildirdi. MRF satırları 600 iterasyon, hareketli ağ 4.616 zaman adımıdır.

| Girdi ve yöntem | Hücre | Δp (Pa) | Bağıl akı farkı | Basınç artığı |
|---|---:|---:|---:|---:|
| [Örnek · MRF laminer](rotor-cleanlam5/result.json) | 17.030 | 0,665000 | 1,81e−9 | 6,17e−8 |
| [Örnek · MRF laminer, ince](rotor-cleanlamfine5/result.json) | 132.135 | 2,132419 | 5,91e−8 | 3,74e−7 |
| [Örnek · MRF SST](rotor-clean5/result.json) | 17.030 | 0,655885 | 1,18e−8 | 1,06e−7 |
| [Örnek · MRF SST, ince](rotor-cleanfine5/result.json) | 132.135 | 2,150638 | 9,85e−9 | 1,06e−7 |
| [Örnek · hareketli ağ SST](rotor-cleanturn5/result.json) | 17.030 | 0,221273 | 1,19e−9 | 2,25e−7 |
| [Editör · MRF laminer](rotor-cleaneditor5/result.json) | 17.115 | 2,598075 | 1,17e−8 | 3,14e−6 |
| [Editör · MRF laminer, ince](rotor-cleaneditorfine5/result.json) | 132.325 | 1,423571 | 1,67e−7 | **2,11e−3** |

- **Örnek:** 1.300 RPM, 1,5 m/s, kök açısı 38°. İnce ağda kaba ağa göre basınç laminer çözümde %220,7, SST çözümünde %227,9 arttı. Giriş debileri 0,01269154 ve 0,01269780 m³/s. Çokgen kesitler arasındaki alan farkı nedeniyle debide yaklaşık %0,049 fark oluşur. Ağ inceldiğinde basamaklı kanat kalınlığı ve yerel kesit de değişir. İki seviyeden güvenilir bir hata bandı hesaplanamaz.
- **Hareketli ağ:** 0,04616 s sonunda 1,000133 tur. İzlenen ilk ağ noktasının analitik dönüşten uzaklığı 3,07e−11 m, en yüksek Courant sayısı 0,047305. Tabloda tek turun son anı gösterilir. Dönüşün doğruluğu torku veya basınç tahminini doğrulamaz.
- **Editör:** 1.450 RPM, 1,435510716 m/s, kök açısı 45°. İnce ağdaki basınç %45,2 daha düşük. [Son iterasyon](rotor-cleaneditorfine5/last-step.txt) yüksek artık gösteriyor; bu nokta için kararlı çözüm yakınsaması kabul edilmedi. Aradaki farkın tümünü ağ boyutuna bağlamak mümkün değil.

## İlk kanat yüzeyleri: tanı amacıyla saklanan 9 çözüm

İlk sürümde bazı katı hücreler yalnız kenardan birleşiyordu. Örneğin [ilk ağ raporu](rotor-sst5/log.checkMesh) `Mesh OK.` ile biterken 255 sorunlu noktayı ayrıca kaydetti. [Düzeltilmiş ağ raporunda](rotor-clean5/log.checkMesh) bu uyarı yoktur. İlk ağları üretmek için `--legacy-staircase` gerekir. Bu dokuz satır güncel modelin sonuçlarına katılmadı.

| Girdi ve yöntem | Hücre | Δp (Pa) | Sorunlu nokta |
|---|---:|---:|---:|
| [Örnek · MRF laminer](rotor-steady5/result.json) | 17.165 | 1,086111 | 255 |
| [Örnek · MRF laminer, ince](rotor-fine5/result.json) | 132.665 | 2,147879 | 995 |
| [Örnek · MRF SST](rotor-sst5/result.json) | 17.165 | 1,079939 | 255 |
| [Örnek · MRF SST, ince](rotor-sstfine5/result.json) | 132.665 | 2,171220 | 995 |
| [Örnek · hareketli ağ laminer](rotor-moving5/result.json) | 17.165 | 0,660200 | 255 |
| [Örnek · hareketli ağ SST](rotor-sst-turn5/result.json) | 17.165 | 0,659444 | 255 |
| [İlk editör çıktısı · 1,435408357 m/s, MRF laminer](rotor-editor5/result.json) | 17.220 | 2,504451 | 210 |
| [Son editör çıktısı · MRF laminer](rotor-final5/result.json) | 17.220 | 2,504552 | 210 |
| [Son editör çıktısı · MRF laminer, ince](rotor-finalfine5/result.json) | 132.830 | 1,463126 | 980 |

16 deneyin arşivdeki girdisi, sonucu ve ağ günlüğü WSL'deki tam çözümlerle karşılaştırıldı. Çözücü günlüklerinin ve başlangıç noktalarının SHA-256 değerleri `run.json` ile eşleşti. Bu denetim dosyaların kökenini ve tutarlılığını sınar. Kalibre edilmiş basınç, debi ve sıcaklık ölçümleri yapılmadı.
