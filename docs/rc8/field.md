# RC4.3 / RC6 · Alanın anlamı

| Kaynak | Girdi → sonuç | Kapsam |
|---|---|---|
| Hızlı ağ | RPM, tahmini P–Q, filtre ve kaçak → Pa, CFM; yük ve ortam → tahmini °C | Sabit basınçlı bölmeler, yerel hız çözümü yok. Galeri okları şematik. |
| 3B önizleme | Fanın ağdaki debisi, yönü, ızgara, bloklar, ısı kaynakları → birimsiz hız, basınç ve ısı göstergeleri | Yapay sıkıştırılabilirlik; 5 × çözünürlük adımı. Direnç ve debi tekrar birlikte çözülmez. Göbek katı, disk hızı dayatılır, delikler basitleştirilir. |
| OpenFOAM | Kayıtlı geometrinin portları, güç, ortam, akı → debi, artık, blok °C | [Arşiv](../results.md) değişen düzene kendiliğinden uyarlanmaz. Blok sıcaklığı çekirdek veya hotspot sensörü değildir. |
| Donanım | Sensör, süre, ortam, güç, RPM, tekrar | Kullanıcı ölçümü gerektirir. Simülasyondan türetilemez. |

Sağ el koordinatlarında rotor normali ve teğet bileşen ayrı hesaplanır. Dönüşü ters çevirmek kendiliğinden egzoza geçirmez. Hız girdisi 0,22; güncellenen akış bileşeni ±0,24 ile sınırlanır. Açık adımın taşınım ve difüzyon ağırlıklarının toplamı büyük hızlarda 1'i aşabilir. Doygunluk, sonlu sonuç veya sabit adım sayısı yakınsama kanıtı değildir. 16–96 tam sayı ızgara, sonlu alan ve iptal denetimleri kullanılır. Türbülans şiddeti hesaplanmaz.

Hız normu <0,005 olan boş hücre düşük hızlıdır. Girdap göstergesi yerel ayrık rotasyonun büyüklüğüdür. Katı komşuluğunda ve kenarlarda nicel yorumlanamaz. Bir girişin ters yönüne dönen iz yalnız geri dolaşım adayıdır. Bileşenlere ulaşmadan egzoza giden iz kısa devre adayıdır. Geçiş süresi, hava yaşı ve yeniden emiş oranı çıkarılmaz. Parçacıklar sabit alanda hareket eder.

## Tekrar

`field.test.js`, CPU, uzun eksen 24, 120 adım, seed 771992. İlk RED: O11D alt arka başlangıcı r=16,725 mm, göbek r=20,75 mm. Hücre içi rastgele kayma artık yerel halkayı terk ederse geçerli hücre merkezine dönüyor. Hız alanı değişmiyor. Geçerli iz en az üç nokta; uzun iz başlangıcından ≥30 mm uzaklaşıyor. Bunlar ekran pikseli veya kamera görünürlüğü sayısı değildir.

| Profil | Deneme | Geçerli | Uzun | Erken katı temas | Katı geçişi |
|---|---:|---:|---:|---:|---:|
| O11D | 95 | 95 | 95 | 0 | 0 |
| SUP01 | 95 | 75 | 58 | 20 | 0 |
| Mini V2 | 95 | 93 | 89 | 2 | 0 |
| Vision M | 95 | 95 | 95 | 0 | 0 |
| APNX V2 | 95 | 95 | 93 | 0 | 0 |

## Kamera deneyi

[Tarayıcı kaydı](traces.json), Chrome 159, 1920×1080, DPR 1, ürün kamerası, CPU, uzun eksen 32, 160 adım, arayüz tohumu 77. Her profil için 95 başlangıç. Bir izin art arda iki görünür noktası arasında en az bir CSS pikseli varsa ve ikinci nokta tuval içindeyse görünür sayıldı. Bu ölçü çizgilerin birbirini örtmesini değerlendirmez.

| Profil | Geçerli | Görünür | Erken katı teması |
|---|---:|---:|---:|
| O11D | 95 | 82 | 0 |
| SUP01 | 91 | 51 | 4 |
| Mini V2 | 95 | 90 | 0 |
| Vision M | 95 | 80 | 0 |
| APNX V2 | 95 | 94 | 0 |

Toplam 471 geçerli izden 397’si bu kameradan görüldü. Retlerin tamamı SUP01’deki dört erken katı temasıdır. Yukarıdaki 24 hücreli deney farklı girdiler kullanır.
