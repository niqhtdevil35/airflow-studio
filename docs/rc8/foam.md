# RC4.0–4.1 · OpenFOAM 1912 / O11D EVO RGB

Kaynak tabanı `52958615c3e9f1a3e27ad1b7d835da247cddc7fe` · CFD / ağ / sayısal yöntemler · [Makinece okunur sonuçlar](foam.json) · [Çalıştırıcı](../../tools/rc8-foam.sh) · [Ayrıştırıcı](../../tools/rc8-foam.py)

**RC4.0 PASS · RC4.1 FAIL (ağ hedefi).** Yeni kanal çözümü geçti. O11D'de 26 ve 48 geçti; 38'in basınç artığı sınırı aştı. 38–48 GPU blok farkı **1,58 °C**. Ağ bağımsızlığı gösterilemedi. Gerçek donanım karşılaştırması yapılmadı.

![O11D için basınç artığı, GPU blok sıcaklığı ve arşiv kararları. Çarpı işaretleri kabul sınırını kaçıran koşulardır.](convergence.svg)

## Yeni çözümler

Windows 11 Pro / WSL2 Ubuntu 26.04.1 x86-64, 12 mantıksal CPU, seri OpenFOAM 1912 (patch 200626; 32-bit etiket, 64-bit skaler), Python 3.14.4. Isıl son işlem: Windows Python 3.12.10, izole NumPy 2.2.6 ve SciPy 1.15.3. Tablodaki süre ve en yüksek RSS, geometri üretiminden akıların sıkıştırılmasına kadar GNU `time` ölçümüdür; paket indirme ve ayrı ısı hesabı hariçtir.

| Deney | Akış hücresi | s | RSS KiB | Q giriş m³/s | p aralığı Pa | Son 200 p tepe | GPU blok °C | Karar |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| rc8-channel | 1.536 | 1,20 | 56.824 | 0,034393 | 2,424 | 2,78×10⁻⁷ | — | PASS |
| rc8-graded26 | 9.471 | 39,94 | 63.660 | 0,050670 | 7,539 | 7,78×10⁻⁸ | 50,45 | PASS |
| rc8-graded38 | 28.066 | 149,47 | 82.112 | 0,050290 | 11,854 | 1,48×10⁻⁴ | 56,45 | **FAIL** |
| rc8-graded48 | 57.256 | 329,11 | 119.412 | 0,050534 | 19,338 | 4,85×10⁻⁷ | 58,03 | PASS |
| rc8-pressure38 | 28.066 | 108,81 | 81.928 | 0,050290 | 11,878 | 2,47×10⁻⁴ | 56,44 | **FAIL** |
| rc8-bounded38 | 28.066 | 104,31 | 84.496 | 0,050290 | 11,884 | 1,69×10⁻⁴ | 56,44 | **FAIL** |

Kanal 600, O11D 4.500 iterasyon. `Q giriş` tüm içeri yönlü sınır yüzlerini toplar; dengeleme açıklığında yerel ters akış olabilir. Temel üç O11D koşusunda son kütle hataları sırasıyla 9,35×10⁻¹⁰, 2,69×10⁻⁶ ve 1,82×10⁻⁹; ısı çıkışı 510 W, bağıl enerji hatası < 10⁻¹³. Enerji kapanışı ayrık doğrusal sistemin tutarlılığını sınar; modelin sıcaklık doğruluğunu göstermez.

İlk toplu komut dört akış alanını yazdıktan sonra dış kabuk kod 1 bildirdi. Nedeni belirlenemedi. Tablo, temiz dizinde imzalı paketlerle yinelenen ve kod 0 ile tamamlanan ikinci seri ile ayrı kontrol serisini kullanır. Kanal ve üç temel seviyenin son `phi` ve `nut` dizileri iki yerel koşuda birebir eşleşti. Kontrollerde de süreç çıkışı 0'dı.

### 38 seviyesinde tek değişken kontrolleri

Her iki kontrol de temel 38 girdisinden ayrı başladı. `report` giriş hashini ve `U`, `p`, `controlDict`, `fvSchemes`, `fvSolution` içeriklerini karşılaştırır. Basınç gevşetmesini 0,15 → 0,10 düşürmek tepe basınç artığını 1,47612×10⁻⁴ → 2,47395×10⁻⁴ yükseltti. Yalnız `div(phi,U)` terimini `bounded Gauss upwind` yapmak p için 1,69155×10⁻⁴, k için 1,02430×10⁻⁵ verdi. Her ikisi de basınç hedefini kaçırdı. İki kontrolün kütle hatası ≤ 2,04×10⁻⁶ ve enerji hatası ≤ 1,12×10⁻¹⁵. Kontroller temel sonuçların yerini almadı.

### Ağ kalitesi ve kararlılık

| Seviye | Hücre sayıları x/y/z | Yerel kenar aralığı mm | Arka fan yüzü | Halka alanı hatası | GPU arka boşluğu mm | Kart katmanı |
|---|---|---:|---:|---:|---:|---:|
| 26 | 26/26/16 | 14,87–24,95 | 28 | +%2,63 | 15,19 | 1 |
| 38 | 38/37/23 | 10,29–17,36 | 56 | −%1,27 | 10,32 | 2 |
| 48 | 48/47/29 | 8,09–14,01 | 91 | −%0,31 | 8,19 | 1 |

