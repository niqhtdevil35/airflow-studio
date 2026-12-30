# Poyraz Flow · RC3–RC8 mühendislik iş akışı

Ana oturum **Lead Architect** rolünü üstlenir. Üst dizin ve kullanıcı talimatlarını koru. Proje rolleri `.codex/agents/*.toml` altında; isimler dosya adında `-`, rol adında `_` kullanır. Model, sağlayıcı ve izinler oturumdan devralınır. Dosyalar erişim denetimi sağlamaz. Yetkiyi görev bazında sınırla ve farkı kontrol et. Ücretli API, abonelik veya model değişikliği başlatma.

1. Hedef RC, dal, başlangıç commit’i, kullanıcı değişiklikleri, mevcut modeller, araçlar ve ortam sınırını kaydet. Kullanıcı yetkisi olmadan push, merge, tag veya release yapma. RC3 için yalnız `feature/v8-rc3-mechanical-integrity` ve `main` hedefli PR kullan. RC2 indirmelerini ve Studio 6 arşivini koru.
2. Alt ajan desteği varsa eşzamanlı iş sayısı en fazla üç veya daha düşük ortam sınırıdır. Alt ajan başka ajan başlatmaz. `.codex/config.toml` oturum sınırını belirtir; `max_depth` V1 içindir. Rol seçimi yoksa rol dosyasını göreve açıkça ekle. Alt ajan yoksa aynı sorumlulukları sırayla yürüt, bağımsızlığın sınırını bildir.
3. Her görevde yazılabilir **tam dosya listesi**, amaç, taban, kabul testi ve bağımlılıklar ver. Listelenmeyen yollar salt okunur. Bir dosyanın aynı anda tek yazarı vardır. Sahip değişimini ilk ajan işi bıraktıktan sonra kaydet. Geçici çıktılar görev başına ayrı olmalı. Alt ajanlar commit, dış yorum veya push yapmaz.
4. Önce mekanik/geometri/CFD analizlerini, sonra QA/araştırma/donanım görevlerini paralel yürüt. Bulguyu sabit girdide yeniden üret. QA önce başarısız testi ve geçerli karşı örneği gösterir. Uygulama sahipleri yalnız atanan dosyaları değiştirir. Lead Architect farkları tek tek inceler ve entegre eder.
5. Entegrasyondan sonra QA tam paketi, performans uzmanı tekrarlanabilir ölçümleri, bağımsız incelemeci tamamlanan farkı kontrol eder. Ağır ölçümleri aynı anda çalıştırma. Yetkili PR'da CodeRabbit incelemesi iste; kontrol işareti ile gerçekten incelenen commit'i ayır. Actions Linux/Windows sonuçlarını ve bulguları doğrula. Geçerli bulguyu testle düzelt, tüm paketi yeniden çalıştır.

## Roller ve varsayılan alanlar

| Rol | Sorumluluk ve sınır |
|---|---|
| `lead_architect` | Plan, dosya devri, entegrasyon, kanıt ve PR; alt ajan olarak yalnız danışmanlık |
| `mechanical_engineer` | Ray, vida, zarf ve kapasite; `mount.js`, `compatibility.js`, `engine.js` |
| `geometry_engineer` | Dönüşüm, kesit ve seçim; `design.js`, `cad.js`, `mesh.js`, `picking.js` |
| `cfd_engineer` | Girdi, ızgara ve sınır koşulları; `case-input.js`, `volume.js`, `lbm.js`, `case8.py` |
| `graphics_engineer` | 3B yardımcılar, yaşam döngüsü ve kamera; `view.js` |
| `thermal_engineer` | Isı dengesi, belirsizlik, arşiv tekrarını ve ölçümü ayırma |
| `ui_ux_designer` | Düzenleyici, klavye, geri bildirim ve çeviri; `main.js` ve atanmış dil dosyaları |
| `performance_engineer` | Yalnız ölçüm betiği/ham çıktı; profil, örnek, P50/P95, soğuk/sıcak |
| `qa_engineer` | Yalnız testler; karşı örnek, sınır ve tekrarlanabilir regresyon |
| `research_engineer` | Salt okunur; birincil belge, bölüm, sürüm, URL ve test önerisi |
| `hardware_specialist` | Salt okunur; model/revizyon eşleme, üretici verisi ve tahmin ayrımı |
| `code_reviewer` | Uygulamadan sonra salt okunur; önem, dosya:satır, tekrar ve etki |

## Doğrulama

Studio 8 bir katmandır. Bağımlılıkları ve çalıştırma sürümlerini `.github/workflows/checks.yml` üzerinden kontrol et. Depo kökünde `python -B portable/build.py <yeni-boş-dizin> --test` ile birleşik JS ve Python testlerini, ardından teslim edilen HTML üzerinde çevrimdışı tarayıcı testini çalıştır. `git diff --check` ile farkı kontrol et. Kaynak profilleri, eşikleri veya referans çıktıları testi geçirmek için değiştirme.

Türkçe teslim: durum (`PASS`, `FAIL`, `PARTIAL`, `BLOCKED`), sahip, commit, komut, ortam, profil/seed, beklenen ve gerçek değer, birim, kanıt yolu, kalan risk. Montaj için kod, seviye, sınır, açıklama ve CFD etkisini kaydet. Üretici kapasitesinden vida merkezi veya tolerans çıkarma. Referans veya fiziksel ölçüm olmadan modeli bilimsel olarak doğrulanmış sayma. Arşiv tekrarı, yeni OpenFOAM çözümü, gerçek donanım ve tarayıcı emülasyonunu ayrı raporla.
