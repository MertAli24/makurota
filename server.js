require('dotenv').config();
const app = require('./app');
const PORT = process.env.PORT || 3000;

// Ensure models and helper functions are available to route handlers in this file
const Tour = require('./models/Tour');
const User = require('./models/User');
const { getRutbe, getRutbeKomisyon, generateReferansKodu } = require('./models/User');
const Reward = require('./models/Reward');
const Coupon = require('./models/Coupon');

// Simple isAdmin middleware (used by admin routes)
const isAdmin = (req, res, next) => {
    if (req.session && req.session.kullanici && req.session.kullanici.role === 'admin') return next();
    return res.redirect('/');
};

// --- KULLANICI ANLÜK DURUM API --- //
app.get('/api/kullanici-durum', async (req, res) => {
    if (!req.session.kullanici) return res.json({ error: 'unauthorized' });
    try {
        const user = await User.findById(req.session.kullanici.id, 'puan');
        const rutbe = getRutbe(user.puan || 0);
        res.json({ puan: user.puan || 0, rutbe });
    } catch (err) {
        console.error('❌ /api/kullanici-durum hatası:', err);
        res.json({ error: err.message });
    }
});

// --- KUPON VALİDASYON APİ --- //
app.post('/api/check-coupon', async (req, res) => {
    try {
        const { kod, sepetTutari } = req.body;
        const kodUpper = (kod || '').toUpperCase().trim();
        
        // Önce global kupon koleksiyonuna bak
        let kupon = await Coupon.findOne({ kod: kodUpper, aktif: true });

        // Eğer bulunamadıysa ve kullanıcı giriş yaptıysa, kullanıcının profilindeki kuplara bak (eski satın alınanlar için)
        if (!kupon && req.session.kullanici) {
            const user = await User.findById(req.session.kullanici.id);
            const profilKupon = user && user.kuponlar.find(k => k.kod === kodUpper);
            if (profilKupon) {
                // Kullanıcı kuponunu geçici nesne olarak döndür
                return res.json({
                    success: true,
                    indirim: 0, // İndirim miktarı bilinmiyor, 0 döndür (istemci handle edecek)
                    mesaj: `✅ Kod geçerli: ${kodUpper}. İndirim tutarı rezervasyon tamamlandığında uygulanacak.`
                });
            }
        }

        if (!kupon) {
            return res.json({ success: false, message: 'Geçersiz kupon kodu.' });
        }

        if (sepetTutari < kupon.minSepetTutari) {
            return res.json({ success: false, message: `Bu kupon en az ₺${kupon.minSepetTutari} tutarındaki işlemlerde geçerlidir.` });
        }

        let indirim = 0;
        if (kupon.indirimTipi === 'yuzde') {
            indirim = Math.round((sepetTutari * kupon.miktar) / 100);
        } else {
            indirim = kupon.miktar;
        }

        indirim = Math.min(indirim, sepetTutari);

        res.json({ 
            success: true, 
            indirim: indirim, 
            mesaj: `Tebrikler! ₺${indirim} indirim uygulandı.` 
        });
    } catch (err) {
        console.error('❌ /api/check-coupon hatası:', err);
        res.status(500).json({ success: false, message: 'Sunucu hatası.' });
    }
});

// ### YÖNETİCİ (ADMIN) KUPON ROTALARI ### //

// Admin Kupon Listeleme Sayfası
app.get('/admin/kuponlar', isAdmin, async (req, res) => {
    try {
        const kuponlar = await Coupon.find().sort({ olusturulmaTarihi: -1 });

        // Her kupona sahip olan kullanıcıyı bul
        const tumKullanicilar = await User.find({}, 'isim email kuponlar');
        
        // Kupon kodu → kullanıcı eşlemesi oluştur
        const kuponSahipleri = {};
        tumKullanicilar.forEach(u => {
            (u.kuponlar || []).forEach(k => {
                kuponSahipleri[k.kod] = { isim: u.isim, email: u.email };
            });
        });

        // Kuponları sahip bilgisiyle zenginleştir
        const kuponlarZengin = kuponlar.map(k => ({
            ...k.toObject(),
            sahip: kuponSahipleri[k.kod] || null
        }));

        // Aktif (kullanılmamış) kuponlar önce gelsin
        kuponlarZengin.sort((a, b) => (b.aktif ? 1 : 0) - (a.aktif ? 1 : 0));

        res.render('admin-coupons', { kuponlar: kuponlarZengin, basari: null, hata: null });
    } catch (err) {
        res.status(500).send('Kuponlar yüklenirken hata oluştu.');
    }
});

