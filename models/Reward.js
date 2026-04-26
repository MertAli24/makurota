const mongoose = require('mongoose');

const rewardSchema = new mongoose.Schema({
    baslik: {
        type: String,
        required: true
    },
    aciklama: {
        type: String,
        required: true
    },
    puanBedeli: {
        type: Number,
        required: true
    },
    indirimMiktari: {
        type: Number, // TL bazında indirim tutarı
        required: true
    },
    olusturulmaTarihi: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Reward', rewardSchema);
