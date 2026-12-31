# Studio 8 · GPU montajı

Pilot: [O11D EVO RGB](https://lian-li.com/product/o11d-evo-rgb/) (478 × 290 × 471 mm, 4 mm yan cam, 7 arka yuva, GPU sınırı 455,7 mm). `vertical.json` VG4v4, `flagship.json` aynı donanımın yatay örneği. Üretici eşleşmesi yalnız kasa ve kit içindir. Kart, hortum, kablo ve bağlantı noktaları ayrıca kontrol edilir.

## Üretici verisi ve kapsam

| Kit | Dış ölçü, mm (üretici sırası) | Arka yuva | Kart kapasitesi | Riser | Pilot |
|---|---|---|---|---|---|
| [LIAN LI VG4-5-V4X/W · VG4v4](https://lian-li.com/product/multi-direction-vertical-gpu-bracket/) | 168,63 × 147,5 × 234,86 | dik 6, eğik 7 | 4 slot | Gen5, 200 mm | üretici listesinde |
| [LIAN LI VG4-4-V2X/W](https://lian-li.com/product/vg4-4/) | 188 × 120 × 162 | belirsiz | 4 slot | Gen4, 200 mm | üretici listesinde; V1 kapsam dışı |
| [Cooler Master MCA-U000R-KFVK03 · V3](https://sfcc.coolermaster.com/en-global/products/vertical-gpu-holder-kit-v3.html) | kapalı 249 × 148,1 × 141,8; açık 305 × 178,1 × 141,8 | en az 4 gerekli; tüketim belirsiz | en çok 3 slot | Gen4, 165 mm, 90° dişi | deneysel eşleştirme |

- [VG4v4 kılavuzu](https://drive.google.com/file/d/1ewi0zoCZDf66IKfe-6MYIrtWxhY7zG6K/view?usp=sharing), s. 6–13: taşıyıcı kol, 1–6 veya 2–7 arka yuva yerleşimi, E-ATX uzatması ve çıkış kısıtları. Ürün sayfası 31 mm öne kayma, 10,16 mm yükseklik adımı ve kolun engellediği 3–8 numaralı PCIe yuvalarını gösterir. Stüdyo yükseklikleri alttan itibaren 0 / 10,16 / 20,32 mm. Üç yön tanımlanmış; derece ölçüsü doğrulanamadığı için yalnız nötr açı seçilir. GB-003 yatay kart desteği ve O11DE-9X ön/yan montaj ayrı ürünlerdir.
- V3 ürün sayfasındaki **Adjustability** çizimleri X 65 mm ve Z 30 mm gösterir. Yalnız Z hareketi etkin. ATX, E-ATX ve mATX koşulları ile mATX için 70 mm CPU soğutucu uyarısına bakın. [Kılavuz](https://coolermaster.egnyte.com/dl/Pqa5rgIvnJ) ve [bilgi föyü](https://coolermaster.egnyte.com/dl/r9CpKur81Y) bağlantılarından ankraj ölçüsü doğrulanamadı. VG4-4-V2 için de vida planı doğrulanamadı. Kitlerin I/O plaka kapasitesi ve soğutucu taşma sınırı (mm) ayrı ayrı bilinmiyor.
- NVIDIA [5090 FE](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/) ve [5080 FE](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5080/): [gövde](https://www.nvidia.com/en-us/geforce/news/small-form-factor-sff-ready/) 304 × 137 × 40 mm, 2 slot. Kurulum önerisi 61 mm alan ve güç kablosu için ek 36 mm. 36 mm değerinden bükülme yarıçapı çıkarılmıyor. [ROG Astral RTX 5090 OC](https://rog.asus.com/us/graphics-cards/graphics-cards/rog-astral/rog-astral-rtx5090-o32g-gaming/spec/) 3,8 slot; V3 sınırını aşar (`GPU_CARD_SLOTS`).

## Geometri sözleşmesi

V8 JSON: `design.gpuMount = {kit, angle, height, depth}`. `vg4v4`, `vg44v2`, `cmv3` için eski `gx/gy/gz` ofsetleri sıfır olmalıdır. `experimental` çalışma alanı ±30°, −60…80 mm yükseklik, −20…100 mm derinlik; pozitif derinlik anakarta doğrudur. SUP01 ön montajı korunur. Kit yokken `design.vertical` eski davranışı sürdürür; kit varken doğrulama bunu `true` yapar.

`layout(s).gpuMount` içindeki noktalar arka-alt-tepsi köşesinden mm cinsindedir. Kartın yerel [uzunluk, kalınlık, en] eksenleri PCIe kenarı etrafında X yönünde `angle − 90°` döner. `gpu.size` eksenlere paralel dünya zarfıdır. Kart, plaka, kanatlar, vidalar, portlar, fanlar, taşıyıcı ve kablo örnekleri ortak dönüşümden gelir. Fiziksel ankraj koordinatları bilinmiyor: pilotta yuva yüksekliğinin 67 mm altı, dış yüzden 77 mm içeri (deneysel 57 mm), arka referanstan 9 mm + kit kayması (belirsizse 10 mm) varsayılır. Bunlar yerleşim tahminleridir. Elle girilen kart boyutları ve özel mesh fan merkezleri ayrıca doğrulanmalıdır.

Geniş aşamada eksenlere paralel kutular, ardından yönlendirilmiş kutular için ayırıcı eksenler kullanılır. AIO ve diğer kablo boruları kartın yerel kutusunda üçgenlerle denetlenir. Riser uzunluğu kontrol noktaları arası toplamdır; şerit örnekleri ve güç hattı katı hacimlerden geçmemelidir. Kablo yolu karttan kasa geçişine kadardır. Kıvrım payı, port erişimi ve konnektör toleransı fiziksel deneme gerektirir. Üçgen önizlemesi tüm kasa temaslarını doğrulamaz.

`FAIL` / `ERROR` (örn. `GPU_HOSE`: 1 temas, izin verilen 0) iki hızlı tahmini de durdurur. `UNKNOWN` / `WARNING` eksik ölçüyü, önerilen alanı veya kısıtlı girişi ayrıca gösterir. Tüm açık kitler `GPU_SOLVER` ile CFD, LBM ve OpenFOAM yollarını kapatır. `mountPreviewGrid` yalnız yüzey etiketleri (2 kart, 7 destek, 8 riser, 9 güç) ve fan merkezleri üretir; hız ve sıcaklık alanı içermez.

Güç demetinde 2,7 mm aralıklı altı telin her biri 1,32 mm yarıçapla çizilir. Bağlantı payından sonra yanal dönüş için tahmini 32 mm kullanılır. Ekranda ve CAD denetiminde aynı eğriler vardır. CM V3 pilotunda 0 mm açıkken 18 mm içeri kaydırıldığında dış teller RAM'e temas eder. Riser için sekiz şerit örneklenir. Dış kılıf, ezilme ve asgari kıvrım yarıçapı bilinmiyor.

## Sabit girişli kontrol

`node tools/lab.mjs compare-gpu-mounts flagship` · Portable eğrileri, 22 °C, oyun yükü, aynı fanlar / RPM / filtreler, deterministik. A–D için hızlı model 646,667 W toplam ısı, 81,017 CFM egzoz, 0,238 Pa kasa basıncı verdi. Tam geliştirme ağacında farklı fan eğrileriyle alınan 80,655 CFM ve 0,359 Pa ayrı bir koşudur. Oda ağı sabit RPM’de iç engelleri çözmez. Enerji kontrolü: havanın kütlesel debisi × özgül ısı × (karışık çıkış − giriş) = toplam ısı.

| Deneme | Cam min / tipik (mm) | Serbest giriş | Riser yolu (mm) |
|---|---:|---:|---:|
| A yatay | — | — | — |
| B deneysel 0 mm / 0° | 18,16 / 18,16 | %61,3 | 155,91 |
| C deneysel 24 mm / 0° | 42,16 / 42,16 | %100 | 138,08 |
| D deneysel 24 mm / 10° | 19,97 / 30,26 | %100 | 136,86 |

Cam açıkken açıklık `null`. Her fanın çevresinde 32 örnekle yan giriş alanı, diskinde 64 eş alanlı örnekle engel oranı hesaplanır. En dar açıklık çevrenin analitik uç noktasından ölçülür. Serbest oran yalnız yerel beslemeye uygulanır. Eski 1,1 direnç katsayısının kalibrasyonu doğrulanamadı; yalnız eski dikey kayıtlar için korunur. Riser nesli ısı veya FPS hesabına girmez. Ölçülmüş sıcaklık farkı, yeni OpenFOAM çözümü veya fiziksel uygunluk iddiası yoktur.

VG4v4 için 0 / 10,16 mm konumlarında modelde hortum teması yok; riser 145,81 / 139,43 mm, cam açıklığı 38,16 mm. 20,32 mm konumunda AIO hortumu karta temas ediyor. Deneysel brakette 10 mm açık, 20 mm engelli. Bu sonuçlar seçilen hortum güzergâhına özgüdür.
