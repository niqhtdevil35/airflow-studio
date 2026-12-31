# RC4.2 · Fan ve sistem çalışma noktası

Fan düzenleyicisindeki beyaz nokta, seçili fanın **çözülen devrinde** hesaplanan işaretli debiyi (CFM) ve fanın ürettiği statik basınç farkını (Pa) gösterir. Turkuaz çizgi fanı, kehribar çizgi aynı yolun etkin sistem direncini gösterir. Grafik boyunca iki bölme arasındaki basınç farkı çözümdeki değerde tutulur. Diğer fanların her debide yeniden dengelendiği bir kasa testi değildir.

## Kaynaklar ve kapsam

| Kaynak | Model, tarih ve birimler | Kullanım sınırı |
| --- | --- | --- |
| [ARCTIC ürün sayfası](https://www.arctic.de/en/P12-Max/ACFAN00280A) | P12 Max **ACFAN00280A**, FDB, 400–3300 RPM; erişim 2026-12-30. Serbest debi 81,04 CFM; sıfır debide 4,35 mmH₂O. | İki ayrı katalog sınırı. İkisi aynı çalışma noktasında geçerli değildir. Ara değerler ölçülmüş sayılamaz. |
| [ARCTIC P12 MAX · PQ Curve for CFD (XLSX)](https://support.arctic.de/products/p12-max/techdocs/P12%20MAX%20-%20PQ%20Curve%20for%20CFD.XLSX) | P12 MAX, 3300 RPM; belge tarihi 13.01.2023. Eksenler CFM ve mmH₂O. | Üreticinin sayısal tablosu. Revizyon eşleşmesi bilinmiyor; uçlar güncel katalogdan farklı, son değer 0,02 mmH₂O. Sıfır basınçlı uç olarak alınamaz. |

Bu iki kaynağı birleştirmiyoruz. Çalışma kitabı ve üçüncü taraf eğri tabloları Portable paketine eklenmez. Arşivde mevcut üretici ve laboratuvar tabloları kullanıldığında grafik bunları ölçekli tablo olarak etiketler. Arşivde sıfıra uzatılan uç, hesaplanan bir değerdir. Bir model adının uyuşması donanım revizyonunu doğrulamaz.

Yuvaya girilen tablo önceliklidir. Kullanıcı tablosu maksimum devirde CFM ve Pa cinsindendir; ölçüm veya grafik üzerinden sayısallaştırma yöntemi doğrulanmış sayılmaz. İki satır varsa arası kesikli doğruyla gösterilir. Daha çok satırda doğrusal ara değer kullanılır. Tablo yoksa katalog, varsayılan veya düzenlenen rotor değerlerinden tahmini parabol çizilir. Kesikli çizgi yaklaşımı belirtir.

## Hesap ve sınırlar

- Ağda `q` m³/s, `A` m², `Δp = P_hedef − P_kaynak` Pa. İşaret, fanın seçilmiş yönüne göredir. 1 CFM ≈ 0,00047194745 m³/s; 1 mmH₂O = 9,80665 Pa; 1 mm = 0,001 m; mil frekansı Hz = RPM / 60.
- Profilde ayar sınırı 400 RPM ile modelin azami devri arasındadır. `validate` sınır dışı ayarı reddeder. PWM veya sıcaklık denetimi gerçek devri düşürebilir. Aynı geometri ve yaklaşık sabit yoğunlukta `r = devir / referans devir`, `Q ∝ r`, `Δp ∝ r²`. Ağ tahmini `0 < r ≤ 1` aralığında kullanılır. Alt kararlı hızın altında, stall yakınında ve değiştirilmiş geometride doğruluk güvencesi yoktur. Sıfır devirde fan basıncı sıfırdır; açık yoldan pasif akış sürebilir.
- `u = q/A` için etkin sistem basıncı `Δp + L u + [0,598 (1,7 + 0,045 kayıp + ekran) + B] u |u|`. `L` ve `B` radyatörün doğrusal ve karesel katsayılarıdır. Panel, filtre yükü ve çevre engelleri `kayıp` içinde; delik açıklığı ve sac kalınlığı `ekran` içindedir. Bunlar ampirik yaklaşımlardır. Filtrenin toz tutma yüzdesi ikinci bir basınç kaybı oluşturmaz.
- Fan basıncı ile etkin sistem basıncının farkı ileri yönde ikiye bölme yöntemiyle çözülür. Kabul edilen tablolarda debi kesin artar ve basınç kesin azalır. Birden fazla köke yol açabilecek dönüşler reddedilir. Sıfır debi basıncına eşit karşı basınçta debi sıfırdır. Daha yüksek karşı basınçta fan basıncı bu sınırda sabit tutularak ters debi hesaplanır. Yardımcı basınçla serbest debi aşılırsa fan katkısı sıfırdır. Her iki uzatma da tahminidir. Alan sıfırsa yol kapalıdır; negatif alan geçersizdir.
- Paralel yollar aynı basınç farkını paylaşır, debileri toplanır. Aynı fanların ideal seri modeli olan push/pull düzeninde fan basıncı iki katına çıkar, radyatör kaybı bir kez uygulanır. Kasa kaçakları basınç farkının kareköküyle değişen ayrı yollardır. Düğüm dengesi debiyi belirler; ağ çözümüne ayrıca sabit fan debisi dayatılmaz. Sabit debili CFD aktarımı ayrı bir sınır koşuludur.

## Tekrar

Birleşik `pcCaseAirflow/studio` dizininde `node --test fan-plot.test.js` çalıştırılır. Sabit girdiler: `initial()` ile arka PWM fanı (975 RPM, 25,12 CFM, 3,23 Pa), ters akışlı zayıf fan, durdurulmuş fan, tek ve çift radyatör fanı, kapalı ve kaçaklı sentetik ağlar. Testler sayısal tutarlılığı ve grafik çıktısını denetler. Fiziksel ölçüm veya yeni OpenFOAM çözümü yapılmadı.
