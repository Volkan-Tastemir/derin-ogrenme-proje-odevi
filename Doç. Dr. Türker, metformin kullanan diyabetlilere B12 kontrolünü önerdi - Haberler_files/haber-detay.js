/* ---------- Bölünemez boşluk normalizasyonu (mobil) ----------
   Editör metnindeki &nbsp; (U+00A0) tarayıcıda satır kırmayı engeller; uygulama aynı karakteri normal boşluğa çevirir.
   Web mobil ile uygulamanın satır kırılımları aynı olsun diye gövde ve spot metin düğümlerinde U+00A0 -> boşluk yapılır. */
(function () {
    var mobil = (typeof cihaz_mobilmi !== 'undefined' && cihaz_mobilmi === true) || (window.matchMedia && window.matchMedia('(max-width: 1024px)').matches);
    if (!mobil) return;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', normalize);
    else normalize();
    function normalize() {
        var kokler = document.querySelectorAll('#news, .news-icerik > h2.mb-24');
        for (var k = 0; k < kokler.length; k++) {
            var w = document.createTreeWalker(kokler[k], NodeFilter.SHOW_TEXT, null, false), t;
            while ((t = w.nextNode())) {
                if (t.nodeValue.indexOf(' ') !== -1) t.nodeValue = t.nodeValue.replace(/ /g, ' ');
            }
        }
    }
})();

/* ---------- Diğer haberler (mobil sonsuz akış) ----------
   Haber bitince manşet akışındaki diğer haberler, sayfadaki kart listesiyle aynı işaretlemede (new3card-reklam:
   görsel + başlık, ana sayfadaki kutular gibi) #devami içine 4'erli partiler halinde eklenir; karta tıklanınca habere gidilir.
   Liste swipe ile aynı kaynaktan (/ajax/haber_swipe.aspx) alınır; sayfada zaten kart olarak görünen haberler tekrar eklenmez.
   Blok dosyanın en başında ve jQuery'siz: jQuery bu deferred dosyadan geç geldiğinde aşağıdaki $(...) çağrıları
   "$ is not defined" ile patlıyor ve dosyanın kalanı çalışmıyor; bu blok o hatadan etkilenmesin. */
