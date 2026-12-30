# Poyraz Flow 8.0.0-RC3 mekanik bütünlük denetimi

**Tarih:** 30 Aralık 2026

**Dal:** `feature/v8-rc3-mechanical-integrity`
**Kapsam:** Fan yerleşimi, mekanik doğrulama, geometri bütünlüğü ve CFD girdi güvenilirliği.

## Sonuç özeti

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

`caseInput()` ve `simulate()` için mekanik engeli `blocksCfd` belirler:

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
CFD’den engelleniyor. Ayrı testte bu kaymanın VRM ile oluşturduğu çakışma da
korunuyor.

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

- JavaScript: **87 geçti, 0 başarısız**
- Python: **21 geçti, 0 başarısız**
- deterministik parametrik senaryo: **1000**
- bu senaryolarda geçersiz RPM girdisi: **100**
- mekanik +20 mm panel senaryosu: **85**, temiz kalan **0**, CFD’ye çıkan **0**
- portable HTML: **10.743.250 bayt**, 22 profil

1000 senaryolu test; profil serileştirme, sıralama, SI birimleri, fan ölçüleri,
fan merkezleri, geçersiz değerler, geometri ve ağ akışlarını kapsıyor.

### Portable tarayıcı kontrolü — PASS

```text
node portable/check.mjs <portable-output>
```

Chrome 159.0.8154.113 ile çevrimdışı galeri, 22 profil, 8 yapı, 19 RPM örneği,
4 merkez fan varyantı, EN/TR, hareket azaltma, klavye, taslak, kablo açıklığı,
A/B, geri/ileri alma ve JSON döngüsü geçti.

### Tarayıcı, DPR ve 3B etkileşim — PASS

Chromium, Firefox ve WebKit üzerinde DPR 1 ve 2 ile toplam altı kombinasyon
çalıştırıldı. Her kombinasyonda 3B canvas sürüklemesi görüntüyü değiştirdi,
320×700, 375×812 ve 1024×768 görünümlerinde yatay taşma görülmedi ve sayfa
hatası kaydedilmedi. Sonuçlar `browser-dpr.json` içinde bulunuyor.

### Yerel performans ölçümü — PARTIAL

Ölçüm Node `v26.13.1`, Windows, 60 örnek ve 10 ısınma döngüsü ile yapıldı;
`gridFor(24)` ölçümü 12 örnek ve 2 ısınma döngüsü kullanıyor. Tek seferlik CPU
çözümlerinde O11D arka fan devrine çözünürlük kadar RPM eklendi. Her satır
tek koşudur; çözünürlük etkisi tek başına ölçülmedi. Değiştirilmemiş O11D ile
16 çözünürlüğünde ilk çağrı 154,0699 ms sürdü. İkinci çağrıdan
`Önbellek` ilerleme bildirimi ve aynı sonuç nesnesi alındı.
Bu değerler yazılım işlem süresidir; fiziksel hava akışı, GPU benchmarkı veya
RTX 4070 sonucu değildir.

| İşlem | P50 ms | P95 ms |
|---|---:|---:|
| Geçerli `assess` | 0.1814 | 1.0485 |
| Geçersiz `assess` | 1.1356 | 3.3918 |
| Geçerli `caseInput` | 0.8054 | 3.5404 |
| `gridFor` çözünürlük 24 | 162.0534 | 237.0320 |
| CPU `simulate`, çözünürlük 16, soğuk | 178.1173 | — |
| CPU `simulate`, çözünürlük 20, soğuk | 250.7575 | — |
| CPU `simulate`, çözünürlük 24, soğuk | 297.9289 | — |
| CPU `simulate`, aynı girdide önbellek isabeti | 0.3595 | — |

Ham performans ölçümleri ve önbellek doğrulaması `performance.json` içindedir.

### Python ve OpenFOAM — PARTIAL / BLOCKED

Python testleri geçti. `simpleFoam` ve `checkMesh` WSL Ubuntu ortamında
kurulu olmadığı için yeni OpenFOAM koşusu ve mesh doğrulaması yapılamadı:

- OpenFOAM araç çalıştırması: **BLOCKED**
- RC2 arşiv sonuçları: **PARTIAL** — 16 koşunun 11’i sayısal kriterleri geçti
- kayıtlı termal yeniden oynatım: **PASS** — 32 sonuç yeniden oynatıldı; bu yeni
  OpenFOAM koşusu değildir
- mesh bağımsızlığı: **PARTIAL** — grid 38 ve 48 farkı 1.58 °C ile 1 °C
  hedefini aşmış durumda

Arşiv sonuçları yeni koşu gibi sunulmadı.

### CodeRabbit — PASS

`.coderabbit.yaml` şema doğrulamasından geçti ve Studio 6, Studio 8, Python ve
`docs/rc3` yollarını kapsıyor. [PR #7](https://github.com/niqhtdevil35/airflow-studio/pull/7)
için `af73350` üzerinde elle başlatılan tam inceleme tamamlandı. Üç küçük
bulgu doğrulandı: özgün radyatör hizalama hatasının korunması, `actual`
ölçümünün birleşik ray sapması olarak açıklanması ve mekanik olmayan
`PUMP_SPEED` bulgusunun CFD kapısından ayrılması. [Ubuntu ve Windows CI](https://github.com/niqhtdevil35/airflow-studio/actions/runs/52795337396)
`45b5d45` üzerinde geçti. Bu commit için otomatik CodeRabbit incelemesi atlandı.
Sonraki `6a0f8c8` düzeltmesinde kablo teması ve diğer fiziksel kısıtlar da
CFD engeline alındı. Yukarıdaki yerel kanıtlar bu düzeltmeyi içerir.

## Açık doğrulamalar

- fiziksel fan, ray, vida ve panel ölçümü: **BLOCKED**;
- gerçek Windows ekranlarında DPI testi: **BLOCKED**;
- RTX 4070/GPU performans benchmarkı: **BLOCKED**;
- yeni OpenFOAM `simpleFoam` ve `checkMesh` koşusu: **BLOCKED**;
- yeni mesh hassasiyeti sonucu: **BLOCKED**;

Bu açık maddeler yazılım regresyonlarının başarısız olduğu anlamına gelmez;
mevcut ortamda ölçüm yapılamadığını gösterir.
