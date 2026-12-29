# Airflow Studio 6.0 · Sayısal doğrulama

**Karar:** İki fan yerleşimini karşılaştırmak için aynı oda sıcaklığını ve yükü kullanın. Mutlak sıcaklık, basınç ve debi değerlerini cihaz ölçümü olarak kullanmayın. Hücre boyutunu değiştirmek rotor basıncını belirgin ölçüde değiştiriyor. Üretici CAD verisi kasanın biçimi hakkında bilgi verir; soğutmanın doğruluğu ayrıca ölçülmelidir.

[Deney tablosu](SONUCLAR.md) · [Katalog ve ölçü kaynakları](../studio/Database/README.md) · [Uygulama kılavuzu](../studio/KILAVUZ.md)

## Hangi veri nereden geliyor?

| Ekran / çıktı | Hesap | Sınırı |
|---|---|---|
| Ana panel ve mühendislik editörü | Fan ve pompa eğrileri, basınç kayıpları, kaçak, ısıl direnç ve enerji dengesi | Isı aktarım katsayıları, sızıntı, fan yüklemesi ve karışım yaklaşık. Ana görünümdeki akış çizgileri temsilî. |
| 3B akış → Kesit → Kasada izle | CPU veya WebGPU üzerinde aynı hücre denklemleri ve hesaplanmış akış izleri | Boyutsuz alanlar. Mesh, ince kanatları ayrı ayrı çözmez. Sınırlı adım sayısı yakınsamayı garanti etmez. |
| Dijital ikiz → Kasa CFD | OpenFOAM 1912, `simpleFoam` k–ω SST ve sabit akışta SciPy eşlenik ısı çözümü | Sabit fan debileri ve kutu geometrileri. Sıcaklıklar hız alanına geri beslenmez. Arşivdeki referans deney mevcut taslakla değişmez. |
| OpenFOAM rotor dosyası | Tek bir fanın sabit giriş hızlı halkasal kanal deneyi | Kasa, filtre, radyatör, fan destek kolları ve motor ayrıntıları yok. Debi giriş koşulu olarak verilmiştir. |
| Eski OpenFOAM çalışma dosyası | Standart mid-tower ve hazır ağlar | Yeni O11D modeline veya düzenlenmiş geometrilere bu ağlar uygulanamaz. |

### Hızlı model