// Admin Kupon Ekleme POST
app.post('/admin/kupon-ekle', isAdmin, async (req, res) => {
    try {
        const { kod, indirimTipi, miktar, minSepetTutari } = req.body;
        const yeniKupon = new Coupon({
            kod: kod.toUpperCase(),
            indirimTipi,
            miktar: parseFloat(miktar),
            minSepetTutari: parseFloat(minSepetTutari) || 0
        });
        await yeniKupon.save();
        res.redirect('/admin/kuponlar');
    } catch (err) {
        const kuponlar = await Coupon.find();
        res.render('admin-coupons', { kuponlar, hata: 'Kupon eklenirken hata: ' + err.message, basari: null });
    }
});

// Admin Kupon Silme POST
app.post('/admin/kupon-sil/:id', isAdmin, async (req, res) => {
    try {
        await Coupon.findByIdAndDelete(req.params.id);
        res.redirect('/admin/kuponlar');
    } catch (err) {
        res.status(500).send('Kupon silinirken hata oluştu.');
    }
});

// Ana Sayfa (Turları Listeleyen Sayfa)
app.get('/', async (req, res) => {
    try {
        // Veritabanındaki tüm turları çekiyoruz
        const turlar = await Tour.find();
        
        // EJS dosyasına turları göndererek render (çizim) işlemi yapıyoruz
        res.render('index', { turlar: turlar });
    } catch (err) {
        console.error(err);
        res.status(500).send('Sunucu Hatası');
    }
});

// Hakkımızda Sayfası
app.get('/hakkimizda', (req, res) => {
    res.render('hakkimizda');
});

// İletişim Sayfası
app.get('/iletisim', (req, res) => {
    res.render('iletisim');
});

// Turlar Detay Sayfası Rotası (Turlar klasörü içindeki ejs sayfalarını render eder)
app.get('/Turlar/:id', async (req, res) => {
    try {
        const pageName = req.params.id; // örn: 'fethiye', 'girls-night'
        const tur = await Tour.findOne({ link: '/Turlar/' + pageName });
        
        if (!tur) {
            return res.status(404).send('Tur veritabanında bulunamadı.');
        }

        res.render('tur-detay', { tur });
    } catch(err) {
        res.status(404).send('Tur Sayfası Bulunamadı');
    }
});

// ### KİMLİK DOĞRULAMA (AUTH) ROTALARI ### //

// KAYIT OL
app.get('/register', (req, res) => {
    res.render('register');
});

app.post('/register', async (req, res) => {
    try {
        const { isim, email, sifre, referansKoduGirildi } = req.body;
        
        // Benzersiz, isme dayalı referans kodu üret
        const yeniReferansKodu = generateReferansKodu(isim);
        
        const yeniKullanici = new User({ 
            isim, 
            email, 
            sifre,
            referansKodu: yeniReferansKodu
        });
        
        // Referans kodu girilmişse bağlantıyı kaydet
        if (referansKoduGirildi && referansKoduGirildi.trim() !== '') {
            const davetEden = await User.findOne({ referansKodu: referansKoduGirildi.trim().toUpperCase() });
            if (davetEden) {
                yeniKullanici.referansVeren = davetEden._id;
            }
        }
        
        await yeniKullanici.save();
        res.render('login', { basari: 'Kayıt başarılı! Lütfen giriş yapın.' });
    } catch (err) {
        console.error('❌ /register POST hatası:', err);
        const hataMsg = err.code === 11000
            ? 'Bu e-posta adresi zaten kayıtlı. Lütfen farklı bir e-posta kullanın veya giriş yapın.'
            : 'Kayıt başarısız. Lütfen tekrar deneyin.';
        res.render('register', { hata: hataMsg });
    }
});

