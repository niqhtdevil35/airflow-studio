# RC8 · geliştirme kaydı

Kaynak dalı `feature/v8-rc8-integration`; taban [#7](https://github.com/niqhtdevil35/airflow-studio/pull/7) (`5295861`). #6 kuralları tabanda mevcut. `main` eşitleme işi bu dalı kapsamıyor. Pages elle tetiklenir; npm yayını yayınlanmış release gerektirir. Canlı sürüm ve indirmeler RC2 olarak kalıyor.

[Kabul kaydı](acceptance.jsonl) her satırda ayrı JSON içerir. SHA, ölçülen kaynak tabanını gösterir. Aday yamaların commit haritası PR'da. Kanıtı eksik adımlar PASS sayılmaz.

## Başlangıç · PASS (yerel yazılım)

Windows 11, Python 3.12, Node 26.13.1, Chrome 159, SwiftShader. Studio 6: 581 kayıt. RC3: 110 JS, 24 Python, 1.000 senaryo, 85 hatalı konumdan 0 ihraç, 22 profil, 10.751.213 bayt. Chromium/Firefox/WebKit × DPR 1/2: 6/6. O11D ve iki APNX sahnesinde cam iç parçaları solduruyor; 390 px'de ölçü ve denetimler kasaya taşıyor. Önceki 21 aktarım RC3 kanıtıdır.

Lead Architect koordinasyonu: 12 TOML rolü. Bu oturumda OpenCode general alt ajanlarına açık rol/dosya ataması, eşzamanlı en çok üç. Sayısal yöntem ve ağ görevleri CFD, fiziksel doğrulama termal, GPU hesaplama performans rolünde. Özel Codex rol çağrısı iddia edilmiyor.

Sıra: mekanik karşı örnekler → kanal ve O11D ağları → fan, alan, ısı ve ölçüm → ürün görünümü → kilitli A/B → performans, çevrimdışı paket, vitrin → bağımsız kabul. Her adımın kapsamı ve engelleri aşağıda.

## RC3.1 · PARTIAL

[Mekanik](mechanical.md): iki APNX profili, 12 ret, gerçek CPU hücreleri ve O11D uçları. Hedefli 22 JS ve 4 Python testi geçti. APNX için ray ölçüsü yok; yazılım modeli ile üretici kapasitesi ayrı tutuldu.

## RC4.0 PASS / RC4.1 FAIL

WSL Ubuntu, OpenFOAM 1912. Kanal 1.536 hücre, 600 iterasyon, artık 2,78e−7 ve kütle hatası 1,21e−9. Referans arşiv 11/16. Yeni ağların kabulü bağımsız.

[Yeni OpenFOAM serisi](foam.md): 26 ve 48 geçiyor; 38 ve iki tek değişken kontrolü kalıyor. 38–48 GPU blok farkı 1,58 °C. GPU arka boşluğu üç ağda da tek hücre. GCI için yeterli geçerli seviye yok.

## RC4.2–3 · birim testleri PASS, fiziksel ölçek PARTIAL

[Fan ve sistem](fans.md): sıfır açıklıkta −8 yerine 0 m³/s, 10 test. [Akış](field.md): beş profilde 475 başlangıç; göbeğe kayan başlangıç düzeltildi. 3 alan testi geçti. Katalog tablosu dağıtılmıyor.

## RC4.4–5 · ısı hesabı PASS / doğrulama PARTIAL

[Enerji ve karşılaştırma](validation.md): O11D 510 W, radyatör yükü bir kez sayılıyor; 11 test. A1/B/A2 şablonu sentetiktir. Sensör deneyi BLOCKED.

## RC5 · PASS (görsel inceleme kapsamı)

Grafik ve arayüz · `b5f8740`. [İki ışık denemesi](lighting.md) ve [dört RC3/RC8 çifti](gallery.md). Dengeli çizim, altı kamera, katlanır paneller, başlangıçta kapalı alan katmanları. 390×844'te araçlar kasadan ayrıldı. 1366×768'de karşılaştırmanın altı kesiliyordu; tuval boyu pencere ile sınırlandı. 2560×1440'da üst görünüm, seçim ve orbit denetlendi. Otomatik testler cihaz DPI ayarını değiştirmez.

## RC6 · PASS (boyutsuz karşılaştırma)

O11D, Portable, 1450 → 950 RPM. En yüksek hız ortak, B − A sıfır merkezli, geçersiz hücreler ortak maskeli. [İki kesit](both.webp) ve [fark](delta.webp) aynı Z=221 mm'de, 32×32×19, 160 CPU adımı. Ağ tahmini: toplam fan egzozu 81,0 → 72,8 CFM, basınç +0,24 → +0,34 Pa. Karışık çıkış 29,6 → 29,7 °C. Üretici tablosu içeren kaynak hesapları ayrı. [İz görünürlüğü](field.md): 475 deneme, 471 geçerli, 397 görünür, 4 erken katı teması. Görünürlük hız doğrulaması sağlamaz.

## RC7 · PARTIAL

[Ölçüm](performance.md) ve [ham örnekler](performance.json): 2560×1440, AMD Radeon RX Vega, Dengeli P50/P95/P99 8,3/8,4/8,5 ms. Yeni bağlam +%18,5, yeniden yükleme +%35,7. 500 taşıma, 1.000 seçim, 40 geçiş; geometri ve doku sayıları sabit, yığın arttı. Tam performans ölçümü `rc8-integ2` içindir. Sonraki hata düzeltmeleri ve galeri için aynı süreler varsayılmadı. Gerçek Windows DPI, uzun süreli bellek ve bağımsız ekran okuyucu testi eksik. Ana metin/panel kontrastı 15,79:1, ikincil metin/alan 7,28:1; tüm durumlar için erişilebilirlik belgesi değildir.

## RC8 · PARTIAL (inceleme adayı)

Lead Architect, bağımsız QA ve incelemeci. `88804ff`: O11D, 400 RPM, ters akışta 0,725248 yerine 0,765081 Pa; eksilen portlu kutu engellenir, şema 8 geometrisi korunur. `b5f8740` ve `e195511`: A'yı gösterince değişen Δ işareti, standart PNG ölçeği ve tekrarlı okuma sonrası piksel farkı için önce başarısız, sonra başarılı tarayıcı kontrolleri. `9685ad4`: taslak onaylandığında A/B'yi aç, iptalde taslağı koru. Galeri başlığı 571 pikselde 630 piksele taşıyordu; ikinci satıra alınan sürüm etiketiyle iki dilde yeniden ölçüldü.

| Komut / kapsam | Sonuç |
|---|---|
| `python studio6/pcCaseAirflow/release_check.py` ve [CI sırası](../../.github/workflows/checks.yml) | 581 SHA-256, gömülü HTML; ayrı kopyada 55 JS, 18 Python, 32/32 ısıl tekrar, fan ve ağ örneği, derleme |
| `python portable/build.py NEW --windows --test` | 150 JS, 25 Python; seed 771992, 1.000 senaryo, arşivdeki 85 geçersiz kaydırmadan 0 ihraç |
| Studio 8 girdi matrisi | 22 sonlu maske, 20 kutu, yalnız O11D şema 8 referans kutusu. APNX ve APNX160 için izdüşüm reddi. 25 mm arka fanla 5 oturma ve 6 braket örneği JS → Python; RC3'te üç kalınlıkla 21 farklı örnek |
| `node portable/check.mjs NEW` | Chrome 159 çevrimdışı, 22 profil, 8 örnek ve 4 varyant, toplam 228 RPM örneği. TR/EN, klavye, azaltılmış hareket, taslak, kablo, ısı, sentetik CSV, A/B ve JSON |
| `node portable/check-mounts.mjs NEW matrix.json` | Chromium 161, Firefox 162, WebKit 27.2 × DPR1/TR ve DPR2/EN. İki APNX profilinde normal ve bilinmeyen ray reddi, eş çaplı yuva takası, geri al/yinele, çevrimdışı açma. Standart PNG katman testi Chromium'da dört kalite düzeyinde |
| `python examples/check_docs.py` ve `python tools/rc8-foam.py verify docs/rc8` | Bağlantılar, sayılar ve deney özetleri tutarlı. Özet kontrolünün geçmesi ağ hedefini değiştirmez |

**PR #8 incelemesi:** `903d8bc` üzerinde Chrome'da büyütülen sahne Montaj düğmesini kapatıyordu. A'yı göster → Geri al sonrasında iki düzen de 950 RPM, Δ 0,0 CFM oluyordu. Geçmiş, sabitlenen karşılaştırma oturumu içindeki iki düzeni birlikte koruyor. Geri al ve yinele sonrasında A 1450, B 950 RPM, Δ −8,2 CFM. Yerel GPU ekle → Geri al → katalogdan sil → Yinele örneğinde geçersiz profil hatası oluşuyordu. Artık silme engelleniyor, Yinele aynı GPU'yu getiriyor. 390×844 büyütülmüş görünümde Montaj ve 2B akış ayrı hedefler. Çakışan çap etiketlerinde seçili yuvaya öncelik veriliyor; tüm yuvaların seçim alanı korunuyor. Ek kontroller [çevrimdışı Chrome testinde](../../portable/check.mjs). Yukarıdaki altı tarayıcı/DPR sonucu bu düzeltmelerden önceki pakete aittir.

Yerel GPU değiştirildiğinde eski kartın 5° fin açısı ayarı profilde kalabiliyor. Bu bağımlılığa rağmen katalogdan silme başarılı oluyordu. [Profil testi](../../studio8/pcCaseAirflow/studio/v4.test.js) önce eksik silme engelini gösterdi. Şimdi bağımlılık varken silme reddediliyor, taslak yeniden doğrulanıyor, bağımlılık yokken silme başarılı.

**Dağıtım:** İnceleme düzeltmeleriyle yerel Web adayı `PoyrazFlow.html` 10.788.653 bayt, SHA-256 `c51afa437e930569f7df727308dd21a545850695945a2f38660044ae0784a292`. `Start.html` SHA-256 `3dc6231e682e00e7984d17d6343d568e591558612542113cc3a88bb543782755`. `npm pack` ve `python portable/check_package.py` 28 girdiyi doğruladı. GitHub Markdown çıktıları yerel açık ve koyu arka planda, oluşturulan galeri ayrı alt dizinde incelendi. [Galeri](gallery.md), [taslak](release-notes.md), [değişiklikler](../../CHANGELOG.md). Uzak CI ve inceleme kararları güncel SHA ile PR gövdesinde tutulur. RC2 yayınları korunur.
