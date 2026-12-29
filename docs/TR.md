# Airflow Studio 6.0 · Türkçe başlangıç

[8.0 resimli kılavuz](guide.md) · [English](../README.md) · [Kullanım kılavuzu](../studio6/pcCaseAirflow/studio/KILAVUZ.md) · [14 hazır sistem](../studio6/Airflow_Studio_6_Profiller/README.md) · [Sayısal sonuçlar](../studio6/pcCaseAirflow/validation/SONUCLAR.md)

**Bir fanı yavaşlatınca bütün kasanın egzoz debisi aynı oranda azalır mı?** Bunu çevrimdışı deneyebilir ve hesabı kaynak kodundan tekrarlayabilirsiniz.

![Airflow Studio ana ekranı: solda fan düzeni, ortada kasa, sağda ısıl tahminler](airflow-studio-demo.png)

## İlk deneme

1. [HTML dosyasını kaydedin](https://raw.githubusercontent.com/niqhtdevil35/airflow-studio/main/studio6/pc_airflow_studio.html). Kaynak metni açılırsa **Ctrl+S** ile `pc_airflow_studio.html` adıyla saklayın. Chrome veya Edge ile yerelden açın. Canlı donanım sorguları için ayrıca [Windows uygulaması](../studio6/AirflowStudio.exe) bulunuyor.
2. Mevcut çalışmanız varsa **Kaydet** ile saklayın. [O11D EVO RGB + RTX 4090 referansını](../studio6/O11D_RTX4090_Studio6.json) GitHub'daki **Download raw file** düğmesiyle indirin. **Profiller → İçe aktar** ile `O11D_RTX4090_Studio6.json` dosyasını seçin. **Örnek sistem** düğmesi farklı sonuç veren eski profili açıyor.
3. **Fan düzeni → Arka** bölümünde yönü **Egzoz** olarak bırakın. Devri 1.450 RPM'den 950 RPM'e indirin. Oda sıcaklığını, yükü ve diğer fanları değiştirmeyin.
4. **Karşılaştır** bölümünden ilk düzeni inceleyin. **Geri al** ile değişikliği geri döndürün. **Profiller → JSON indir** bir düzenin taşınabilir kopyasını verir.

| Hızlı model | Arka fan | Toplam fan egzozu | Arşiv girdisiyle eşleşme |
|---|---:|---:|---|
| 1.450 RPM | 28,51 CFM | 79,21 CFM | Evet |
| 950 RPM | 19,09 CFM | 70,17 CFM | Hayır |

Arka fanın debisi yaklaşık üçte bir azalırken toplam fan egzozu yaklaşık %11 azalıyor. Kasa basıncı değiştiğinde diğer fanların çalışma noktaları da değişiyor. CFM, dakikadaki fit küp hava hacmidir. [Örnek kod](../examples/rear-fan.mjs) bu değerleri hızlı modelden hesaplıyor. Yeni düzene ait OpenFOAM çözümü üretmiyor.

## Bir ısı haritası nasıl okunur?

![510 W sabit yükte dört ağın eş ölçekli sıcaklık kesitleri; 36 ağı artık sınırını aşıyor](mesh-study.svg)

Renkler aynı sıcaklık ölçeğini kullanır. Her görsel bir kesittir; altındaki sıcaklık GPU bloğunun tamamının ortalamasıdır. **PASS** son 200 adım boyunca altı denklemin ilk artıklarının eşikten küçük kaldığını gösterir. Bu kontrolü geçen en kaba ve en ince ağ arasında **8,42 °C** fark var. Bir yonga sıcaklığı tahmini için önce ağ duyarlılığını azaltmak ve fiziksel ölçümle karşılaştırmak gerekir.

Depo kökünde `python examples/mesh_study.py --check` komutuyla resmi ve ağ sonuçlarını denetleyin. [Deney kılavuzu](lab.md) 32 kayıtlı ısı hesabının tekrarını, [Türkçe doğrulama belgesi](../studio6/pcCaseAirflow/validation/README.md) yeni bir OpenFOAM çözümü başlatmanın gereksinimlerini anlatıyor.

## Katkı verin

[Hata bildirimi](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml) veya [sayısal karşılaştırma](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=experiment.yml) Türkçe yazılabilir. Sürüm, örnek profil, tek değişken, beklenen ve görülen sonucu ekleyin. Sensör kimliklerini, kullanıcı adlarını ve özel dosya yollarını paylaşmayın.

[Katkı ve test adımları](../CONTRIBUTING.md) · [Donanım kaynakları](../studio6/pcCaseAirflow/studio/Database/README.md) · [Lisans kapsamı](../NOTICE.md)
