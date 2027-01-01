# Poyraz Flow

Fanların yerini değiştirin, hava akışını 3B kasada izleyin ve iki düzeni tarayıcıda veya çevrimdışı olarak yan yana karşılaştırın.

**[Canlı dene](https://niqhtdevil35.github.io/airflow-studio/?lang=tr)** · [Windows](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8-Windows.zip) · [Çevrimdışı Web](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8-Web.zip) · [English](README.md) · [Sürüm notları](docs/rc9/release-notes.md)

![RC9: RTX 5090 FE takılı O11D EVO RGB kasasında temsili hava akışı](docs/rc9/tour/hero.webp)

**RC9’da fanlar ortak montaj yüzeyine oturuyor.** [İki alt fanlı düzeni açın](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/1450/mid-0) ve boş orta yuvadan ortak paneli inceleyin.

[Montaj testleri ve dağıtım kontrolleri](docs/rc9/validation.md) · [Dikey GPU sistemini açın](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/vertical/1450) · [Sistemler](docs/builds.md) · [10 saniyelik tur](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8.mp4)

## Arka fanı yavaşlatınca ne değişiyor?

1. [O11D referans deneyini 1450 RPM’de açın](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/1450).
2. **950 RPM dene** düğmesine basın. Yalnızca modeldeki arka fanın devri değişir.
3. Arka fanın ve tüm egzoz fanlarının debilerini karşılaştırın. CFM, dakikadaki hava hacmini fit küp cinsinden gösterir.

| Arka fan | Arka egzoz | Toplam fan egzozu | Kasa basıncı | Karışık çıkış |
|---|---:|---:|---:|---:|
| [1.450 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/1450) | 26,6 CFM | 81,0 CFM | +0,24 Pa | 29,6 °C |
| [950 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/950) | 18,0 CFM | 72,8 CFM | +0,34 Pa | 29,7 °C |

Arka fan 8,6 CFM kaybediyor. Artan kasa basıncı diğer egzoz fanlarının debisini biraz artırıyor. Toplam düşüş **8,2 CFM**. Debi ve basınç Portable ağ tahminidir. O11D enerji hesabında oda 22 °C, yük 510 W. Gerçek donanım için 0,1 °C farkla güvenilir bir tercih yapılamıyor.

![Aynı kesitte ortak hız ölçeğiyle 1450 ve 950 RPM](docs/rc9/tour/pair.webp)

RC9’da önce **1450 RPM’e dön** seçeneğine, ardından **İki düzeni karşılaştır → Δ** düğmesine basın. O anki ayar A olur. [RC8 fark haritasında](docs/rc8/delta.webp) ekran kartının üstünde, arka çıkış yakınındaki azalmayı görebilirsiniz. XY kesiti, ızgara ve 160 CPU adımı ortaktır. Hız birimsizdir. Gri hücreler her iki koşuda da kapsam dışıdır. [Alanı okuma](docs/rc8/field.md)

## GPU fanlarıyla cam arasında ne kadar boşluk var?

![Aynı kamerayla yatay ve VG4v4 dikey montaj: O11D ve RTX 5090 FE](docs/rc9/tour/orientation.webp)

**GPU · Montaj biçimi** bölümünü açın. Flagship Gaming örneğinde (646,67 W) deneysel braketi 24 mm içeri almak en dar cam aralığını 18,16 mm’den 42,16 mm’ye çıkarıyor. Aynı derinlikte 10° eğimle 19,97 mm kalıyor. Bu değerler tahminidir. Ankrajları ve kablo bükümünü fiziksel olarak kontrol edin. Bu montajlarda ayrıntılı CFD kapalıdır.

[Resimli kılavuz](docs/guide.md) · [Düzenleyici](docs/rc9/tour/editor.webp) · [Braket](docs/rc9/tour/bracket.webp) · [Cam açıklığı](docs/rc9/tour/glass.webp) · [Atölye](docs/hardware/README.md) · [Üretici ölçüleri](docs/hardware/catalog.md) · [Kaynaklar](docs/hardware/sources.md)

## Önce montajı denetleyin

![O11D fan çapları ve montaj kılavuzları](docs/rc9/tour/mount.webp)

O11D düzenleyicisinde **Montaj → Arka → Fiziksel montaj** bölümünü açın. ΔX = +20 mm fanı panelden uzaklaştırır ve CFD dışa aktarımını engeller. Konumu sıfırlayın. Ray üzerinde ΔY = +20 mm kabul edilir. [Montaj uyarısı](docs/rc9/tour/limit.webp) · [Fan çalışma noktası](docs/rc9/tour/point.webp)

APNX V2’de iki disk düz izdüşümde kesişiyor. Modelde aralarında 40 mm boşluk var. [İki derinlik düzlemini](docs/rc8/mounts.svg) inceleyip 3B önizlemeyi kullanın. Ray hareket aralığı bilinmiyor. 11 fanlı örnek, üreticinin belirttiği 10 × 120 mm kapasitesini aşıyor. [Ölçüler ve sınırlar](docs/rc8/mechanical.md)

## Sonuçlara ne kadar güvenebilirsiniz?

[Arşivdeki](docs/results.md) 16 OpenFOAM koşusunun 11’i geçti. [Önceki üç ağlı seride](docs/rc8/foam.md) orta ağ basınç kontrolünü geçemedi. Orta ve ince ağ arasındaki GPU blok farkı **1,58 °C**; hedef 1 °C. Bağımsız sensör karşılaştırması yok. [Studio 6 arşivindeki](docs/TR.md) ayrı kaba–ince ağ farkı **8,42 °C**.

[Yakınsama grafiği](docs/rc8/convergence.svg) · [Donanım ölçümü](docs/measurement.md) · [CPU ve WebGPU süreleri](docs/rc8/performance.md) · [RC8 kabul kaydı](docs/rc8/progress.md)

## Çevrimdışı çalıştırma

Arşivin tamamını yeni bir klasöre çıkarıp `Start.html` dosyasını Chrome veya Edge’de açın. Galeri iki dilli, düzenleyici ağırlıklı olarak Türkçedir. Windows’ta sensör izlemek için isteğe bağlı imzasız başlatıcı bulunur.

Eski klasörü koruyun ve geçişten önce **Profiller → V8 JSON indir** ile yedek alın. **Profiller → İçe aktar** mevcut düzeni hemen değiştirir. Yedeğin bir kopyasını açıp fan yönlerini, devri, konumu ve gücü kontrol edin. Geri dönmek için RC8’i kendi klasöründe açıp ilk yedeğinizi yükleyin.

**RC9 ön sürümü:** [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8-Web.zip) · [Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8-Windows.zip) · [SHA-256](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/SHA256SUMS.txt) · [PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8-TR.pdf) · [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8.mp4)

**Hardware Lab:** [Derleme ve test](studio8/README.md) · [Galeri](docs/builds.md) · [30 profil](studio8/profiles/) · [Değişiklikler](CHANGELOG.md) · [Katkı](CONTRIBUTING.md) · [Güvenlik](SECURITY.md)

Önceki adı Airflow Studio. Özgün kod [MIT](LICENSE) kapsamındadır. [Üçüncü taraf koşulları ve atıflar](NOTICE.md).
