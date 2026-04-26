const mongoose = require('mongoose');

// Tur Şeması (Database model for Tours)
const tourSchema = new mongoose.Schema({
    baslik: {
        type: String,
        required: true,
        trim: true
    },
    kisaAciklama: {
        type: String,
        required: true
    },
    fiyat: {
        type: String,
        required: true
    },
    resimUrl: {
        type: String,
        required: true
        // Örnek: 'https://images.unsplash.com/photo-...' veya 'assets/...jpg'
    },
    sureVeKonsept: {
        type: String, // Örnek: '⏱️ Günü Birlik | Kültür & Doğa'
        required: true
    },
    link: {
        type: String,
        required: true
        // Örnek: '/turlar/fethiye' (şimdilik html linkleri olarak kalabilir)
    },
    cokSatan: {
        type: Boolean,
        default: false
    },
    olusturulmaTarihi: {
        type: Date,
        default: Date.now
    },
    // Yeni Dinamik Alanlar
    genelAciklama: { type: String }, // Tur için daha uzun tanıtım yazısı
    dahilOlanlar: [{ type: String }], // ["Ulaşım", "Öğle Yemeği", ...]
    dahilOlmayanlar: [{ type: String }], // ["Kişisel Harcamalar", ...]
    program: [{
        saat: String, // Örn: '08:30'
        baslik: String, // Örn: 'Hareket ve Buluşma'
        icerik: String // Örn: 'Belirtilen noktalarda misafirlerimizi alıyoruz...'
    }],
    tarihler: [{ type: String }] // Örn: ['10 Nisan 2026', '15 Nisan 2026']
});


const Tour = mongoose.model('Tour', tourSchema);
module.exports = Tour;
