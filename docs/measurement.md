# Did the fan change help? · Fan değişikliği işe yaradı mı?

[English gallery](https://niqhtdevil35.github.io/airflow-studio/?lang=en) · [Türkçe kılavuz](guide.md) · [Simulation results](results.md)

## One change, three readings

In the RC8 candidate, **Heat & data / Isı ve ölçüm** reads the [CSV template](rc8/measurements.csv). The included readings are synthetic. Follow the [field definitions and uncertainty rules](rc8/validation.md) for independent trials. RC8 örnek verileri sentetiktir; gerçek ölçümleri ayrı bir dosyada tutun.

The gallery changes a simulation. For a hardware comparison, use settings you already know are safe for your PC. Keep thermal protection enabled. Stop if a temperature warning appears.

1. **A1 · Baseline.** Identify the case, fan position, load and sensor. Wait for readings to settle. Record averages over a fixed interval, including room temperature and actual RPM.
2. **B · Change one setting.** Change only the rear fan speed. Keep the workload, panels, other fan settings and measurement interval the same. Record any automatic changes in power or fan speed.
3. **A2 · Repeat.** Restore the original speed. After temperatures settle, repeat the measurement. Keep the result even if it differs from A1.

| Run / Deney | RPM | Room / Oda °C | Sensor / Sensör °C | Power / Güç W | Duration / Süre min |
|---|---:|---:|---:|---:|---:|
| A1 · Baseline / İlk | | | | | |
| B · Change / Değişiklik | | | | | |
| A2 · Repeat / Tekrar | | | | | |

Subtract room temperature from each sensor reading. Compare B with the average of A1 and A2. If the two baseline readings differ as much as the apparent effect, report the result as inconclusive. A GPU chip sensor and a simulated block average measure different things.

## Türkçe · Aynı koşullarda karşılaştırın

Galeri fiziksel fanları kontrol etmez. Bilgisayarınız için güvenli olduğunu bildiğiniz ayarları kullanın. Isıl korumaları açık tutun ve sıcaklık uyarısı alırsanız deneyi durdurun.

1. **A1:** Kasa, fan konumu, yük ve sensörü kaydedin. Değerler dengelenince sabit bir süre boyunca ortalama sıcaklığı, oda sıcaklığını, gücü ve gerçek fan devrini ölçün.
2. **B:** Yalnızca arka fan devrini değiştirin. Yük, paneller, diğer fan ayarları ve ölçüm süresi aynı kalsın. Güç veya devir otomatik değişirse belirtin.
3. **A2:** İlk ayara dönün. Sıcaklık dengelenince aynı ölçümü yineleyin. Her satırda sensör değerinden oda sıcaklığını çıkarın. B sonucunu A1 ve A2 ortalamasıyla karşılaştırın. İlk ve son ölçüm arasındaki fark değişikliğin etkisi kadarsa sonuç belirsizdir.

**Privacy / Gizlilik:** Share the table, model version and test conditions. Remove names, serial numbers, device IDs and file paths. Ham sensör kayıtlarını yayımlamayın. Tabloyu, sürümü ve deney koşullarını paylaşın.

[Submit a measurement · Ölçüm gönder](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=experiment.yml) → **Physical measurement**