// GİRİŞ YAP
app.get('/login', (req, res) => {
    res.render('login');
});

app.post('/login', async (req, res) => {
    try {
        const { email, sifre } = req.body;
        const kullanici = await User.findOne({ email });
        
        if (!kullanici) return res.render('login', { hata: 'E-posta adresi veya şifre hatalı!' });
        
        const sifreDogruMu = await kullanici.sifreKontrol(sifre);
        if (!sifreDogruMu) return res.render('login', { hata: 'E-posta adresi veya şifre hatalı!' });
        
        // Kullanıcı giriş yaptı, oturuma kaydet
        req.session.kullanici = { id: kullanici._id, isim: kullanici.isim, role: kullanici.role };
        res.redirect('/');
    } catch (err) {
         res.render('login', { hata: 'Bir hata oluştu. Lütfen tekrar deneyin.' });
    }
});

// ÇIKIŞ YAP
app.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/');
    });
});

// ### PUAN VE KUPON MAĞAZASI ROTALARI ### //

// Mağaza Sayfası GET
app.get('/magaza', async (req, res) => {
    if (!req.session.kullanici) return res.redirect('/login');
    
    try {
        const user = await User.findById(req.session.kullanici.id);
        const rewards = await Reward.find().sort({ puanBedeli: 1 });
        
        // Geçerli Puanları Hesapla (30 Gün)
        const birAyOnce = new Date();
        birAyOnce.setDate(birAyOnce.getDate() - 30);
        const gecerliPuan = user.puanGecmisi
            .filter(p => p.tarih > birAyOnce)
            .reduce((toplam, p) => toplam + p.miktar, 0);

        const top10 = await User.find({ role: { $ne: 'admin' } }, 'isim puan').sort({ puan: -1 }).limit(10);

        // Aktif Kuponları Filtrele (View için)
        // Önemli: toObject() kullanarak Mongoose dökümanını sade nesneye çeviriyoruz ki filtreleme sorunsuz çalışsın.
        const userObj = user.toObject();
        const userKuponlar = userObj.kuponlar || [];
        const aktifKuponlarFull = await Promise.all(userKuponlar.map(async (k) => {
            const dbKupon = await Coupon.findOne({ kod: k.kod, aktif: true });
            return dbKupon ? k : null;
        }));
        userObj.kuponlar = aktifKuponlarFull.filter(k => k !== null);

        const rutbe = getRutbe(user.puan || 0);
        res.render('puan-magazasi', { user: userObj, gecerliPuan, rewards, rutbe, top10, basari: null, hata: null });

    } catch (err) {
        console.error('❌ /magaza GET hatası:', err);
        res.status(500).send('Sayfa yüklenirken hata oluştu');
    }
});

