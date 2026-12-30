# RC3 kabul matrisi

| Kabul maddesi | Durum | Kanıt | Açıklama |
|---|---|---|---|
| Yapılandırılmış mekanik rapor | PASS | `assess()`; `regression.test.js` | Kod, seviye, gerçek/izin verilen değer, birim, açıklama ve CFD kapısı var. |
| Kesin mekanik hata CFD’yi durdurur | PASS | O11D altı yuva testi; `volume.simulate()` | `CFD_MECHANICAL_BLOCKED` üretiliyor. |
| Pozitif ve negatif panel normali kaymaları | PASS | O11D `+20` / `-20` mm denetimi | İşaret bağımsız olarak normal sapması ve CAD rayı CFD’yi engelliyor. |
| CAD rayı kenar mesafesi ve 1 mm tolerans | PASS | O11D arka yuvası `+21` / `+22` mm | Ray içi ölçüm toleransı ayırıyor; mekanik çakışma ayrıca raporlanıyor. |
| Sonlu olmayan montaj koordinatı | PASS | `MOUNT_INVALID_OFFSET`; `volume.simulate()` | Geçersiz vektör grid kurulumundan ve cache erişiminden önce reddediliyor. |
| Belirsiz ray bilgisi CFD’yi durdurur | PASS | MINI karma hata ve V100 saf `UNKNOWN` testi | `FAIL` bulgusu varsa öncelik korunuyor; yalnız belirsizlik `UNKNOWN`. |
| Geçerli profiller korunur | PASS | 110 JS testi; 22 profil | 22/22 mekanik kabul ve sonlu 3B ızgara. 20 kutu ihracı; iki APNX profilinde üst ve yan fan izdüşümleri çakışıyor. |
| Kutu yüzleri, CAD ve seçim | PASS | [Ajan denetimi](ajan-denetimi.md) | Taban ve üst sıra, görünür kesit, dış sınır, aynalanmış GLB ve yuvarlatılmış köşe testleri. |
| Kablo teması ve radyatör yerleşimi | PASS | O11D ve APNX V2 regresyonları | Kablo teması 3B akışı durdurdu; güzergâh düzelince akış çalıştı. Alt filtre ve hortum açığı engelleyici olarak raporlandı. |
| O11D özel disk deneyi korunur | PASS | Schema 8 testi | Özel braket, deneysel alanlar ve sabit referans kutusu ayrımı korunuyor. |
| Radyatör hizası doğrulaması | PASS | `RADIATOR_ALIGNMENT` regresyonu | Hassas kayma gerçek vektörlerden hesaplanıyor. |
| Mekanik olmayan bulguların CFD politikası | PASS | `PUMP_SPEED` regresyonu | `PUMP_SPEED` raporlanıyor ancak mekanik montaj kapısını tetiklemiyor; `blocksCfd` sözleşmesi açık. |
| En az 1000 deterministik senaryo | PASS | Seed `771992` | 1000 senaryo, 100 geçersiz RPM girdisi ve geometri/SI kontrolleri. |
| 3B tarayıcı etkileşimi | PASS | `browser-dpr.json` | 3 motor × 2 DPR; sürükleme, responsive görünüm ve sayfa hatası kontrolü. |
| Portable çevrimdışı akış | PASS | `portable/check.mjs` | 22 profil, 8 yapı, JSON, A/B, taslak, klavye ve hareket kontrolleri. |
| Yerel performans ölçümü | PARTIAL | `performance.json` | JS/CPU işlem süreleri ve aynı girdiyle önbellek isabeti doğrulandı; fiziksel veya GPU benchmarkı yapılmadı. |
| Python doğrulaması | PASS | portable build çıktısı | 24 test; referans portu ve disk sınırları dahil. |
| Yeni OpenFOAM koşusu | BLOCKED | Araç yokluğu kaydı | `simpleFoam` ve `checkMesh` ortamda yok. |
| Arşiv CFD sonuçlarının yorumu | PARTIAL | `docs/results.md` | 11/16 sayısal kabul; mesh bağımsızlığı çözülmemiş. |
| CodeRabbit yapılandırması | PASS | Şema doğrulaması | Türkçe ve RC3 yolları kapsanıyor. |
| CodeRabbit RC3 çalıştırması | PASS | [PR #7 takibi](https://github.com/niqhtdevil35/airflow-studio/pull/7#pullrequestreview-6564822091) (`c132d55`) | İlk turdaki üç bulgu ve yeni ±0,01 mm sınır bulgusu düzeltildi. Sonraki commitlerin inceleme kapsamı PR üzerinde izlenir. |
| Fiziksel montaj ve gerçek DPI | BLOCKED | Ortam sınırı | Fiziksel donanım ve gerçek DPI ölçümü yapılmadı. |
| RC3 genel hazır olma kararı | PARTIAL | Bu matris | Yazılım kapıları geçti; dış araç, fiziksel ve yeni CFD kanıtları açık. |
