# Hardware Lab · uygulama ve doğrulama kaydı

Taban: PR #8 `ae413a3`, `feature/hardware-lab-vertical-gpu`. Studio 6 ve RC2 yayınları salt okunur. OpenCode 2.7.0, proje öncesinde yedi yerleşik ajan, sıfır yerel eklenti; `.codex` içindeki 12 rol ayrıca korunuyor. En fazla üç eşzamanlı iş. Kişisel sistem envanteri, ücretli hizmet ve otomatik yayın yok.

| Sıra | Sahip / çıktı | Kabul deneyi |
|---|---|---|
| 1 | Lead · `.opencode`, `tools/lab.mjs` | Yedi beceri, sekiz rol, altı komut ve isteğe bağlı yerel araç. Geçersiz girdiyi reddet. |
| 2 | Kaynak / veri · `tools/evidence.py`, `methods.json` | Çevrimdışı arama, izin, koşul ve birim karşı örnekleri. |
| 3 | Katalog ve Lead · `flagship.json`, `hardware.js`, `main.js` | O11D pilotu, boş ve saklı taslak, Chrome çekimi. Sonra sekiz örnek ve ayrı referanslar. |
| 4 | Mekanik / Lead · `gpu-mount.js`, `view.js` | Aynı pozdan fan yüzleri, cam aralığı, riser, çakışma, kayıpsız JSON; desteklenmeyen çözümü engelle. |
| 5 | QA / Lead · `portable`, `docs/hardware` | Çevrimdışı test, eski kayıt, dar ekran, katalog ve çıktı denetimi, CI ve PR. |

Önceki uygulamada `lab.js` yalnız `vertical` anahtarını değiştiriyordu. `design.js` kart merkezini W − 45 mm alıyor, `engine.js` kapalı camda ön montaj hariç 1,1 çarpanı uyguluyordu. Bu sabitler üretici ölçüsü değildir. Eski oturumlar açıkça seçilmiş olabileceği için kendiliğinden dönüştürülmez.

## 31 Aralık 2026 · yerel doğrulama

İlk pilot O11D EVO RGB + RTX 5090 FE + 9800X3D. Üretici kaydı → profil → Portable → Chrome ürün çekimi tamamlandıktan sonra yedi sistem daha eklendi. Görsellerdeki metal, fan, braket ve kablolar Studio'nun parametrik çizimidir. [Görseller ve montaj matrisi](README.md) · [Seçim ölçütleri](catalog.md) · [Erişim günlüğü](sources.md)

| Sorumluluk | Yapılan iş / karşı örnek |
|---|---|
| Kaynak derleme ve bağımsız veri denetimi | `source-curator` görevini genel ajan yürüttü; `lab-data-reviewer` engelli kaydı, aynı kanonik adresi ve metne sızan ölçümü sınadı. Düzeltme `e63a519`. |
| Katalog | Genel ajan `hardware-curator` görevinde sekiz parça listesini teslim etti. APNX düzeninde üst ön fan kaldırıldı, toplam 10 fan. |
| Mekanik ve akış | İlk geometriyi genel ajan geliştirdi. `airflow-validator` hızlı hesap engelini, ofsetleri, hortumu ve kablo rotasını kontrol etti. `mount-engineer` CM V3'te 18 mm içeri kaymış tel demetinin RAM temasını buldu. Düzeltmeler `c76034a`, `7314040`. |
| Gizlilik ve görsel | `privacy-reviewer` arşiv alanları ve taslak koruması, `product-artist` kadraj ve kablo bitişi. Yeniden çekimde arka yüz ve cam kesiti ayrı gösterildi. |
| Dağıtım | `release-qa` eksik belge bağlantılarını ve Windows'ta önceki komutun hatasını gizleyebilen CI adımlarını buldu. Dosyalar dizine alındı, adımlar ayrıldı. |

OpenCode 2.7.0: `debug agents`, `plugin list` ve `poyraz_lab` üzerinden `research-hardware` / `filtre` denendi. `.opencode` altında sekiz rol, yedi beceri ve altı komut bulunur. Altı CLI işlemi de çalıştırıldı; `capture-showcase` mevcut `dist` dizininden ayrı bir kopyada denendi. `--refresh` çevrimdışı önizlemedir; üretici revizyonları elle karşılaştırılır. Ücretli servis, global yapılandırma, hesap izni veya takvim değişikliği yapılmadı.

