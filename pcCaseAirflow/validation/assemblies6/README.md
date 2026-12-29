# Örnek sistemler · OpenFOAM 1912

**14 ağ denetimi geçti. 2 çözüm artık eşiğini sağladı.** Her örnekte en uzun kenar 36 hücre, k–ω SST, 1.500 SIMPLE iterasyonu ve sabit debi kullanıldı. Son 200 adımda altı denklemin en yüksek ilk artığı 10⁻⁵ altında olmalı. Eşik aşılırsa sıcaklıklar yalnızca son iterasyonun tanısal çıktısıdır.

Kutu geometrisi ve sabit akışta ısı hesabı kullanıldı. Tek bir ağda yakınsama, ağ bağımsızlığını veya fiziksel doğruluğu göstermez. Çıkış değeri debi ağırlıklı hava sıcaklığıdır. Donanımlar ve yükler farklı olduğu için bu tablo kasa sıralaması amacıyla kullanılamaz.

[Profiller ve 4K görüntüler](../../../Airflow_Studio_6_Profiller/README.md) · [Yöntem](../README.md) · [O11D ağ çalışması](../SONUCLAR.md) · [JSON](../series6.json)

| Sistem ve sonuç | Hava hücresi | Yük (W) | Tepe artık | Denklem / adım | Eşik | ΔQ/Q | Çıkış (°C) | Kayıtlar |
|---|---:|---:|---:|---|---|---:|---:|---|
| [Lian Li A3-mATX](a3/result.json) | 12988 | 300 | 2.419e-02 | p / 1308 | Geçemedi | 7.55e-04 | 28.744 | [Ağ](a3/log.checkMesh) · [Artıklar](a3/residuals.csv) · [Kesit](a3/slice.csv) |
| [Lian Li O11 VISION COMPACT](compact/result.json) | 26921 | 300 | 4.530e-02 | p / 1391 | Geçemedi | 8.39e-04 | 27.137 | [Ağ](compact/log.checkMesh) · [Artıklar](compact/residuals.csv) · [Kesit](compact/slice.csv) |
| [Lian Li Lancool 207 Digital](d207/result.json) | 20218 | 300 | 1.382e-07 | p / 1301 | Geçti | 2.41e-09 | 26.403 | [Ağ](d207/log.checkMesh) · [Artıklar](d207/residuals.csv) · [Kesit](d207/slice.csv) |
| [Lian Li LANCOOL 217 INF](inf217/result.json) | 18728 | 300 | 1.696e-04 | p / 1302 | Geçemedi | 1.68e-06 | 24.771 | [Ağ](inf217/log.checkMesh) · [Artıklar](inf217/residuals.csv) · [Kesit](inf217/slice.csv) |
| [Lian Li Lancool 207](l207/result.json) | 20218 | 300 | 2.801e-07 | p / 1301 | Geçti | 4.58e-09 | 26.403 | [Ağ](l207/log.checkMesh) · [Artıklar](l207/residuals.csv) · [Kesit](l207/slice.csv) |
| [Lian Li LANCOOL 217](l217/result.json) | 18849 | 300 | 3.419e-02 | p / 1423 | Geçemedi | 3.09e-04 | 26.181 | [Ağ](l217/log.checkMesh) · [Artıklar](l217/residuals.csv) · [Kesit](l217/slice.csv) |
| [Lian Li O11D MINI V2](mini2/result.json) | 23884 | 300 | 2.316e-02 | p / 1497 | Geçemedi | 3.75e-04 | 28.191 | [Ağ](mini2/log.checkMesh) · [Artıklar](mini2/residuals.csv) · [Kesit](mini2/slice.csv) |
| [Lian Li O11D EVO RGB](o11d/result.json) | 24481 | 510 | 7.002e-05 | p / 1301 | Geçemedi | 1.86e-08 | 30.511 | [Ağ](o11d/log.checkMesh) · [Artıklar](o11d/residuals.csv) · [Kesit](o11d/slice.csv) |
| [Lian Li SUP01](sup01/result.json) | 11158 | 510 | 4.798e-02 | p / 1466 | Geçemedi | 1.70e-03 | 28.788 | [Ağ](sup01/log.checkMesh) · [Artıklar](sup01/residuals.csv) · [Kesit](sup01/slice.csv) |
| [Lian Li Vector V100](v100/result.json) | 17972 | 300 | 4.788e-05 | p / 1301 | Geçemedi | 1.36e-07 | 27.147 | [Ağ](v100/log.checkMesh) · [Artıklar](v100/residuals.csv) · [Kesit](v100/slice.csv) |
| [Lian Li O11 Vision](vision/result.json) | 25648 | 510 | 2.599e-02 | p / 1393 | Geçemedi | 5.39e-05 | 31.898 | [Ağ](vision/log.checkMesh) · [Artıklar](vision/residuals.csv) · [Kesit](vision/slice.csv) |
| [Lian Li O11 VISION-M](vm/result.json) | 25919 | 300 | 1.495e-05 | p / 1301 | Geçemedi | 4.07e-09 | 26.453 | [Ağ](vm/log.checkMesh) · [Artıklar](vm/residuals.csv) · [Kesit](vm/slice.csv) |
| [Lian Li O11 VISION-M Digital](vmd/result.json) | 25919 | 300 | 1.495e-05 | p / 1301 | Geçemedi | 4.07e-09 | 26.453 | [Ağ](vmd/log.checkMesh) · [Artıklar](vmd/residuals.csv) · [Kesit](vmd/slice.csv) |
| [Lian Li O11 Dynamic EVO XL](xl11/result.json) | 23964 | 510 | 3.693e-05 | p / 1301 | Geçemedi | 4.61e-07 | 30.529 | [Ağ](xl11/log.checkMesh) · [Artıklar](xl11/residuals.csv) · [Kesit](xl11/slice.csv) |

