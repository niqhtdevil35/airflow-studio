# RC3.1 · Fan montajı ve kutu modelinin sınırı

**PASS — hedefli yazılım testleri.** Mekanik ve geometri mühendisliği · taban `5295861` üzerine aday değişiklikler · Windows, Node 26.13.1, Python 3.12.10. Girdiler sabit; rastgele örnekleme yok. Ölçüler aksi belirtilmedikçe mm.

![APNX V2 üst ve yan fanlarının ölçülü kesitleri ile O11D arka fanının geçersiz normal kayması ve geçerli ray hareketi](mounts.svg)

## APNX V2: fanları yerinde bırakın, 3B akışı kullanın

`studio8/profiles/apnx.json` (11 fan) ve `apnx160.json` (10 fan) ayrı ayrı yüklendi. Alt fan dizilimi değişse de üst ve yan diziler aynı kaldı. [Dünya koordinatlarında](../../studio8/pcCaseAirflow/studio/design.js) X arkadan öne, Y aşağıdan yukarı, Z arka bölmeden ana bölmeye artar. Her çerçeve 120 × 120 × 24, rotor yarıçapı 55,2. APNX merkezleri tahminidir.

| Dizi | Disk merkezleri XYZ | Oturma ve çerçeve | Normal / akış |
| --- | --- | --- | --- |
| Sağ üst, arkadan öne | (113; 435; 16), (233; 435; 16), (353; 435; 16) | Z = 4; [4, 28] | +Z / −Z, arka bölme |
| Yan, yukarıdan aşağı | (401; 370; 80), (401; 250; 80), (401; 130; 80) | Z = 68; [68, 92] | +Z / +Z, ana bölme |

Dokuz çerçeve çiftinin hepsinde 3B kesişim 0, Z açıklığı 68 − 28 = **40**. Yalnız `upper_front` (Sağ üst ön) ve `side_high` (Yan üst) disklerinin XY izdüşümleri kesişir. Merkez uzaklığı √(48² + 65²) = 80,802; merkez doğrultusunda örtüşme 110,4 − 80,802 = **29,598**.

[Schema 6 kutu ihracı](../../studio8/pcCaseAirflow/studio/case-input.js) iki derinliği tek `side` yüzüne indirger. `CFD_BOX_PROJECTION_OVERLAP` paneli, iki yuvayı ve 3B akış seçeneğini bildirir. 22 Studio 8 profilinden 20'si kutuya aktarıldı, iki APNX reddedildi; çakışan çiftle üretilen geçersiz kutu sayısı **0**. İki profilde de `assess` sonucu `PASS`, `cfdBlocked=false`; Schema 8 yalnız geometri verir (`box=null`). 30 × 32 × 20 ızgarada üst ön disk Z katmanları 0–1'de, yan üst disk 4–5'te; ilk CPU adımında Z hızları sırasıyla negatif ve pozitif.

Üretici kapasitesi ray aralığı sağlamaz. Üst önü X yönünde 2 mm kaydırınca `MOUNT_RAIL_UNKNOWN` (`ERROR`, `UNKNOWN`, sınır bilinmiyor, `blocksCfd=true`) hem kutuyu hem 3B akışı engeller.