(function () {
    var mobil = (typeof cihaz_mobilmi !== 'undefined' && cihaz_mobilmi === true) || (window.matchMedia && window.matchMedia('(max-width: 1024px)').matches);
    if (!mobil) return;
    if (typeof no_header !== 'undefined' && String(no_header) === '1') return;
    if (!('IntersectionObserver' in window) || typeof fetch !== 'function') return;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat);
    else baslat();

    function baslat() {
        var devami = document.getElementById('devami');
        var bitis = document.getElementById('haber_bitiyor');
        if (!devami || !bitis) return;

        var mevcutId = parseInt(typeof lastHaberID !== 'undefined' ? lastHaberID : '0', 10);
        if (!mevcutId) return;
        var kategoriId = (typeof lastCatID !== 'undefined' && lastCatID) ? lastCatID : '0';

        var PARTI = 4;
        var bekleyenler = [];
        var eklenen = {};
        var listeHazir = false;
        var bekleyen = false;
        var yukleniyor = false;
        var uzatmaDenendi = false;
        var sonEklemeScrollY = -1;
        var sonId = mevcutId;
        var kutu = null;
        var kartSira = 0;

        /* Sayfadaki kart listeleri mobilde gizli olabilir (d-xl-none); gizli olanlar kullanıcıya görünmediği için
           akıştan elenmez, yalnızca ekranda gerçekten duran kartlar tekrar edilmesin diye işaretlenir. */
        eklenen[yol(location.pathname)] = true;
        var sayfadakiler = document.querySelectorAll('.new3card-reklam a[href], .new3card a[href]');
        for (var i = 0; i < sayfadakiler.length; i++) {
            if (sayfadakiler[i].offsetParent === null) continue;
            eklenen[yol(sayfadakiler[i].getAttribute('href'))] = true;
        }

        var gozlemci = new IntersectionObserver(function (entries) {
            for (var i = 0; i < entries.length; i++) {
                if (!entries[i].isIntersecting) continue;
                if (sonEklemeScrollY >= 0 && window.scrollY - sonEklemeScrollY < 200) return;
                partiEkle();
                return;
            }
        }, { rootMargin: '0px 0px 800px 0px' });

        function yol(u) {
            if (!u) return '';
            u = String(u).replace(/^https?:\/\/[^\/]+/, '');
            return u.charAt(0) === '/' ? u : '/' + u;
        }

        function yenidenBak() {
            gozlemci.unobserve(bitis);
            var tekrar = function () {
                window.removeEventListener('scroll', tekrar);
                gozlemci.observe(bitis);
            };
            window.addEventListener('scroll', tekrar, { passive: true });
        }

        /* Sayfadaki hazır kart listesi 'd-xl-none' taşır; bu kod tabanında o sınıf mobilde display:none demek
           (liste yalnızca masaüstü sütununda görünür). Akış kartları mobilde görünecek, o yüzden sınıf verilmez. */
        function konteyner() {
            if (kutu) return kutu;
            kutu = document.createElement('div');
            kutu.className = 'new3card-reklam-container';
            kutu.setAttribute('data-yer', '7');
            kutu.style.justifyItems = 'center';
            devami.appendChild(kutu);
            return kutu;
        }

        function kart(h) {
            var baslik = h.baslik || '';
            var resim = String(h.resim || '').replace('http://', 'https://');
            if (resim && resim.indexOf('/crop/') < 0) resim = resim.replace('foto.haberler.com/', 'foto.haberler.com/crop/336x185/');
            if (resim.indexOf('/galeri/') > -1) resim = resim.replace('_o.jpg', '.jpg');
            if (!resim) resim = '/mstatic/amp_default.png';

            var kutuEl = document.createElement('div');
            kutuEl.className = 'new3card-reklam';
            var a = document.createElement('a');
            a.href = yol(h.url);
            a.title = baslik;

            var hid = parseInt(h.id, 10);
            if (hid > 0) {
                a.setAttribute('data-hid', hid);
                a.setAttribute('data-pos', kartSira < 255 ? ++kartSira : 255);
            }
            var img = document.createElement('img');
            img.src = resim;
            img.width = 336;
            img.height = 185;
            img.alt = baslik;
            img.loading = 'lazy';
            var govde = document.createElement('div');
            govde.className = 'new3card-reklam-body';
            var h3 = document.createElement('h3');
            h3.className = 'px-0';
            h3.textContent = baslik;
            govde.appendChild(h3);
            a.appendChild(img);
            var yorum = parseInt(h.y, 10);
            if (yorum > 0) {
                var rozet = document.createElement('span');
                rozet.className = 'hbYorumRozet';
                rozet.style.cssText = 'position:absolute;top:6px;right:6px;z-index:2;display:inline-flex;align-items:center;gap:4px;padding:3px 6px;border-radius:4px;background-color:rgba(0,0,0,.6);color:#fff;font-size:12px;font-weight:600;line-height:1;text-align:left;pointer-events:none';
                a.style.position = 'relative';
                rozet.setAttribute('aria-label', yorum + ' yorum');
                rozet.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
                rozet.appendChild(document.createTextNode(String(yorum)));
                a.appendChild(rozet);
            }
            a.appendChild(govde);
            kutuEl.appendChild(a);
            return kutuEl;
        }

        function listeGetir(id, bitti) {
            fetch('/ajax/haber_swipe.aspx?HaberID=' + id + '&kategori=' + encodeURIComponent(kategoriId), { credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (d) {
                    var liste = (d && d.d) || [];
                    var yeniSayisi = 0;
                    for (var i = 0; i < liste.length; i++) {
                        var h = liste[i];
                        var yolu = h ? yol(h.url) : '';
                        if (!yolu || eklenen[yolu]) continue;
                        eklenen[yolu] = true;
                        bekleyenler.push(h);
                        yeniSayisi++;
                    }
                    bitti(yeniSayisi);
                })
                .catch(function () { bitti(0); });
        }

        function partiEkle() {
            if (yukleniyor) return;
            if (!listeHazir) { bekleyen = true; return; }
            if (!bekleyenler.length) {
                if (uzatmaDenendi) { gozlemci.disconnect(); return; }
                uzatmaDenendi = true;
                yukleniyor = true;
                listeGetir(sonId, function (yeniSayisi) {
                    yukleniyor = false;
                    if (yeniSayisi) partiEkle(); else gozlemci.disconnect();
                });
                return;
            }

            var hedef = konteyner();
            var adet = 0;
            while (bekleyenler.length && adet < PARTI) {
                var h = bekleyenler.shift();
                hedef.appendChild(kart(h));
                sonId = parseInt(h.id, 10) || sonId;
                adet++;
            }
            sonEklemeScrollY = window.scrollY;
            if (typeof gtag === 'function') gtag('event', 'sonsuz_akis_kart', { adet: adet });
            yenidenBak();
        }

        listeGetir(mevcutId, function () {
            listeHazir = true;
            if (bekleyen) { bekleyen = false; partiEkle(); }
        });
        gozlemci.observe(bitis);
    }
})();

