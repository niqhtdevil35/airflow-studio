# Poyraz Flow 8.0.0-RC3 mekanik bütünlük denetimi

**Tarih:** 30 Aralık 2026

**Dal:** `feature/v8-rc3-mechanical-integrity`
**Kapsam:** Fan yerleşimi, mekanik doğrulama, geometri bütünlüğü ve CFD girdi güvenilirliği.

## Sonuç özeti

[Çoklu ajan denetimi, üretici tabloları ve yöntem kaynakları](ajan-denetimi.md)

RC3 mekanik kapısı kaynak kodunda ve birleşik portable test ağacında doğrulandı.
Standart `caseInput()` ve tarayıcıdaki `simulate()` geçersiz mekanik montajları
CFD akışına almıyor. O11D özel braket diski deneyi korunuyor; bu deneyde
`experimental`, `mechanical` ve `warnings` alanları görünür ve sabit referans
kutusu ayrılıyor.

RC3 için genel karar **PARTIAL**. Yazılım içi mekanik ve tarayıcı kontrolleri
geçti. OpenFOAM araçları bu makinede yok; fiziksel donanım, gerçek Windows DPI,
RTX 4070 performansı ve yeni mesh duyarlılığı ölçülmedi. Bu alanlar sonuç
uydurulmadan `BLOCKED` veya `PARTIAL` olarak bırakıldı.

## Uygulanan mekanik denetim

`assess()` şu bilgileri taşıyan yapılandırılmış `findings` üretir:

- `code`
- `level`
- `actual`
- `allowed`
- `unit`
- `description`
- `blocksCfd`
- `status`

Durum önceliği `FAIL > UNKNOWN > PASS` şeklindedir. Kesin mekanik hata ile
belirsiz ray bilgisi birlikte varsa rapor `FAIL` olur. Yalnız ray bilgisi
belirsizse `UNKNOWN` olur ve standart CFD yine engellenir.

`caseInput()`, `simulate()`, `gridFor()` ve `lattice()` için mekanik engeli `blocksCfd` belirler:

- `MOUNT_*` ve `RADIATOR_*` bulguları, `UNKNOWN` dahil, CFD’yi engeller.
- `COMPATIBILITY` (kasa ve panel yerleşimi), `BOTTOM_FILTER`, `BRACKET_REQUIRED`,
  `CABLE_PATH_INTERFERENCE`, `CLEARANCE_DEFICIT`, `BOARD_FIT`, `PSU_FORMAT`,
  `PSU_LENGTH` ve `RAM_SLOT_COUNT` da fiziksel montajı sınırlar ve CFD’yi engeller.
- `PUMP_SPEED`, `PSU_CAPACITY`, `PSU_RECOMMENDATION`, `SOCKET_MISMATCH` ve
  `MEMORY_GENERATION` raporlanır. Bu bulgular tek başına mekanik engel oluşturmaz.
  Profil doğrulaması ve çözücüye özgü girdi sınırları ayrıca uygulanır.

O11D’de alt orta fan açıkken `(49, 10, 65)` güzergâhındaki güç kablosu fana
temas etti ve 3B çözüm durdu. Y değeri 28 yapıldığında çözüm çalıştı. APNX V2
alt radyatöründe filtre %75 iken kutu girdisi reddedildi; filtre kaldırıldığında
tahmini hortum açığı 3B çözümü engellemeye devam etti. O11D’de tek bulgu
3000 RPM pompa devri olduğunda iki yol da çalıştı (üretici aralığı 800–2800 RPM).

Kontrol edilen başlıca noktalar:

- panel normali boyunca kayma ve normal sapması,
- CAD rayı ve vida merkezi,
- fan/anakart/VRM/RAM çakışması ve yeni yüzey teması,
- kablo güzergâhı ile fan zarfı kesişmesi,
- radyatör fanlarının ortak kayması,
- panel kapasitesi ve üretici açıklıkları,
- ölçüm birimi ve CFD kapısı.

O11D’nin altı aktif yuvasında, her panelin montaj normaline göre 20 mm kayma
yeniden üretildi:
`rear`, `bottom_rear`, `bottom_front`, `side_high`, `side_mid`, `side_low`.
Her durumda `MOUNT_RAIL_ALIGNMENT`, `actual: 20`, `allowed: 1`, `unit: mm`,
`status: FAIL` ve `blocksCfd: true` görüldü. Aynı kayma 3B çözücüde de
`CFD_MECHANICAL_BLOCKED` ile durduruldu.

Ray bulgularının `actual` değeri `railDeviation()` tarafından döndürülen
birleşik sapmadır: normal sapma, yanal sapma, vida aralığı hatası ve her vida
merkezinin izin verilen ray aralıklarına uzaklığından en büyüğü. Aralık içindeki
vidanın ray dışı mesafesi sıfırdır. `allowed` mevcut doğrulayıcıdaki 1 mm
toleransı gösteriyor. O11D arka fanında 21 mm eksenel kayma ray toleransını
aşmazken, 22 mm kayma 2 mm sapma olarak raporlanıp
CFD’den engelleniyor. Ray içindeki 1 mm hareket başlangıçtaki 3,76 mm VRM
zarfı örtüşmesini artırmıyor. Ray dışındaki 22 mm harekette VRM bulgusu korunuyor.

