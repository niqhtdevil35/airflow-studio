# RC4.4–4.5 · Enerji ve doğrulama

**Isı hesabı ve sayısal kontroller: PASS · Çözücüler arası kıyas: PARTIAL · Fiziksel doğrulama: BLOCKED.**
Sorumlu: termal doğrulama. Taban `5295861`, RC8 basınç ağı, Windows / Node 26.13.1. [Hesap ve pencere](../../studio8/pcCaseAirflow/studio/validation.js) · [Testler](../../studio8/pcCaseAirflow/studio/validation.test.js) · [Sentetik CSV](measurements.csv).

## Enerji hesabı

Pencere açıldığında [solve()](../../studio8/pcCaseAirflow/studio/engine.js) güncel profili yeniden çözer. Sistem sınırı kasayı, PSU'yu ve radyatörü kapsar. Kararlı rejimde izlenen elektrik yüklerinin tamamının sonunda havaya geçtiği varsayılır. Güç sınırlanmışsa etkin CPU ve GPU yükleri kullanılır.

- `P = CPU + GPU + kart/RAM + PSU kaybı` (W). Dijital ikizde `PSU kaybı = (CPU + GPU + kart/RAM) × (1/η − 1)`; η kesirdir. İkiz yoksa kart/RAM ve PSU kapsam dışıdır. VRM'nin ayrı gücü ve direnci bilinmiyor. Fan ve pompa motorları dahil değil.
- Hava soğutucusu veya sıvı devresi aynı CPU yükünü taşır. `Qrad = C sıvı × (Thot − Tcold)` (W); devre artığı `CPU − Qrad`. Radyatör yükü toplam güce ikinci kez eklenmez. GPU egzozunun bir kısmı doğrudan dışarı çıksa da sistem sınırı içindeki toplam yük korunur.
- `Qhava = C hava × (Tkarışık çıkış − Tgiriş)` ve `artık = P − Qhava` (W). `C hava = 1204 × dış debi (m³/s) × exp(−rakım/8500)` (W/K). Dış debi kaçakları da kapsar. Giriş, geri emiş sonrası ve kart ısısından önceki havadır. Çıkış bu toplam yükten türetildiği için küçük artık yalnızca hesap tutarlılığını gösterir.
- Geri emiş, dış geometri ve yerel besleme yaklaşık değerlerdir. Doğal taşınım, ısı depolama ve ayrıntılı katı iletimi çözülmez. Dış hava kapasitesi ≤ 10⁻⁶ W/K, dış debi < 8 CFM, radyatör debisi < 0,002 m³/s veya kararsız fan kontrolünde pencere sıcaklık ve taşınım sonuçlarını gizler. Bu sınırlar çözücünün sayısal tabanlarına dayanır. Yalnız giriş veya yalnız çıkış fanlarıyla sonuç kaçak yoluna bağlıdır.

**Örnek:** [O11D](../../studio8/profiles/o11d.json), oyun, oda 22 °C. CPU 65 W, GPU 369 W, kart/RAM 25 W, PSU kaybı 51 W. İki arka fan ayarında da giriş gücü 510 W, hava 510 W, radyatör 65 W, iki mutlak artık da < 0,01 W. 1450 → 950 RPM değişiminde dış debi 59,9 → 59,2 L/s, giriş 22,0 → 22,0 °C, karışık çıkış 29,1 → 29,2 °C. GPU yerel hava girişindeki fark 0,1 K'den küçük. Bu iki koşul için deneysel model belirsizliği bilinmiyor. **Bu farkla güvenilir bir tercih yapılamıyor.**

**Portable farkı:** Yukarıdaki örnek, kaynak testinde `source: 1` ile yerel eğri tablosunu okur. Dağıtımda bu tablo yoktur. `PoyrazFlow.html#build/o11d/1450` ve `/950` için **Isı ve ölçüm** kartında aynı güçte dış debi 56,0 → 55,5 L/s, karışık çıkış 29,6 → 29,7 °C okundu. Karttaki iki sıcaklık da tahmin. Farklı eğrilerle yapılan koşular tek bir seride birleştirilmez.

## 1 · Sayısal doğrulama

| Kontrol | n | Referans | Sonuç | Mutlak hata |
|---|---:|---:|---:|---:|
| Poiseuille, ortalama hız | 16 aralık | 0,5 m/s | 0,49805 m/s | 0,00195 m/s |
| Poiseuille, ortalama hız | 32 aralık | 0,5 m/s | 0,49951 m/s | 0,00049 m/s |
| Couette, ortalama hız | 32 aralık | 0,5 m/s | 0,50000 m/s | < 10⁻⁸ m/s |
| Tek fan, basınç ağı | 1 kök | 26,15 L/s | 26,15 L/s | < 10⁻⁸ L/s |
| Filtreli fan, basınç ağı | 1 kök | 23,33 L/s | 23,33 L/s | < 10⁻⁸ L/s |
| Radyatör, önde veya üstte | 2 konum | 65 W | 65 W | < 0,01 W |
| Tam kasa, O11D | 2 devir | 510 W | 510 W | < 0,01 W |

Paralel levhalar bağımsız bir 1B denetimdir. Tam gelişmiş laminer akış için `−μu″ = G`, `u(0)=0`, `u(H)=U`. İki integrasyonla `u(y) = G y(H−y)/(2μ) + U y/H`, ortalama `G H²/(12μ) + U/2`. `H=0,01 m`, `μ=1,8×10⁻⁵ Pa·s`. Poiseuille için `G=1,08 Pa/m, U=0`; Couette için `G=0, U=1 m/s`. Merkezî fark ve trapez toplamında Poiseuille ortalama hatası aralık ikiye bölününce dörtte bire iner. Bu kontrol 3B çözücünün doğruluğunu ölçmez.