// Kupon Satın Alma POST
app.post('/magaza/satin-al', async (req, res) => {
    if (!req.session.kullanici) return res.redirect('/login');

    const { rewardId } = req.body;

    try {
        const user = await User.findById(req.session.kullanici.id);
        const reward = await Reward.findById(rewardId);
        const rewards = await Reward.find().sort({ puanBedeli: 1 });

        // Geçerli Puanları Hesapla
        const birAyOnce = new Date();
        birAyOnce.setDate(birAyOnce.getDate() - 30);
        const gecerliPuan = user.puanGecmisi
            .filter(p => p.tarih > birAyOnce)
            .reduce((toplam, p) => toplam + p.miktar, 0);

        const top10 = await User.find({ role: { $ne: 'admin' } }, 'isim puan').sort({ puan: -1 }).limit(10);

        const rutbe = getRutbe(user.puan || 0);
        if (!reward) {
            return res.render('puan-magazasi', { user, gecerliPuan, rewards, rutbe, top10, hata: 'Ödül bulunamadı.', basari: null });
        }
        
        if (gecerliPuan < reward.puanBedeli) {
            return res.render('puan-magazasi', { user, gecerliPuan, rewards, rutbe, top10, hata: 'Yeterli geçerli puanınız bulunmuyor. Bazı puanlarınızın süresi dolmuş olabilir.', basari: null });
        }

        // Puanı düş (Hem toplam bakiyeden hem de geçmişten düşelim)
        // Not: Basitlik için en eski geçerli puanlardan düşelim.
        user.puan -= reward.puanBedeli;
        
        // Gelecekteki harcamalar için puan geçmişine "eksi" kayıt atalım (Harcama kaydı)
        user.puanGecmisi.push({ miktar: -reward.puanBedeli, tarih: new Date() });
        
        const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
        const randomKod = `KUPON${reward.indirimMiktari}-${suffix}`;
        
        // --- YENİ: Kupon Koleksiyonuna Ekle ---
        const yeniKupon = new Coupon({
            kod: randomKod,
            indirimTipi: 'tutar',
            miktar: reward.indirimMiktari,
            tekKullanimlik: true,
            aktif: true,
            minSepetTutari: 0
        });
        await yeniKupon.save();

        user.kuponlar.push({
            kod: randomKod,
            aciklama: `₺${reward.indirimMiktari} İndirim Çeki`,
            tarih: new Date()
        });
        
        await user.save();
        
        // Yeni bakiyeyi hesapla
        const yeniGecerliPuan = gecerliPuan - reward.puanBedeli;
        const yeniRutbe = getRutbe(user.puan || 0);
        
        // Aktif Kuponları Filtrele (View için)
        const userObjPost = user.toObject();
        const userKuponlarPost = userObjPost.kuponlar || [];
        const aktifKuponlarFullPost = await Promise.all(userKuponlarPost.map(async (k) => {
            const dbKupon = await Coupon.findOne({ kod: k.kod, aktif: true });
            return dbKupon ? k : null;
        }));
        userObjPost.kuponlar = aktifKuponlarFullPost.filter(k => k !== null);

        res.render('puan-magazasi', { user: userObjPost, gecerliPuan: yeniGecerliPuan, rewards, rutbe: yeniRutbe, top10, basari: `Başarılı! ${randomKod} kodlu kuponunuz hesabınıza eklendi.`, hata: null });
    } catch (err) {
        console.error('❌ /magaza/satin-al POST hatası:', err);
        const user = await User.findById(req.session.kullanici.id);
        const rewards = await Reward.find().sort({ puanBedeli: 1 });
        const rutbe = getRutbe((user && user.puan) || 0);
        const top10 = await User.find({ role: { $ne: 'admin' } }, 'isim puan').sort({ puan: -1 }).limit(10);
        res.render('puan-magazasi', { user, gecerliPuan: 0, rewards, rutbe, top10, hata: 'İşlem sırasında bir hata oluştu.', basari: null });
    }
});


// ### KULLANICI REZERVASYON GEÇMİŞİ ### //
app.get('/rezervasyonlarim', async (req, res) => {
    if (!req.session.kullanici) return res.redirect('/login');
    try {
        const rezervasyonlar = await Reservation.find({ kullanici: req.session.kullanici.id })
            .populate('tur', 'baslik fiyat resimUrl')
            .sort({ kayitTarihi: -1 });
        res.render('rezervasyonlarim', { kullanici: req.session.kullanici, rezervasyonlar });
    } catch (err) {
        res.status(500).send('Sayfa yüklenirken hata oluştu: ' + err.message);
    }
});



const Reservation = require('./models/Reservation');

// Rezervasyon Sayfası GET
app.get('/rezervasyon/:tur_id', async (req, res) => {
    if (!req.session.kullanici) return res.redirect('/login');

    try {
        const tur = await Tour.findById(req.params.tur_id);
        const user = await User.findById(req.session.kullanici.id);
        
        // Geçerli Puanları Hesapla (30 Gün)
        const birAyOnce = new Date();
        birAyOnce.setDate(birAyOnce.getDate() - 30);
        const gecerliPuan = user.puanGecmisi
            .filter(p => p.tarih > birAyOnce)
            .reduce((toplam, p) => toplam + p.miktar, 0);

        if (!tur) return res.status(404).send('Tur bulunamadı');
        res.render('rezervasyon', { tur, user, gecerliPuan });
    } catch (err) {
        res.status(500).send('Sayfa yüklenirken hata oluştu');
    }
});