Sonlu olmayan veya ±200 mm koordinat aralığını aşan montaj vektörleri
`MOUNT_INVALID_OFFSET` ile mekanik hata sayılıyor; 3B çözücü bu profilleri
ağ kurulumundan ve önbelleğe bakmadan önce reddediyor.

Ters yöndeki `-20` mm normal kayması da `MOUNT_PANEL_NORMAL` olarak
`actual: 20`, `allowed: 0.01`, `unit: mm`, `status: FAIL` ve `blocksCfd: true`
ile raporlandı. Böylece normal vektörün işaretine bağlı olarak geçersiz bir
yerleşimin kapıdan geçmesi engelleniyor.

Radyatör fanlarının `[-0.011, 0, 0]` ve `[2, 0, 0]` mm kaymaları
`RADIATOR_ALIGNMENT` olarak `actual: 2.011`, `allowed: 0` ve `unit: mm`
ile raporlanıyor. `validate()` erken hata verse bile standart CFD kapısı bu
raporu koruyor.

## Gerçekleştirilen doğrulamalar

### Birleşik kaynak ve Python testleri — PASS

Resmî komut:

```text
python -B portable/build.py <boş-dizin> --test
```

Son kanıt:

- JavaScript: **110 geçti, 0 başarısız**
- Python: **24 geçti, 0 başarısız**
- deterministik parametrik senaryo: **1000**
- bu senaryolarda geçersiz RPM girdisi: **100**
- mekanik +20 mm panel senaryosu: **85**, temiz kalan **0**, CFD’ye çıkan **0**
- portable HTML: **10.751.213 bayt**, 22 profil

1000 senaryolu test; profil serileştirme, sıralama, SI birimleri, fan ölçüleri,
fan merkezleri, geçersiz değerler, geometri ve ağ akışlarını kapsıyor.

### Portable tarayıcı kontrolü — PASS

```text
node portable/check.mjs <portable-output>
```

Chrome 159.0.8154.113 ile çevrimdışı galeri, 22 profil, 8 yapı, 19 RPM örneği,
4 merkez fan varyantı, EN/TR, hareket azaltma, klavye, taslak, kablo açıklığı,
montaj önizlemesi, boş/taşan koordinat, sıfırlama, 1 mm ray kaydırması,
A/B, geri/ileri alma ve JSON döngüsü denetlendi.

### Tarayıcı, DPR ve 3B etkileşim — PASS

`node portable/check-mounts.mjs <portable-output> <sonuç.json>` ile Chromium,
Firefox ve WebKit üzerinde DPR 1 ve 2 ile toplam altı kombinasyon çalıştırıldı.
Her kombinasyonda sürükleme kamera açılarını ve görüntüyü değiştirdi.
Montaj katmanı kamerayı değiştirmeden açıldı. Türkçe ve İngilizce hata metinleri,
20 mm sapma, 1 mm sınır ve klavyeyle sıfırlama kontrol edildi.
320×700, 375×812 ve 1024×768 görünümlerinde yatay taşma görülmedi ve sayfa
hatası kaydedilmedi. Sonuçlar `browser-dpr.json` içinde bulunuyor.

### Yerel performans ölçümü — PARTIAL

Ölçüm Node `v26.13.1`, Windows, 60 örnek ve 10 ısınma döngüsü ile yapıldı;
`gridFor(24)` ölçümü 12 örnek ve 2 ısınma döngüsü kullanıyor. Tek seferlik CPU
çözümlerinde Studio 6 O11D profilinin arka fanı 1450 RPM’de sabit tutuldu.
Çözünürlük başına bir koşu yapıldı. Başka bir işlem CPU’nun yaklaşık %55’ini
kullandığından bu ölçümlerden hızlanma sonucu çıkarılamaz. Ayrı bir modül
önbelleğinde 16 çözünürlüğünde ilk çağrı 174,9846 ms sürdü. İkinci çağrıdan
`Önbellek` ilerleme bildirimi ve aynı sonuç nesnesi alındı.
Bu değerler yazılım işlem süresidir; fiziksel hava akışı, GPU benchmarkı veya
RTX 4070 sonucu değildir.

| İşlem | P50 ms | P95 ms |
|---|---:|---:|
| Geçerli `assess` | 0.1907 | 0.8280 |
| Geçersiz `assess` | 1.1103 | 2.7199 |
| Geçerli `caseInput` | 0.7169 | 1.6993 |
| `gridFor` çözünürlük 24 | 187.5238 | 235.7175 |
| CPU `simulate`, çözünürlük 16, soğuk | 176.7515 | — |
| CPU `simulate`, çözünürlük 20, soğuk | 217.4865 | — |
| CPU `simulate`, çözünürlük 24, soğuk | 293.9465 | — |
| CPU `simulate`, aynı girdide önbellek isabeti | 0.4382 | — |

