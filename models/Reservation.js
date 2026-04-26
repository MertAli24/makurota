const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
    kullanici: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    tur: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tour',
        required: true
    },
    telefon: {
        type: String,
        required: true
    },
    tarih: {
        type: String, // Adminin belirlediği tarih metni saklanacak
        required: true
    },
    kisiSayisi: {
        type: Number,
        required: true,
        min: 1
    },
    durum: {
        type: String,
        enum: ['Beklemede', 'Onaylandı', 'İptal Edildi'],
        default: 'Beklemede'
    },
    indirimKodu: {
        type: String,
        default: ''
    },
    indirimMiktari: {
        type: Number,
        default: 0
    },
    toplamTutar: {
        type: Number,
        required: true
    },
    puanVerildi: {
        type: Boolean,
        default: false
    },
    kayitTarihi: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Reservation', reservationSchema);