(function () {
    var mobil = (typeof cihaz_mobilmi !== 'undefined' && cihaz_mobilmi === true) || (window.matchMedia && window.matchMedia('(max-width: 1024px)').matches);
    if (mobil) return;
    if (typeof fetch !== 'function') return;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat);
    else baslat();

    function baslat() {
        var kap = document.querySelector('.new3detail-page-container');
        if (!kap) return;
        var sol = kap.querySelector('.new3detail-left');
        var sag = kap.querySelector('.new3detail-right');
        if (!sol || !sag) return;
        var ray = sag.querySelector('.new3card-reklam-container');
        if (!ray) return;

        var mevcutId = parseInt(typeof lastHaberID !== 'undefined' ? lastHaberID : '0', 10);
        if (!mevcutId) return;
        var kategoriId = (typeof lastCatID !== 'undefined' && lastCatID) ? lastCatID : '0';

        var EN_AZ_KART = 1;
        var UZATMA_SINIRI = 3;
        var bekleyenler = [];
        var eklenen = {};
        var yukleniyor = false;
        var uzatma = 0;
        var sonId = mevcutId;
        var zamanlayici = null;
        var kartSira = ray.querySelectorAll('a[data-pos]').length;

        eklenen[yol(location.pathname)] = true;
        var sayfadakiler = document.querySelectorAll('.new3card-reklam a[href], .new3card a[href]');
        for (var i = 0; i < sayfadakiler.length; i++) {
            eklenen[yol(sayfadakiler[i].getAttribute('href'))] = true;
        }

        function yol(u) {
            if (!u) return '';
            u = String(u).replace(/^https?:\/\/[^\/]+/, '');
            return u.charAt(0) === '/' ? u : '/' + u;
        }

        function kart(h) {
            var baslik = h.baslik || '';
            var resim = String(h.resim || '').replace('http://', 'https://');
            if (resim && resim.indexOf('/crop/') < 0) resim = resim.replace('foto.haberler.com/', 'foto.haberler.com/crop/336x185/');
            if (resim.indexOf('/galeri/') > -1) resim = resim.replace('_o.jpg', '.jpg');
            if (!resim) resim = '/mstatic/amp_default.png';

            var kutuEl = document.createElement('div');
            kutuEl.className = 'new3card-reklam';
            var a = document.createElement('a');
            a.href = yol(h.url);
            a.title = baslik;

            var hid = parseInt(h.id, 10);
            if (hid > 0) {
                a.setAttribute('data-hid', hid);
                a.setAttribute('data-pos', kartSira < 255 ? ++kartSira : 255);
            }
            var img = document.createElement('img');
            img.src = resim;
            img.width = 336;
            img.height = 185;
            img.alt = baslik;
            img.loading = 'lazy';
            var govde = document.createElement('div');
            govde.className = 'new3card-reklam-body';
            var h3 = document.createElement('h3');
            h3.className = 'px-0';
            h3.textContent = baslik;
            govde.appendChild(h3);
            a.appendChild(img);
            var yorum = parseInt(h.y, 10);
            if (yorum > 0) {
                var rozet = document.createElement('span');
                rozet.className = 'hbYorumRozet';
                rozet.style.cssText = 'position:absolute;top:6px;right:6px;z-index:2;display:inline-flex;align-items:center;gap:4px;padding:3px 6px;border-radius:4px;background-color:rgba(0,0,0,.6);color:#fff;font-size:12px;font-weight:600;line-height:1;text-align:left;pointer-events:none';
                a.style.position = 'relative';
                rozet.setAttribute('aria-label', yorum + ' yorum');
                rozet.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
                rozet.appendChild(document.createTextNode(String(yorum)));
                a.appendChild(rozet);
            }
            a.appendChild(govde);
            kutuEl.appendChild(a);
            return kutuEl;
        }

        function bosluk() {
            return sol.getBoundingClientRect().bottom - sag.getBoundingClientRect().bottom;
        }

        function kartYuksekligi() {
            var ornek = ray.querySelector('.new3card-reklam');
            var stil = window.getComputedStyle(ray);
            var aralik = parseInt(stil.rowGap || stil.gap, 10) || 24;
            if (!ornek) return 280 + aralik;
            return ornek.getBoundingClientRect().height + aralik;
        }

        function fazlasiniAt(yukseklik) {
            var kartlar = ray.querySelectorAll('.new3card-reklam');
            var kalan = kartlar.length;
            while (kalan > EN_AZ_KART && bosluk() < 0) {
                ray.removeChild(ray.querySelector('.new3card-reklam:last-of-type'));
                kalan--;
            }
        }

        function doldur() {
            var yukseklik = kartYuksekligi();
            if (bosluk() < 0) { fazlasiniAt(yukseklik); return; }

            while (bekleyenler.length && bosluk() >= yukseklik) {
                var h = bekleyenler.shift();
                ray.appendChild(kart(h));
                sonId = parseInt(h.id, 10) || sonId;
            }

            if (!bekleyenler.length && !yukleniyor && uzatma < UZATMA_SINIRI && bosluk() >= yukseklik) {
                uzatma++;
                yukleniyor = true;
                listeGetir(sonId, function (yeniSayisi) {
                    yukleniyor = false;
                    if (yeniSayisi) doldur();
                });
            }
        }

        function listeGetir(id, bitti) {
            fetch('/ajax/haber_swipe.aspx?HaberID=' + id + '&kategori=' + encodeURIComponent(kategoriId), { credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (d) {
                    var liste = (d && d.d) || [];
                    var yeniSayisi = 0;
                    for (var i = 0; i < liste.length; i++) {
                        var h = liste[i];
                        var yolu = h ? yol(h.url) : '';
                        if (!yolu || eklenen[yolu]) continue;
                        eklenen[yolu] = true;
                        bekleyenler.push(h);
                        yeniSayisi++;
                    }
                    bitti(yeniSayisi);
                })
                .catch(function () { bitti(0); });
        }

        function yenidenOlc() {
            clearTimeout(zamanlayici);
            zamanlayici = setTimeout(doldur, 150);
        }

        listeGetir(mevcutId, function () { doldur(); });

        window.addEventListener('resize', yenidenOlc, { passive: true });
        window.addEventListener('load', yenidenOlc);
        if (typeof ResizeObserver === 'function') new ResizeObserver(yenidenOlc).observe(sol);
    }
})();