| Windows · komut | Gözlenen sonuç |
|---|---|
| `python -B -X utf8 portable/build.py <boş> --windows --test` | 165 JS, 25 Python; 11.959.032 bayt HTML (sınır 12.000.000), EXE gömülü HTML eşleşti. Başlangıç HTML'i 10.788.653 bayttı. |
| `node portable/check.mjs <paket>` | Chrome 159, ağ kapalı. 16 sistem × 19 RPM, 11 alternatif, Türkçe/İngilizce, azaltılmış hareket, klavye, JSON. |
| `node portable/check-lab.mjs <paket>` | Temiz, bozuk ve eski taslak; eski kimlik; kayıtlı taslakla URL; engelli JSON reddi; yeniden açma; 10° fan merkezleri <0,001 mm fark; 1366 × 768 ve 390 × 844. |
| `node portable/check-pages.mjs <paket>` | Yerel Pages düzeninde yeni kayıtta 0 worker. Yapay eski worker eski yanıtı gösterebildi. İzole tarayıcıdaki test kaydı kaldırılıp yeni sayfa açıldığında 16 sistem geri geldi. Canlı RC2 değiştirilmedi. |
| `python -B portable/check_package.py <paket> <arşiv>` | 36 dosya birebir eşleşti. 30 profil hızlı hesapta açılır. Standart kutu CFD: 27 açık, iki APNX referansı izdüşümden, `vertical` braket nedeniyle kapalı. |
| `python -B -m unittest tools.test_evidence` · `node --test tools/lab.test.mjs tools/lab-capture.test.mjs` | 22 kaynak ve 38 CLI/gizlilik testi. 12 bağlantı, 5 özgün ürün notu, 0 yayıncı ölçümü. |
| `python -B studio6/pcCaseAirflow/release_check.py` · Studio 6 JS ve Python | 581 özgün kayıt, 55 JS, 18 Python. Eski profil ve katalog kimlikleri korunuyor. |
| `python -B examples/replay_all.py` · `python -B tools/rc8-foam.py verify docs/rc8` | 32/32 arşiv tekrarı. Yeni OpenFOAM çalıştırılmadı. Önceki 38–48 ağ farkı 1,58 °C, kabul < 1 °C: **FAIL**. |

Önceki performans raporundaki cihaz etiketi ve açıkça seçilmiş eski katalog kaydı ayrı görünürlük nedenleriydi. Temiz açılışta ve bilinmeyen URL parametresinde profil kimliği `showcase_5090_fe`. Yerel düzenlemeler ve eski donanım araması korunur. Geçmiş commitler, Studio 6 dağıtımı ve yayımlanmış RC2 indirmeleri değişmedi. Yeni ölçüm raporlarına kişisel renderer kimliği taşınmaz.

## Son kontroller · [PR #9](https://github.com/niqhtdevil35/airflow-studio/pull/9)

Lead Architect · Windows, Python 3.12.10, Node 26.13.1. `3355cd9` vitrin ve atölye, `f5611b8` tarayıcı kontrolleri, `0d2d9c0` ürün çekimleri. Mekanik ve dağıtım sorumluları RAM temasını ve iki paketleme bulgusunu yeniden kontrol etti. Ek olarak `5ce76d9` kasa sınırını güç ve riser borularının tüm örneklenmiş yüzeyinde ölçer. Sentetik kontrol: 49 mm'deki iki nokta arasında eğri 50 mm paneli aşıyor; 60 mm'de ve açık camda engel yok. 19 konumluk sonuç değişmedi. `017813d` ile “Filtre takınca neden debi değişti?” CLI ve paketlenmiş editörde aynı HWCooling notunu buluyor.

`node portable/check-mounts.mjs <paket> <sonuç.json>`: Chromium 161, Firefox 162 ve WebKit 27.2; DPR 1 Türkçe, DPR 2 İngilizce. İlk altı koşu `0d2d9c0` üzerinde geçti. O11D 320/375/1024 px ve APNX 390/1366/1920/2560/3840 px genişlik, kamera sürükleme, fan rayı ve A/B kontrolü. GPU atölyesi 1440 × 900'de 20,32 mm engeli, 10° önizleme ve geri alma. Chrome ile GitHub'daki dalın README kapağı açık ve koyu temada 838 px alana taşmadan yerleşti. Canlı Pages 8 örnek ve 0 kayıtlı service worker gösterdi.

`node portable/bench-lab.mjs <paket> <sonuç.json>` · `0d2d9c0`, Chrome 159, SwiftShader, 1920 × 1080, DPR 1, çevrimdışı, azaltılmış hareket. Sabit kamera, `flagship` yatay / deneysel 24 mm ve 10°; poz başına üç tur, tur başına ilk 5 kare hariç 30 örnek. P50 / P95, ms:

| Yerleşim | Çizim çağrısı | Kare aralığı | Üçgen |
|---|---:|---:|---:|
| Yatay | 1,2 / 2,3 | 966,8 / 1041,7 | 176.666 |
| Eğimli, braket ve kablolar | 1,2 / 2,0 | 1016,8 / 1083,4 | 191.750 |

