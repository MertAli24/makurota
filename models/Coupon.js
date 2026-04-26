const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema({
    kod: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true
    },
    indirimTipi: {
        type: String,
        enum: ['tutar', 'yuzde'], // Sabit TL indirimi veya % yüzdelik indirim
        default: 'tutar'
    },
    miktar: {
        type: Number,
        required: true
    },
    minSepetTutari: {
        type: Number,
        default: 0
    },

    aktif: {
        type: Boolean,
        default: true
    },
    tekKullanimlik: {
        type: Boolean,
        default: false
    },
    olusturulmaTarihi: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Coupon', couponSchema);