## Yakınsama kontrolü

İlk seride eşiği aşan 12 sistem aynı ağ ve yükle, 4.500 iterasyon ve düşük gevşetme katsayılarıyla incelendi. **3 kontrol eşiği geçti.** O11D için aynı girdiye sahip `relax6-36` arşivi kullanıldı. İterasyon sayısı ve katsayılar birlikte değiştiği için fark tek başına bir ayara bağlanamaz. Önceki sonuçlar yukarıda korunur. İki serideki farklı donanımlar, kasaların performansını doğrudan karşılaştırmaya elverişli değildir.

| Sistem ve kontrol sonucu | Tepe artık | Denklem / adım | Eşik | ΔQ/Q | Çıkış (°C) | Kayıtlar |
|---|---:|---|---|---:|---:|---|
| [Lian Li A3-mATX](a3/control/result.json) | 2.271e-02 | p / 4500 | Geçemedi | 3.06e-04 | 28.719 | [Ağ](a3/control/log.checkMesh) · [Artıklar](a3/control/residuals.csv) · [Kesit](a3/control/slice.csv) |
| [Lian Li O11 VISION COMPACT](compact/control/result.json) | 4.870e-02 | p / 4419 | Geçemedi | 4.15e-04 | 27.131 | [Ağ](compact/control/log.checkMesh) · [Artıklar](compact/control/residuals.csv) · [Kesit](compact/control/slice.csv) |
| [Lian Li LANCOOL 217 INF](inf217/control/result.json) | 1.059e-05 | p / 4322 | Geçemedi | 1.17e-07 | 24.771 | [Ağ](inf217/control/log.checkMesh) · [Artıklar](inf217/control/residuals.csv) · [Kesit](inf217/control/slice.csv) |
| [Lian Li LANCOOL 217](l217/control/result.json) | 2.700e-02 | p / 4301 | Geçemedi | 1.56e-04 | 26.183 | [Ağ](l217/control/log.checkMesh) · [Artıklar](l217/control/residuals.csv) · [Kesit](l217/control/slice.csv) |
| [Lian Li O11D MINI V2](mini2/control/result.json) | 2.216e-04 | p / 4360 | Geçemedi | 2.28e-06 | 28.189 | [Ağ](mini2/control/log.checkMesh) · [Artıklar](mini2/control/residuals.csv) · [Kesit](mini2/control/slice.csv) |
| [Lian Li O11D EVO RGB](../relax6-36/result.json) | 1.723e-08 | p / 4333 | Geçti | 6.56e-10 | 30.519 | [Ağ](../relax6-36/log.checkMesh) · [Artıklar](../relax6-36/residuals.csv) · [Kesit](../relax6-36/slice.csv) |
| [Lian Li SUP01](sup01/control/result.json) | 2.341e-02 | p / 4500 | Geçemedi | 1.05e-03 | 28.269 | [Ağ](sup01/control/log.checkMesh) · [Artıklar](sup01/control/residuals.csv) · [Kesit](sup01/control/slice.csv) |
| [Lian Li Vector V100](v100/control/result.json) | 6.204e-08 | p / 4301 | Geçti | 3.23e-10 | 27.147 | [Ağ](v100/control/log.checkMesh) · [Artıklar](v100/control/residuals.csv) · [Kesit](v100/control/slice.csv) |
| [Lian Li O11 Vision](vision/control/result.json) | 2.333e-02 | p / 4457 | Geçemedi | 9.33e-05 | 31.899 | [Ağ](vision/control/log.checkMesh) · [Artıklar](vision/control/residuals.csv) · [Kesit](vision/control/slice.csv) |
| [Lian Li O11 VISION-M](vm/control/result.json) | 1.619e-02 | p / 4313 | Geçemedi | 3.08e-04 | 26.455 | [Ağ](vm/control/log.checkMesh) · [Artıklar](vm/control/residuals.csv) · [Kesit](vm/control/slice.csv) |
| [Lian Li O11 VISION-M Digital](vmd/control/result.json) | 1.619e-02 | p / 4313 | Geçemedi | 3.08e-04 | 26.455 | [Ağ](vmd/control/log.checkMesh) · [Artıklar](vmd/control/residuals.csv) · [Kesit](vmd/control/slice.csv) |
| [Lian Li O11 Dynamic EVO XL](xl11/control/result.json) | 7.897e-06 | p / 4411 | Geçti | 1.43e-07 | 30.531 | [Ağ](xl11/control/log.checkMesh) · [Artıklar](xl11/control/residuals.csv) · [Kesit](xl11/control/slice.csv) |
