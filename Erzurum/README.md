# Palandöken — 3D Winter Survival

Doğu Anadolu / Erzurum atmosferinde geçen, tek dosyalı (`index.html`) **3D kış hayatta kalma ve hikâye oyunu** (Three.js + Web Audio API).

## Özellikler
- **25000×25000 açık dünya:** Karlı vadi, ladin ve huş ormanları, donmuş göl, elektrik direkleri, `Köy Evi` ve yanında akan **`Köy Çeşmesi`** ile haritaya yayılmış **17 yapı**.
- **15 Bölümlü Bağlantılı Hikâye Modu (`Öğretmenin Emaneti` → `Şafaktaki Işık`):** Her kulübenin çekmecesindeki parşömen mektup yeni bölümü açar; 10 parlayan göktaşı, uzun vadi geçişleri, kamp kurma, işaret atışları ve altın şafak final ekranı.
- **Gerçekçi hayatta kalma sistemleri:** Hava durumuna göre değişen vücut ısısı (sakin hava, hafif/yoğun kar, **Tipi** uyarısı), koşuyla düşen/yürüyünce dolan enerji, açlık, susuzluk, sobalar (kibrit/çakmakla yakma), **6 saat / 25 saniye** karanlık uyku ekranı.
- **Üretim & kamp:** `2 Odun + Kibrit/Çakmak` ile kamp ateşi, `3 Odun + 1 Kumaş` ile uyunabilir 3D kış çadırı.
- **Gelişmiş köy iç mekânları:** `512×640` dokulu eski çiçekli duvar halıları, şark köşesi/sedir, `LatheGeometry` gaz lambaları ve büyük evlerde oda bölmeleri.
- **Mobil yatay optimizasyon:** Kalıcı yatay mod desteği, tam ekran yakınlaştırılabilir harita, sıfır gecikmeli hotbar, balta ile ağaç kesme, dürbünlü tüfek ve mesafeye göre gizleme (culling).

## GitHub Pages ile Yayınlama
1. Bu ZIP içeriğini GitHub deponuzun ana dizinine yükleyin (`index.html`, `README.md`, `LICENSE`, `.gitignore`).
2. **Settings → Pages** bölümüne girin.
3. **Branch** olarak `main` (veya `master`) ve klasör olarak `/ (root)` seçip kaydedin.
4. Birkaç dakika içinde oyununuz doğrudan tarayıcıda ve mobilde açılır.

## Kontroller
- **Mobil:** Sol joystick hareket, sağ dokunmatik kamera, koşma/zıplama, silah seçildiğinde dürbün ve ateş ikonları.
- **Klavye:** `WASD` hareket, `Shift` koşma, `Space` zıplama, `C` eğilme, `E` etkileşim, `I` çanta, `K` üretim.
