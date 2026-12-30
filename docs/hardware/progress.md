# Hardware Lab · uygulama ve doğrulama kaydı

Taban: PR #8 `ae413a3`, `feature/hardware-lab-vertical-gpu`. Studio 6 ve RC2 yayınları salt okunur. OpenCode 2.7.0, proje öncesinde yedi yerleşik ajan, sıfır yerel eklenti; `.codex` içindeki 12 rol ayrıca korunuyor. En fazla üç eşzamanlı iş. Kişisel sistem envanteri, ücretli hizmet ve otomatik yayın yok.

| Sıra | Sahip / çıktı | Kabul deneyi |
|---|---|---|
| 1 | Lead · `.opencode`, `tools/lab.mjs` | Yedi beceri, sekiz rol, altı komut ve isteğe bağlı yerel araç. Geçersiz girdiyi reddet. |
| 2 | Kaynak / veri · `tools/evidence.py`, `methods.json` | Çevrimdışı arama, izin, koşul ve birim karşı örnekleri. |
| 3 | Katalog ve Lead · `flagship.json`, `hardware.js`, `main.js` | O11D pilotu, boş ve saklı taslak, Chrome çekimi. Sonra sekiz örnek ve ayrı referanslar. |
| 4 | Mekanik / Lead · `gpu-mount.js`, `view.js` | Aynı pozdan fan yüzleri, cam aralığı, riser, çakışma, kayıpsız JSON; desteklenmeyen çözümü engelle. |
| 5 | QA / Lead · `portable`, `docs/hardware` | Çevrimdışı test, eski kayıt, dar ekran, katalog ve çıktı denetimi, CI ve PR. |

Önceki uygulamada `lab.js` yalnız `vertical` anahtarını değiştiriyordu. `design.js` kart merkezini W − 45 mm alıyor, `engine.js` kapalı camda ön montaj hariç 1,1 çarpanı uyguluyordu. Bu sabitler üretici ölçüsü değildir. Eski oturumlar açıkça seçilmiş olabileceği için kendiliğinden dönüştürülmez.