respondToVisibilityVideo = function (element, callback) {
    var options = { rootMargin: '0px 0px -10% 0px', threshold: 0.5 };
    var observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                document.getElementById(entry.target.id).play();
            }
            else {
                document.getElementById(entry.target.id).pause();
            }
        });
    }, options);
    observer.observe(element);
}

var son_aktif_video = "";
var aktif_video = "";
document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
        if (son_aktif_video != "") {
            aktif_video = son_aktif_video;
            document.getElementById(son_aktif_video).pause();
        }
        else
            aktif_video = "";
    }
    else {
        if (aktif_video != "")
            document.getElementById(aktif_video).play();
    }
});

function removeA(arr) {
    var what, a = arguments, L = a.length, ax;
    while (L > 1 && arr.length) {
        what = a[--L];
        while ((ax = arr.indexOf(what)) !== -1) {
            arr.splice(ax, 1);
        }
    }
    return arr;
}

var visibleY = function (elem) {
    var docViewTop = $(window).scrollTop();
    var docViewBottom = docViewTop + $(window).height();
    var elemTop = $(elem).offset().top;
    var elemBottom = elemTop - $(elem).height();
    return ((elemBottom <= docViewBottom) && (elemTop >= docViewTop));
}

window.addEventListener("load", function () {
    // kaldırıldı - sedat 20.03.2025     bir ay geçmiş ise sil 
    //setTimeout(function () {
    //    var publish_time_element = document.querySelector("time[datetime]");
    //    if (publish_time_element) {
    //        var publish_date = new Date(publish_time_element.getAttribute("datetime"));
    //        var today = new Date();
    //        var differenceInDays = (today - publish_date) / (1000 * 60 * 60 * 24);

    //        if (differenceInDays <= 10) { // Haber 10 günden eski değilse import et
    //            var s = document.createElement("script"),
    //                el = document.getElementsByTagName("script")[0];
    //            if (cihaz_mobilmi == false) {
    //                s.src = "/static/js/ah_2.js?v=0.02.113";
    //            } else {
    //                s.src = "/mstatic/scripts/ah_2.js?v=0.02.118";
    //            }
    //            s.defer = true;
    //            el.parentNode.insertBefore(s, el);
    //        }
    //    }

    //}, 3000); // 5000 milisaniye = 5 saniye




    if (OrganID == 135) {
        getScript("https://news.files.bbci.co.uk/ws/js/vendor/site_catalyst/s_code_bbcws.js", "", function () {
            s_bbcws.prop25 = "www.haberler.com";
            s_bbcws.prop45 = "turkish";
        });
    }

    if (document.querySelector('.goto-comment')) document.querySelector('.goto-comment').addEventListener("click", function () {
        document.getElementById('anchor') && document.getElementById('anchor').focus();
    });

    //Comment reply formu oluşturma
    if (document.querySelector('.comment-reply')) {
        const reply = document.querySelectorAll(".comment-reply");
        for (let i = 0; i < reply.length; i++) {
            reply[i].addEventListener("click", function () {
                event.preventDefault();

                var comment_reply = document.createElement('div');
                comment_reply.setAttribute('class', 'hbForm hbInRow boxStyle boxRadius hbCommentAdd');

                var comment_name = document.createElement('input');
                comment_name.setAttribute('type', 'text');
                comment_name.setAttribute('class', 'hbInput comment_name');
                comment_name.setAttribute('name', 'comment_name');
                comment_name.setAttribute('placeholder', 'Adınız Soyadınız');
                var y_user_name = getCookie('y_user_name');
                if (y_user_name != null) comment_name.setAttribute('value', y_user_name);
                comment_reply.appendChild(comment_name);

                var comment_email = document.createElement('input');
                comment_email.setAttribute('type', 'hidden');
                comment_email.setAttribute('class', 'comment_email');
                comment_email.setAttribute('name', 'comment_email');
                comment_email.setAttribute('placeholder', 'Email Adresiniz');
                comment_email.setAttribute('value', 'm@m.m');
                comment_reply.appendChild(comment_email);

                var comment_comment = document.createElement('textarea');
                comment_comment.setAttribute('class', 'hbInput comment_comment');
                comment_comment.setAttribute('name', 'comment_comment');
                comment_comment.setAttribute('placeholder', 'Bu yoruma cevabınız');
                comment_reply.appendChild(comment_comment);

                var comment_button = document.createElement('button');
                comment_button.setAttribute('onclick', 'addNewComment(this,' + this.dataset.yorumId + ');');
                comment_button.setAttribute('type', 'button');
                comment_button.setAttribute('class', 'btn_addNewComment hbSubmit');
                comment_button.textContent = 'Cevabını Gönder';
                comment_reply.appendChild(comment_button);

                this.parentNode.appendChild(comment_reply);

                this.style.display = 'none';
            });
        }
    }
    if (document.querySelector(".comment_name")) document.querySelector(".comment_name").value = getCookie('y_user_name');

    window.addEventListener('popstate', function () {
        //if (pagecount != "") {
        //    if (parseInt($(window).scrollTop()) >= 2000)
        //        $('html,body').animate({ scrollTop: $(".prYorumButon").offset().top - 500 }, 400);
        //    else {
        //        $(window).scrollTop(0);
        //        window.location.href = "/";
        //    }
        //}
    });


    if (getCookie("smartbanner2") == "p2") {
        if (window.jQuery) {
        var fileref = document.createElement("link");
        fileref.setAttribute("rel", "stylesheet");
        fileref.setAttribute("type", "text/css");
        fileref.setAttribute("media", "screen");
        fileref.setAttribute("href", "/mstatic/smartbanner/jquery.smartbanner.css?v=1.8");
        document.getElementsByTagName("head")[0].appendChild(fileref);
        getScript("/mstatic/smartbanner/jquery.smartbanner.js?v=1.7.8", "", function () { $.smartbanner({ daysHidden: 7, daysReminder: 7, appendToSelector: '.hbMain', price: 'Ücretsiz', inGooglePlay: 'Google Play Store', inAppStore: 'App Store', inAppGallery: 'Huawei AppGallery' }); });
        }
    } else {
        var date = new Date(); date.setTime(date.getTime() + (7 * 24 * 60 * 60 * 1000)); var expires = "; expires=" + date.toGMTString();
        document.cookie = "smartbanner2=" + encodeURIComponent("p2") + expires + "; path=/";
    }

});


