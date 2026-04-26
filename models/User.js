const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    isim: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true, // Aynı e-posta ile iki kişi kayıt olamaz
        trim: true,
        lowercase: true
    },
    sifre: {
        type: String,
        required: true
    },
    role: {
        type: String,
        default: 'user' // 'user' (normal müşteri) veya 'admin' (yönetici)
    },
    // Sadakat Programı Eklemeleri
    puan: {
        type: Number,
        default: 0 // Hoş geldin hediyesi kaldırıldı
    },
    puanGecmisi: [{
        miktar: Number,
        tarih: { type: Date, default: Date.now }
    }],
    kuponlar: [{
        kod: String,
        aciklama: String,
        tarih: { type: Date, default: Date.now }
    }],
    // Referans Sistemi
    referansKodu: {
        type: String,
        unique: true,
        sparse: true
    },
    referansVeren: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    referansBonusVerildi: {
        type: Boolean,
        default: false
    },
    kayitTarihi: {
        type: Date,
        default: Date.now
    }
});

// Rütbe Yardımcısı (static)
function getRutbe(puan) {
    if (puan >= 5500) return { isim: 'Kurucu', emoji: '👑', renk: 'text-yellow-500', bg: 'bg-yellow-50', border: 'border-yellow-300' };
    if (puan >= 2500) return { isim: 'Elçi', emoji: '🌍', renk: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-300' };
    if (puan >= 2000) return { isim: 'Seyyah', emoji: '⚓️', renk: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-300' };
    if (puan >= 1500) return { isim: 'Kaşif', emoji: '🦭', renk: 'text-green-600', bg: 'bg-green-50', border: 'border-green-300' };
    if (puan >= 900) return { isim: 'Gezgin', emoji: '🏕️', renk: 'text-teal-600', bg: 'bg-teal-50', border: 'border-teal-300' };
    return { isim: 'Üye', emoji: '👤', renk: 'text-gray-500', bg: 'bg-gray-100', border: 'border-gray-300' };
}

// Rütbeye göre referans komisyon oranı (%5 - %15)
function getRutbeKomisyon(puan) {
    if (puan >= 5500) return 0.15; // Kurucu
    if (puan >= 2500) return 0.13; // Elçi
    if (puan >= 2000) return 0.11; // Seyyah
    if (puan >= 1500) return 0.09; // Kaşif
    if (puan >= 900)  return 0.07; // Gezgin
    return 0.05;                    // Üye
}

// İsme dayalı referans kodu üretici
function generateReferansKodu(isim) {
    const temiz = (isim || '').toUpperCase()
        .replace(/\s+/g, '')
        .replace(/Ç/g,'C').replace(/Ş/g,'S').replace(/Ğ/g,'G')
        .replace(/Ü/g,'U').replace(/Ö/g,'O').replace(/İ/g,'I')
        .replace(/[^A-Z0-9]/g, '');
    const prefix = temiz.substring(0, 5) || 'MAKU';
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${suffix}`;
}

// Kaydedilmeden Önce Şifreyi Hash'leme (Kriptolama)
userSchema.pre('save', async function () {
    // Sadece şifre alanı değiştirildiyse (veya yeniyse) hash'le
    if (!this.isModified('sifre')) return;

    const salt = await bcrypt.genSalt(10);
    this.sifre = await bcrypt.hash(this.sifre, salt);
});

// Şifre Karşılaştırma Metodu (Giriş yaparken girilen şifre ile veritabanındaki hash'li şifreyi kıyaslar)
userSchema.methods.sifreKontrol = async function (girilenSifre) {
    return await bcrypt.compare(girilenSifre, this.sifre);
};

const User = mongoose.model('User', userSchema);
User.getRutbe = getRutbe;
User.getRutbeKomisyon = getRutbeKomisyon;
User.generateReferansKodu = generateReferansKodu;

module.exports = User;
