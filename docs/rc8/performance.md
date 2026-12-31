# RC7 / RC8 · Performans ve GPU

**PARTIAL · Performans ve GPU mühendisi.** O11D, arka fan 1.450 RPM, seed 771992. Radeon RX Vega’da Dengeli kamera dönüşü 16,67 ms hedefi içinde kaldı. İlk açılış ve yeniden yükleme geriledi. [Ham örnekler ve özetler](performance.json) · [Betik](../../portable/bench-rc8.mjs).

## Kapsam ve tekrar

2026-12-30, `feature/v8-rc8-integration`, görev tabanı `962f9ba`, ölçüm başlangıcı `d52f248` ve yerel UI/grafik değişiklikleri. Karşılaştırılan HTML dosyalarını `inputs.baseline` ve `candidate` SHA-256 değerleri tanımlar. Aday `rc8-integ2` (79849ac1…), başlangıç `rc8-base` (9fc4b50b…). Profil baytları aynı. Sonraki paketler ayrıca ölçülmelidir.

Windows 11 (26300), Ryzen 5 7600, 12 mantıksal işlemci, 31,7 GiB, Dengeli güç planı, Node 26.13.1, playwright-core 1.66.1, Chrome 159.0.8154.113 headless, çevrimdışı, azaltılmış hareket, tr-TR, DPR 1. WebGL 2: **ANGLE D3D11 Radeon RX Vega**, AMD 31.0.21927.6001. WebGPU: AMD gcn-5, fallback=false, 22 özellik (`browserSolves[].adapter`); tarayıcı aygıt açıklamasını boş verdi. Sistemde Microsoft Basic Render Driver da kayıtlı. Arka plan izole edilmedi; ana koşuda toplam CPU kullanımı %56,4 (ölçüm dahil). Ek yan görünüm ve termal kontroller daha sonra, başka tarayıcı süreçleri varken yapıldı.

```powershell
$p = "$env:TEMP/opencode"
node portable/bench-rc8.mjs "$p/rc8-integ2" "$p/rc8-perf/studio" "$p/rc8-perf/full.json" "$p/rc8-before/browser.json" "$p/rc8-base"
```

İkinci girdi: `rc8-lead/pcCaseAirflow` içinden `studio` ve yanındaki `config` kopyası; `studio8/pcCaseAirflow/studio` dosyaları üzerine kondu. Oluşturulmuş katalog ve kilitli bağımlılıklar gerekli. `BENCH_POWER`, `BENCH_BACKGROUND` ortam bilgilerini taşır. Son iki argüman isteğe bağlı; arşiv örnekleri `styleReplay.archived` içinde. Bu kayıtta aynı komutun `--followup` seçeneği yan görünüm ve ısı kontrollerini sonradan ekledi. Normal çalıştırma ikisini de içerir.

## Açılış ve sahne

2560×1440, üç yeni tarayıcı bağlamı ve her birinde bir yeniden yükleme. Chrome süreci ve işletim sistemi dosya önbelleği sıcak kalabilir. Hazır olma: hazır sistemler düğmesi ve yazı tipleri. İlk tıklama: hazır olduktan sonra Profiller düğmesi. Sahne: bu tıklamadan ürün görünümünde JSON yüklemesinin sonuna kadar. Süreler ms; medyan ve [min–maks].

| İşlem | Başlangıç | Aday | Medyan farkı |
|---|---:|---:|---:|
| Yeni bağlam | 654 [600–668] | 775 [756–782] | +%18,5 |
| Yeniden yükleme | 474 [460–512] | 643 [624–655] | +%35,7 |
| İlk tıklama | 25,6 [13,5–85,3] | 26,7 [10,7–28,3] | +%4,4 |
| Sahne | 460 [407–581] | 227 [215–243] | −%50,6 |
| HTML, bayt | 10.751.213 | 10.786.415 | +%0,33 |

## Kamera ve grafik kalitesi · PASS (yerel)

Üç gerçek fare sürüklemesi × 64 adım; değişen kamera pozlarının `requestAnimationFrame` aralıklarından ilk sekizi çıkarıldı. Her satırda 165 örnek, üç koşunun medyanları 8,3 ms. P95/P99 en yakın üst sıra. Bunlar ana iş parçacığında gözlenen kare aralıkları; monitöre sunum ve GPU işlem süresi ayrıca ölçülmedi.