var sUrlid = 0;
var sUrlidRat = 0;
respondToVisibility = function (element, callback) {
    var options = { rootMargin: "0px", threshold: [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0]}; //root: document.documentElement
    var observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {

                var tuhps = entry.target.getAttribute('data-tuhps');
                var tuhpsRat = Math.floor(entry.intersectionRatio * 100);
                
                if (tuhps != sUrlid && tuhpsRat > sUrlidRat) {
                    callback(tuhps);
                    sUrlid = tuhps;
                    sUrlidRat = tuhpsRat;
                }
                if (tuhps == sUrlid) {sUrlidRat = tuhpsRat}
            }
        });
    }, options);
    observer.observe(element);
}


window.addEventListener("load", function () {
    if (no_header == "1") {
        if (!document.getElementsByTagName) return;
        var linkler = document.getElementsByTagName("a");
        var linklerAdet = linkler.length;
        for (var i = 0; i < linklerAdet; i++) {
            var tekLink = linkler[i];
            if (tekLink.getAttribute("href")) {
                if (tekLink.href.indexOf("haberler.com") > -1) {
                    if (tekLink.href.indexOf("?") > -1)
                        tekLink.href += "&no_header=1";
                    else
                        tekLink.href += "?no_header=1";
                }
            }
        }
    }

    // lazyload.js artık Main.master'da defer ile yükleniyor ve DOMContentLoaded'da
    // başlatılıyor; burada tekrar çağırmak ikinci bir IntersectionObserver kuruyordu.

});

