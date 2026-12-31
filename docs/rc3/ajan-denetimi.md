# RC3 · Çoklu ajan denetimi

**Taban:** `d41f3c8` · **Karar:** `PARTIAL` · [PR #7](https://github.com/niqhtdevil35/airflow-studio/pull/7)

## Ortam ve sahiplik

Codex CLI 0.177.4 üzerinde `codex --strict-config doctor --summary` yapılandırmayı yükledi; isteğe bağlı MCP ortam değişkenleri için uyarı verdi. `codex debug prompt-input` normal kullanıcı ortamında `spawn_agent` aracını gösterdi, `agent_type` alanı görünmedi. Geçici ve yalıtılmış `CODEX_HOME` ile projenin güvenilir olarak tanımlandığı kontrolde aynı aracın `agent_type` tanımında **12/12** rol bulundu. Kullanıcının kalıcı güven, sağlayıcı ve izin ayarları değiştirilmedi. [Rol biçimi](https://developers.openai.com/codex/subagents/) ve [kurulu sürüm şeması](https://github.com/openai/codex/blob/rust-v0.177.4/codex-rs/core/config.schema.json) esas alındı.

Çalışma OpenCode ana oturumu ve görev talimatları verilmiş gerçek alt ajanlarla yürütüldü. Codex’in yerel rollerini seçerek yeni bir ücretli model çağrısı başlatılmadı. Etkin sağlayıcının model sorgusunda `gpt-6.3-astra` bulundu. TOML dosyalarında model sabitlenmedi. Başlangıç üç paralel analizdi; hiçbir aşamada üç eşzamanlı alt ajan aşılmadı. Rol tanımlarının tümü [AGENTS.md](../../AGENTS.md) içinde listelenir.

| Aşama | Sahip | Kapsam / kanıt |
|---|---|---|
| 1 | Mechanical, Geometry, CFD | Salt okunur analizler; yuvalar, dönüştürmeler, CFD çağrı zinciri. |
| 2 | QA | `regression.test.js`, `tests/test_candidate.py`. İlk denemede 87/105 JS ve 21/22 Python geçti; 18 yeni JS testi ve bir Python yöntemindeki altı geçersiz konum beklenen hatayı gösterdi. |
| 2 | Research, Hardware | Salt okunur belge ve model karşılaştırmaları; aşağıdaki üretici sayfaları ayrıca kontrol edildi. |
| 3 | Mechanical | `mount.js`, `engine.js`, `compatibility.js`: ön sıra kapasitesi, taban çapları, arka ray ve yardımcı fan. |
| 3 | Geometry | `cad.js`, `mesh.js`, `picking.js`: pozitif dış yüz, aynalanmış üçgen, görünür kesit ve yuvarlatılmış köşe. |
| 3 | Lead Architect | `case-input.js`, `volume.js`, `lbm.js`, `case8.py`, `v4.test.js`: doğrulama, kutu yüzleri, disk ve ızgara. `portable/check*.mjs`, proje ayarları, belgeler, entegrasyon ve teslim. |
| 3 | Graphics, UI/UX | Sırasıyla `view.js` ve `main.js`: montaj kılavuzu, teğetsel sürükleme, canlı konum önizlemesi, sıfırlama ve klavye. |
| 4 | Performance, QA, Code Reviewer | `performance.json`, birleşik derleme, salt okunur bağımsız inceleme. Performans koşusu tam derlemeden ayrı yürütüldü. |
| 5 | Thermal Engineer | Salt okunur `c132d55` denetimi: Studio 8 sonuç özetleri, Studio 6 artık geçmişleri ve iki serinin [ayrı kabul değerleri](denetim-raporu.md). |
| 5 | Lead Architect | `case8.py` ve `tests/test_candidate.py` sınır düzeltmesi. Son commit, CodeRabbit kapsamı ve iki platformun Actions sonuçları [PR zaman çizelgesinde](https://github.com/niqhtdevil35/airflow-studio/pull/7). |

## Üretici karşılaştırması

Kasa satırları üreticilerin **Fan Support**, P28 satırı **Specifications** bölümüne dayanır. `studio6/pcCaseAirflow/studio/evidence.js` ve `studio8/pcCaseAirflow/studio/hardware.js` kayıtlarıyla karşılaştırıldı.

| Model | Kaynak ve proje karşılığı | Değerlendirme |
|---|---|---|
| [LANCOOL 207](https://lian-li.com/product/lancool-207/) | Ön 2×140 mm; üst 3×120 veya 2×140 mm | Standart görünümdeki hatalı 3×120 ön sıra düzeltildi. |
| [LANCOOL 207 Digital](https://lian-li.com/product/lancool-207-digital/) | Ön 2×140 mm, üst radyatör 360/280/240 mm | Digital varyantının aynı ön sıra kapasitesi ayrıca doğrulandı. |
| [LANCOOL 217 INF](https://lian-li.com/product/lancool-217-inf/) | Ön 2×170 mm, fabrikada takılı | Standart görünümde 2×170 mm; 3×120 kullanılmıyor. |
| [LANCOOL 217](https://lian-li.com/product/lancool-217/) | Ön 2×170, 3×140 veya 3×120 mm | Standart 3×120 seçeneği korundu. |
| [Antec Flux Pro](https://www.antec.com/product/case/flux-pro) | PSU örtüsü 3×120 mm, ayrı taban 2×120 veya 2×140 mm | `floor` çapları güncellendi. Beş fanın birlikte sığdığı varsayılmadı. |
| [O11D EVO RGB](https://lian-li.com/product/o11d-evo-rgb/) | Arka 1×120 mm | 140 mm arka fan çözücü girişinde reddediliyor. |
| [UNI FAN P28](https://lian-li.com/product/uni-fan-p28/) | 120×120×28 mm, 2600 RPM, 92 CFM, 4,79 mmH₂O | Katalog uç değerleri eşleşiyor. Tam P–Q eğrisi ölçülmedi. |

Kapasite bir vida koordinatı veya imalat toleransı sağlamaz. Katalogdan türetilen merkezler ve sadeleştirilmiş bileşen zarfları tahminidir. O11D arka fanın referans VRM zarfıyla 3,76 mm örtüşmesi başlangıçta da bulunuyor. İzin verilen ray boyunca bu değer artmadığında yeni çakışma sayılmıyor. Bu kural fiziksel boşluk garantisi vermez.

## Yöntem kaynakları ve uygulanabilirlik

- Onshape [Fastened Mate](https://cad.onshape.com/help/Content/Assembly/fastened_mate.htm), giriş: sabit bağlantının bağıl serbestlikleri kaldırması. Ray önizlemesinde hareket alanı ile sabitlenmiş konum ayrı değerlendirilir.
- Onshape [Mate Connector](https://cad.onshape.com/help/Content/PartStudio/mate_connector.htm), **Primary/Secondary axis entity**: yerel normal ve düzlem yönlerinin tanımlanması. Mini V2’de dünya eksenlerini ayrı ayrı yuvarlamak 1 mm teğet hareket için 0,0233 mm yapay normal sapması üretiyordu. Düzlemde yuvarlama 0,01 mm eşiğini değiştirmeden bu örneği düzeltti.
- Ansys Fluent [2025 R2 §8.4.20, Fan Boundary Conditions](https://ansyshelp.ansys.com/public/Views/Secured/corp/v252/en/flu_ug/flu_ug_bcs_sec_bound_cond.html#flu_ug_sec_bc_fan): ince fan yüzeyinde hızla ilişkili basınç artışı. RC3 Python deneyi sonlu kalınlıkta hacimsel kaynak kullanır. Kaynak, iki yöntemin sayısal eşdeğerliğini kanıtlamaz.

## Kabul sınırları

`ea6de99` üzerinde bağımsız yeniden inceleme **PASS**: üç bulgu kapandı. Son birleşik doğrulama: 110 JS, 24 Python testi, çevrimdışı Chrome ve altı tarayıcı/DPR birleşimi başarılı. [Kabul matrisi](kabul-matrisi.md) dış doğrulama sınırlarını içerir.

Bağımsız incelemede `d41f3c8..21bfd7a` farkı için üç bulgu çıktı. Lead Architect `case8.py` ve devraldığı `tests/test_candidate.py` üzerinde sahte referans ve mantıksal sayı girişlerini yeniden üretti (önce 5 alt test başarısız). Referans X artık `4 + kalınlık / 2` mm oturma düzlemine, Y ve Z ise CAD rayına göre denetleniyor. `main.js` içindeki `#metrics` görünümünde kamera durumu okunarak sürükleme testi güçlendirildi. Bu üç düzeltmenin dış incelemesi PR üzerinden izlenir.

- 22 dağıtım profilinin her biri `assess()` için `PASS`; `gridFor(s,16)` maskelerinin tüm değerleri sonlu. Şema 6 kutu ihracı 20/22. `apnx` ve `apnx160` profillerinde üst sıranın +Z normali artık `side` yüzüne gider. Aynı yüzde üst ve yan fanların izdüşümleri kesiştiği için kutu modeli durur; 3B ızgara kullanılabilir. Bu iki profil fiziksel montaj hatası olarak sınıflandırılmadı.
- O11D’de +20 mm özel arka disk deneyinde merkez X=36,5 mm, referans portu X=16,5 mm. 0 ve +30 mm sınırları dahil. Python testinde `case6.run` çağrısı taklit edildi; gerçek OpenFOAM çalıştırılmadı.
- Eski ızgara testlerinde 83,5 mm sınırını aşan çift fan ve çarpışan radyatör önce açıkça reddediliyor. Olumlu ızgara kontrolleri anakart alçaltılarak ve Phanteks XT PRO ile ayrıca çalıştırılıyor. Hız eğitiminin %20 noktasında uygulamanın ürettiği 400 RPM altı değerler korunuyor.
- Özel fan ağı seçiminde hâlâ zarf yaklaşımı kullanılıyor. Portable paket üretici STEP yüzeylerini içermez. Tarayıcı emülasyonu, fiziksel donanım ölçümü ve yeni CFD sonuçları ayrı kabul alanlarıdır.