Yazılım tabanlı çizimde kare aralığı yaklaşık bir saniye. Çizim çağrısı süresi tamamlanmış kareyi ölçmez. 15.084 ek üçgen ve medyanda 50 ms fark, bütün montajı birlikte değiştiren bu koşuya özgüdür. Fiziksel GPU performansı veya tek başına riser maliyeti çıkarılamaz. Sonraki iki değişiklik temas hesabını ve aramayı etkiledi; sahne ve malzemeler aynı kaldı.

## PR incelemesi sonrası

`43ff837` paketinde altı tarayıcı/dil koşusu geçti. Ayrı SwiftShader tekrarında yatay ve eğimli kare aralıkları sırasıyla 891,8 / 958,4 ve 908,4 / 966,7 ms (P50 / P95). Temiz klonda sekiz rol bulundu; iki kurulumda da ilk `plugin list` boş döndü, ikinci çağrı yerel eklentiyi gösterdi. [CodeRabbit incelemesi](https://github.com/niqhtdevil35/airflow-studio/pull/9#pullrequestreview-6567736634) bu commit için on küçük bulgu bildirdi.

- `fcc7074`: profil ve konu seçimi üç komuta aktarılır. İptal testi geçici çekim betiğiyle aynı süreçteki yazıcının durduğunu kontrol eder.
- `70c5140`: anonim performans kaydı montaj tanısını ve ölçüleri korur. 35,0 ± 0,4 ve 35,8 ± 0,4 °C aralıkları Kelvin dönüşümünden sonra da kesişir.
- `7062b10`: dijital ikiz altı telin dış yüzeyini kullanır. Eski çap 4 veya 26 mm seçilse de VG4v4 açıklığı 64,72 mm. 9,5° / 0,25 / 24,125 mm yeniden açıldığında korunur. Yeni işlemciyle kayıplı eski dışa aktarım engellenir.
- `89229ad`: NZXT orta fanı açılınca parça listesi de güncellenir. [Önceki Windows koşusunda](https://github.com/niqhtdevil35/airflow-studio/actions/runs/52859288650) temiz oturumun A/B adımı 15 saniyede zaman aşımına uğradı. Editörün 45 saniyelik ortak bekleme süresiyle yerel Chrome'da iki açılış da geçti. Beklenen fark −8,2 CFM olarak korundu.

`045ec24` · Tarayıcı matrisi 6/6 geçti. İzole klonda `node tools/lab.mjs capture-showcase` ile üretilen 21 PNG, belge ve galeri çekimlerinin özgün PNG dosyalarıyla birebir eşleşti. Aynı SwiftShader protokolünde çizim P50/P95 yatay 1,0/1,7 ve eğimli 1,0/1,8 ms; kare aralığı 891,7/933,5 ve 916,7/975,1 ms. Üçgen sayıları değişmedi.

`release-qa` ek karşı örneği: 1,4 ± 0,4 ve 2,2 ± 0,4 Pa aralıkları 1,8 Pa'da kesişir. İlk düzeltmede ikili yuvarlama nedeniyle `conflict` çıktı. Karşılaştırma artık okunan sayıların ondalık gösterimlerini kesre çevirerek iki sınırı SI biriminde hesaplar. İki sırada da `consistent`; 2,21 ± 0,4 Pa için `conflict`. Farklı basınç birimleriyle de sınandı. Değişiklikten sonra iki HTML dosyası `045ec24` ile bayt bayt aynı kaldı. Windows EXE dosyalarının derleme zamanları farklı; ikisinin gömülü HTML'i doğrulandı.

`3b97bb8` · [Windows ve Ubuntu](https://github.com/niqhtdevil35/airflow-studio/actions/runs/52865922372) geçti. [İkinci incelemede](https://github.com/niqhtdevil35/airflow-studio/pull/9#pullrequestreview-6568198913) bildirilen Core Ultra 9 285K + AM5 uyuşmazlığı tekrarlandı. Katalog soketi öncelikli hale getirildi. İşlemciler yer değiştirince iki yönde de `SOCKET_MISMATCH` görülüyor; özgün Flagship ve Intel sistemlerinde bu bulgu yok.

Windows WebKit 27.2'de yoldan verilen bir `apnx160.json` dosyasını okurken aralıklı `File.text()` / `NotFoundError` gözlendi. JSON aynı baytlarla başka bir dizinde açıldı. Son matris 6/6 geçti: Windows WebKit'e paket dosyası okunup aynı yükleme alanından bayt olarak verildi. Chromium ve Firefox dosya yolunu kullandı. Windows WebKit'te yerel dosya yolunun her seferinde okunabildiği doğrulanmadı.
