# Kaynaklar ve yöntemler · Sources and methods

**31 Aralık 2026, UTC+03:00 · `ae413a3` tabanlı pilot · PARTIAL**

[Yerel dizin](evidence.json) dört yayın için üçer konu içeriyor. Altı makale sayfası doğrudan okundu. Altı kayıt yalnızca herkese açık arama sonuçlarındaki bağlantılara ve künyelere dayanıyor. [Üründeki beş kısa not](../../studio8/pcCaseAirflow/studio/methods.json) Poyraz Flow'un kendi deney önerileridir. Kalan yedi öneri inceleme bekliyor. Yayınlardan **sıfır ölçüm** alındı. Sayısal model, referanslar ve eşikler değişmedi. Bağlantılar ortaklık, onay veya sertifika anlamına gelmez.

**English:** Six pages checked directly and six discovery links, grouped by publication below. Only five original bilingual suggestions and public links ship. The other seven notes await review. No third-party measurements, charts or fitted coefficients are included. Source links imply no endorsement. Search and simulation work offline; opening a publisher link requires a connection.

## Çevrimdışı arama · Offline search

Depo kökünden Python 3.12 ile çalıştırın. Sorgusuz çağrı tüm kayıtların önizlemesini verir. SQLite FTS5 dizini bellekte oluşur; disk önbelleği, tarayıcı veya ağ gerekmez. Çıktıda durum, bağlantı, kendi önerimiz, kapsam ve test birlikte görünür.

```sh
python -B tools/evidence.py "dikey GPU cam mesafesi"
python -B tools/evidence.py "radyatör basınç kaybı"
python -B tools/evidence.py "flow-through GPU"
python -B tools/evidence.py "filtre ve fan sesi"
python -B tools/evidence.py "Filtre takınca neden debi değişti?"
node tools/lab.mjs research-hardware "filter fan noise"
node tools/lab.mjs research-hardware "Filtre takınca neden debi değişti?"
```

Editörde **Kaynaklar ve yöntemler** alanı da bu soruyu tanır. Ürüne aktarılan beş notun iki dildeki anahtar sözcükleri aynı denetimden geçer; ölçüm ve sayısal veri bu alana yazılmaz.

Örnek: `hwc-filter` sonucunda filtrenin sisteme eklediği direnç için bir A/B deneyi bulunur. Aynı fan ve devirde yalnız filtreyi değiştirin. Basınç kaybı artarsa fan eğrisiyle sistem eğrisinin kesişimi daha düşük debiye kayabilir. Ses değişimini ayrıca ölçün. Bu öneri, HWCooling’in dizininde görünen sabit besleme gerilimi deneyinden farklı bir kontrol kullanır.

## Erişim ve izin günlüğü · Access and reuse

Önce dört `robots.txt` kaynağı, ardından yayınların koşulları incelendi. Doğrudan istekler tek tek, önceki yanıt tamamlandıktan en az 5 saniye sonra, `PoyrazFlowResearch/1.0` kimliğiyle gönderildi. Zaman aralığı 01:02:52–01:04:52. HTTPS, sabit alan adı ve seçilmiş yollar, 10 s soket zaman aşımı, 512 KiB gövde sınırı, politika için `text/plain`, sayfa için `text/html`; yönlendirme takibi, çerez, oturum açma veya yeniden deneme yok. `robots.txt` sütunu dışındaki istekler **koşul sayfası + makale** olarak sayıldı. Harici arama dizininde keşif ayrı tutuldu.

