/*
 * haber-swipe.js  (v3 — gerçek sayfa geçişi)
 * Mobil haber detayında sağa/sola kaydırarak (swipe) önceki/sonraki habere geçiş.
 *
 * Nasıl çalışır
 *  - Komşu haber listesi /ajax/haber_swipe.aspx'ten alınır, sekme bazlı sessionStorage'da saklanır (akış sırası bozulmaz).
 *    Servis kademeli havuzlar sunar (manşet → web manşeti → yorum manşeti → karışık kategoriler); bir kademe yeni haber
 *    vermeyince "sayfa" artırılır ve bir sonrakine geçilir. Servis son=true diyince veya liste MAKS'a ulaşınca akış biter,
 *    sola kaydırmada "Başka haber yok" balonu gösterilir.
 *  - Parmak yatay hareket edince kenardan komşu haberin başlık kartı (görsel ve başlık) gelir; eşik aşılınca kart
 *    yerine oturur ve tarayıcı komşu habere normal şekilde gider. Sayfa içi (PJAX) geçiş YOKTUR: her kaydırma gerçek bir
 *    sayfa görüntülemesidir; reklam, video, yorum ve ölçüm kodları için özel bir şey yapılmaz, sayfa her zamanki gibi yüklenir.
 *  - Sonraki haberin HTML'i <link rel="prefetch"> ile (Safari'de düşük öncelikli fetch ile) önden indirilir; haber sayfaları
 *    5 dk önbelleklenebilir olduğu için geçişte sunucu beklenmez (ölçüm: ilk içerik ~0,3 sn). Önceki haber zaten az önce
 *    ziyaret edilmiş olduğundan tarayıcı önbelleğindedir, ayrıca indirilmez. Veri tasarrufu modunda ve 2g'de prefetch yapılmaz.
 *  - Eşik aşılınca sayfa geçişi beklemeden başlatılır; kart animasyonu ile yükleme paralel ilerler.
 *  - Kart, gerçek sayfa düzenine hizalanır: mevcut sayfadaki başlık, görsel ve üst reklam alanının (masthead) konumları
 *    ölçülür, kart aynı yerleşimle çizilir. Böylece komşu sayfa boyandığında başlık ve görsel yer değiştirmez; üst reklam
 *    alanı kartta açık gri bir yer tutucu olarak görünür (sayfa yapısına dokunulmaz, reklam alanı olduğu gibi kalır).
 *  - Sola kaydırma = sonraki haber, sağa kaydırma = önceki haber. İlk ziyarette bir kez ipucu balonu çıkar.
 *  - Video, iframe, yatay kaydırılabilir alanlar (swiper vb.) ve form öğeleri üzerinden başlayan dokunuşlar yoksayılır.
 *
 * Sayfa tarafı sözleşmesi (HaberDetayNew.aspx / Main.master)
 *  - <main id="mainContent"> haber gövdesi; #mobile-header kırmızı şerit; #main-header sabit üst menü.
 *  - lastHaberID / lastCatID globalleri (yoksa input.haberid) mevcut haberi verir; cihaz_mobilmi ve no_header Main.master'dan.
 *
 * Test
 *  - Chrome DevTools cihaz modunda (dokunma emülasyonu açık) doğrudan çalışır.
 *  - Dokunmatik olmayan tarayıcıda adrese ?swipetest=1 ekleyin; fare ile sürükleme aynı sekmede açık kalır (?swipetest=0 kapatır).
 */