- [engine.js](../studio/engine.js) ve [engineering.js](../studio/engineering.js) içindeki basınç modeli `P = P₀ r² [1 − (Q / (Q₀ r))²]` kullanır. `r` devir oranıdır. Yuvaya verilen P–Q tablosu varsa tablonun doğrusal ara değerleri önceliklidir. Geometri düzenlendiğinde üç yarıçaptan türetilen göreli yükleme katsayısı tahmini eğriyi değiştirir. Çift fan aynı debide iki basınç katkısı verir. 1 CFM = 0,00047194745 m³/s.
- Kare dizilim için açık alan oranı `φ = π/4 × (çap/adım)²`. Sistem direnci panel, filtre, kasa basıncı ve varsa radyatör kaybını içerir. Finlerde `Δp = a u + b u²` (Darcy–Forchheimer); `a` aralık ve viskoziteye, `b` açıklığa ve açıya bağlıdır. Fanın çalışma noktası ve kasa basıncı ayrı ikiye bölme döngüleriyle bulunur. Giriş ve egzoz farkı kaçak modeline gider.
- İki fin yüzü hesaba katılır. Etkin alan için `tanh(M)/M` kanatçık verimi ve açı çarpanı kullanılır. `R_m = kalınlık / (iletkenlik × temas alanı)` macun direncidir. Isı boruları, buhar odası ve finlerin katalogdaki başlangıç durumuna göre değişimi referans ısıl dirence eklenir. Isı borularının faz değişimi doğrudan çözülmez.
- Su özellikleri sabittir: yoğunluk 997 kg/m³, özgül ısı 4.180 J/(kg·K), dinamik viskozite 0,00089 Pa·s. Hortum ve paralel kanallarda Darcy–Weisbach kaybı, yerel kayıplar ve blok direnci toplanır. Reynolds sayısına göre `64/Re` ile `0,3164/Re^0,25` arasında geçiş yapılır. Pompa eğrisiyle kesişimden debi, `P = ṁ cₚ ΔT` ile blok sıcaklık farkı bulunur. Radyatör etkinliği basitleştirilmiş bir ısı eşanjörü yaklaşımıdır. Antifriz karışımı veya ölçülmüş pompa eğrisi varsayılmamıştır.
- Örnek profilde filtre deliği 1,9 mm, soğutucu 19 FPI, pompa 2.500 RPM, arka fan kökü 45°, Y kaydırması −4 mm seçildi. Hesaplanan 1,04755 L/dk ve 16,3715 kPa ile blok ısı dengesi 65 W çıktı. Arka fan için 25,75262 CFM ve 4,26542 Pa tahmin edildi. Aynı debiden giriş hızı türetilerek [rotor girdisi](rotor-cleaneditor5/input.json) oluşturuldu. Bu yolla elde edilen kanal basıncı, montajdaki fanın katalog eğrisini doğrulamaz.
- [Analitik kontroller](../studio/v5.test.js): 4, 6 ve 9 mm iç çapta 0,05, 0,10 ve 0,25 L/dk debiler için Reynolds sayısı 2.000'in altında kaldı. İki hortumun toplam uzunluğuna 0,5 m ekleyip diğer kayıpları fark alarak iptal ettik. Dokuz durumda ek kayıp `128 μ ΔL Q / (π D⁴)` Hagen–Poiseuille çözümüyle 10⁻⁹ Pa toleransında eşleşti. Finlerde 1,8 mm açıklık, %90 boşluk oranı ve 1 Pa basınç farkı için doğrusal kayıp terimi paralel plakalar arasındaki parabolik hız profiliyle karşılaştırıldı. Bu denetimler ideal laminer akışla sınırlıdır.

### CPU / WebGPU karşılaştırması

[volume.js](../studio/volume.js) üçgen–hücre kesişimi, yönlü gözenekli direnç, halkasal fan kuvveti, girdap, hız farkına bağlı yayınım ve katı–hava ısı alışverişi içerir. Katı tarafında komşu hücrelerle ısı iletimi basitleştirilmiştir. Tam ölçekli eşlenik ısı transferi ve türbülans çözümü bu ekranda bulunmaz. İnce açıklıklar kaba hücrelerle kapanabilir. Görsel detay denetimi ile hesap ağı ayrı ayarlardır.

Chrome'da her profil için 160 adım, referans CPU. Etiketsiz hava hücrelerinde `Σ|WebGPU − CPU| / Σ|CPU|`; hızda vektör normu kullanıldı. `1e−4` eşiği iki uygulama arasındaki fark içindir.

| Profil | Ağ | Hız | Isı | Basınç |
|---|---|---:|---:|---:|
| Standart kasa | 31 × 32 × 15 | 1,7073e−7 | 2,0003e−7 | 7,5416e−7 |
| O11D, GPU finleri 25°, radyatör −11° | 32 × 32 × 19 | 5,0095e−7 | 1,1547e−7 | 9,2288e−7 |
| Aynı O11D, ikiz, kablo ve laboratuvar eğrisi seçimi | 32 × 32 × 19 | 5,9508e−7 | 1,0135e−7 | 1,0123e−6 |

## Kasa deneyini tekrarlama

1. `pcCaseAirflow` klasöründe [referans girdisini](case6.json) kullanın. Kendi denemeniz için **Dijital ikiz → Kasa CFD → Taslağın kasa CFD girdisini indir** ile ayrı dosya oluşturun. Eski `Studio_CFD.bat` bu şemayı kullanmaz. Tarayıcıdaki model ile dış çözücü arasında yalnız seçilmiş boyutlar, çalışma noktaları, etkin alan ve yükler aktarılır.
2. Bash altında OpenFOAM 1912 ve Python 3 ile aşağıdaki komutları çalıştırın. Her seferinde yeni hedef klasörleri seçin. Uzun kenardaki hücre sayısını 26, 36 veya 48 yaparak diğer ağları üretin. `--steps 1500` ile ilk seri tekrarlanabilir. `--conservative` yalnız SIMPLE gevşetme katsayılarını değiştirir.

