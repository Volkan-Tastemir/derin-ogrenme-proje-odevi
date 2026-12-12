(function () {
    'use strict';

    var govde = document.body;
    if (!govde) return;

    var S = govde.getAttribute('data-sayfa');
    if (!S) return;
    if (!window.IntersectionObserver || !navigator.sendBeacon || !document.documentElement.closest) return;

    var U = 'https://b.haberler.com/b';
    var ESIK = 0.5;
    var SURE = 1000;
    var ARALIK = 60000;
    var URL_SINIR = 1500;

    var C = govde.getAttribute('data-hid') || '';
    var haberKuyruk = Object.create(null);
    var reklamKuyruk = Object.create(null);
    var bosMu = true;
    var oturum = 0;

    function kimlik(a) {
        var adv = a.getAttribute('data-adv-id');
        if (adv) return { id: adv, reklam: true };
        var hid = a.getAttribute('data-hid') || a.getAttribute('data-imp-haberid');
        return hid ? { id: hid, reklam: false } : null;
    }

    function sinirla(p) {
        p = parseInt(p, 10);
        if (!(p >= 0)) p = 0;
        return p > 255 ? 255 : p;
    }

    function konum(a) {
        var kap = a.closest('[data-yer]');
        if (!kap) return null;
        return {
            yer: kap.getAttribute('data-yer'),
            pos: sinirla(a.getAttribute('data-pos') || a.getAttribute('data-headlinenumber'))
        };
    }

    var io = new IntersectionObserver(function (girisler) {
        if (document.visibilityState !== 'visible') {
            for (var j = 0; j < girisler.length; j++) zamanIptal(girisler[j].target);
            return;
        }
        for (var i = 0; i < girisler.length; i++) {
            var e = girisler[i], el = e.target;
            if (e.intersectionRatio >= ESIK) {
                if (!el._kzam && el._kotu !== oturum) el._kzam = setTimeout(sayacFn(el), SURE);
            } else {
                zamanIptal(el);
            }
        }
    }, { threshold: [0, ESIK] });

    function zamanIptal(el) {
        if (el._kzam) { clearTimeout(el._kzam); el._kzam = null; }
    }

    function sayacFn(el) {
        return function () {
            el._kzam = null;
            el._kotu = oturum;
            io.unobserve(el);

            var k = kimlik(el), y = konum(el);
            if (!k || !y) return;

            var kuyruk = k.reklam ? reklamKuyruk : haberKuyruk;
            (kuyruk[y.yer] || (kuyruk[y.yer] = [])).push(k.id + '@' + y.pos);
            bosMu = false;
        };
    }

    function paketle(kuyruk) {
        var p = [];
        for (var yer in kuyruk) p.push(yer + ':' + kuyruk[yer].join('.'));
        return p.join('|');
    }

    function gonder() {
        if (bosMu) return;

        var g = paketle(haberKuyruk);
        var r = paketle(reklamKuyruk);
        haberKuyruk = Object.create(null);
        reklamKuyruk = Object.create(null);
        bosMu = true;

        var temel = U + '/k?v=1&s=' + S + '&c=' + C;
        var adres = temel + (g ? '&g=' + encodeURIComponent(g) : '') + (r ? '&r=' + encodeURIComponent(r) : '');

        if (adres.length <= URL_SINIR) { navigator.sendBeacon(adres); return; }

        if (g) parcaliGonder(temel, 'g', g);
        if (r) parcaliGonder(temel, 'r', r);
    }

    function parcaliGonder(temel, ad, veri) {
        var birikim = [];
        var adet = 0;

        function metin() {
            var p = [];
            for (var i = 0; i < birikim.length; i++) p.push(birikim[i][0] + ':' + birikim[i][1].join('.'));
            return p.join('|');
        }

        function tasiyorMu() {
            return (temel + '&' + ad + '=' + encodeURIComponent(metin())).length > URL_SINIR;
        }

        function yaz() {
            if (adet) navigator.sendBeacon(temel + '&' + ad + '=' + encodeURIComponent(metin()));
            birikim = [];
            adet = 0;
        }

        function kartEkle(yer, kart) {
            var son = birikim[birikim.length - 1];
            if (son && son[0] === yer) son[1].push(kart);
            else birikim.push([yer, [kart]]);
            adet++;
        }

        function kartCikar() {
            var son = birikim[birikim.length - 1];
            son[1].pop();
            if (!son[1].length) birikim.pop();
            adet--;
        }

        var bloklar = veri.split('|');
        for (var b = 0; b < bloklar.length; b++) {
            var ay = bloklar[b].indexOf(':');
            if (ay <= 0) continue;

            var yer = bloklar[b].slice(0, ay);
            var kartlar = bloklar[b].slice(ay + 1).split('.');

            for (var k = 0; k < kartlar.length; k++) {
                kartEkle(yer, kartlar[k]);
                if (!tasiyorMu()) continue;

                if (adet > 1) {
                    kartCikar();
                    yaz();
                    kartEkle(yer, kartlar[k]);
                } else {
                    yaz();
                }
            }
        }
        yaz();
    }

    function tara() {
        var kartlar = document.querySelectorAll('a[data-hid],a[data-imp-haberid],a[data-adv-id]');
        for (var i = 0; i < kartlar.length; i++) {
            var el = kartlar[i];
            if (el._kizle === oturum) continue;
            if (el.closest('.cloned')) continue;
            if (!el.closest('[data-yer]')) continue;
            el._kizle = oturum;
            io.observe(el);
        }
    }

    function tiklama(ev) {
        var t = ev.target;
        if (!t || !t.closest) return;

        var a = t.closest('a[data-hid],a[data-imp-haberid],a[data-adv-id]');
        if (!a || a.closest('.cloned')) return;

        var k = kimlik(a), y = konum(a);
        if (!k || !y) return;

        navigator.sendBeacon(U + '/t?v=1&s=' + S + '&c=' + C +
            '&y=' + y.yer + '&p=' + y.pos +
            (k.reklam ? '&a=' : '&h=') + k.id);
    }

    window.kartOlcum = {
        gosterim: function (yer, id, pos) {
            if (!(id > 0) || !yer) return;
            (haberKuyruk[yer] || (haberKuyruk[yer] = [])).push(id + '@' + sinirla(pos));
            bosMu = false;
        },
        tiklama: function (yer, id, pos) {
            if (!(id > 0) || !yer) return;
            navigator.sendBeacon(U + '/t?v=1&s=' + S + '&c=' + C +
                '&y=' + yer + '&p=' + sinirla(pos) + '&h=' + id);
        }
    };

    tara();

    if (window.MutationObserver) {
        var bekle = null;
        new MutationObserver(function () {
            if (bekle) return;
            bekle = setTimeout(function () { bekle = null; tara(); }, 300);
        }).observe(govde, { childList: true, subtree: true });
    }

    document.addEventListener('click', tiklama, true);
    document.addEventListener('auxclick', function (ev) { if (ev.button === 1) tiklama(ev); }, true);

    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') gonder();
    });
    window.addEventListener('pagehide', gonder);

    window.addEventListener('pageshow', function (ev) {
        if (!ev.persisted) return;
        oturum++;
        haberKuyruk = Object.create(null);
        reklamKuyruk = Object.create(null);
        bosMu = true;
        tara();
    });

    setInterval(gonder, ARALIK);
})();