Özet süreler ve önbellek doğrulaması `performance.json` içindedir. İlk dört
satırın milisaniye cinsinden örnekleri `performance-raw.json` dosyasında.
P50 ve P95, sıralanmış dizide sıfır tabanlı `floor(n × p)` indeksinden alındı.

### Python ve OpenFOAM — PARTIAL / BLOCKED

Python testleri geçti. `simpleFoam` ve `checkMesh` WSL Ubuntu ortamında
kurulu olmadığı için yeni OpenFOAM koşusu ve mesh doğrulaması yapılamadı:

- OpenFOAM araç çalıştırması: **BLOCKED**
- Studio 8 RC2 arşiv sonuçları: **PARTIAL** — 16 koşunun 11’i sayısal kriterleri geçti
- Studio 6 termal arşiv tekrarı: **PASS** — 32 sonuç yeniden oynatıldı; bu yeni
  OpenFOAM koşusu değildir
- Studio 8 ağ bağımsızlığı: **PARTIAL** — `graded38` ve `graded48` GPU blok ortalamaları
  56,44577 ve 58,02531 °C. Fark 1,57954 °C ile 1 °C hedefini aşıyor. Son 200
  iterasyondaki en büyük basınç artığı sırasıyla `1,47612e-4` ve `4,84624e-7`;
  `graded38` için `<1e-5` koşulu sağlanmadı. Thermal Engineer, `studio8/results/`
  altındaki kayıtlı özetleri bağımsız kontrol etti. Ham Studio 8 geçmişi yok.
- Studio 6 `examples/mesh_study.py --check` serisinde 26 ve 48 arasındaki fark
  8,42 °C. Grid 36 artığı `6,950e-5` ile **FAIL**. Bu seri Studio 8 kabul
  hesabına katılmadı.

Arşiv sonuçları yeni koşu gibi sunulmadı.

### CodeRabbit — commit bazında inceleme

`.coderabbit.yaml` şema doğrulamasından geçti ve Studio 6, Studio 8, Python ve
`docs/rc3` yollarını kapsıyor. [PR #7](https://github.com/niqhtdevil35/airflow-studio/pull/7)
için `af73350` üzerinde elle başlatılan tam inceleme tamamlandı. Üç küçük
bulgu doğrulandı: özgün radyatör hizalama hatasının korunması, `actual`
ölçümünün birleşik ray sapması olarak açıklanması ve mekanik olmayan
`PUMP_SPEED` bulgusunun CFD kapısından ayrılması. [Ubuntu ve Windows CI](https://github.com/niqhtdevil35/airflow-studio/actions/runs/52795337396)
`45b5d45` üzerinde geçti. Bu commit için otomatik CodeRabbit incelemesi atlandı.
Sonraki `6a0f8c8` düzeltmesinde kablo teması ve diğer fiziksel kısıtlar da
CFD engeline alındı. `d41f3c8` için [CI](https://github.com/niqhtdevil35/airflow-studio/actions/runs/52800492860)
geçti ve takip incelemesinde yeni işlem gerektiren bulgu çıkmadı.

`c132d55` [incelemesi](https://github.com/niqhtdevil35/airflow-studio/pull/7#discussion_r5101765205)
O11D arka portunda tek bulgu üretti. 25 mm fanın izin verilen 16,49 ve 16,51 mm
merkezlerinde çıkarma işlemi `0.010000000000001563` mm sapma veriyordu. Lead Architect
iki uçta 0 ve +30 mm disk kaymasıyla dört başarısız alt testi yeniden üretti. `case8.py`
koordinatları doğrudan kapalı aralıkla karşılaştırıyor. Bu dört test geçti, ±0,0101 mm
reddedildi. Tolerans 0,01 mm olarak korundu. Bağımsız incelemeci 35/35 sınır
kontrolünü doğruladı. Ayrıca JS `case8Input` çıktıları JSON üzerinden Python
`check_disk` işlevine aktarıldı. 24/25/28 mm fanlarda −0,01, −0,009999, 0,
+0,009999, +0,01, +20 ve +30 mm konumları kabul edildi (21/21). Son iki
konumda özel braket kullanıldı. Son commitin CI ve inceleme kapsamı
[PR #7](https://github.com/niqhtdevil35/airflow-studio/pull/7) üzerinde izlenir.

## Açık doğrulamalar

- fiziksel fan, ray, vida ve panel ölçümü: **BLOCKED**;
- gerçek Windows ekranlarında DPI testi: **BLOCKED**;
- RTX 4070/GPU performans benchmarkı: **BLOCKED**;
- yeni OpenFOAM `simpleFoam` ve `checkMesh` koşusu: **BLOCKED**;
- yeni mesh hassasiyeti sonucu: **BLOCKED**;

Bu açık maddeler yazılım regresyonlarının başarısız olduğu anlamına gelmez;
mevcut ortamda ölçüm yapılamadığını gösterir.