document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest(".hb-click-acc");
    if (!el) return;
    thisParent = el.closest(".hbMainLi");
    if (thisParent) thisParent.classList.toggle("active");
})

document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest(".dropScope .dropMenu");
    if (!el) return;
    parentClick = el.closest(".dropScope");
    parentClick.querySelectorAll(".dropDownOpenBox").forEach(function (x) { x.classList.toggle("active"); });
})

document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest(".dropScope .menuOpen");
    if (!el) return;
    parentClick = el.closest(".dropScope");
    if (!el.classList.contains("disabled")) {
        parentClick.querySelectorAll(".menuOpen").forEach(function (x) { x.classList.remove("active"); });
        parentClick.querySelectorAll("option").forEach(function (x) { x.removeAttribute("selected"); });
        el.classList.add("active");
        thisText = el.textContent;
        parentClick.querySelectorAll("option").forEach(function (x) { if (x.getAttribute("value") === thisText) x.setAttribute("selected", "selected"); });
        parentClick.querySelectorAll(".dropMenu span").forEach(function (x) { x.innerHTML = thisText; });
        parentClick.querySelectorAll(".dropDownOpenBox").forEach(function (x) { x.classList.remove("active"); });
    }
})

document.addEventListener("keyup", function (e) {
    var el = e.target.closest && e.target.closest(".dropScope .dropDownSearchBoxInput");
    if (!el) return;
    thisParent = el.closest(".dropScope");
    value = el.value.toLowerCase();
    thisParent.querySelectorAll(".menuOpen").forEach(function (x) {
        x.style.display = x.textContent.toLowerCase().indexOf(value) > -1 ? "" : "none";
    });
});

