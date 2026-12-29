# Kasa geometrisi · STEP dönüşüm denetimi

Her satır, [kaynak STEP montajından](../studio/Database/README.md) sahneye alınan katıları kapsar. Her katının sadeleştirme öncesi üçgenlerinin X/Y/Z alt ve üst sınırları ayrı kaydedildi. Sadeleştirilmiş köşeler kendi katılarının sınırlarına getirildi ve 0,02 mm adımla kodlandı. Bir sınır 0,49 mm’den fazla içe çekildiyse özgün veriden daha fazla üçgen korunarak işlem tekrarlandı. Sıfır alanlı üçgenler çıkarıldı. Dışa taşma ve içe çekilme, tek bir sınır düzlemindeki en büyük değişimdir.

**Bu denetim fiziksel ölçüm değildir.** 0,01 mm eşiği yalnızca yuvarlamadan kaynaklanabilen dışa taşmaya uygulanır. Denetim yalnızca her katının altı sınır düzlemini kapsar. Delik kaybı, yüzey şekli ve montaj toleransı bu yolla belirlenemez. Üretici montajındaki dış parçalar nominal kasa ölçülerini aşabilir. Kutu CFD girdisi nominal ölçüleri kullanır.

| Kasa | Katı | Üçgen | Elenen üçgen | Önce dışa (mm) | Sonra dışa (mm) | Sonra içe (mm) |
|---|---:|---:|---:|---:|---:|---:|
| Lian Li A3-mATX | 61 | 43038 | 277 | 4.5608 | 0.0100 | 0.4682 |
| Lian Li O11 VISION COMPACT | 136 | 83772 | 477 | 6.8800 | 0.0100 | 0.4800 |
| Lian Li Lancool 207 Digital | 94 | 64077 | 413 | 7.8200 | 0.0100 | 0.4667 |
| Lian Li LANCOOL 217 INF | 151 | 102524 | 580 | 25.4400 | 0.0100 | 0.4618 |
| Lian Li Lancool 207 | 102 | 64161 | 541 | 8.4400 | 0.0100 | 0.4759 |
| Lian Li LANCOOL 217 | 192 | 154042 | 614 | 5.4200 | 0.0100 | 0.4618 |
| Lian Li O11D MINI V2 | 148 | 102750 | 2250 | 7.8000 | 0.0100 | 0.4650 |
| Lian Li O11D EVO RGB | 235 | 130202 | 582 | 10.7676 | 0.0100 | 0.4900 |
| Lian Li SUP01 | 148 | 101130 | 479 | 3.9700 | 0.0100 | 0.4800 |
| Lian Li Vector V100 | 91 | 79871 | 1041 | 4.2400 | 0.0100 | 0.4700 |
| Lian Li O11 Vision | 164 | 89054 | 625 | 3.0388 | 0.0100 | 0.4800 |
| Lian Li O11 VISION-M | 98 | 61191 | 287 | 3.1200 | 0.0100 | 0.4800 |
| Lian Li O11 VISION-M Digital | 111 | 63899 | 293 | 3.1200 | 0.0100 | 0.4800 |
| Lian Li O11 Dynamic EVO XL | 202 | 132109 | 273 | 4.7800 | 0.0100 | 0.4600 |

[Katı bazında kayıtlar](cad6.json) · [Denetim kodu](../cad6_check.py) · [Dönüşüm](../studio/step_audit.py)

`pcCaseAirflow` içinde `python cad6_check.py` paketlenmiş yüzeyleri ve indeksleri denetler. `python cad6_check.py KLASÖR` açılmış STEP dosyalarının SHA-256 değerlerini de karşılaştırır. Tüm yüzeyleri yeniden üretmek için `python studio/step_audit.py KLASÖR` çalıştırılır.