```bash
bash case6.sh validation/case6.json ~/test-long6-36 36 --steps 4500
bash case6.sh validation/case6.json ~/test-long6-38 38 --steps 4500
bash case6.sh validation/case6.json ~/test-relax6-36 36 --steps 4500 --conservative
```

3. NumPy ve SciPy kurulu Python ile ısıl sistemi çözün. Linux için `python3 case6_heat.py ~/test-long6-36 validation/test-long6-36` örneğini kullanın. Windows'ta aynı komuttaki ilk yolu `\\wsl.localhost\Ubuntu\home\KULLANICI\test-long6-36` olarak değiştirin. Arşivdeki yedi uzun deneyin ısıl sonuçlarını OpenFOAM kurulumu olmadan tekrar hesaplamak için:

```text
python case6_heat.py --replay validation/long6-26 validation/long6-36 validation/long6-38 validation/long6-48
python case6_heat.py --replay validation/relax6-26 validation/relax6-36 validation/relax6-48
```

Bu komutlar sıkıştırılmış `flux.json.gz` ve `log.simpleFoam.gz` dosyalarının açılmış içeriklerini SHA-256 ile kontrol eder. Yeniden çözülen sıcaklık, enerji dengesi, debi ve kesit `result.json` ve `slice.csv` ile karşılaştırılır. Tekrar hesaplama yeni bir akış çözümü veya bağımsız fiziksel deney sağlamaz.

### Örnek sistemler

[Kasa bazında deneyler](assemblies6/README.md) için [örnek profil](../../Airflow_Studio_6_Profiller/README.md) başına ayrı bir `simpleFoam` çalışması yapıldı. 36 hücrelik uzun kenar ve 1.500 iterasyon kullanıldı. CPU hava soğutucusu bulunan sistemlerde ek fin alanı CPU bloğuna uygulanır. GPU için de aynı 34 W/(m²·K) yaklaşımı geçerlidir. Donanımlar ve fan debileri farklıdır. `assemblies6/mini2.log` ilk ağ denetimini, `assemblies6/mini2/log.checkMesh` akış çözümünün ağ denetimini içerir. Tek kasayı tekrarlama örneği:

```bash
bash case6.sh validation/assemblies6/mini2.json ~/test-mini2-36 36 --steps 1500
python3 case6_heat.py ~/test-mini2-36 validation/test-mini2-36
python3 case6_heat.py --replay validation/assemblies6/mini2
bash case6.sh validation/assemblies6/mini2.json ~/test-mini2-control 36 --steps 4500 --conservative
python3 case6_heat.py ~/test-mini2-control validation/test-mini2-control
python3 case6_heat.py --replay validation/assemblies6/mini2/control
```

`python case6_series.py` üretim arşivindeki girdi eşleşmesini, ağ günlüğünü, akı ve çözücü günlüğünün SHA-256 değerlerini, altı denklemin tüm artıklarını ve kesit boyutlarını denetler. [Özet](series6.json) ve [deney tablosunu](assemblies6/README.md) günceller. Çevrimdışı uygulamaya aktarım için ardından `studio` içinde `npm run desktop` gerekir.

İlk seride eşiği geçemeyen 12 sistemin kontrol serisi aynı çözünürlükte 4.500 iterasyon ve `--conservative` ile üretildi. O11D kontrolü `relax6-36` altındadır. Toplam [26 kaydın](assemblies6/README.md) kesitleri, enerji ve debi sonuçları doğrulandı. [Katı bazında geometri denetimi](CAD6.md) tarayıcı geometrisini kapsar. Arşivdeki kutu çözümleri sadeleştirilmiş üçgenleri kullanmaz.

### O11D referans deneyinin koşulları