| Yayın | robots.txt ve keşif | Kullanım ve yeniden dağıtım kararı | Doğrudan istek | Dizin / ürün / ölçüm |
|---|---|---|---:|---:|
| Hardware Busters | [200](https://hwbusters.com/robots.txt), 1 site haritası; arama ve AI girdisi açık, eğitim kapalı; `/review3d/` hariç. | [Gizlilik sayfası](https://hwbusters.com/privacy-policy/) 200, haklar saklı. Seçilen sayfalar okundu; veri dağıtımına izin doğrulanamadı. | 1 + 3 | 3 / 1 / 0 |
| HWCooling | [404](https://www.hwcooling.net/robots.txt), HTML. Bu adreste doğrudan istekler durdu. | Arama dizinindeki [hak bildirimi](https://www.hwcooling.net/en/donate/) ve [iletişim](https://www.hwcooling.net/en/contact/) üzerinden açık kullanım veya çoğaltma izni bulunamadı. Yalnız keşif. | 0 + 0 | 3 / 2 / 0 |
| Igor’sLAB | [200](https://www.igorslab.de/robots.txt), 25 site haritası; kamuya açık AI girdisi ve [İngilizce akış](https://www.igorslab.de/en/ki-feed.json) ilan edilmiş. | [About us §§3–4](https://www.igorslab.de/en/about-us/) 200. Kanuni istisnalar dışındaki çoğaltma, işleme ve veri tabanında saklama için yazılı izin gerekiyor. Sayfalar geçici olarak okundu. İçerik, çeviri ve akış kopyalanmadı. | 1 + 3 | 3 / 1 / 0 |
| GamersNexus | [200](https://gamersnexus.net/robots.txt), ilan edilen site haritası yok; site içi arama ve yönetim yolları yasaklı. | [Privacy Policy & Terms of Use](https://gamersnexus.net/privacy-policy-terms-use) 200, haklar saklı. Makaleleri otomatik toplama veya yeniden dağıtma izni doğrulanamadı. Yalnız keşif. | 1 + 0 | 3 / 1 / 0 |

Toplam 13 doğrudan istek: 4 robots, 3 koşul sayfası, 6 makale. Tüm doğrudan makaleler HTTP 200 döndü. `ETag` gelmedi; `Last-Modified` ve kanonik adresler dizinde. PFPS sayfa 4, makalenin ana adresini kanonik gösteriyor; derin bağlantı korunuyor. `discovery` kayıtlarında doğrudan erişim tarihi, doğrulanmamış kanonik adres ve HTTP üstbilgileri `null`. HWCooling’in iki bölümü tek kaynaktır (`origin: hwc-100`). Hiçbir API, RSS, akış, site haritası veya robots izni toplu kullanım lisansı olarak yorumlanmadı. Diğer alan adına geçerek erişim denenmedi.

## Teknik kararlar · Engineering decisions

Her bağlantının yanındaki cümle proje kuralını veya sınanacak hipotezi anlatır. `page` doğrudan okumayı, `discovery` yalnız keşfi belirtir. `guidance-tested` yerel kuralın yazılım kontrolünü ifade eder; fiziksel donanım veya makale sonuçları tekrar üretilmedi.

| Kaynak | Karar ve sınır | Yerel denetim |
|---|---|---|
| [Hardware Busters · PFPS §4](https://hwbusters.com/cooling/the-phi-fan-performance-standard-pfps-by-cybenetics/4/) · page | Sabit devirde tek kararlı çalışma noktası aranır; iki uç değerden ölçülmüş bir eğri çıkarılamaz. | [network.js](../../studio8/pcCaseAirflow/studio/network.js) / [fan-plot.test.js](../../studio8/pcCaseAirflow/studio/fan-plot.test.js): monotonluk ve devir sınırı |
| [Fan bench](https://hwbusters.com/cooling/how-we-test-fans-airflow-bench-noise-chamber/) · page | Eşit ses düzeyinde ulaşılan devri kaydet; mikrofon mesafesi veya taban farklıysa sonuçları ayır. | `Comparison.test_one_change_blocks_comparison` |
| [PSU load ranges](https://hwbusters.com/psus/same-average-different-psu-cybenetics-new-load-range-results-explained/) · page | Aynı yük ve giriş sıcaklığını eşleştir; fanın durduğunu yalnız ses tabanından çıkarma. | `load`, `ambientC`, `rpm` |
| [HWCooling · §20](https://www.hwcooling.net/en/the-end-or-just-the-beginning-100-fans-in-hwcooling-tests/20/) · discovery | Engelsiz statik basınç, ızgaralı debi ve montaja bağlı titreşim ayrı ölçümlerdir. | `Comparison.test_units` ve `grille` |
| [Nylon / plastic](https://www.hwcooling.net/en/test-nylon-vs-plastic-dust-filter-which-restricts-fans-less/) · discovery | Filtre türünü değiştirirken fan devri ve gerilim kontrolü arasındaki farkı kaydet. | [validation.test.js](../../studio8/pcCaseAirflow/studio/validation.test.js): `duct(false)` / `duct(true)` |
| [Radiator §18](https://www.hwcooling.net/en/the-end-or-just-the-beginning-100-fans-in-hwcooling-tests/18/) · discovery | Basınç kaybı için aynı debiyi kullan; tek debi gözleminden direnç eğrisi türetme. | `fan-plot.test.js`: tek radyatör kaybı |
| [Igor’sLAB · RTX 5090 FE §15](https://www.igorslab.de/en/nvidia-geforce-rtx-5090-founders-edition-review-the-600-watt-powerhouse-in-gaming-and-lab-tests/15/) · page | Yatay düzende alttan alınan hava kanatçıklardan kartın karşı yüzüne geçer; kartı döndürürken emiş ve çıkış yönlerini birlikte taşı. | [design.js](../../studio8/pcCaseAirflow/studio/design.js): yön kontrolü; sabit egzoz oranı atanmaz |
| [PCAT](https://www.igorslab.de/en/nvidia-pcat-in-test-convenient-power-acquisition-measurement-and-data-acquisition-from-frame-time-to-system-data/) · page | Kartın toplam giriş gücü için PCIe yuvası ve ek besleme hatlarını aynı aralıkta değerlendir. | `position`, `sensor`, `load` |
| [IR §2](https://www.igorslab.de/en/nvidia-geforce-rtx-5080-and-possible-hotspot-problems-on-the-board-causes-and-workaround/2/) · page | Termografide görünen yüzeyi tanımla; çekirdek, hotspot, VRM ve bellek kanallarını ayrı tut. | [measurements.js](../../studio8/pcCaseAirflow/studio/measurements.js) / `Comparison` |
| [GamersNexus · H500M](https://gamersnexus.net/guides/3324-fact-check-cablemod-vertical-gpu-thermals-vs-stock-h500m) · discovery | Aynı kart ve yükle yatay, cama yakın ve içeri alınmış konumları karşılaştır; tarihsel farkı yeni karta taşıma. | `mount`, `panel`, `sensor`, `load`; braket hareketi taban açıklığını da etkileyebilir |
| [Case tests 2024](https://gamersnexus.net/cases/best-pc-cases-2024-80-800-airflow-cable-management-thermal-leaders) · discovery | Her koşuda aynı sensörden o koşunun ortamını çıkar; emiş havası ile oda sıcaklığını ayır. | [validation.js](../../studio8/pcCaseAirflow/studio/validation.js) / `validation.test.js`: A1/B/A2 |
| [Standardized fans](https://gamersnexus.net/guides/3477-case-fan-standardization-tests-noise-normalized-thermals) · discovery | Stok fan, standart fan ve ses eşitleme deneylerini, paneli ve filtreyi ayrı etiketle. | `fanSet`, `targetDBA`, `panel`, `filter` |

**Üretici belgeleri / Manufacturer references:** [NVIDIA RTX 5090 FE](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/) kart zarfı ve güç özellikleri için, [ASUS ROG Astral RTX 5090 OC](https://rog.asus.com/us/graphics-cards/graphics-cards/rog-astral/rog-astral-rtx5090-o32g-gaming/spec/) farklı soğutucu ölçüleri için, [Lian Li SUP01](https://lian-li.com/product/sup-01/) ön montaj ayrımı için [ürün kayıtlarına](../../studio8/pcCaseAirflow/studio/showcase-parts.js) ve [kasa kataloğuna](../../studio8/pcCaseAirflow/studio/hardware.js) dayanak oluşturur. Pilot bu üretici belgelerini yeniden denetlemedi. Yalnız belgelenmiş ölçü ve açık toleransları kullanın; kapasite bilgisinden vida merkezi veya imalat toleransı çıkarmayın.

## Veri kullanımı ve karşılaştırma · Data use

- [JSON Schema 2020-12](evidence.schema.json) alanları ve izin verilen türleri, [evidence.py](../../tools/evidence.py) uygulama kurallarını tanımlar. `null` bilinmeyen değerdir. `0` yalnız gerçek sıfır için kullanılır. `kind`: `manufacturer` üretici özelliği, `independent` bağımsız deney, `derivation` özgün türetim, `model` model tahmini, `hypothesis` hipotez. Mevcut kayıtlar sonuca ilişkin iddia içermeyen yöntem notlarıdır.
- `origin` aynı koşunun çeviri ve kopyalarında değişmez. `purpose` yöntem, kalibrasyon veya bağımsız doğrulamadan yalnız biridir. Aynı kaynağın kalibrasyon ve doğrulamada tekrar kullanımı reddedilir. Lisans dayanağını bu günlüğe eklemeden `permitted` seçmeyin. `link-only` yalnız atıf ve özgün öneri içindir.
- Karşılaştırmada iki kaydın da `access: page` ve dolu bir erişim tarihi olmalıdır. Kaynak veya kanonik adresler çakışırsa `origin` farklı olsa bile sonuç `duplicate` olur. Doğrudan erişim ve izin olmadan deney koşulları, ortam sıcaklığı, birimler, belirsizlik ve grafik okuması da boş kalmalıdır; `value: null` bu denetimi kaldırmaz. Ürün notlarının başlığı ve iki dildeki metni rakam içeremez. Sayısal model adlarını `sku` alanında tutun.
- `compare(a, b)` yalnız izinli ve ikinci kontrolden geçmiş bağımsız kayıtları değerlendirir. SKU/revizyon, yöntem, laboratuvar, düzenek, RPM, PWM, ses hedefi, mesafe, taban, filtre, ızgara, radyatör, panel, montaj, kasa, fan seti, soğutma, yük, ortam, sensör, konum ve değişken için eksik veya farklı anahtar ilk ret nedenidir. Aynı laboratuvarda dahi eksik koşul iki kaydı eşdeğer yapmaz. Kontrollü A/B deneyinde değişkeni adlandırın ve iki koşuyu ayrı raporlayın.
- `value` ve simetrik mutlak `uncertainty` ham birimdedir. `to_si` örnekleri: 1 L/s = 0,001 m³/s; 1 mmH₂O = 9,80665 Pa; 0 °C = 273,15 K; 1 Δ°C = 1 K fark. Belirsizliğe sıcaklık ofseti eklenmez. Ayrık aralıklar `conflict`, kesişenler `consistent` olarak raporlanır. İki kayıt da saklanır; ortalama alınmaz. Aralık kesişimi tek başına doğrulama sağlamaz.
- İzinli grafik okumasında `extraction` için iki eksen, birimler, yöntem ve okuma hatası zorunludur. Hata, ham belirsizlik sınırına dahil edilmelidir. Bağımsız kontrol referansı `secondCheck` olmadan kayıt incelemede kalır. Bu araç hiçbir değeri çözücüye yüklemez.

## Aylık manuel yenileme · Manual monthly review

1. `python -B tools/evidence.py --refresh` ile çevrimdışı listeyi açın. Konu ile daraltılabilir. Yalnız bu iş için yetkiliyseniz `python -B tools/evidence.py --check-robots` ile dört sabit alanda birer `robots.txt` isteği yapın. Bu ayrı komut makale istemez. `manual` insan incelemesi gerektirir; `stop` halinde devam etmeyin. Zamanlanmış işlem yoktur.
2. Şartları, erişimi ve dağıtımı ayrı denetleyin. İzin yoksa yalnız izinli keşif, bağlantı ve kendi notunuzla kalın. Daha katı yönerge önceliklidir. İlk pilot sınırı alan başına 12 sayfa, aynı anda tek istek ve arada en az 5 saniyedir. Aynı sayfayı tekrar indirmeyin. 403, giriş, CAPTCHA, ücret duvarı veya yönlendirmede durun. 429 ya da `Retry-After` varsa süreyi bekleyin; 300 saniyeyi aşarsa komut kalan istekleri erteler, bekleme dolmadan yeniden çalıştırmayın.
3. Yetkili kişi değişen veya yeni tam kayıtları depo dışındaki `candidate.json` dizisine girsin. Önceki `ETag` / `Last-Modified` ile koşullu erişimi ve kanonik adresi tercih edin. Bilinmeyen başlıkları boş bırakın. Örneğin POSIX kabuğunda `python -B tools/evidence.py --stage < candidate.json > pending.json`; PowerShell 7'de `Get-Content -Raw -Encoding utf8 candidate.json | python -B -X utf8 tools/evidence.py --stage > pending.json`. Dosyaları depo dışında tutun. `changed` alan farkı, `http` değişen üstbilgi veya kanonik adres bilgisidir; `unverified` için elle kontrol gerekir. `--stage` değişiklikleri `pending` ve `product:false` olarak döndürür, mevcut dosyalara yazmaz.
4. Kaynak ve veri inceleyicileri farkı, lisans dayanağını ve ilgili testi kontrol etsin. Yalnız kabul edilen kaydı elle `evidence.json` içine alın. Özgün, sınanmış, sayısal veri içermeyen yöntem notuna `guidance-tested` ve `product:true` verin. `python -B tools/evidence.py --methods` çıktısını ürün JSON'u ile karşılaştırın. Bekleyen değişiklikler, HTML, çerezler, grafikler, fotoğraflar, kopya tablolar ve yayıncı veri setleri pakete girmez.
5. `python -B -m unittest tools.test_evidence -v` ile [yerel karşı örnekleri](../../tools/test_evidence.py) ve pakete girecek notların eşleşmesini çalıştırın. Ağ isteği yapılmaz. Birleşik Studio testleri ve çevrimdışı paket kontrolü geçince kaynak, tarih, ret nedenleri ve sürümü birlikte kaydedin. Otomatik yayımlama yoktur.

## 1 Ocak 2027 · Pilot dışı keşif / 1 January 2027 · Separate discovery

**TR:** Sekiz bağlantı yalnızca herkese açık arama sonuçlarından geldi; dizinde ve üründe yok. Aşağıdaki `--check-robots` sonuçları erişim veya yeniden dağıtım izni değildir. `manual` insan incelemesi gerektirir; `stop` doğrudan erişimi durdurur. Toplu tarama veya makale isteği yapılmadı. Kanonik adresler ve kullanım hakları doğrulanmadı. İçerik, ölçüm veya katsayı alınmadı. Önerilerimiz henüz sınanmadı.

**EN:** These eight public search results are outside the pilot, index and product. The reported `--check-robots` results grant no access or reuse rights: `manual` requires human review; `stop` halts direct access. No crawling or article requests, no verified canonical URLs or permissions, and no copied content, measurements or coefficients. Our proposed tests remain unrun.

| Yayın / Publisher · robots.txt | Keşif / Discovery | Kontrollü deney önerimiz | Our proposed controlled test |
|---|---|---|---|
| Hardware Busters · `200/manual` | [P–Q](https://hwbusters.com/cooling/fan-testing-methodology-basic-terms/) · [NF-A12x25 PWM · RPM & dBA](https://hwbusters.com/cooling/noctua-nf-a12x25-pwm-fan-review-recheck/) | Rakımı benzetmek için yalnız ortam basıncını değiştirin. Aynı fan, devir, sıcaklık ve nemle aynı direnç adımlarında P–Q eğrilerini karşılaştırın. Eşit ses deneyinde devri ayrıca kaydedin. | Vary only ambient pressure to simulate altitude. Repeat the same restriction sweep at fixed fan, RPM, temperature and humidity to compare P–Q curves. Log RPM separately in a matched-noise run. |
| HWCooling · `404/stop` | [Izgara / Grille](https://www.hwcooling.net/en/analysis-a-hexagonal-grille-is-no-match-for-a-circular-one-in-any-way/) · [In vivo](https://www.hwcooling.net/en/in-vivo-fan-tests-14-models-in-system-positions/) | Sabit devirde yalnız ızgarayı değiştirin. Tezgâhtaki fan debisini ve aynı yükte kasadaki GPU–ortam sıcaklık farkını ayrı raporlayın. | Change only the grille at fixed RPM. Report bench fan airflow separately from in-case GPU temperature above ambient at matched load. |
| Igor’sLAB · `200/manual` | [Fractal Design North](https://www.igorslab.de/en/fractal-design-north-follow-up-temperature-behavior-with-large-graphics-card-and-housing-fans/) · [Lian Li SUP-01](https://www.igorslab.de/en/lian-li-sup-01-mid-tower-in-test-is-different-really-always-better/) | North’ta aynı fan boyutuyla sıranın belgelenen kapasitesinde ve bir fazlasında montajı kontrol edin. SUP-01’de yükü ve devirleri sabitleyip yalnız radyatörden geçen hava yönünü ters çevirin; GPU giriş sıcaklığını karşılaştırın. | Check the North fan row at its documented limit and one fan over, keeping fan size fixed. In the SUP-01, reverse only radiator airflow at fixed load and speeds; compare GPU inlet temperatures. |
| GamersNexus · `200/manual` | [Lancool 207](https://gamersnexus.net/cases/lian-li-lancool-207-airflow-case-review-cable-management-build-quality-benchmarks) · [Lancool 217](https://gamersnexus.net/cases/lian-li-lancool-217-case-review-thermal-benchmarks-noise-cable-management) | Kasaları birbirinin kontrolü saymayın. Aynı düzenekte yalnız PSU konumunu değiştirip alt emiş debisini karşılaştırın. Ayrı deneyde aynı taban açıklığı ve debide sert zemin ile halıdaki basınç kaybını karşılaştırın. | Do not use one case as the other’s control. Move only the PSU in a single fixture and compare bottom intake flow. Separately compare pressure loss over hard flooring and carpet at equal clearance and flow. |

### Uygulamadaki kontroller / Checks in Studio

**TR:** Yukarıdaki fiziksel deneyler bekliyor. `validation.test.js` sabit 150 W CPU yükünde 0 ve 3000 m için radyatörün iki tarafındaki enerji dengesini, 598 → 597 RPM geçişinde ters akışın ısı payını ve Flux Pro’da halı direncinin hangi girişe uygulandığını sınar. Rakım düzeltmesi ısıl kapasiteye uygulanır; fan eğrisi için yeni basınç ölçümü yoktur. `regression.test.js` ve `v6.test.js` dijital ikiz kapatıldığında fanların yerini, çap seçeneklerini ve montajı denetler. Varsayılan yerleşim testleri tüm CPU, GPU ve radyatör kombinasyonlarının sığacağını garanti etmez.

**EN:** The physical experiments above remain open. `validation.test.js` checks radiator energy balance at 150 W and 0/3000 m, the fraction of heat admitted as one port reverses between 598 and 597 RPM, and which Flux Pro intake sees carpet resistance. Altitude changes air heat capacity; no new pressure-dependent fan curve was measured. `regression.test.js` and `v6.test.js` check mounting positions with the twin disabled, diameter options and frame clearance. Default layouts cannot establish fit for every CPU, GPU and radiator combination.

**TR · Radyatör:** 150 W ve 400 RPM ile yapılan model testinde debi 0,01033 m³/s düzeyinde sabit kalır. Deniz seviyesinden 4500 m’ye çıkıldığında sıcak sıvı 42,20 → 48,05 °C, çıkış havası 34,06 → 42,48 °C olur. Pozitif debide iki hesap aynı hacimsel ısı kapasitesini kullanır. Sıfır debide hava çıkış sıcaklığı tanımsızdır.

**EN · Radiator:** At 150 W and 400 RPM the model holds airflow at 0.01033 m³/s. From sea level to 4500 m, hot coolant rises from 42.20 to 48.05 °C and outlet air from 34.06 to 42.48 °C. Both calculations use the same volumetric heat capacity at positive airflow. At zero flow the air outlet temperature is undefined.

**TR · Toz:** Flux Pro’da yalnız bölmeler arasındaki fan çalışırken bir bölmeye dışarıdan hava girip diğerinden çıkabilir. `validation.test.js` her iki fan yönünü sınar. Toz göstergesi, açıklıklardan giren havaya mevcut 0,45 ağırlığını uygular. Aylık kütle hesabında bu hava filtresiz kabul edilir. Filtrede tutulan ve içeri geçen tozun toplamı, dışarıdan gelen toz kütlesine eşit olmalıdır. Bunlar model varsayımlarıdır.

**EN · Dust:** With only the Flux Pro shroud fan running, air can enter one chamber and leave the other through passive openings. `validation.test.js` checks both fan directions. The dust index retains its 0.45 weighting for passive ingress. The monthly mass estimate treats that air as unfiltered. Captured and admitted dust must add up to the incoming mass. These are model assumptions.

| Üretici / Manufacturer | Uygulama sınırı / Scope |
|---|---|
| [HYTE Y60](https://hyte.com/store/y60/cs-hyte-y60-bw) · [Y70](https://hyte.com/store/y70/cs-hyte-y70-b) | Yan, üst, arka ve taban sıraları; Y70 taban fanı en çok 32 mm. / Side, top, rear and floor rows; Y70 floor fans up to 32 mm thick. |
| [NZXT H6 Flow / RGB](https://support.nzxt.com/hc/en-us/articles/40183529624347-H6-Flow-2023-Specs) · [FAQ](https://support.nzxt.com/hc/en-us/articles/19796556693019-NZXT-H6-Series-FAQ) | Ön sağ 3 × 120 mm sıra yan düzlemde yaklaşık modellenir; burada radyatör desteği yok. / The front-right 3 × 120 mm row is approximated on the side plane; it cannot take a radiator. |
| [Fractal North, s. 5–6 / pp. 5–6](https://assets.fractal-design.com/files/uxzbxy2o/production/23a01a08f4b1cecd7b3efda20f85d8dcee09d891.pdf) | TG: yan braket yok, CPU sınırı 170 mm. / TG: no side bracket, 170 mm CPU cooler limit. |
| [Core V21](https://thermaltake.com/products/core-v21) · [Node 804](https://www.fractal-design.com/products/cases/node-series/node-804/node-804/) | Çift sütun ve vida merkezleri tahminidir. Core V21 derinlik ve yükseklik sırası varsayıldı. / Dual columns and bolt centres are estimates. Core V21 depth and height order is assumed. |

**TR · Küp kasa sınırları:** `regression.test.js` içindeki sabit örnekte tüm 120 mm yuvalar dolu, fanlar 24 mm kalınlığında ve genel GPU zarfı 305 × 52 × 161 mm. Node 804 modelinde GPU/CPU 3,5 mm, GPU/arka fan 8 mm ve CPU/üst fan 1,5 mm iç içe geçiyor. Core V21 modelinde GPU/yan fan değerleri 2 ve 17 mm. Beş değer de modelin 1 mm sınırını aşıyor ve CFD’yi engelliyor. Fiziksel uyum için kartın tam modelini, anakart yönünü, PCIe yuvasını ve fan raylarını doğrulayın.

**EN · Cube case limits:** The fixed `regression.test.js` example fills every 120 mm position with a 24 mm fan and uses a generic 305 × 52 × 161 mm GPU envelope. Node 804 overlaps are 3.5 mm (GPU/CPU), 8 mm (GPU/rear fan) and 1.5 mm (CPU/top fan). Core V21 GPU/side fan overlaps are 2 and 17 mm. All five exceed the model’s 1 mm limit and block CFD. Physical fit requires the exact card model, board orientation, PCIe slot and fan rail positions.
