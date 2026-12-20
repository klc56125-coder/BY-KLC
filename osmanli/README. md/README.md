# Osmanlı Savaşları — Online Sunucu Paketi

Bu paket, oyunu gerçek zamanlı online olarak (canlı genel sohbet, özel mesajlaşma, sıralama ve asker gönderme ile) çalıştırmanız için hazırlanmıştır.

## Kurulum ve Çalıştırma
1. Bilgisayarınızda veya sunucunuzda **Node.js 18+** kurulu olmalıdır.
2. Bu klasörde terminali açıp bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
3. Sunucuyu başlatın:
   ```bash
   npm start
   ```
4. Tarayıcınızdan **`http://localhost:3000`** adresini açın. Aynı ağdaki veya sunucuya bağlanan tüm oyuncular gerçek zamanlı olarak birbirini görür, mesajlaşır ve asker gönderir.

## Dosyalar
- `index.html`: Tek dosyalık 3D Osmanlı Savaşları oyunu (sunucudan açıldığında otomatik WebSocket bağlantısı kurar, tek başına açıldığında çevrimdışı simülasyonla çalışır).
- `server.js`: Node.js + WebSocket gerçek zamanlı sunucusu.
- `package.json`: Sunucu bağımlılık dosyası.