**PARTIAL · gerçek yerleşim.** [APNX V2](https://www.apnx.com/product/v2/) ve [kılavuz v8, s. 15–18](https://www.apnx.com/wp-content/uploads/2025/09/APNX-V2_Manual-v8.pdf) (30.12.2026) toplam 10 × 120 mm bildiriyor. Panel seçeneklerinin toplamı 11. `apnx` 11 fanlı bir model deneyi; birlikte fiziksel montajı doğrulanmadı. `apnx160` tabanda 2 × 160 mm kullanır. Bu nedenle ray hareketi O11D'de sınanıyor. APNX için merkez ve ray ölçüsü gerekiyor. Kaynak görselleri pakete alınmadı.

## O11D EVO RGB: panel normali ve ray

`studio8/profiles/o11d.json` ile `rear`, `bottom_rear`, `bottom_front`, `side_high`, `side_mid`, `side_low` yuvaları kendi normallerinde ±20 mm kaydırıldı. **12/12 ret**: `caseInput`, `case8Input`, `gridFor` ve `simulate` çağrılarında `CFD_MECHANICAL_BLOCKED`. İki bulgu da `ERROR`, `FAIL`, `blocksCfd=true`:

| Kod | Gerçek / sınır | Açıklama |
| --- | --- | --- |
| `MOUNT_PANEL_NORMAL` | 20 / 0,01 | Panelden ayrılma veya panelin arkasına geçme |
| `MOUNT_RAIL_ALIGNMENT` | 20 / 1 | [Ray denetimindeki](../../studio8/pcCaseAirflow/studio/mount.js) en büyük sapma; oturma düzlemini de kapsar |

Arka fan kalınlığı 25, oturma X = 4, nominal merkez (16,5; 325,5; 214,24). **ΔX = +20** ile X = 36,5 standart montajda geçersizdir. **ΔY = ±20** ile X sabit ve ray sapması 0. +20 konumunda vidalar Y = 293 ve 398; raylar [252,5; 293] ve [358; 398,5]. Başlangıçtaki tahmini VRM zarfı örtüşmesi 3,76 olarak kalır. Bu kabul fiziksel boşluğu garanti etmez.

| Denetim | Kabul edilen uçlar ve hemen içi | Reddedilen dış değerler |
| --- | --- | --- |
| Normal oturma, referans portu X | 16,49; 16,490001; 16,509999; 16,51 | 16,489999; 16,510001 |
| Schema 8 özel arka braket, diskin porttan +X kayması | 0; 0,000001; 29,999999; 30 | −0,000001; 30,000001 |

Özel braket açıkken sıfır kayma da `disk` ve `experimental=true` olarak kaydedilir. Normal oturma toleransı deney aralığını genişletmez. [Python denetimi](../../studio8/pcCaseAirflow/case8.py) JS'den aktarılan 11 geçerli örneği kabul etti. Sabit port X = 16,5 iken 0 / +20 / +30 için `disk(...,32,...)` sırasıyla 86 / 43 / 86 hücre seçti; seçimin X ağırlık merkezleri 14,9375 / 37,34375 / 44,8125, katı hücre örtüşmesi 0. Bu ölçüm ağ seçimini doğrular; yeni OpenFOAM çözümü çalıştırılmadı.

## Konum ve yönün çözücüde izlenmesi

**Montaj → Alt ön → Ray → ΔX = +15, ΔY = ΔZ = 0.** Merkez X = 349,783 → 364,783, vida merkezleri 312,283 ve 417,283, ray sapması 0. [Izgara ve iki CPU adımı](../../studio8/pcCaseAirflow/studio/volume.js) 32 × 32 × 19 hücrede, sıfır başlangıç alanıyla ölçüldü. Hızlar boyutsuzdur.

| Izgara indisi XYZ | Gözlem |
| --- | --- |
| (21; 2; 9) | Giriş → katı; ilk adımda Y hızı +0,0866184 → 0 |
| (26; 2; 9) | Katı → giriş; 0 → +0,0866184. Aynı konumda yön ters çevrilince egzoz, −0,0890723 |
| (27; 3; 9) | İki konumda da serbest akış hücresi. İlk adımda 0; ikinci adımda taşımadan önce 0, sonra +0,0114418 |

## Tekrar

Birleşik kaynak kopyasında `pcCaseAirflow` ile aynı düzeyde `profiles/` (Studio 8) ve `Airflow_Studio_6_Profiller/` (arşiv) bulunur. İlk altı yeni JS testinde beş hata yeniden üretildi: iki eksik izdüşüm tanısı, iki eksik mekanik hata kodu ve sıfırdaki disk sınıflandırması. Geçerli ray hareketi ilk çalıştırmada geçti. Arka ray karşı örneği de eklenince aşağıdaki hedefli seçim **22/22 JS, 4/4 Python** geçti.

`pcCaseAirflow/studio` içinde:

```sh
node --test --test-concurrency=1 --test-name-pattern='RC3\.1|Schema 8:|Mini V2 tilts|Twin is opt-in|APNX all-fan|box CFD maps|mechanical reports|negative displacement|rail slide|rail tolerance|unknown rail travel|alignment diagnosis|3D solver rejects|non-finite mount|STEP picker' regression.test.js v6.test.js studio8.test.js
```

`pcCaseAirflow` içinde:

```sh
python -B -m unittest discover -s tests -p test_candidate.py -k rear -k disk -k mesh_and_pressure -v
```

Kanıt: [JS regresyonları](../../studio8/pcCaseAirflow/studio/regression.test.js), [Python sınır denetimleri](../../studio8/pcCaseAirflow/tests/test_candidate.py), [Chrome'da incelenen çizim](mounts.svg). Bu kapsamda tam paket, WebGPU, tarayıcıdaki kullanıcı akışı ve gerçek donanım denenmedi.
