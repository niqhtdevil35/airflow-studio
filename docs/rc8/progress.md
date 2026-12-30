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