// Rezervasyon Formu POST
app.post('/rezervasyon/:tur_id', async (req, res) => {
    if (!req.session.kullanici) return res.redirect('/login');

    try {
        const { telefon, tarih, kisiSayisi, indirimKodu } = req.body;
        const tur = await Tour.findById(req.params.tur_id);
        
        if (!tur) return res.status(404).send('Tur bulunamadı');

        const turFiyatSayi = parseInt(tur.fiyat.replace('₺','').trim()) || 0;
        const toplamUcret = turFiyatSayi * parseInt(kisiSayisi);
        let indirimMiktari = 0;

        // İndirim Kodu Kontrolü (Server-side validation)
        if (indirimKodu && indirimKodu.trim() !== '') {
            const kupon = await Coupon.findOne({ kod: indirimKodu.toUpperCase(), aktif: true });
            if (kupon && toplamUcret >= kupon.minSepetTutari) {
                if (kupon.indirimTipi === 'yuzde') {
                    indirimMiktari = Math.round((toplamUcret * kupon.miktar) / 100);
                } else {
                    indirimMiktari = kupon.miktar;
                }
                indirimMiktari = Math.min(indirimMiktari, toplamUcret);

                // --- YENİ: Tek Kullanımlık Kuponu Pasif Yap ---
                if (kupon.tekKullanimlik) {
                    kupon.aktif = false;
                    await kupon.save();
                }
            }
        }

        const yeniRez = new Reservation({
            kullanici: req.session.kullanici.id,
            tur: tur._id,
            telefon,
            tarih, // Selectbox'tan gelen metin (Örn: 10 Nisan)
            kisiSayisi,
            indirimKodu: indirimKodu ? indirimKodu.toUpperCase() : '',
            indirimMiktari,
            toplamTutar: toplamUcret - indirimMiktari
        });
        
        await yeniRez.save();
        
        res.render('rezervasyon-basarili', { 
            tur, 
            indirimMiktari,
            toplamTutar: toplamUcret - indirimMiktari
        });
    } catch (err) {
        console.error('❌ /rezervasyon/:tur_id POST hatası:', err);
        const tur = await Tour.findById(req.params.tur_id);
        res.render('rezervasyon', { tur, user: req.session.kullanici, gecerliPuan: 0, hata: 'Hata: ' + err.message });
    }
});



// Admin Paneli Ana Sayfa (Turları Listele)
app.get('/admin', isAdmin, async (req, res) => {
    try {
        const turlar = await Tour.find().sort({ olusturulmaTarihi: -1 });
        res.render('admin-dashboard', { turlar });
    } catch (err) {
        res.status(500).send('Sunucu Hatası');
    }
});

// Yeni Tur Ekleme Sayfası GET
app.get('/admin/tur-ekle', isAdmin, (req, res) => {
    res.render('admin-tour-form', { islem: 'ekle', tur: {} });
});