(function () {
    'use strict';

    /* ---------- Ön koşullar ---------- */

    var testModu = false;
    try {
        var tm = /[?&]swipetest=([01])/.exec(location.search);
        if (tm) sessionStorage.setItem('hbSwipeTest', tm[1]);
        testModu = sessionStorage.getItem('hbSwipeTest') === '1';
    } catch (e) { }

    var dokunmatik = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    if (!dokunmatik && !testModu) return;

    var mobil = (typeof cihaz_mobilmi !== 'undefined' && cihaz_mobilmi) || window.matchMedia('(max-width: 1024px)').matches;
    if (!mobil && !testModu) return;

    // Uygulama içi webview: uygulamanın kendi kaydırması var, çakışmasın.
    if (typeof no_header !== 'undefined' && String(no_header) === '1') return;

    var mainEl = document.getElementById('mainContent');
    if (!mainEl) return;

    var mevcutId = parseInt((typeof lastHaberID !== 'undefined' ? lastHaberID : (document.querySelector('input.haberid') || {}).value) || '0', 10);
    if (!mevcutId) return;
    var kategoriId = (typeof lastCatID !== 'undefined' && lastCatID) ? lastCatID : '0';

    var DEPO = 'hbSwipeList';
    var SAYFA_DEPO = 'hbSwipeSayfa';
    var IPUCU = 'hbSwipeHint';
    var MAKS = 200;          // akışta tutulan en fazla haber
    var MAKS_SAYFA = 8;      // servisten istenebilecek en fazla kademe (servis daha erken son=true diyebilir)

    var liste = [];
    var swipeSira = 0;
    var indeks = -1;
    var sayfa = 1;           // servisten sıradaki istenecek kademe
    var bitti = false;       // servis tükendi veya MAKS doldu: sola kaydırmada yeni haber yok
    var yukleniyor = false;
    var yonlendi = false;
    var W = window.innerWidth;

    /* ---------- Liste yönetimi ---------- */

    function depoOku() {
        try {
            var v = JSON.parse(sessionStorage.getItem(DEPO) || 'null');
            return Array.isArray(v) ? v : null;
        } catch (e) { return null; }
    }

    function depoYaz() {
        try { sessionStorage.setItem(DEPO, JSON.stringify(liste.slice(0, MAKS))); } catch (e) { }
    }

    function sayfaOku() {
        try { return Math.max(1, parseInt(sessionStorage.getItem(SAYFA_DEPO) || '1', 10) || 1); } catch (e) { return 1; }
    }

    function sayfaYaz() {
        try { sessionStorage.setItem(SAYFA_DEPO, String(sayfa)); } catch (e) { }
    }

    function yolNormalize(u) {
        if (!u) return '';
        if (/^https?:\/\//i.test(u)) {
            try {
                var a = new URL(u);
                if (!/(^|\.)haberler\.com$/i.test(a.hostname) && a.hostname !== location.hostname) return '';
                return a.pathname + a.search;
            } catch (e) { return ''; }
        }
        return u.charAt(0) === '/' ? u : '/' + u;
    }

    function mevcutOge() {
        var h1 = document.getElementById('title');
        var img = document.getElementById('HaberImage');
        return {
            id: mevcutId,
            url: location.pathname,
            baslik: h1 ? h1.textContent.trim() : document.title,
            resim: img ? (img.currentSrc || img.src || '') : ''
        };
    }

    function bul(id) {
        for (var i = 0; i < liste.length; i++) if (liste[i].id === id) return i;
        return -1;
    }

    function ekle(items) {
        var eklendi = 0;
        (items || []).forEach(function (o) {
            var id = parseInt(o.id, 10);
            var url = yolNormalize(o.url);
            if (!id || !url || bul(id) > -1 || liste.length >= MAKS) return;
            liste.push({ id: id, url: url, baslik: o.baslik || '', resim: o.resim || '' });
            eklendi++;
        });
        return eklendi;
    }

    // Sıradaki kademeyi ister. Kademe yeni haber vermezse sayfa artırılır ve (aynı çağrı içinde en fazla 3 kez) bir sonraki
    // kademe denenir; servis son=true dediğinde veya MAKS dolduğunda akış bitmiş sayılır. cb her durumda bir kez çağrılır.
    function getir(cb, deneme) {
        if (yukleniyor) return;
        if (bitti || liste.length >= MAKS) { bitti = true; if (cb) cb(); return; }
        yukleniyor = true;
        deneme = deneme || 0;
        fetch('/ajax/haber_swipe.aspx?HaberID=' + mevcutId + '&kategori=' + encodeURIComponent(kategoriId) + '&sayfa=' + sayfa, { credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                yukleniyor = false;
                var eklendi = ekle(d && d.d);
                if (eklendi) depoYaz();
                indeks = bul(mevcutId);

                if (!eklendi) {
                    if ((d && d.son) || sayfa >= MAKS_SAYFA || liste.length >= MAKS) {
                        bitti = true;
                    } else {
                        sayfa++;
                        sayfaYaz();
                        if (deneme < 3) { getir(cb, deneme + 1); return; }
                    }
                }
                if (cb) cb(); else onYukle();
            })
            .catch(function () { yukleniyor = false; if (cb) cb(); });
    }

    function komsu(yon) {
        var i = yon === 'next' ? indeks + 1 : indeks - 1;
        return (i >= 0 && i < liste.length) ? liste[i] : null;
    }

    /* ---------- Ön yükleme: sonraki haberin HTML'i tarayıcı önbelleğine alınır ---------- */

    var onYuklenenler = {};

    function onYukle() {
        var baglanti = navigator.connection;
        if (baglanti && (baglanti.saveData || /(^|-)2g$/.test(baglanti.effectiveType || ''))) return;
        var o = komsu('next');
        if (!o || onYuklenenler[o.url]) return;
        onYuklenenler[o.url] = true;
        var l = document.createElement('link');
        if (l.relList && l.relList.supports && l.relList.supports('prefetch')) {
            l.rel = 'prefetch';
            l.as = 'document';
            l.href = o.url;
            document.head.appendChild(l);
        } else {
            // Safari prefetch desteklemez: sayfa 5 dk önbelleklenebilir olduğu için düşük öncelikli bir indirme tarayıcı
            // HTTP önbelleğini ısıtır; yanıt kullanılmaz, geçişte tarayıcı önbellekten okur.
            try { fetch(o.url, { credentials: 'same-origin', priority: 'low' }).catch(function () { }); } catch (e) { }
        }
    }

    /* ---------- Başlık kartı paneli ---------- */

    var panel, arkaplan, icEl, imgEl, imgWrapEl, ttlEl, reklamYerEl;

    function panelKur() {
        if (panel) return;
        arkaplan = document.createElement('div');
        arkaplan.className = 'hbSwipeBackdrop';
        panel = document.createElement('div');
        panel.className = 'hbSwipePanel';
        panel.setAttribute('aria-hidden', 'true');
        // Sıra gerçek sayfayla aynı: (üst reklam yer tutucu) → başlık → görsel → metin iskeleti
        panel.innerHTML =
            '<div class="hbSwipeAdSkel" aria-hidden="true"></div>' +
            '<div class="hbSwipePanelInner">' +
                '<h2 class="hbSwipeTitle"></h2>' +
                '<div class="hbSwipeImgWrap"><img class="hbSwipeImg" alt="" decoding="async"></div>' +
                '<div class="hbSwipeSkeleton" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
                '<div class="hbSwipeLoader" aria-hidden="true"></div>' +
            '</div>';
        document.body.appendChild(arkaplan);
        document.body.appendChild(panel);
        icEl = panel.querySelector('.hbSwipePanelInner');
        imgEl = panel.querySelector('.hbSwipeImg');
        imgWrapEl = panel.querySelector('.hbSwipeImgWrap');
        ttlEl = panel.querySelector('.hbSwipeTitle');
        reklamYerEl = panel.querySelector('.hbSwipeAdSkel');
    }

    /* ---------- Kartı gerçek sayfa düzenine hizalama ----------
     * Komşu habere geçildiğinde tarayıcı yeni sayfayı en üstten (scroll 0) boyar ve başlığın üstünde reklam alanı
     * (masthead) ile varsa breadcrumb bulunur. Kart, mevcut sayfadaki başlık/görsel/masthead konumlarını ölçüp aynı
     * yerleşimi kullanır; gerçek sayfa geldiğinde başlık ve görsel yerinde kalır, "önce üstte sonra aşağıda" sıçraması
     * olmaz. Ardışık haber sayfaları aynı şablonu kullandığı için mevcut sayfanın ölçüleri komşu sayfa için de geçerlidir.
     * Ölçüm yapılamazsa (başlık yoksa vb.) CSS'teki varsayılan kart düzeni kullanılır.
     */
    function sayfaOlc() {
        var h1 = document.getElementById('title');
        if (!h1) return null;
        var sy = window.pageYOffset || document.documentElement.scrollTop || 0;
        var hr = h1.getBoundingClientRect();
        if (!(hr.height > 0) || !(hr.width > 0)) return null;

        var o = {
            baslik: { top: hr.top + sy, bottom: hr.bottom + sy, left: hr.left, right: W - hr.right, stil: getComputedStyle(h1) },
            resim: null,
            reklam: null
        };

        var img = document.getElementById('HaberImage');
        if (img) {
            var ir = img.getBoundingClientRect();
            if (ir.width > 0) {
                var oran = ir.height > 0 ? ir.width / ir.height : (img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1.6);
                o.resim = { left: ir.left, width: ir.width, oran: oran, bosluk: Math.max(0, ir.top + sy - o.baslik.bottom), radius: getComputedStyle(img).borderRadius };
            }
        }

        var ad = document.getElementById('detay_masthead_320x100');
        if (ad) {
            var ar = ad.getBoundingClientRect();
            if (ar.height > 0 && ar.width > 0 && ar.top + sy < o.baslik.top) o.reklam = { top: ar.top + sy, left: ar.left, width: ar.width, height: ar.height };
        }
        return o;
    }

    function panelHizala(panelTop) {
        var resimGizli = imgWrapEl.style.display === 'none';
        icEl.style.cssText = '';
        ttlEl.style.cssText = '';
        imgWrapEl.style.cssText = resimGizli ? 'display:none' : '';
        reklamYerEl.style.cssText = '';

        var o = sayfaOlc();
        if (!o) return;

        var b = o.baslik, s = b.stil;
        // Kart başlığı, yeni sayfadaki başlıkla aynı ekran konumuna gelsin (yeni sayfa scroll 0'dan boyanır).
        icEl.style.paddingTop = Math.max(0, Math.round(b.top - panelTop)) + 'px';
        icEl.style.paddingLeft = Math.max(0, Math.round(b.left)) + 'px';
        icEl.style.paddingRight = Math.max(0, Math.round(b.right)) + 'px';

        ttlEl.style.fontFamily = s.fontFamily;
        ttlEl.style.fontSize = s.fontSize;
        ttlEl.style.fontWeight = s.fontWeight;
        ttlEl.style.lineHeight = s.lineHeight;
        ttlEl.style.letterSpacing = s.letterSpacing;
        ttlEl.style.color = s.color;
        ttlEl.style.padding = s.paddingTop + ' ' + s.paddingRight + ' ' + s.paddingBottom + ' ' + s.paddingLeft;

        if (o.resim && !resimGizli) {
            imgWrapEl.style.marginTop = Math.round(o.resim.bosluk) + 'px';
            imgWrapEl.style.marginLeft = Math.round(o.resim.left - b.left) + 'px';
            imgWrapEl.style.width = Math.round(o.resim.width) + 'px';
            imgWrapEl.style.aspectRatio = String(o.resim.oran);
            imgWrapEl.style.borderRadius = o.resim.radius;
        }

        if (o.reklam && o.reklam.top - panelTop >= 0) {
            reklamYerEl.style.display = 'block';
            reklamYerEl.style.top = Math.round(o.reklam.top - panelTop) + 'px';
            reklamYerEl.style.left = Math.round(o.reklam.left) + 'px';
            reklamYerEl.style.width = Math.round(o.reklam.width) + 'px';
            reklamYerEl.style.height = Math.round(o.reklam.height) + 'px';
        }
    }

    function panelDoldur(hedef) {
        ttlEl.textContent = hedef.baslik || '';
        if (hedef.resim) { imgEl.src = hedef.resim; imgEl.parentNode.style.display = ''; }
        else { imgEl.removeAttribute('src'); imgEl.parentNode.style.display = 'none'; }
    }

    // Sabit üst menü görünür kalsın: panel header'ın hemen altından başlar.
    // Kırmızı şerit (#mobile-header) sabit konumluysa sayfa kaydırılmış olsa da o ölçü alınır; yoksa #main-header.
    function ustKenar() {
        var mob = document.getElementById('mobile-header');
        if (mob && getComputedStyle(mob).position === 'fixed') {
            var rm = mob.getBoundingClientRect();
            if (rm.height > 0 && rm.top <= 0 && rm.bottom > 0 && rm.bottom < window.innerHeight / 2) return Math.round(rm.bottom);
        }
        var hdr = document.getElementById('main-header');
        if (!hdr) return 0;
        var r = hdr.getBoundingClientRect();
        return (r.bottom > 0 && r.bottom < window.innerHeight / 2) ? Math.round(r.bottom) : 0;
    }

    function panelGoster(yon) {
        var topPx = ustKenar();
        var top = topPx + 'px';
        panel.style.top = top;
        arkaplan.style.top = top;
        panel.classList.remove('hbSwipeAnim', 'hbSwipeLoading');
        arkaplan.classList.remove('hbSwipeAnim');
        panel.style.transform = 'translate3d(' + (yon === 'next' ? W : -W) + 'px,0,0)';
        arkaplan.style.opacity = '0';
        panel.classList.add('hbSwipeOpen');
        arkaplan.classList.add('hbSwipeOpen');
        panelHizala(topPx);
    }

    function panelGizle() {
        if (!panel) return;
        panel.classList.remove('hbSwipeOpen', 'hbSwipeAnim', 'hbSwipeLoading');
        arkaplan.classList.remove('hbSwipeOpen', 'hbSwipeAnim');
        panel.style.transform = '';
        arkaplan.style.opacity = '0';
    }

    function panelKonumla(dx, yon) {
        var x = yon === 'next' ? W + Math.min(0, dx) : -W + Math.max(0, dx);
        panel.style.transform = 'translate3d(' + x + 'px,0,0)';
        arkaplan.style.opacity = (Math.min(1, Math.abs(dx) / W) * 0.45).toFixed(3);
    }

    function panelIptal(yon) {
        panel.classList.add('hbSwipeAnim');
        arkaplan.classList.add('hbSwipeAnim');
        panel.style.transform = 'translate3d(' + (yon === 'next' ? W : -W) + 'px,0,0)';
        arkaplan.style.opacity = '0';
        setTimeout(panelGizle, 260);
    }

    // Kart yerine oturur ve komşu habere normal sayfa geçişi HEMEN başlatılır: tarayıcı yeni sayfanın ilk boyamasına kadar
    // mevcut sayfayı (kayan kartla) göstermeye devam eder, böylece kart animasyonu ile sayfa yüklemesi paralel ilerler.
    function panelTamamla(yon, hedef) {
        yonlendi = true;
        panel.classList.add('hbSwipeAnim', 'hbSwipeLoading');
        arkaplan.classList.add('hbSwipeAnim');
        panel.style.transform = 'translate3d(0,0,0)';
        arkaplan.style.opacity = '0.45';
        olcum(yon);
        if (window.kartOlcum) window.kartOlcum.tiklama(8, hedef.id, swipeSira);
        location.href = hedef.url;
    }

    function olcum(yon) {
        var etiket = yon === 'next' ? 'Sonraki' : 'Onceki';
        try { if (typeof ga === 'function') ga('send', 'event', 'Mobil Haber Detay', 'Swipe', etiket); } catch (e) { }
        try { window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'news_swipe', direction: etiket.toLowerCase() }); } catch (e) { }
    }

    /* ---------- Dokunma hareketi ---------- */

    // 0: hareket yok, 1: yön bekleniyor, 2: yatay kaydırma sürüyor, 3: bu dokunuş yoksayıldı
    var durum = 0;
    var basX = 0, basY = 0, basT = 0, sonDx = 0, basHedef = null;
    var aktifYon = null, hedef = null;

    var YOKSAY = [
        'iframe', 'video', 'audio', 'input', 'textarea', 'select', 'button', '[contenteditable]',
        '.swiper-container', '.swiper', '.swiper-wrapper', '.hbBoxVslider', '.vsld',
        '.tablet-news-list', '.city-list', '#video_div', '#video-container', '#my-dailymotion-player',
        '.hbSwipePanel', '[data-noswipe]', '.hbSwipeIgnore'
    ].join(',');

    function yatayKaydirilabilir(el) {
        while (el && el !== document.body && el !== document.documentElement) {
            if (el.scrollWidth > el.clientWidth + 2) {
                var ox = getComputedStyle(el).overflowX;
                if (ox === 'auto' || ox === 'scroll') return true;
            }
            el = el.parentElement;
        }
        return false;
    }

    function basla(e) {
        if (yonlendi || e.touches.length !== 1) { durum = 3; return; }
        var t = e.target;
        if (!(t instanceof Element)) t = t && t.parentElement;
        if (!t || t.closest(YOKSAY)) { durum = 3; return; }
        if (window.visualViewport && window.visualViewport.scale > 1.02) { durum = 3; return; }

        // Yatay kaydırılabilir alan ve metin seçimi kontrolleri burada YAPILMAZ: scrollWidth/getComputedStyle her dokunuşta
        // (link tıklaması dahil) zorunlu layout yaptırıp INP'yi bozuyordu. Yatay niyet netleşince hareket() içinde bakılır.
        basHedef = t;
        basX = e.touches[0].clientX;
        basY = e.touches[0].clientY;
        basT = Date.now();
        sonDx = 0;
        durum = 1;
    }

    function hareket(e) {
        if (durum === 0 || durum === 3) return;
        var dx = e.touches[0].clientX - basX;
        var dy = e.touches[0].clientY - basY;

        if (durum === 1) {
            if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { durum = 3; return; }   // dikey niyet
            if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.4) return;             // henüz net değil

            // Yatay niyet netleşti: pahalı kontroller kaydırma başına bir kez, yalnızca burada.
            if (yatayKaydirilabilir(basHedef)) { durum = 3; return; }
            var sel = window.getSelection && window.getSelection();
            if (sel && sel.type === 'Range') { durum = 3; return; }

            var yon = dx < 0 ? 'next' : 'prev';
            hedef = komsu(yon);
            if (!hedef) {
                durum = 3;
                if (yon === 'next') {
                    // Sonraki haber henüz yoksa sıradaki kademeyi iste; hiç kalmadıysa kullanıcıya söyle (sessiz duvar olmasın).
                    if (bitti) sonUyari();
                    else getir(function () { if (komsu('next')) onYukle(); else sonUyari(); });
                }
                return;
            }
            aktifYon = yon;
            durum = 2;
            W = window.innerWidth;
            panelKur();
            panelDoldur(hedef);
            swipeSira++;
            if (window.kartOlcum) window.kartOlcum.gosterim(8, hedef.id, swipeSira);
            panelGoster(yon);
        }

        if (durum === 2) {
            if (e.cancelable) e.preventDefault();
            sonDx = dx;
            panelKonumla(dx, aktifYon);
        }
    }

    function bitir() {
        if (durum !== 2) { durum = 0; return; }
        durum = 0;

        var sure = Math.max(1, Date.now() - basT);
        var mesafe = Math.abs(sonDx);
        var hiz = mesafe / sure;
        var dogruYon = aktifYon === 'next' ? sonDx < 0 : sonDx > 0;
        var tamam = dogruYon && (mesafe > W * 0.3 || (mesafe > 40 && hiz > 0.55));

        if (tamam) panelTamamla(aktifYon, hedef); else panelIptal(aktifYon);
    }

    /* ---------- İpucu ---------- */

    function ipucu() {
        try { if (localStorage.getItem(IPUCU)) return; } catch (e) { return; }
        if (!komsu('next')) return;
        var p = document.createElement('div');
        p.className = 'hbSwipeHint';
        p.innerHTML = '<span class="hbSwipeHintArrow">&#8592;</span>Sonraki haber için sola kaydırın';
        document.body.appendChild(p);
        requestAnimationFrame(function () { p.classList.add('show'); });
        setTimeout(function () {
            p.classList.remove('show');
            setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 400);
        }, 4000);
        try { localStorage.setItem(IPUCU, '1'); } catch (e) { }
    }

    // Akış bittiğinde sola kaydırmada kısa bir balon; art arda denemelerde en fazla 3 sn'de bir gösterilir.
    var sonUyariZamani = 0;

    function sonUyari() {
        var simdi = Date.now();
        if (simdi - sonUyariZamani < 3000) return;
        sonUyariZamani = simdi;
        var p = document.createElement('div');
        p.className = 'hbSwipeHint';
        p.textContent = 'Başka haber yok';
        document.body.appendChild(p);
        requestAnimationFrame(function () { p.classList.add('show'); });
        setTimeout(function () {
            p.classList.remove('show');
            setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 400);
        }, 2000);
    }

    function hazir() {
        document.documentElement.classList.add('hbSwipeReady');
        onYukle();
        setTimeout(ipucu, 1500);
    }

    /* ---------- Başlat ---------- */

    var eski = depoOku();
    if (eski) { liste = eski; indeks = bul(mevcutId); }

    if (indeks === -1) {
        // Akışta olmayan bir haber açıldı (arama, link vb.): akış bu haberden yeniden başlar, kademe 1'e dönülür.
        liste = [mevcutOge()];
        indeks = 0;
        sayfa = 1;
        depoYaz();
        sayfaYaz();
        getir(hazir);
    } else {
        sayfa = sayfaOku();
        hazir();
        if (indeks >= liste.length - 2) getir();
    }

    document.addEventListener('touchstart', basla, { passive: true });
    document.addEventListener('touchmove', hareket, { passive: false });
    document.addEventListener('touchend', bitir, { passive: true });
    document.addEventListener('touchcancel', bitir, { passive: true });

    window.addEventListener('resize', function () { if (durum === 2) { durum = 0; panelIptal(aktifYon); } });

    // Geri tuşuyla bfcache'ten dönüldüğünde açık panel kalmasın.
    window.addEventListener('pageshow', function (e) {
        if (e.persisted) { yonlendi = false; durum = 0; panelGizle(); }
    });

    // Test modu: fare ile sürükleme, dokunma olaylarına dönüştürülür.
    if (testModu) {
        var fareBasili = false;
        var fareNokta = function (e) { return { touches: [{ clientX: e.clientX, clientY: e.clientY }], target: e.target, cancelable: true, preventDefault: function () { e.preventDefault(); } }; };
        document.addEventListener('mousedown', function (e) { if (e.button !== 0) return; fareBasili = true; basla(fareNokta(e)); });
        document.addEventListener('mousemove', function (e) { if (!fareBasili) return; hareket(fareNokta(e)); });
        document.addEventListener('mouseup', function () { if (!fareBasili) return; fareBasili = false; bitir(); });
        try { console.info('[haber-swipe] test modu açık: fare ile sola/sağa sürükleyin. Kapatmak için ?swipetest=0'); } catch (e) { }
    }
})();