- [Ağ ve akış](../case6.py): 478 × 471 × 290 mm hacim içinde dört katı blok. Her fanın halka alanına sabit normal hız verilir. Arka açıklık sıfır referans basıncında kalan debiyi dengeler. Duvarlarda kaymama, sabit viskozite 1,52×10⁻⁵ m²/s ve birinci dereceden akış yönlü taşınım kullanılır. `checkMesh` tek bağlantılı akışkan bölgesi ve `Mesh OK.` gerektirir. Basınç aralığı `(max(p)−min(p)) × 1,196` Pa'dır; fan statik basıncı olarak kullanılamaz.
- [Isı aktarımı](../case6_heat.py): hücrelerde akışkan iletkenliği `0,026 + 1204 νₜ / 0,85` W/(m·K). CPU, GPU, PSU ve kart blokları için sırasıyla 150, 55, 4 ve 1,5 W/(m·K) varsayılır. Komşu hücreler arasında harmonik iletkenlik ve ortak yüzey akısı kullanılır. GPU'nun ek fin alanı için 34 W/(m²·K); AIO için 20 ve 35 W/K bağlantılı tek sıvı düğümü kullanılır. PSU iç fanı, bellek yongaları, gerçek metal temasları, kablo/hortum geometrisi, tekil kanatlar ve radyasyon çözülmez.
- Isı girişine 510 W verilir. Çıkış hesabı `1204 Qçıkış (Tçıkış−Tgiriş)` W. Kütle dengesizliği sabit yoğunlukta `|Qçıkış/Qgiriş−1|`. Değerler küçük olsa da ağ inceliği ve model kabulleri ayrıca incelenmelidir. [Sonuçlar ve karşılaştırmalar](SONUCLAR.md).

## Rotor deneyini tekrarlama

WSL içindeki Debian OpenFOAM 1912, yama 200626, tek işlem, 64 bit skaler. [Başlatıcı](../rotor_run.sh) `checkMesh` PATH üzerinde yoksa bu makinedeki `~/airflow-studio-foam1912/usr` dizinini kullanır. OpenFOAM HTML veya EXE içine gömülmez. Komutlar `pcCaseAirflow` klasöründen çalışır. Her hedef yeni bir klasör olmalıdır.

```bash
bash rotor_run.sh config/rotor_example.json ~/rotor-test-mrf --steps 600 --sst
bash rotor_run.sh config/rotor_example.json ~/rotor-test-fine --steps 600 --sst --refine 2
bash rotor_run.sh config/rotor_example.json ~/rotor-test-moving --mode moving --steps 4616 --sst
bash rotor_run.sh validation/rotor-cleaneditor5/input.json ~/rotor-test-editor --steps 600
python3 rotor_report.py ~/rotor-test-mrf ~/rotor-test-fine ~/rotor-test-moving ~/rotor-test-editor
```

`--sst` çıkarılırsa laminer model kullanılır. Sadece girdi ve ağı üretmek için `python3 rotor_foam.py config/rotor_example.json ~/rotor-setup --steps 600` yeterlidir. Kendi tasarımınız için editörden indirilen `rotor.json` dosyasını ilk parametre yapın. Rotor hızı ve kesit alanı farklıysa aynı adım sayısı bir tam tura karşılık gelmeyebilir.

### Ağ ve yorumlama

1. Örnek 120 × 25 mm, beş kanat, 42 mm göbek, 0,8 mm uç boşluğu, 1.300 RPM, 1,5 m/s giriş. Laminer veya k–ω SST; SST'de giriş türbülans şiddeti %5 varsayılır. `simpleFoam` dönen referans sistemi (MRF) ile 600 iterasyon yapar. `pimpleFoam` bütün halkasal ağı rijit döndürür; dış cidarın mutlak hızı sıfırdır. Bu düzen bağımsız kayan rotor–stator arayüzü içermez.
2. Yüzeyler basamaklıdır. İlk ağlarda `checkMesh` son satırda `Mesh OK.` yazmasına rağmen kanatlarda ortak kenar ve `nonManifoldPoints` bildirdi. İlk deneyleri karşılaştırma amacıyla koruduk; sadece `--legacy-staircase` ile tekrar üretilebilirler. Güncel üretici, çapraz temaslarda kanada yakın hücreyi doldurur ve kontrol hâlâ sorun bulursa çözücüyü başlatmaz. Bu işlem yerel kanat kalınlığını değiştirebilir. Uç boşluğu iki çözünürlükte de ayrı tek bir radyal hücre katmanıdır.
3. [Raporlayıcı](../rotor_report.py) giriş/çıkış `phi` yüz akılarını toplar. Bağıl fark `|Qçıkış / Qgiriş − 1|`. Çıkış referansı sıfır; statik artış, giriş sahibi hücrelerin alan ağırlıklı kinematik basıncının −1,196 kg/m³ ile çarpımıdır. `pressure_residual` son basınç çözümünün başlangıç artığıdır. Küçük akı farkı tek başına basınç yakınsaması sağlamaz. SST için `k`, `omega`, `nut` alanları; hareketli ağ için ilk noktanın analitik dönüşü ve en yüksek Courant sayısı denetlenir.
4. 4.616 adım, 0,04616 s ve 1,000133 tur boyunca başlatma geçişi görülür. Son basınç anlıktır; periyodik rejimin tur ortalaması olarak kullanılmamalıdır. En az üç sistematik ağ, çoklu tur ortalamaları, duvar çözünürlüğü ve bağımsız deney verisi olmadan ağdan bağımsızlık veya ürün doğruluğu ileri sürülemez.

