// =====================================================
// DEVAMSIZLIK TAKİP UYGULAMASI - app.js
// =====================================================

// Service Worker kaydet (PWA - offline destek)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

const DB = {
  getDersler() {
    return JSON.parse(localStorage.getItem('dersler') || '[]');
  },
  setDersler(dersler) {
    localStorage.setItem('dersler', JSON.stringify(dersler));
  },
  getKayitlar() {
    return JSON.parse(localStorage.getItem('kayitlar') || '{}');
  },
  setKayitlar(kayitlar) {
    localStorage.setItem('kayitlar', JSON.stringify(kayitlar));
  },
  getAyarlar() {
    return JSON.parse(localStorage.getItem('ayarlar') || JSON.stringify({
      bildirimSaati: 30, // dakika cinsinden ders sonrası
      bildirimAktif: true,
      kullaniciAdi: 'Öğrenci'
    }));
  },
  setAyarlar(ayarlar) {
    localStorage.setItem('ayarlar', JSON.stringify(ayarlar));
  },
  getSoruldu() {
    return JSON.parse(localStorage.getItem('soruldu') || '{}');
  },
  setSoruldu(soruldu) {
    localStorage.setItem('soruldu', JSON.stringify(soruldu));
  }
};

// Gün adları
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const GUN_KISALT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

// Tarih formatı: YYYY-MM-DD
function tarihFormat(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// Bugünün günü (0=Pazar)
function bugunGunu() {
  return new Date().getDay();
}

// Bugünün dersleri
function bugunDersleri() {
  const dersler = DB.getDersler();
  const gunNo = bugunGunu();
  const gunAdi = GUNLER[gunNo];
  return dersler.filter(d => d.gunler && d.gunler.includes(gunAdi));
}

// Devamsızlık istatistikleri
function devamsizlikIstatistik(dersId) {
  const kayitlar = DB.getKayitlar();
  let gidilen = 0, gitmeyen = 0;
  Object.entries(kayitlar).forEach(([tarih, gunKayit]) => {
    if (gunKayit[dersId] !== undefined) {
      if (gunKayit[dersId] === true) gidilen++;
      else gitmeyen++;
    }
  });
  return { gidilen, gitmeyen };
}

// Devamsızlık kaydet
function devamsizlikKaydet(tarih, dersId, gidildi) {
  const kayitlar = DB.getKayitlar();
  if (!kayitlar[tarih]) kayitlar[tarih] = {};
  kayitlar[tarih][dersId] = gidildi;
  DB.setKayitlar(kayitlar);
}

// Bildirim izni al
async function bildirimIzniAl() {
  if ('Notification' in window) {
    const izin = await Notification.requestPermission();
    return izin === 'granted';
  }
  return false;
}

// Bildirim gönder
function bildirimGonder(baslik, mesaj, icon = '📚') {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(baslik, {
      body: mesaj,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">' + icon + '</text></svg>'
    });
  }
}

// Günlük devamsızlık kontrolü - her dakika çalışır
function devamsizlikKontrol() {
  const ayarlar = DB.getAyarlar();
  if (!ayarlar.bildirimAktif) return;

  const simdi = new Date();
  const bugun = tarihFormat(simdi);
  const dersler = bugunDersleri();
  const soruldu = DB.getSoruldu();

  dersler.forEach(ders => {
    if (!ders.saat) return;
    const [saat, dakika] = ders.saat.split(':').map(Number);
    const dersBitis = new Date(simdi);
    dersBitis.setHours(saat, dakika + (ders.sure || 90), 0, 0);
    const bildirimZamani = new Date(dersBitis.getTime() + ayarlar.bildirimSaati * 60000);

    const key = `${bugun}_${ders.id}`;
    if (!soruldu[key] && simdi >= bildirimZamani) {
      soruldu[key] = true;
      DB.setSoruldu(soruldu);
      // Sayfaya yönlendir veya modal aç
      if (window.devamsizlikSorModalAc) {
        window.devamsizlikSorModalAc(ders, bugun);
      } else {
        bildirimGonder(`📚 ${ders.ad}`, 'Bugün derse gittin mi? Uygulamayı açarak işaretle!');
      }
    }
  });
}

// Kurulum kontrolü - yapılmadıysa onboarding'e yönlendir
function kurulumKontrol() {
  const ayarlar = DB.getAyarlar();
  if (!ayarlar.kurulumTamamlandi) {
    // Eğer index.html'deysek onboarding'e git
    if (!window.location.pathname.includes('onboarding')) {
      window.location.href = 'onboarding.html';
      return false;
    }
  }
  return true;
}

// Uygulama başlatma
function uygulamaBaslat() {
  if (!kurulumKontrol()) return; // kurulum yapılmadıysa dur
  // Her dakika kontrol et
  devamsizlikKontrol();
  setInterval(devamsizlikKontrol, 60000);
}

// Global erişim
window.DB = DB;
window.GUNLER = GUNLER;
window.GUN_KISALT = GUN_KISALT;
window.tarihFormat = tarihFormat;
window.bugunGunu = bugunGunu;
window.bugunDersleri = bugunDersleri;
window.devamsizlikIstatistik = devamsizlikIstatistik;
window.devamsizlikKaydet = devamsizlikKaydet;
window.bildirimIzniAl = bildirimIzniAl;
window.bildirimGonder = bildirimGonder;

document.addEventListener('DOMContentLoaded', uygulamaBaslat);