`checkMesh` üçünde de tek bölge, yalnız altı yüzlü hücreler, pozitif hacim, en yüksek diklik hatası 0°, çarpıklık < 6×10⁻¹⁴, kenar oranı ≤ 1,74 bildirdi. Buna rağmen GPU merkezinden arka duvara doğru ölçülen nominal 9 mm açıklık üç ağda da **tek hücre**. Arka fanın ideal etkin alanı 8.944 mm². 9 mm kalınlığındaki kartın temsil edildiği katman sayısı 1 → 2 → 1 değişiyor. `case6.cells` ince katılara en az 1,01 nominal hücre genişliği uygular. Sabit fiziksel girdi altında ayrık geometri değiştiği için tek bir hata kaynağına kesin pay atamak mümkün değil.

Dokuz portun en yüksek mutlak halka alanı hatası %7,64 → %4,01 → %3,05. Hız ayrık yüz alanına göre belirlendiğinden port debileri hedefle 4,1×10⁻⁶ bağıl hata içinde eşleşti. Basınç referansı olan açıklıktan giren yerel ters akış 0,000472 / 0,000091 / 0,000335 m³/s. Bu değer, toplam giriş debisinin sabit fan girişleri toplamını aşmasını açıklıyor.

4.300/4.400/4.500 kayıtlarında GPU blok sıcaklığının en büyük ve en küçük değerleri arasındaki fark sırasıyla 0,000004 / 0,00557 / 0,0000012 °C. GPU alt yüzünün 15 mm altında yukarı yönlü iç akı, 38 ve 48'de son adımda 0,008849 ve 0,007184 m³/s; üç kayıt aralığı 2,69×10⁻⁶ ve 3,93×10⁻¹⁰ m³/s. 26'da bu kesitte uygun iç yüz yok; akı `null`. Üç örneğin yakın olması, 38'deki son 200 basınç artığının 1,00×10⁻⁴–1,48×10⁻⁴ arasında kalmasını telafi etmez.

**Yakınsama mertebesi ve GCI hesaplanmadı:** üç geçerli temel seviye yok. Aynı kritik boşluğun tek hücrede kalması ve değişken katı temsili asimptotik bölgeyi de belirsiz kılıyor. Sonraki kontrollü deneyde önce GPU arka boşluğunu ve kart yüzlerini sabitleyen ağ ailesi denenmeli; model ve eşikler korunmalı.

## Tekrarlama

Depo kökünde, normal kullanıcıyla Ubuntu amd64 üzerinde çalıştırın. `bash`, Python ≥3.10, GNU `time`, `timeout`, `apt-get`, `dpkg-deb` ve Ubuntu arşiv anahtarlığı gerekir. Aşağıdaki örnek tek seferlik özel paket dizinini kullanır. Sistem APT listeleri ve kurulu paketler değişmez. İmzalı Noble ana sürümünden `openfoam` ve `libopenfoam` **1912.200626-2build3** ile sekiz seri çalışma bağımlılığı indirilir. Mevcut özel kurulum için `noble` yerine `bin/simpleFoam` içeren mutlak `usr` yolunu verin. Hazır bir 1912 ortamında değişkeni tanımlamayın.

```bash
set -eu
export FOAM1912_ROOT=noble
out=$(mktemp -d)
printf '%s\n' "$out"
timeout -k 5 900 bash tools/rc8-foam.sh study "$out/study"
timeout -k 5 480 bash tools/rc8-foam.sh control "$out/control"
```

`channel` yalnız küçük testi çalıştırır. `study` kanal → 26 → 38 → 48 sırasını izler. `control` 38 ağında iki bağımsız değişken kontrolü yapar. Her çıktı dizini yeni olmalıdır. Çözücü seri çalışır; süreç başına 3 GiB sanal bellek, kanal için 60 s, temel ağ başına 540 s ve kontrol başına 360 s sınırı vardır. Süre veya araç hatasında komut başarısız döner. `*.log`, `*.time`, `source.sha256`, sürüm kayıtları, deney girişleri ve sıkıştırılmış alanlar yerel çıktıda kalır. Ham günlükler makine adı ve yerel yol içerebilir. Yalnız `foam.json` ve `convergence.svg` paylaşılmak üzere özetlenir.

Isı hesabı ayrı bir Python 3.12 ortamında yapılır. Linux üzerinde ya da WSL çıktısına erişen Windows üzerinde proje bağımlılıklarını izole tutun. Örnek Linux komutları:

```bash
python3.12 -m venv "$out/venv"
py="$out/venv/bin/python"
"$py" -m pip install --only-binary=:all: -r examples/requirements.txt
"$py" -B tools/rc8-foam.py report "$out/study" --control "$out/control" --dest "$out/report"
```