## Dosyalar ve kontroller

`pcCaseAirflow` içinde `python validation_report.py` [dört sayfalık mühendislik raporunu](../../Airflow_Studio_6_Dogrulama.pdf) mevcut çözüm arşivleri, STEP kontrolleri, laboratuvar karşılaştırması ve O11D görüntüsünden üretir. Python ortamında NumPy, PyMuPDF ve Pillow; sistemde Segoe UI veya DejaVu Sans gerekir. [Tek sayfalık profil raporu](../../Airflow_Studio_6_O11D.pdf) uygulamanın hızlı modelini gösterir.

`studio` içinde `node verify-measurements.cjs` sentetik sensör verileriyle otomatik ve tek örnek kaydını, CSV/JSON indirmeyi, kalibrasyonu, sensör kaybını, bağlantı hatasını ve istek iptalini sınar. `python assembly_images.py KLASÖR` Chrome'un kaydettiği 14 görüntüyü katalog kimlikleriyle eşleştirir, çözünürlüğü ve çerçeveyi denetler, 4K dosyaları ve toplu görünümü günceller.

Her rotor deneyi dizininde `input.json`, `log.checkMesh`, `result.json`, son çözücü adımı `last-step.txt` ve tam günlük/başlangıç noktaları SHA-256 özetli `run.json` bulunur. Tam çözüm alanları bu makinede WSL kullanıcı dizininde korunur. Tekrar üretilen çözümleri arşivlemek için `python3 validation/archive.py ~/rotor-test-mrf` çalıştırılabilir. Bir deney klasörü aynı adla güncellenirse önce mevcut arşivi yedekleyin.

`pcCaseAirflow` altında `python -m unittest discover -s tests -v`; `studio` altında `npm test`. `node assembly-examples.mjs` [14 örnek profili](../../Airflow_Studio_6_Profiller/README.md) ve bunlardan türetilen [kutu modeli girdilerini](assemblies6/) yeniden yazar. Uzun kenarda 36 hücreyle `bash case6.sh validation/assemblies6/mini2.json ~/test-mini2 36 --mesh-only` komutu bir ağ oluşturur ve `checkMesh` çalıştırır. Her örneğin aynı adlı `.log` dosyası ağ denetimini içerir. Bu adımda akış ve sıcaklık çözülmez.

Chrome ve `playwright-core` erişilebilirken `node verify-editor.cjs` eski profil ve rotor girdisini, `node verify-twin.cjs` ikiz ekranlarını, 14 CAD profilini ve çıktıları sınar. İkinci komut teslim klasöründeki O11D örnek profilini, PNG, PDF ve P12 Max karşılaştırmasını yeniden yazar. `AIRFLOW_SCENES` ile mevcut bir klasör seçilirse kasa görselleri de kaydedilir. `node compare-webgpu.mjs` çözücüleri ayrı ve boş bir sayfada karşılaştırır. `AirflowStudio.exe --check` yerel HTML, `/hardware` ve `/sensors` uçlarını denetler. Sensör bulunmadığında boş liste geçerlidir.
