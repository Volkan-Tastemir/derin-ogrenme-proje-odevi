
(function () {
    "use strict";

    if (window.__hbAdsLoaded) { return; }
    window.__hbAdsLoaded = true;

    window.googletag = window.googletag || { cmd: [] };
    if (!document.querySelector('script[src*="securepubads.g.doubleclick.net/tag/js/gpt.js"]')) {
        var gptScript = document.createElement("script");
        gptScript.async = true;
        gptScript.src = "https://securepubads.g.doubleclick.net/tag/js/gpt.js";
        document.head.appendChild(gptScript);
    }

    function onReady(fn) {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", fn, { once: true });
        } else {
            fn();
        }
    }

    /* ============================== BANNER ============================== */

    // Slot envanteri GAM/YM paneli tag ciktisiyla birebir ayni tutulur
    // (Haberler_Desktop_Adunits / Haberler_Mobile_Adunits, 2026-08-31);
    // fark olusursa otorite panel ciktisidir.
    var BANNER_SETS = {
        home_desktop: [
            { unit: "/1007216/Haberler//Desktop/AnaSayfa_970x250_1", sizes: [[728, 90], [970, 250], [468, 60], [970, 90]], div: "ana_masthead_1056x250", mh: true },
            { unit: "/1007216/Haberler//Desktop/AnaSayfa_970x250_2", sizes: [[728, 90], [468, 60], [970, 90], [970, 250]], div: "ana_masthead_1056x250_2" },
            { unit: "/1007216/Haberler//Desktop/AnaSayfa_300x600", sizes: [[300, 600], [120, 600], [160, 600]], div: "ana_desktop_300x600" },
            { unit: "/1007216/Haberler//Desktop/AnaSayfa_160x600_Sol", sizes: [[160, 600], [120, 600]], div: "ana_160x600_sol" },
            { unit: "/1007216/Haberler//Desktop/AnaSayfa_160x600_Sag", sizes: [[160, 600], [120, 600]], div: "ana_160x600_sag" }
        ],
        home_mobile: [
            { unit: "/1007216/Haberler//Mobile/AnaSayfa_Masthead", sizes: [[320, 50], [320, 100], [300, 100]], div: "ana_masthead_320x100_reklam_divi", mh: true },
            { unit: "/1007216/Haberler//Mobile/AnaSayfa_336x280_1", sizes: [[300, 250], [200, 200], [250, 250], [336, 280]], div: "ana_mobile_336x280_1" }
        ],
        // nwsKeywords icinde "Dünya Kupası" gectiginde masthead/kuleler ayri
        // config ile (prebid_takim_dunyakupasi_configv5.js) WC slotlarina doner.
        detail_desktop: [
            { unit: "/1007216/Haberler//Desktop/DetaySayfa_970x250", sizes: [[970, 250], [970, 90], [468, 60], [728, 90]], div: "detay_masthead_1056x250", kat: true, mh: true },
            { unit: "/1007216/Haberler//Desktop/DetaySayfa_300x600", sizes: [[160, 600], [300, 600], [120, 600]], div: "detay_desktop_300x600", kat: true },
            { unit: "/1007216/Haberler//Desktop/DetaySayfa_336x280", sizes: [[200, 200], [300, 250], [336, 280], [250, 250]], div: "native_desktop_300x250", kat: true },
            { unit: "/1007216/Haberler//Desktop/DetaySayfa_160x600_Sol", sizes: [[160, 600], [120, 600]], div: "detay_160x600_sol", kat: true },
            { unit: "/1007216/Haberler//Desktop/DetaySayfa_160x600_Sag", sizes: [[160, 600], [120, 600]], div: "detay_160x600_sag", kat: true }
        ],
        detail_mobile: [
            { unit: "/1007216/Haberler//Mobile/DetaySayfa_Masthead", sizes: [[320, 50], [300, 100], [320, 100]], div: "detay_masthead_320x100", kat: true, mh: true },
            { unit: "/1007216/Haberler//Mobile/DetaySayfa_336x280_1", sizes: [[300, 250], [250, 250], [336, 280], [200, 200]], div: "detay_mobile_336x280_1", kat: true },
            { unit: "/1007216/Haberler//Mobile/DetaySayfa_336x280_2", sizes: [[200, 200], [250, 250], [300, 250], [336, 280]], div: "inpage_reklam", kat: true }
        ]
    };

    // Kirilim, markup'in div yazan gate'i ile ayni olmak zorunda: scrw >= 970
    // (Default.aspx ana_masthead ve HaberDetayNew.aspx masthead/336 gate'leri).
    // Eski 1024/768 secimleri 769-1024 araliginda markup'ta olmayan div'lerin
    // setini secip masthead'i dusuruyordu (GAM audit Issue F).
    function bannerSet() {
        var page = window.hbAds && window.hbAds.page;
        if (page !== "home" && page !== "detail") { return null; }
        var w = (typeof window.scrw === "number" && window.scrw > 0) ? window.scrw : window.innerWidth;
        if (page === "home") {
            return (w >= 970) ? BANNER_SETS.home_desktop : BANNER_SETS.home_mobile;
        }
        return (w >= 970) ? BANNER_SETS.detail_desktop : BANNER_SETS.detail_mobile;
    }

    // GAM audit Fix 3: display atlanirsa artik sessiz degil, GA'da izlenebilir.
    function canary(divId) {
        try {
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push({ event: "ad_div_missing", slotId: divId });
        } catch (e) { }
    }

    // GAM audit Issue G: catch'ler sayfayi korur ama hatayi yutmasin.
    function adError(where, e) {
        try {
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push({ event: "ad_error", where: where, msg: String(e).slice(0, 120) });
        } catch (e2) { }
    }

    var PREBID = {
        LIB: "/mstatic/assets/js/prebid11.39.0.js",
        AUCTION_MS: 1200,
        FAILSAFE_MS: 3000,
        PRICE_BUCKETS: {
            buckets: [
                { precision: 2, max: 5, increment: 0.1 },
                { max: 900, increment: 1 }
            ]
        },
        DEFAULT_RATES: { USD: { TRY: 49.02, EUR: 0.8807 } },
        BLOCKED_ADOMAINS: [],
        RTBHOUSE_SCHAIN: { ver: "1.0", complete: 1, nodes: [{ asi: "haberler.com", sid: "WZMbBXL975z6O0wlO9YL", hp: 1 }] }
    };

    function prebidBids(mobile) {
        return [
            { bidder: "yandex", params: { pageId: 9865210, impId: mobile ? 2 : 1 } },
            { bidder: "pixad", params: { networkId: 4327716010, host: "melon.rtb.pixad.com.tr" } },
            { bidder: "rtbhouse", params: { region: "prebid-eu", publisherId: "WZMbBXL975z6O0wlO9YL" } },
            { bidder: "turktelekom", params: { host: "rtb.programattik.com", zoneId: 1003 } }
        ];
    }

    var prebidState = { requested: false, failed: false, onFail: null, blocked: {} };

    function dataLayerPush(obj) {
        try {
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push(obj);
        } catch (e) { }
    }

    function isMobileSet(set) {
        return set === BANNER_SETS.home_mobile || set === BANNER_SETS.detail_mobile;
    }

    function loadPrebid() {
        if (prebidState.requested) { return; }
        prebidState.requested = true;
        window.pbjs = window.pbjs || {};
        window.pbjs.que = window.pbjs.que || [];
        var s = document.createElement("script");
        s.async = true;
        s.src = PREBID.LIB;
        s.onerror = function () {
            prebidState.failed = true;
            adError("prebid:load", "script error");
            if (prebidState.onFail) { prebidState.onFail(); }
        };
        document.head.appendChild(s);
    }

    function blockedDomain(domain) {
        var d = String(domain || "").toLowerCase().replace(/^www\./, "");
        return PREBID.BLOCKED_ADOMAINS.some(function (b) {
            return d === b || d.slice(-(b.length + 1)) === "." + b;
        });
    }

    function allowBid(bid) {
        if (!PREBID.BLOCKED_ADOMAINS.length) { return true; }
        var domains = (bid && bid.meta && bid.meta.advertiserDomains) || [];
        var hit = domains.filter(blockedDomain);
        if (!hit.length) { return true; }
        if (!prebidState.blocked[bid.adId]) {
            prebidState.blocked[bid.adId] = true;
            dataLayerPush({ event: "ad_bid_blocked", slotId: bid.adUnitCode, bidder: bid.bidderCode, adomain: hit[0] });
        }
        return false;
    }

    function winnerDomain(code, adId) {
        if (!adId) { return ""; }
        try {
            var bids = window.pbjs.getBidResponsesForAdUnitCode(code).bids || [];
            var win = bids.filter(function (b) { return b.adId === adId; })[0];
            var d = win && win.meta && win.meta.advertiserDomains;
            return (d && d[0]) || "";
        } catch (e) { return ""; }
    }

    function reportAuction(auction, codes, reason, ms, libLoaded) {
        var targeting = {};
        if (libLoaded) {
            try { targeting = window.pbjs.getAdserverTargeting(codes) || {}; } catch (e) { adError("prebid:report", e); }
        }
        auction.forEach(function (s) {
            var t = targeting[s.unit] || {};
            dataLayerPush({
                event: "prebid_auction",
                slotId: s.div,
                reason: reason,
                ms: ms,
                bidder: t.hb_bidder || "",
                pb: t.hb_pb || "",
                adomain: libLoaded ? winnerDomain(s.unit, t.hb_adid) : ""
            });
        });
    }

    function runAuction(auction, slots, mobile) {
        var t0 = Date.now();
        var codes = auction.map(function (s) { return s.unit; });
        var sent = false;

        function sendToGam(reason) {
            if (sent) { return; }
            sent = true;
            window.googletag.cmd.push(function () {
                var pb = window.pbjs;
                var libLoaded = !!(pb && pb.libLoaded);
                if (libLoaded) {
                    try { pb.setTargetingForGPTAsync(codes); } catch (e) { adError("prebid:targeting", e); }
                }
                reportAuction(auction, codes, reason, Date.now() - t0, libLoaded);
                window.googletag.pubads().refresh(slots);
            });
        }

        if (prebidState.failed) { sendToGam("prebid-load-error"); return; }
        prebidState.onFail = function () { sendToGam("prebid-load-error"); };
        setTimeout(function () { sendToGam("failsafe"); }, PREBID.FAILSAFE_MS);

        window.pbjs = window.pbjs || {};
        window.pbjs.que = window.pbjs.que || [];
        window.pbjs.que.push(function () {
            try {
                window.pbjs.setConfig({
                    priceGranularity: PREBID.PRICE_BUCKETS,
                    bidderTimeout: PREBID.AUCTION_MS,
                    currency: { adServerCurrency: "TRY", defaultRates: PREBID.DEFAULT_RATES },
                    bidTargetingExclusion: allowBid,
                    userSync: {
                        syncEnabled: true,
                        filterSettings: {
                            iframe: { bidders: "*", filter: "include" },
                            image: { bidders: "*", filter: "include" }
                        },
                        userIds: [{ name: "sharedId", storage: { type: "cookie", name: "_sharedID", expires: 365 } }]
                    }
                });
                window.pbjs.setBidderConfig({
                    bidders: ["rtbhouse"],
                    config: { schain: { validation: "strict", config: PREBID.RTBHOUSE_SCHAIN } }
                });
                window.pbjs.requestBids({
                    adUnits: auction.map(function (s) {
                        return { code: s.unit, mediaTypes: { banner: { sizes: s.sizes } }, bids: prebidBids(mobile) };
                    }),
                    timeout: PREBID.AUCTION_MS,
                    bidsBackHandler: function (bids, timedOut) { sendToGam(timedOut ? "timeout" : "bids"); }
                });
            } catch (e) {
                adError("prebid:auction", e);
                sendToGam("prebid-error");
            }
        });
    }

    function initBanners() {
        var set = bannerSet();
        if (!set) { return; }

        var mobile = isMobileSet(set);
        var auction = set.filter(function (s) { return document.getElementById(s.div); });
        if (auction.length) { loadPrebid(); }

        window.googletag = window.googletag || { cmd: [] };
        window.googletag.cmd.push(function () {
            var g = window.googletag;
            var kat = (typeof window.Haber_Kat !== "undefined" && window.Haber_Kat !== null) ? window.Haber_Kat : "";
            var defined = [];
            var slots = [];

            if (auction.length) {
                if (typeof g.setConfig === "function") { g.setConfig({ disableInitialLoad: true }); }
                else { g.pubads().disableInitialLoad(); }
            }

            set.forEach(function (s) {
                if (!document.getElementById(s.div)) {
                    if (!(s.mh && window.hbTablet)) { canary(s.div); }
                    return;
                }
                try {
                    var slot = g.defineSlot(s.unit, s.sizes, s.div);
                    if (!slot) { return; }
                    if (s.kat) { slot.setConfig({ targeting: { Haber_Kat: [kat] } }); }
                    slot.addService(g.pubads());
                    defined.push(s.div);
                    slots.push(slot);
                } catch (e) { adError("define:" + s.div, e); }
            });

            g.pubads().enableSingleRequest();
            g.enableServices();

            defined.forEach(function (id) {
                try { g.display(id); } catch (e) { adError("display:" + id, e); }
            });

            if (auction.length) {
                try { runAuction(auction, slots, mobile); } catch (e) {
                    adError("prebid:run", e);
                    g.pubads().refresh(slots);
                }
            }
        });
    }

    if (window.__pro !== true && bannerSet()) { loadPrebid(); }

    /* =========================== INTERSTITIAL ===========================
     * interstitial_v5.js'ten tasindi (Admatic <-> GAM rotasyonu).
     *
     * Behaviour
     *   - If GAM cannot be served (GPT never becomes ready), we fall back to
     *     Admatic rather than showing nothing.
     *
     * QA / diagnostics
     *   - ?adtest=gam | ?adtest=admatic  force a provider
     *   - ?addebug=1                     turn the stage log on without a deploy
     *   - Both flags stick to the session, because a web interstitial only
     *     renders on the NEXT navigation - by then the query string is gone and
     *     the console has been cleared. Clear with ?adtest=off / ?addebug=0.
     *   - The stage log is mirrored into sessionStorage, so after the navigation
     *     that actually shows (or fails to show) the ad you can call
     *     interstitialLog() in the console and read the whole sequence,
     *     including the entries from the previous page.
     *   - Logging is always on for localhost.
     *
     * Page context
     *   - gpt.js is loaded once by this file's own loader at the top of the
     *     IIFE; pages carry no gpt.js tag of their own.
     *   - enableSingleRequest()/enableServices() are called by the banner
     *     module above, NOT here. Both run after DOMContentLoaded, so
     *     pubadsReady flips shortly after gpt.js arrives. We wait for it
     *     instead of enabling the service ourselves: calling enableServices()
     *     first would make the banner module's later enableSingleRequest() a
     *     no-op and drop SRA for every banner slot.
     *   - The Admatic <ins class="adm-ads-area"> tags are always in the markup;
     *     they simply stay inert when showad.min.js is not loaded.
     * ==================================================================== */
    function initInterstitial() {

        /* ------------------------------- CONFIG ------------------------------- */

        var CONFIG = {
            PLAN_URL: "/ajax/interstitial-plan.ashx",
            PLAN_TIMEOUT_MS: 3000,
            FALLBACK_SHARE: {
                desktop: 0,
                mobile: 0
            },

            URL_MATCH: "-haberi",

            ADMATIC_SRC: "https://static.cdn.admatic.com.tr/showad/showad.min.js",

            // Web Interstitial ad units. These are served through
            // googletag.enums.OutOfPageFormat.INTERSTITIAL, so they have no div
            // container of their own - GPT owns the overlay.
            GAM: {
                desktop: { unit: "/29678983/Haberler_Desktop_Interstitial_GPD_2025" },
                mobile: { unit: "/29678983/Haberler_Mobile_Interstitial_GPD_2025" }
            },

            // Below this width => mobile. 768 matches the membrana tag in
            // Main.master, which uses `scrw >= 768` for desktop.
            MOBILE_BREAKPOINT: 768,

            // Also treat Main.master's UA check (cihaz_mobilmi) as a mobile signal.
            // Set false to key off width alone, exactly like the membrana tag.
            USE_UA_SIGNAL: true,

            // How long to wait for GPT/enableServices before giving up on GAM and
            // falling back to Admatic (ms). The banner module runs at
            // DOMContentLoaded but gpt.js is async and can arrive late on slow
            // networks, so this stays generous: a short window silently sent
            // almost every GAM pageview to Admatic.
            PUBADS_WAIT_MS: 8000,

            // How often to report "still waiting for pubads" while polling (ms).
            WAIT_REPORT_EVERY_MS: 1000,

            // When to audit the Admatic <ins> tags for a rendered creative (ms
            // after showad.min.js is appended).
            ADMATIC_CHECK_MS: 4000,

            DEBUG: false
        };

        var STORE_KEY = "__interstitial_stages";
        var FLAG_DEBUG = "__interstitial_debug";
        var FLAG_ADTEST = "__interstitial_adtest";

        /* ------------------------------- HELPERS ------------------------------ */

        var t0 = Date.now();

        function queryParam(name) {
            var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
            return m ? decodeURIComponent(m[1]) : null;
        }

        function session(key, value) {
            try {
                if (value === undefined) { return window.sessionStorage.getItem(key); }
                if (value === null) { window.sessionStorage.removeItem(key); return null; }
                window.sessionStorage.setItem(key, value);
                return value;
            } catch (e) { return null; }        // private mode / storage disabled
        }

        // A web interstitial renders on the next navigation, so a query-string-only
        // flag would be lost exactly when it matters. Sticky for the session.
        function stickyFlag(storageKey, queryName, offValues) {
            var q = queryParam(queryName);
            if (q === null) { return session(storageKey); }
            if (offValues.indexOf(q) !== -1) { session(storageKey, null); return null; }
            return session(storageKey, q);
        }

        var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) ||
            /\.local$/.test(window.location.hostname);

        var debugFlag = stickyFlag(FLAG_DEBUG, "addebug", ["0", "off", "false"]);
        var debugOn = CONFIG.DEBUG || isLocal || debugFlag === "1";

        // Every stage goes through here: console for the current page, plus
        // sessionStorage so the sequence survives the navigation that renders the
        // interstitial. Read it back with interstitialLog().
        function stage(name, detail) {
            var entry = {
                t: Date.now() - t0,
                page: window.location.pathname,
                stage: name,
                detail: detail === undefined ? null : detail
            };

            if (debugOn) {
                try {
                    var raw = session(STORE_KEY);
                    var all = raw ? JSON.parse(raw) : [];
                    all.push(entry);
                    if (all.length > 300) { all = all.slice(-300); }
                    session(STORE_KEY, JSON.stringify(all));
                } catch (e) { }

                if (window.console && console.log) {
                    var prefix = "[interstitial +" + entry.t + "ms] " + name;
                    if (detail === undefined) { console.log(prefix); }
                    else { console.log(prefix, detail); }
                }
            }
        }

        // Console helper: the full sequence, including the previous page's stages.
        window.interstitialLog = function () {
            var raw = session(STORE_KEY);
            var all = raw ? JSON.parse(raw) : [];
            if (window.console && console.table) { console.table(all); }
            return all;
        };
        window.interstitialLogClear = function () { session(STORE_KEY, null); return true; };

        function onBodyReady(fn) {
            if (document.body) { fn(); return; }
            document.addEventListener("DOMContentLoaded", fn, { once: true });
        }

        // Main.master defines these in <head>, long before this async file runs:
        //   scrw          -> viewport width (what the membrana tag keys off)
        //   cihaz_mobilmi -> UA-based mobile flag
        // Reusing them keeps the interstitial consistent with the rest of the
        // page's ad logic instead of inventing a second device rule.
        function detectDevice() {
            var width = (typeof scrw === "number" && scrw > 0) ? scrw : window.innerWidth;
            var uaMobile = CONFIG.USE_UA_SIGNAL && (typeof cihaz_mobilmi !== "undefined") && cihaz_mobilmi === true;
            var device = (uaMobile || width < CONFIG.MOBILE_BREAKPOINT) ? "mobile" : "desktop";
            stage("device-detected", { device: device, scrw: width, cihaz_mobilmi: uaMobile });
            return device;
        }

        // googletag.pubadsReady flips to true only once enableServices() has run
        // and PubAdsService is operational. This module is unordered relative to
        // gpt.js arrival, so display() before that point would silently fail to
        // fetch.
        function whenPubadsReady(cb) {
            var started = Date.now();
            var lastReport = 0;

            stage("gpt-wait-start", {
                gptPresent: !!window.googletag,
                apiReady: !!(window.googletag && window.googletag.apiReady),
                pubadsReady: !!(window.googletag && window.googletag.pubadsReady),
                timeoutMs: CONFIG.PUBADS_WAIT_MS
            });

            (function poll() {
                var waited = Date.now() - started;

                if (window.googletag && window.googletag.pubadsReady) {
                    stage("gpt-ready", { waitedMs: waited });
                    cb(true);
                    return;
                }

                if (waited > CONFIG.PUBADS_WAIT_MS) {
                    // Which link of the chain is missing tells you where to look:
                    // no googletag at all  -> gpt.js blocked (adblock) or 404
                    // apiReady, !pubadsReady -> banner module never ran
                    //                           enableServices() in time
                    stage("gpt-timeout", {
                        waitedMs: waited,
                        gptPresent: !!window.googletag,
                        apiReady: !!(window.googletag && window.googletag.apiReady),
                        pubadsReady: false,
                        hint: !window.googletag || !window.googletag.apiReady
                            ? "gpt.js yuklenmedi (adblock / network)"
                            : "banner modulu enableServices() cagirmadi"
                    });
                    cb(false);
                    return;
                }

                if (waited - lastReport >= CONFIG.WAIT_REPORT_EVERY_MS) {
                    lastReport = waited;
                    stage("gpt-waiting", {
                        waitedMs: waited,
                        apiReady: !!(window.googletag && window.googletag.apiReady)
                    });
                }

                setTimeout(poll, 50);
            })();
        }

        function loadPlan(cb) {
            var done = false;

            function finish(plan, detail) {
                if (done) { return; }
                done = true;
                stage(plan ? "plan-loaded" : "plan-error", detail);
                cb(plan);
            }

            stage("plan-fetch-start", { url: CONFIG.PLAN_URL, timeoutMs: CONFIG.PLAN_TIMEOUT_MS });

            try {
                var xhr = new XMLHttpRequest();
                xhr.open("GET", CONFIG.PLAN_URL, true);
                xhr.timeout = CONFIG.PLAN_TIMEOUT_MS;
                xhr.onload = function () {
                    if (xhr.status !== 200) { finish(null, { status: xhr.status }); return; }
                    var data;
                    try { data = JSON.parse(xhr.responseText); } catch (e) { finish(null, { parseError: String(e) }); return; }
                    if (!data || !Array.isArray(data.plan)) { finish(null, { invalid: xhr.responseText }); return; }
                    finish(data.plan, { rows: data.plan });
                };
                xhr.onerror = function () { finish(null, "network error"); };
                xhr.ontimeout = function () { finish(null, "timeout"); };
                xhr.send();
            } catch (e) {
                finish(null, String(e));
            }
        }

        function activeRow(plan, now) {
            var current = null;
            var currentTs = -Infinity;
            for (var i = 0; i < plan.length; i++) {
                var ts = plan[i] ? Date.parse(plan[i].s) : NaN;
                if (!isNaN(ts) && ts <= now && ts >= currentTs) {
                    current = plan[i];
                    currentTs = ts;
                }
            }
            return current;
        }

        /* ------------------------------ PROVIDERS ----------------------------- */

        function runAdmatic(reason) {
            stage("admatic-selected", { reason: reason });

            // showad.min.js looks for the <ins class="adm-ads-area"> tags, which
            // live in the body. Appending after the body exists keeps the old
            // (working) ordering instead of racing the markup.
            onBodyReady(function () {
                var tags = document.querySelectorAll("ins.adm-ads-area");
                stage("admatic-ins-tags", {
                    count: tags.length,
                    slots: [].map.call(tags, function (el) { return el.getAttribute("data-ad-slot"); })
                });

                if (!tags.length) {
                    // Server-side gate did not render the markup (kripto sponsorluk
                    // donemi, wrong status code, different master).
                    stage("admatic-no-markup", "ins.adm-ads-area yok - sunucu tarafi gate kapali");
                }

                var s = document.createElement("script");
                s.src = CONFIG.ADMATIC_SRC;
                s.async = true;
                s.onload = function () {
                    stage("admatic-script-loaded");
                    setTimeout(auditAdmatic, CONFIG.ADMATIC_CHECK_MS);
                };
                s.onerror = function () {
                    stage("admatic-script-error", "showad.min.js yuklenemedi (adblock / network)");
                };
                document.body.appendChild(s);
                stage("admatic-script-appended", CONFIG.ADMATIC_SRC);
            });
        }

        // "Script yuklendi ama reklam gelmedi" ile "script hic yuklenmedi" ayrimi.
        function auditAdmatic() {
            var tags = document.querySelectorAll("ins.adm-ads-area");
            var filled = 0;
            var report = [].map.call(tags, function (el) {
                var hasCreative = !!el.querySelector("iframe, img, div") || el.children.length > 0;
                if (hasCreative) { filled++; }
                return {
                    slot: el.getAttribute("data-ad-slot"),
                    children: el.children.length,
                    hasCreative: hasCreative
                };
            });

            stage(filled ? "admatic-filled" : "admatic-empty", {
                checkedAfterMs: CONFIG.ADMATIC_CHECK_MS,
                filled: filled,
                of: tags.length,
                tags: report
            });
        }

        function runGam(device) {
            stage("gam-selected", { device: device });

            // Safety net only - gpt.js is loaded elsewhere, but it may not have
            // created the stub yet.
            window.googletag = window.googletag || { cmd: [] };

            whenPubadsReady(function (ready) {
                if (!ready) {
                    // GPT never became operational (blocked, slow, or the banner module
                    // did not run on this page). We deliberately do NOT call
                    // enableServices() ourselves - if the banner module later calls
                    // enableSingleRequest(), SRA would be dropped for every banner slot.
                    // Falling back to Admatic keeps the impression instead of losing it.
                    runAdmatic("gpt-timeout-fallback");
                    return;
                }

                // Same device the split was rolled for - never re-detect here, or
                // a resize during the GPT wait could serve the other platform's
                // unit outside its share.
                var target = CONFIG.GAM[device];

                window.googletag.cmd.push(function () {
                    var pubads = window.googletag.pubads();

                    stage("gam-defining-slot", {
                        unit: target.unit,
                        format: "OutOfPageFormat.INTERSTITIAL",
                        initialLoadDisabled: !!(pubads.isInitialLoadDisabled && pubads.isInitialLoadDisabled())
                    });

                    // Web Interstitial format. Passing a div id here instead of the
                    // format enum defines a legacy/custom out-of-page slot, which
                    // never matches an ad unit configured as a web interstitial in
                    // GAM - the request goes out and comes back empty. This is the
                    // same shape interstitial_260310.js uses.
                    var slot = window.googletag.defineOutOfPageSlot(
                        target.unit,
                        window.googletag.enums.OutOfPageFormat.INTERSTITIAL
                    );

                    if (!slot) {
                        // Unsupported environment (e.g. an in-app webview) or the
                        // format is not enabled for this unit.
                        stage("gam-slot-null", "defineOutOfPageSlot null dondu - format bu ortamda/unit'te desteklenmiyor");
                        runAdmatic("gam-slot-null-fallback");
                        return;
                    }

                    slot.addService(pubads);
                    stage("gam-slot-defined", { unit: target.unit });

                    attachGamEvents(pubads, slot, target.unit);

                    // No enableSingleRequest()/enableServices() here - the banner
                    // module owns those. This slot is defined afterwards and sits on a
                    // different network code (/29678983/ vs /1007216/), so GPT fetches
                    // it in its own request. That is expected and leaves the banner
                    // batch untouched.
                    //
                    // display() takes the slot object: an interstitial has no div.
                    window.googletag.display(slot);
                    stage("gam-display-called");

                    // If anything on the page runs disableInitialLoad(), display()
                    // alone will not fetch.
                    if (pubads.isInitialLoadDisabled && pubads.isInitialLoadDisabled()) {
                        pubads.refresh([slot]);
                        stage("gam-refresh-called", "initial load disabled -> refresh([slot])");
                    }

                    // The overlay itself only appears on the next navigation, not on
                    // load. An empty screen right after load is GPT behaviour, not a
                    // bug - the stages above are what tell you whether it is armed.
                    stage("gam-armed", "interstitial hazir - bir sonraki sayfa gecisinde gosterilir");
                });
            });
        }

        // The stages that answer "reklam cagrildi mi, doldu mu?".
        //   slotRequested        -> istek GAM'e gitti
        //   slotResponseReceived -> cevap dondu
        //   slotRenderEnded      -> isEmpty:true  = eslesen line item yok (no fill)
        //                           isEmpty:false = creative geldi
        //   slotOnload           -> creative'in kendisi yuklendi
        //   impressionViewable   -> kullanici gordu
        // Bu listener'lar sadece bizim slot'umuzu raporlar; sayfadaki banner
        // slot'larini gurultu yapmasin diye filtreliyoruz.
        function attachGamEvents(pubads, slot, unit) {
            function mine(event) { return event.slot === slot; }

            pubads.addEventListener("slotRequested", function (event) {
                if (mine(event)) { stage("gam-slot-requested", { unit: unit }); }
            });

            pubads.addEventListener("slotResponseReceived", function (event) {
                if (mine(event)) { stage("gam-response-received", { unit: unit }); }
            });

            pubads.addEventListener("slotRenderEnded", function (event) {
                if (!mine(event)) { return; }
                stage(event.isEmpty ? "gam-empty-no-fill" : "gam-rendered", {
                    unit: unit,
                    isEmpty: event.isEmpty,
                    size: event.size,
                    creativeId: event.creativeId,
                    lineItemId: event.lineItemId,
                    advertiserId: event.advertiserId,
                    campaignId: event.campaignId,
                    isBackfill: event.isBackfill,
                    hint: event.isEmpty
                        ? "istek gitti, GAM bos dondu: eslesen line item / creative yok"
                        : "creative geldi"
                });
            });

            pubads.addEventListener("slotOnload", function (event) {
                if (mine(event)) { stage("gam-creative-loaded", { unit: unit }); }
            });

            pubads.addEventListener("impressionViewable", function (event) {
                if (mine(event)) { stage("gam-impression-viewable", { unit: unit }); }
            });

            stage("gam-events-attached");
        }

        /* -------------------------------- MAIN -------------------------------- */

        stage("script-start", {
            url: window.location.href,
            debugSource: CONFIG.DEBUG ? "CONFIG.DEBUG" : (isLocal ? "localhost" : (debugFlag ? "?addebug" : "off")),
            readyState: document.readyState
        });

        if (window.location.href.indexOf(CONFIG.URL_MATCH) === -1) {
            stage("abort-url-mismatch", CONFIG.URL_MATCH + " icermeyen URL");
            return;
        }

        var device = detectDevice();
        var override = stickyFlag(FLAG_ADTEST, "adtest", ["off", "0", "none"]);

        if (override === "gam" || override === "admatic") {
            stage("provider-chosen", {
                provider: override === "gam" ? "GAM" : "Admatic",
                device: device,
                reason: "override=" + override,
                override: override
            });
            if (override === "gam") { runGam(device); } else { runAdmatic("override=admatic"); }
            return;
        }

        loadPlan(function (plan) {
            var row = null;
            var gamShare;
            var source;

            if (plan) {
                row = activeRow(plan, Date.now());
                if (!row) {
                    stage("abort-no-active-row", { plan: plan });
                    return;
                }
                gamShare = Number(device === "mobile" ? row.m : row.d) || 0;
                source = "plan " + row.s;
            } else {
                gamShare = Number(CONFIG.FALLBACK_SHARE[device]) || 0;
                source = "fallback";
            }

            var roll = Math.random();
            var useGam = roll < gamShare;
            var reason = "rastgele bolusum (" + device + ", " + source + "): " +
                roll.toFixed(3) + " < " + gamShare + " ? " + useGam;

            stage("provider-chosen", {
                provider: useGam ? "GAM" : "Admatic",
                device: device,
                reason: reason,
                row: row,
                gamShare: gamShare,
                override: override
            });

            if (useGam) { runGam(device); } else { runAdmatic(reason); }
        });
    }

    /* -------------------------------- MAIN -------------------------------- */

    // QA: ?adtest=gam|admatic (veya onun session'a yapismis degeri) sunucu
    // bayragi olmadan da interstitial modulunu acar - lokalde / TR disinda
    // test icin. Uretim trafiginde gate yine window.hbAds.interstitialAllowed.
    function qaOverrideActive() {
        try {
            if (/[?&]adtest=(gam|admatic)(&|#|$)/.test(window.location.search)) { return true; }
            var v = window.sessionStorage.getItem("__interstitial_adtest");
            return v === "gam" || v === "admatic";
        } catch (e) { return false; }
    }

    onReady(function () {
        try { initBanners(); } catch (e) { adError("initBanners", e); }
        try {
            if ((window.hbAds && window.hbAds.interstitialAllowed) || qaOverrideActive()) { initInterstitial(); }
        } catch (e) { adError("initInterstitial", e); }
    });
})();