document.addEventListener("mouseleave", function (e) {
    if (e.target.matches && e.target.matches(".dropScope"))
        e.target.querySelectorAll(".dropDownOpenBox").forEach(function (x) { x.classList.remove("active"); });
}, true);




function isVisible($el) {
    var winTop = $(window).scrollTop();
    var winBottom = winTop + $(window).height();
    var elTop = $el.offset().top;
    var elBottom = elTop + $el.height();

    // console.log(winTop, winBottom, elTop, elBottom);
    return elTop < winBottom;


    /*
    return ((elBottom <= winBottom) && (elTop >= winTop));
    */

}


(function (f) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", f); else f(); })(function () {
    document.addEventListener("click", function (e) {
        var el = e.target.closest && e.target.closest(".hbhdNavIcon");
        if (!el) return;
        if (el.classList.contains("active")) {
            el.classList.remove("active");
            document.querySelectorAll(".hbNavMenuScope").forEach(function (x) { x.classList.remove("active"); });
            //$("body").css({ "touch-action": "auto" });
        } else {
            el.classList.add("active");
            document.querySelectorAll(".hbNavMenuScope").forEach(function (x) { x.classList.add("active"); });
            //$("body").css({ "touch-action": "none" });
        }
    })
    document.addEventListener("click", function (e) {
        if (!(e.target.closest && e.target.closest(".hbnmBg"))) return;
        document.querySelectorAll(".hbhdNavIcon, .hbNavMenuScope").forEach(function (x) { x.classList.remove("active"); });
    })

    if (!cihaz_mobilmi) {
        document.querySelector("#detay_fbembed") && document.querySelector("#detay_fbembed").setAttribute("height", "600");

        document.querySelectorAll(".generalHeader:not(.gamegarhd)").forEach(function (x) { x.classList.add("active"); });
    }

});

window.addEventListener("scroll", function () {

    var scrollpx = (location.pathname == '/' || location.pathname.substring(location.pathname.length - 8) == '-haberi/' ? 0 : 18);

    scrollTop = window.pageYOffset;

    document.querySelectorAll(".generalHeader:not(.gamegarhd)").forEach(function (x) { x.classList.toggle("active", scrollTop >= scrollpx); });

    document.querySelectorAll(".otherHeader").forEach(function (x) { x.classList.toggle("active", scrollTop >= 95); });
    document.querySelectorAll(".hbMain:not(.gamegarmain)").forEach(function (x) { x.classList.toggle("stickypadding", scrollTop >= 95); });

    document.querySelectorAll(".generalHeader.gamegarhd").forEach(function (x) { x.classList.toggle("active", scrollTop >= 148); });
    document.querySelectorAll(".gamegarmain").forEach(function (x) { x.classList.toggle("stickypadding", scrollTop >= 148); });

});

const loadAdJsText = function (ur, ps, ce = {}) {
    var xexport = {
        elm: '',
        addatt: function (elm, ky) {
            if (0 !== Object.keys(ky).length) for (const [k, v] of Object.entries(ky)) elm.setAttribute(k, v);
            return elm;
        },
        capp: function (c) {
            var dv = document.createElement('div');
            dv.innerHTML = c;
            dv = dv.firstChild;
            const attrs = Object.values(dv.attributes).reduce((acc, b) => {
                return { ...acc, [b.name]: b.value };
            }, {});
            var nv = document.createElement(dv.nodeName);
            nv = xexport.addatt(nv, attrs);
            nv.innerHTML = dv.innerHTML;
            xexport.elm.insertAdjacentElement('afterbegin', nv);
        }
    }

    var req = new XMLHttpRequest(); req.open('GET', ur, true);
    req.onload = () => {
        var cwh = document.createElement('div');
        cwh = xexport.addatt(cwh, ce);
        xexport.elm = cwh;
        var reqText = req.responseText;
        reqText = reqText.replace(/document.write/g, 'ldadMastHead.capp');
        var adScript = document.createElement('script');
        adScript.type = 'text/javascript';
        adScript.text = reqText;
        cwh.insertAdjacentElement('afterbegin', adScript);
        document.getElementById(ps).insertAdjacentElement('afterbegin', cwh);
    };
    req.send();
    return xexport;
};