Kontrol yoksa `--control` atlanabilir. Tek deney için `inspect "$out/study/channel"` kullanılır. Çıkış kodu işlemin tamamlandığını gösterir. Sayısal kabul için `runs.*.failed` dizileri ve `meshTarget` okunmalıdır. Günlük SHA-256 değeri ayrıştırmadan önce `flux.json.gz` içindeki kayıtla doğrulanır. Çalışma dizini ve zaman damgası değiştiği için yeni günlük hashlerinin arşivle birebir eşleşmesi beklenmez.

Depodaki kaynak, özet, arşiv kararları ve grafiğin tutarlılığını yeniden çözüm yapmadan denetlemek için `python -B tools/rc8-foam.py verify docs/rc8` çalıştırın.

## Deney sözleşmesi

- **Kanal:** 360 × 120 × 120 mm, yarıçapı 59 mm olan giriş, `fanPressure`, karşı uçta sıfır bağıl basınç ve kaymayan duvarlar. Basınç–debi tablosu `8[1−(Q/0,05)²]` Pa eğrisini 21 noktada örnekler, Q m³/s. Giriş debisi çözümle bulunur. Isı yükü 0 W. Bu koşu geometri, `checkMesh`, `simpleFoam` ve alan okuma zincirini sınar.
- **O11D:** [Şema 6 referansı](../../studio6/pcCaseAirflow/validation/case6.json), 478 × 471 × 290 mm. Dokuz portta sabit debi; toplam giriş 0,050199 ve fan çıkışı 0,037384 m³/s. Arka alt açıklık `p=0`, `pressureInletOutletVelocity`. Yüz akısı işareti dışa doğru pozitif; rapordaki `fan0_m3s` içeri doğru pozitif. `pressureSpan_Pa` son iç basınç alanının aralığıdır, fan basıncı olarak yorumlanamaz. Hız m/s, kinematik basınç m²/s², yoğunluk 1,196 kg/m³. Açıklıklarda filtre gözenekleri, rotor kanatları ve ayrı filtre kayıp modeli yok.
- **Sayısal model:** `case6.generate` doğrudan altı yüzlü `polyMesh` yazar. `blockMesh` sürümü denetlenir. `simpleFoam`, kararlı sıkıştırılamaz RANS, k–ω SST, ν=1,52×10⁻⁵ m²/s, duvar fonksiyonları. Taşınım `Gauss upwind`, difüzyon `Gauss linear corrected`; SIMPLE gevşetmeleri p/U/k/ω = 0,15/0,38/0,35/0,35. Kademeli eksenleri `grid8` üretir. Deneyler deterministik, rastgele tohum yoktur.
- **Isı:** Tek yönlü [ısıl çözüm](../../studio8/pcCaseAirflow/case6_heat.py), 22,134 °C ortam, GPU/CPU/kart/PSU = 369/65/25/51 W. CPU–radyatör bağı aynı 65 W'ı taşır. GPU sonucu katı blok hacim ortalamasıdır. Son üç kayıt 100 iterasyon aralıklı bağımsız kararlı ısı çözümleridir; fiziksel zaman serisi oluşturmaz.
- **Kabul:** `Mesh OK`, tek akış bölgesi, p/Ux/Uy/Uz/k/ω için son 200 iterasyonda en büyük başlangıç artığı `< 10⁻⁵`, bağıl kütle hatası `|Qin−Qout|/Qin ≤ 0,001`, yük varsa `|Pout/Pin−1| ≤ 0,01`. Önceden seçilmiş 38 ve 48'in ikisi de geçmeli ve GPU blok farkı ≤ 1 °C olmalıdır. Başka bir ağ veya kontrol koşusu başarısız seviyenin yerine geçirilmez.

## Arşiv denetimi

[16 Studio 8 özeti](../../studio8/results/) eşikler değiştirilmeden değerlendirildi. 11 geçti: channel, disk0, disk20, filter, graded26, graded48, parallel, radiator-long, ref26, ref38, series. Tüm özetlerde ağ ve kütle, ısı yükü olanlarda enerji denetimi geçti. Beş başarısızlığın en büyük artığı p alanındaydı:

| Koşu | İterasyon | p tepe | Eşiği aşan alanlar |
|---|---:|---:|---|
| partition | 900 | 2,24303×10⁻⁴ | p, Uy, Uz, k, ω |
| partition-long | 4.500 | 2,19777×10⁻⁴ | p, Uy, Uz, k, ω |
| radiator | 1.800 | 3,80706×10⁻⁵ | p |
| ref48 | 4.500 | 2,35659×10⁻³ | p, Ux, Uy, Uz, k, ω |
| graded38 | 4.500 | 1,47612×10⁻⁴ | p |

Süreyi uzatınca bölmeli kanalın beş alanı yine sınırı aştı. Radyatör 4.500 iterasyonda geçti. Aynı 48 çözünürlükte `ref48` başarısızken `graded48` geçti; 38'de durum tersine döndü. Arşivdeki 56,45 ve 58,03 °C arasındaki 1,58 °C fark hedefi aşıyor. Özetlerde ham alanlar olmadığından tek başına kesin fiziksel neden çıkarılamaz. Bu inceleme Studio 6 arşiv tekrarı, tarayıcı modeli ve bağımsız donanım ölçümünden ayrıdır.