// Yeni Tur Ekleme İşlemi POST
app.post('/admin/tur-ekle', isAdmin, async (req, res) => {
    try {
        const { baslik, kisaAciklama, fiyat, sureVeKonsept, resimUrl, link, genelAciklama } = req.body;
        const cokSatan = req.body.cokSatan === 'true'; // Checkbox'tan gelen veri string ise boolean'a çevir
        
        let formatliLink = link.replace('/Turlar/', '').replace('Turlar/', '').replace(/^\//, '');
        formatliLink = '/Turlar/' + formatliLink;

        // Dinamik alanları formatla
        const dahilOlanlar = req.body.dahilOlanlar ? req.body.dahilOlanlar.split('\n').map(s => s.trim()).filter(Boolean) : [];
        const dahilOlmayanlar = req.body.dahilOlmayanlar ? req.body.dahilOlmayanlar.split('\n').map(s => s.trim()).filter(Boolean) : [];
        
        let programListesi = [];
        if (req.body.programBaslik) {
            const basliklar = Array.isArray(req.body.programBaslik) ? req.body.programBaslik : [req.body.programBaslik];
            const saatler = Array.isArray(req.body.programSaat) ? req.body.programSaat : [req.body.programSaat];
            const icerikler = Array.isArray(req.body.programIcerik) ? req.body.programIcerik : [req.body.programIcerik];
            
            for(let i = 0; i < basliklar.length; i++) {
                if(basliklar[i].trim() !== '') {
                    programListesi.push({
                        saat: saatler[i] || '',
                        baslik: basliklar[i],
                        icerik: icerikler[i] || ''
                    });
                }
            }
        }

        // Tarihleri al
        const tarihler = Array.isArray(req.body.tarihler) ? req.body.tarihler.filter(t => t.trim() !== '') : (req.body.tarihler ? [req.body.tarihler] : []);

        const yeniTur = new Tour({
            baslik, kisaAciklama, fiyat, sureVeKonsept, resimUrl, link: formatliLink, cokSatan,
            genelAciklama, dahilOlanlar, dahilOlmayanlar, program: programListesi, tarihler
        });
        
        await yeniTur.save();
        res.redirect('/admin'); // Başarılıysa admin paneline dön
    } catch (err) {
        res.status(500).send('Tur eklenirken hata oluştu: ' + err.message);
    }
});

// Tur Düzenleme Sayfası GET
app.get('/admin/tur-duzenle/:id', isAdmin, async (req, res) => {
    try {
        const tur = await Tour.findById(req.params.id);
        if (!tur) return res.status(404).send('Tur bulunamadı');
        res.render('admin-tour-form', { islem: 'duzenle', tur });
    } catch (err) {
        res.status(500).send('Hata');
    }
});

// Tur Düzenleme İşlemi POST
app.post('/admin/tur-duzenle/:id', isAdmin, async (req, res) => {
    try {
        const { baslik, kisaAciklama, fiyat, sureVeKonsept, resimUrl, link, genelAciklama } = req.body;
        const cokSatan = req.body.cokSatan === 'true';

        let formatliLink = link.replace('/Turlar/', '').replace('Turlar/', '').replace(/^\//, '');
        formatliLink = '/Turlar/' + formatliLink;

        // Dinamik alanları formatla
        const dahilOlanlar = req.body.dahilOlanlar ? req.body.dahilOlanlar.split('\n').map(s => s.trim()).filter(Boolean) : [];
        const dahilOlmayanlar = req.body.dahilOlmayanlar ? req.body.dahilOlmayanlar.split('\n').map(s => s.trim()).filter(Boolean) : [];
        
        let programListesi = [];
        if (req.body.programBaslik) {
            const basliklar = Array.isArray(req.body.programBaslik) ? req.body.programBaslik : [req.body.programBaslik];
            const saatler = Array.isArray(req.body.programSaat) ? req.body.programSaat : [req.body.programSaat];
            const icerikler = Array.isArray(req.body.programIcerik) ? req.body.programIcerik : [req.body.programIcerik];
            
            for(let i = 0; i < basliklar.length; i++) {
                if(basliklar[i].trim() !== '') {
                    programListesi.push({
                        saat: saatler[i] || '',
                        baslik: basliklar[i],
                        icerik: icerikler[i] || ''
                    });
                }
            }
        }

        // Tarihleri al
        const tarihler = Array.isArray(req.body.tarihler) ? req.body.tarihler.filter(t => t.trim() !== '') : (req.body.tarihler ? [req.body.tarihler] : []);

        await Tour.findByIdAndUpdate(req.params.id, {
            baslik, kisaAciklama, fiyat, sureVeKonsept, resimUrl, link: formatliLink, cokSatan,
            genelAciklama, dahilOlanlar, dahilOlmayanlar, program: programListesi, tarihler
        });
        
        res.redirect('/admin');
    } catch (err) {
        res.status(500).send('Tur güncellenirken hata oluştu: ' + err.message);
    }
});

// Tur Silme İşlemi POST
app.post('/admin/tur-sil/:id', isAdmin, async (req, res) => {
    try {
        await Tour.findByIdAndDelete(req.params.id);
        res.redirect('/admin');
    } catch (err) {
        res.status(500).send('Tur silinirken hata oluştu.');
    }
});

// Admin Paneli Kullanıcı Listesi GET
app.get('/admin/kullanicilar', isAdmin, async (req, res) => {
    try {
        const kullanicilarRaw = await User.find().sort({ kayitTarihi: -1 });
        
        // Şehir bazlı/kullanıcı bazlı detayları tek tek ekleyelim (Puan geçerliliği ve Rezervasyonlar)
        const kullanicilar = await Promise.all(kullanicilarRaw.map(async (u) => {
            // Geçerli Puanları Hesapla (Son 30 gün)
            const birAyOnce = new Date();
            birAyOnce.setDate(birAyOnce.getDate() - 30);
            
            const gecerliPuanlar = u.puanGecmisi.filter(p => p.tarih > birAyOnce);
            const toplamGecerliPuan = gecerliPuanlar.reduce((toplam, p) => toplam + p.miktar, 0);
            
            // Onaylanmış Rezervasyonları Bul
            const onayliRezervasyonlar = await Reservation.find({ 
                kullanici: u._id, 
                durum: 'Onaylandı' 
            }).populate('tur', 'baslik');

            // Aktif Kuponları Bul (Sadece hala kullanılmamış olanlar)
            const userKuponlar = u.kuponlar || [];
            const aktifKuponlar = await Promise.all(userKuponlar.map(async (k) => {
                const dbKupon = await Coupon.findOne({ kod: k.kod, aktif: true });
                return dbKupon ? k : null;
            }));
            const filtrelenmişKuponlar = aktifKuponlar.filter(k => k !== null);

            return {
                ...u.toObject(),
                gecerliPuan: toplamGecerliPuan,
                onayliRezervasyonlar: onayliRezervasyonlar,
                aktifKuponlar: filtrelenmişKuponlar
            };
        }));

        res.render('admin-users', { kullanicilar, getRutbe: User.getRutbe });
    } catch (err) {
        res.status(500).send('Sunucu Hatası: ' + err.message);
    }
});

// Admin Paneli Kullanıcı Silme POST
app.post('/admin/kullanici-sil/:id', isAdmin, async (req, res) => {
    try {
        const silinecekKullanici = await User.findById(req.params.id);
        
        // Admin hesabı silinemesin güvenlik önlemi:
        if (silinecekKullanici.role === 'admin') {
            return res.send('<script>alert("Yönetici hesapları silinemez!"); window.location.href="/admin/kullanicilar";</script>');
        }

        await User.findByIdAndDelete(req.params.id);
        res.redirect('/admin/kullanicilar');
    } catch (err) {
        res.status(500).send('Kullanıcı silinirken hata oluştu.');
    }
});

// Admin Paneli Manuel Puan Değiştirme POST
app.post('/admin/kullanici-puan/:id', isAdmin, async (req, res) => {
    try {
        const eklenecekPuan = parseInt(req.body.puan) || 0;
        await User.findByIdAndUpdate(req.params.id, { 
            $inc: { puan: eklenecekPuan },
            $push: { puanGecmisi: { miktar: eklenecekPuan, tarih: new Date() } }
        });
        res.redirect('/admin/kullanicilar');
    } catch (err) {
        res.status(500).send('Puan güncellenemedi: ' + err.message);
    }
});

// Admin Rezervasyon Listesi GET
app.get('/admin/rezervasyonlar', isAdmin, async (req, res) => {
    try {
        // population ile bağlı koleksiyonlardaki verileri (Kullanıcı Adı, Tur Başlığı) çekiyoruz
        const rezervasyonlar = await Reservation.find()
            .populate('kullanici', 'isim email')
            .populate('tur', 'baslik fiyat')
            .sort({ kayitTarihi: -1 });

        res.render('admin-reservations', { rezervasyonlar });
    } catch (err) {
        res.status(500).send('Hata oluştu');
    }
});

// Admin Rezervasyon Durumu Değiştirme POST (Onayla / İptal Et / Sil)
app.post('/admin/rezervasyon-durum/:id', isAdmin, async (req, res) => {
    try {
        const islem = req.body.islem; // 'onayla', 'iptal', 'sil'
        const rez = await Reservation.findById(req.params.id);
        if (!rez) return res.redirect('/admin/rezervasyonlar');

        if (islem === 'onayla') {
            await Reservation.findByIdAndUpdate(req.params.id, { durum: 'Onaylandı' });
            
            // Eğer daha önce puan verilmediyse, ödemenin %10'u kadar puan ver
            if (!rez.puanVerildi && rez.kullanici) {
                const kazanilanPuan = Math.floor((rez.toplamTutar || 0) * 0.11);
                if (kazanilanPuan > 0) {
                    await User.findByIdAndUpdate(rez.kullanici, { 
                        $inc: { puan: kazanilanPuan },
                        $push: { puanGecmisi: { miktar: kazanilanPuan, tarih: new Date() } }
                    });
                }
                await Reservation.findByIdAndUpdate(req.params.id, { puanVerildi: true });

                // Referans bonusu: ilk onaylanan rezervasyonda hem davete edene hem edilen'e bonus
                const rezervasyonSahibi = await User.findById(rez.kullanici);
                if (rezervasyonSahibi && rezervasyonSahibi.referansVeren) {
                    // 1. PASİF GELİR (Her onaylanan turdan rütbeye göre komisyon)
                    const davetEden = await User.findById(rezervasyonSahibi.referansVeren);
                    if (davetEden) {
                        const oran = getRutbeKomisyon(davetEden.puan || 0);
                        const komisyonPuan = Math.floor((rez.toplamTutar || 0) * oran);
                        
                        if (komisyonPuan > 0) {
                            await User.findByIdAndUpdate(davetEden._id, {
                                $inc: { puan: komisyonPuan },
                                $push: { puanGecmisi: { miktar: komisyonPuan, tarih: new Date() } }
                            });
                        }
                    }

                    // 2. İLK KAYIT BONUSU (Sadece bir kez)
                    if (!rezervasyonSahibi.referansBonusVerildi) {
                        const REFERANS_BONUS_DAVET_EDEN = 200;
                        const REFERANS_BONUS_DAVET_EDILEN = 100;
                        // Davet edene bonus
                        await User.findByIdAndUpdate(rezervasyonSahibi.referansVeren, {
                            $inc: { puan: REFERANS_BONUS_DAVET_EDEN },
                            $push: { puanGecmisi: { miktar: REFERANS_BONUS_DAVET_EDEN, tarih: new Date() } }
                        });
                        // Davet edilene bonus
                        await User.findByIdAndUpdate(rez.kullanici, {
                            $inc: { puan: REFERANS_BONUS_DAVET_EDILEN },
                            $push: { puanGecmisi: { miktar: REFERANS_BONUS_DAVET_EDILEN, tarih: new Date() } }
                        });
                        // Bir daha tekrarı önle
                        await User.findByIdAndUpdate(rez.kullanici, { referansBonusVerildi: true });
                    }
                }
            }

        } else if (islem === 'iptal') {
            await Reservation.findByIdAndUpdate(req.params.id, { durum: 'İptal Edildi' });
        } else if (islem === 'sil') {
            await Reservation.findByIdAndDelete(req.params.id);
        }
        
        res.redirect('/admin/rezervasyonlar');
    } catch (err) {
        res.status(500).send('Durum güncellenemedi.' + err.message);
    }
});

// Admin Ödülleri Yönetme GET
app.get('/admin/oduller', isAdmin, async (req, res) => {
    try {
        const rewards = await Reward.find().sort({ puanBedeli: 1 });
        res.render('admin-rewards', { rewards });
    } catch (err) {
        res.status(500).send('Hata oluştu');
    }
});

// Admin Yeni Ödül Ekleme POST
app.post('/admin/odul-ekle', isAdmin, async (req, res) => {
    try {
        const { baslik, aciklama, puanBedeli, indirimMiktari } = req.body;
        const yeniReward = new Reward({ baslik, aciklama, puanBedeli, indirimMiktari });
        await yeniReward.save();
        res.redirect('/admin/oduller');
    } catch (err) {
        res.status(500).send('Ödül eklenemedi: ' + err.message);
    }
});

// Admin Ödül Silme POST
app.post('/admin/odul-sil/:id', isAdmin, async (req, res) => {
    try {
        await Reward.findByIdAndDelete(req.params.id);
        res.redirect('/admin/oduller');
    } catch (err) {
        res.status(500).send('Ödül silinemedi.');
    }
});


// Sunucuyu Başlat
app.listen(PORT, () => {
    console.log(`🚀 Sunucu http://localhost:${PORT} adresinde çalışıyor...`);
});