Fan deneyi [kanal yasasını](../../studio8/pcCaseAirflow/case8.py) kullanır. `Q` m³/s, `A=π(0,059 m)²`, `ρ=1,196 kg/m³`, `K=1,7`. Dış basınç farkı sıfır. `8(1−(Q/0,05)²) = [ρK/(2A²)+k]Q²` (Pa). `k` filtresiz 0, filtreyle 3000 Pa·s²/m⁶. Pozitif analitik kök ile tarayıcıdaki `operatingPoint` çözümü kıyaslanır. Profil fanına ait üretici ölçümü kullanılmaz.

## 2 · Başka çözücüyle kıyas

| Koşul | Tarayıcı | OpenFOAM 1912 arşivi | n | Karşılaştırılabilir hata |
|---|---:|---:|---:|---|
| [Tek fan](../../studio8/results/channel.json) | 26,1 L/s | 34,4 L/s | 1 çift | — nitel |
| [Filtreli fan](../../studio8/results/filter.json) | 23,3 L/s | 28,6 L/s | 1 çift | — nitel |
| [Radyatör, 65 W](../../studio8/results/radiator-long.json) | eşleşme yok | 23,2 °C çıkış | 1 arşiv | — |
| [Tam kasa, 510 W](../../studio8/results/graded48.json) | eşleşme yok | 58,0 °C GPU blok | 1 arşiv | — |

Filtre iki çözümde de debiyi düşürüyor. Tek katsayılı kayıp modeli, 360 × 120 × 120 mm kanaldaki duvar ve açıklık koşullarını birebir temsil etmiyor. Isıl örneklerde sınır koşulları ve çıktı tanımları eşlenmedi. GPU blok ortalaması; giriş havası, çekirdek veya sıcak nokta sensörüyle karşılaştırılamaz. Burada yalnız yayımlanmış JSON özetleri okunmuştur. Yeni OpenFOAM koşuları ve ağ bağımsızlığı değerlendirmesi [ayrı rapordadır](foam.md). Tek koşudan tekrarlanabilirlik veya sensör belirsizliği hesaplanamaz.

## 3 · Fiziksel deney

| Bağımsız kayıt | n | Model − deney | A1–A2 yayılımı | Sensör sınırı | Durum |
|---|---:|---:|---:|---:|---|
| Koşulları ve sensör konumu doğrulanmış ölçüm | 0 | — K | — K | — K | **BLOCKED** |

[Ölçüm formunu](../measurement.md) izleyin. Koruma ayarlarını açık tutun; sıcaklık uyarısında durun. Aynı kasa, panel, sensör konumu, yük ve kararlı süreyle A1'i kaydedin. B'de yalnız bir fanın hızını değiştirin. A2'de ilk hıza dönün. Üç satır iki temel tekrar ve tek değişikliktir; istatistiksel güven yüzdesi çıkarılmaz.

1. [Şablonu](measurements.csv) indirin. Her dosya tek deneydir: UTF-8, en fazla 16 KiB, sabit başlık, sırayla `A1,B,A2`, virgül ayraç ve ondalık nokta. Tırnaklı alan, formül, boş etiket ve kimlik bilgisi kullanmayın. Etiketleri harf veya rakamla başlatın (en fazla 64 karakter).
2. Gerçek gözlemde `source=measured`; örneklerde `synthetic`. Ayar için `set=calibration`; aynı veriyi bağımsız `validation` olarak tekrar kullanmayın. Her satıra aynı kasa, fan konumu, sensör adı, yük ve sınırları yazın. CSV yerel olarak okunur; profile yazılmaz ve fiziksel kabulü otomatik değiştirmez.
3. `fan_rpm`: 0–30000 tam sayı; `room_C`: 10–40; `sensor_C`: oda–150; `cpu_W`: 0–400; `gpu_W`: 0–700; `steady_min`: 0'dan büyük, en fazla 1440. Bunlar içe aktarma aralıklarıdır. Güvenli çalışma sınırları için donanım üreticisini izleyin.
4. `sensor_bound_K` ve `room_bound_K` için cihazların belgelenmiş pozitif mutlak hata sınırlarını girin. Son iki sütun aynı nicelik için önceden hesaplanan işaretli model farkı ve farkın pozitif belirsizlik sınırıdır. Dayanak yoksa ikisini de boş bırakın. CSV'deki bu değerler kullanıcı beyanıdır; etkin profil otomatik eşleştirilmez.
5. Her satırda `θ = sensör − oda`. `Δ = θB − (θA1 + θA2)/2`; tekrar farkı `|θA2 − θA1|`; hata `Δmodel − Δ`. Bağımsızlık varsaymadan en kötü cihaz sınırı `2 × (sensör sınırı + oda sınırı)` olur. `|Δ|` tekrar farkı, cihaz veya model sınırlarından herhangi birini aşmazsa seçim belirsizdir. Model kendi sınırını aşmıyorsa, yönler farklıysa, güç değişmişse veya veri sentetik, kalibrasyon ya da eksik model bilgisi içeriyorsa da tercih bildirilmez.

Sentetik örnekte `Δ=0,5 K`, tekrar farkı `0,2 K`, cihaz sınırı `0,6 K`, varsayımsal model sınırı `1,0 K`. Bu sayılar fiziksel sonuçlara ve başka profillere taşınmaz.

**Tekrar:** Birleşik `pcCaseAirflow/studio` dizininde, `../../profiles` mevcutken `node --test validation.test.js`. Sabit girdiler, rastgele tohum yok. Sıfır yük, kapalı yol, durmuş fanlar, tek yönlü fanlar, düşük debi, artan ortam, sınırlı güç, radyatör, O11D, analitik referanslar ve CSV sınırları sınanır.
