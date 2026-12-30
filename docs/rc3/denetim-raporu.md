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
`blocksCfd`, `MOUNT_*` ve `RADIATOR_*` bulgularında `true` olur; diğer
uyumluluk bulguları (ör. `PUMP_SPEED`) mekanik montajı tarif etmediğinden
`false` değerini taşır. Bu kapsama radyatör desteği ve montaj kalınlığı gibi
geometri bulguları dahildir. Böylece 3B akış kapısı mekanik montaj/yerleşim
bulgularına uygulanır; her bulgunun engelleme durumu raporda ayrıca görülebilir.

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
merkezinin ilgili ray yuvasının en yakın kenarına mesafesinden en büyüğü.
Ray dışı mesafe bu bileşenlerden yalnızca biridir. `allowed` mevcut
doğrulayıcıdaki 1 mm toleransı gösteriyor. O11D arka fanında ray içinde
21 mm eksenel kayma kabul edilirken, 22 mm kayma 2 mm sapma olarak raporlanıp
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

- JavaScript: **85 geçti, 0 başarısız**
- Python: **21 geçti, 0 başarısız**
- deterministik parametrik senaryo: **1000**
- bu senaryolarda geçersiz RPM girdisi: **100**
- mekanik +20 mm panel senaryosu: **85**, temiz kalan **0**, CFD’ye çıkan **0**
- portable HTML: **10,743,073 bayt**, 22 profil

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
çözümleri aynı girdide birer defa ölçüldü. Önbellek denemesinde ikinci çağrıdan
`Önbellek` ilerleme bildirimi ve aynı sonuç nesnesi alındı.
Bu değerler yazılım işlem süresidir; fiziksel hava akışı, GPU benchmarkı veya
RTX 4070 sonucu değildir.

| İşlem | P50 ms | P95 ms |
|---|---:|---:|
| Geçerli `assess` | 0.1014 | 0.2142 |
| Geçersiz `assess` | 0.6595 | 1.0548 |
| Geçerli `caseInput` | 0.4069 | 0.5549 |
| `gridFor` çözünürlük 24 | 81.1253 | 88.7214 |
| CPU `simulate`, çözünürlük 16, soğuk | 108.8734 | — |
| CPU `simulate`, çözünürlük 20, soğuk | 140.2126 | — |
| CPU `simulate`, çözünürlük 24, soğuk | 140.2981 | — |
| CPU `simulate`, aynı girdide önbellek isabeti | 0.3799 | — |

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
`docs/rc3` yollarını kapsıyor. PR #7 için tam inceleme tamamlandı. Üç küçük
bulgu doğrulandı: özgün radyatör hizalama hatasının korunması, `actual`
ölçümünün birleşik ray sapması olarak açıklanması ve mekanik olmayan
`PUMP_SPEED` bulgusunun CFD kapısından ayrılması. Düzeltmeler sonrası Ubuntu
ve Windows CI ile birleşik testler geçti.

## Açık doğrulamalar

- fiziksel fan, ray, vida ve panel ölçümü: **BLOCKED**;
- gerçek Windows ekranlarında DPI testi: **BLOCKED**;
- RTX 4070/GPU performans benchmarkı: **BLOCKED**;
- yeni OpenFOAM `simpleFoam` ve `checkMesh` koşusu: **BLOCKED**;
- yeni mesh hassasiyeti sonucu: **BLOCKED**;

Bu açık maddeler yazılım regresyonlarının başarısız olduğu anlamına gelmez;
mevcut ortamda ölçüm yapılamadığını gösterir.