| Ürün görünümü | Çizim tamponu | Çağrı / üçgen | P50 / P95 / P99 / maks, ms |
|---|---:|---:|---:|
| Başlangıç | 1700×1098 | 142 / 220.782 | 8,3 / 8,4 / 8,5 / 8,5 |
| Düşük | 1700×1038 | 133 / 166.808 | 8,3 / 8,5 / 33,4 / 75,0 |
| Dengeli (varsayılan) | 2125×1297 | 133 / 182.264 | 8,3 / 8,4 / 8,5 / 8,5 |
| Yüksek | 2805×1712 | 133 / 220.536 | 8,3 / 8,4 / 8,5 / 8,5 |
| Ürün çekimi | 3400×2076 | 133 / 220.536 | 8,3 / 8,4 / 8,5 / 16,7 |

Ürün kamerası değişti. İki sürümde aynı yan açıdan 400×60 CSS piksel sürükleyince P50/P95/P99 ikisinde de 8,3/8,4/8,4 ms. Dört seviyede dışa aktarılan profil ve kayıt değişmedi. Düşük seviyedeki sıçramaların nedeni ayrıştırılmadı. Ayrı SwiftShader tekrarı (1920×1080, 3×30, aynı stili yeniden seçme): arşiv 33,4/41,7/41,8 → aday 33,3/33,4/41,7 ms. Arşiv çekimleri arasındaki diğer profil gezintileri tekrarlanmadı.

## Kaynaklar

1280×800, Düşük, her işlemde dört ısınma. P50/P95/P99 ms; yığın çöp toplama sonrasında, bayt.

| İşlem | n | Süre | Yığın başı → sonu |
|---|---:|---:|---:|
| Alt ön X +15 ↔ 0 mm, düzenleyicide uygula ve kaydı doğrula | 500 | 158,7 / 213,3 / 237,5 | 28.408.104 → 29.673.600 |
| Tuvalde arka fanı seç, doğrula, kapat | 1.000 | 15,0 / 19,2 / 22,2 | 29.747.780 → 30.135.216 |
| Klasik → Ürün → Akış → Montaj | 40 | 144,1 / 168,5 / 169,7 | 30.151.984 → 30.419.608 |

18 kontrolde 124 geometri, 11 doku sabit. Yığın arttı; uzun süreli sızıntı ve VRAM tahsisi belirsiz. Bağlam kaybı/geri yükleme: 133 çağrı ve 220.536 üçgen korundu, doku 12 → 11; piksel eşitliği sınanmadı. İlk denemede eski profilin −2 mm kayması reddedildi: `MOUNT_CLEARANCE_COLLISION`, ERROR, alt ön/orta 2 mm > 1 mm, CFD engelli. Geçerli +15 mm ile tam koşu tekrarlandı.

## Çözüm ve termal kapsam

Birleşik kaynak ağacı, 32×32×19, 19.456 hücre, 160 adım. Bir ısınma, üç boş önbellek, her çözümden sonra on isabet. Her isabette `Önbellek` bildirimi ve aynı nesne doğrulandı.

| Yol | Üç çözüm, ms | İsabet P50/P95/P99, ms |
|---|---|---|
| Node CPU | 356,2 / 353,2 / 382,1 | 0,30 / 0,52 / 0,62 |
| Chrome CPU | 491,9 / 453,9 / 487,5 | 0,30 / 0,80 / 0,80 |
| Chrome WebGPU | 237,3 / 236,0 / 241,6 | 0,20 / 0,50 / 0,60 |

Aynı maskede 10.336 serbest hücrenin bağıl L1 hataları (hız, ısı artışı, basınç): 5,93×10⁻⁷ / 1,20×10⁻⁷ / 9,39×10⁻⁷; üçünde de <10⁻⁴. 232 iletken ve 232 ısıtılan fan hücresi. Bu karşılaştırma birimsiz önizlemeyi kapsar. [Alan sınırlamaları](field.md).

Teslim edilen HTML’de otomatik WebGPU ve zorlanmış CPU çalıştı. Fizik seçenekleri 32/48/64/96; 48 → 32 hızlı değişiminde son gösterge 32 önbelleği. Tam çözüm kıyası yalnız 32’de. Isı kesiti 0–1,081 birimsiz. Elektrik ve hava 510 W; CPU 65 W radyatörden bir kez geçiyor, GPU 369 W, kart/RAM 25 W, PSU kaybı 51 W. VRM ayrı çözülmüyor; fan/pompa gücü hariç.

**Paket farkı:** Portable tahmini fan eğrileriyle 56,0 L/s ve 29,6 °C karışık çıkış gösterdi. [Birleşik model](validation.md) 59,9 L/s ve 29,1 °C verdi. Yalnız eğri kaynağını tahmine alınca Portable değerleri yeniden üretildi (`thermalUI`). [Paketleme](../../portable/build.py) üretici tablolarını ve STEP kabuklarını dışarıda bırakır. Yeni OpenFOAM koşusu veya fiziksel sensör ölçümü yapılmadı.
