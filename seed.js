const mongoose = require('mongoose');
const Tour = require('./models/Tour');
require('dotenv').config();

// MongoDB Bağlantısı
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/makurota')
.then(() => console.log('✅ MongoDB Bağlantısı Başarılı (Seed İçin)'))
.catch(err => console.error('❌ Bağlantı Hatası:', err));

// Örnek Turlar (index.html içindeki asıl veriler)
const sampleTours = [
    {
        baslik: "Fethiye Mavi Tur",
        kisaAciklama: "Mavi ve yeşilin buluştuğu Fethiye’nin en özel rotalarını, macera dolu bir turla keşfedin.",
        fiyat: "₺1199",
        resimUrl: "https://www.yaserturizm.com/source/fethiye%20tatil%20turu/oludeniz.jpg",
        sureVeKonsept: "⏱️ Günü Birlik | Kültür & Doğa",
        link: "Turlar/fethiye",
        cokSatan: true
    },
    {
        baslik: "Girls Night",
        kisaAciklama: "Kız kıza eğlence dolu bir tatil için hazır olun.",
        fiyat: "₺499",
        resimUrl: "https://images.unsplash.com/photo-1566737236500-c8ac43014a67?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80",
        sureVeKonsept: "⏱️ Sadece Birkaç Saat | Özel Konsept",
        link: "Turlar/girls-night",
        cokSatan: false
    },
    {
        baslik: "Alanya & Manavgat Turu",
        kisaAciklama: "Tarihin büyüleyici dokusu ile şelalenin serinletici huzurunu bir arada yaşayın.",
        fiyat: "₺899",
        resimUrl: "https://youchilllounge.com/wp-content/uploads/2022/10/side_antik_kenti_drone_cekim_manzarasi-800x442.webp",
        sureVeKonsept: "⏱️ Günü Birlik | Kültür & Doğa",
        link: "Turlar/Alanya-Manavgat",
        cokSatan: false
    },
    {
        baslik: "Büyük Balkan Turu",
        kisaAciklama: "Makü Rota Farkıyla 10 Günde 9 Ülke, 8 Gece 4* Otel Konaklamalı (Kosovalı Program).",
        fiyat: "€750",
        resimUrl: "https://images.unsplash.com/photo-1544085311-11a028465b03?auto=format&fit=crop&w=1920&q=80",
        sureVeKonsept: "⏱️ 8 Gece 10 Gün | 9 Ülke",
        link: "Turlar/balkan",
        cokSatan: false
    }
];

const seedDB = async () => {
    try {
        await Tour.deleteMany({}); // Önceki turları sil
        console.log('🧹 Eski veriler temizlendi.');

        await Tour.insertMany(sampleTours);
        console.log('✅ Yeni turlar veritabanına eklendi!');

        mongoose.connection.close(); // Bağlantıyı kapat
    } catch (err) {
        console.error('❌ Hata oluştu:', err);
        mongoose.connection.close();
    }
};

seedDB();
