(function () {
    var SITE_CONFIG = {
        site: 'haberler',
        apiBase: window.MEDYA_PUSH_API_BASE || 'https://push.haberler.com',
        vapidKey: 'BMLY_ktUzvDvyyLaSTXAA6ye1MuksJyB0sr8ZdEJukDH9EZjpEnu_3HPE8O1d_pR8iz_7_NF9UDsuNFlFb7xrZw',
        firebaseConfig: {
            apiKey: 'AIzaSyC88fbRPJ-2AsHvqjE-7TLfXD2N-fY4xjc',
            authDomain: 'haberler-43c8.firebaseapp.com',
            projectId: 'haberler-43c8',
            messagingSenderId: '1001974719098',
            appId: '1:1001974719098:web:dd5a6a53f6408d7d98d1c3'
        },
        brandTitle: 'Son dakika gelişmelerinden ilk siz haberdar olun!'
    };

    var FIREBASE_SDK_VERSION = '10.12.2';
    var TOKEN_STORAGE_KEY = 'medya_push_token';
    var TOKEN_SYNC_AT_KEY = 'medya_push_token_synced_at';
    var DISMISSED_KEY = 'medya_push_dismissed';
    var PROMPT_STATE_KEY = 'medya_push_prompt_state';
    var MOBILE_PURGED_KEY = 'medya_push_mobile_purged_v2';
    var MOBILE_PURGED_KEY_V1 = 'medya_push_mobile_purged';
    var REPROMPT_AFTER_FIRST_DISMISS_MS = 3 * 24 * 60 * 60 * 1000;
    var REPROMPT_AFTER_SECOND_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
    var PERIODIC_INTERVAL_MS = 14 * 24 * 60 * 60 * 1000;
    var TOKEN_SYNC_MIN_MS = 6 * 60 * 60 * 1000;
    var TOKEN_SYNC_JITTER_MS = 6 * 60 * 60 * 1000;
    var DEBUG_KEY = 'medya_push_debug';
    var STATUS_TRACKED_DAY_KEY = 'medya_push_status_day';
    var PERMISSION_SEEN_KEY = 'medya_push_permission_seen';
    var PERMISSION_REQUESTING_KEY = 'medya_push_permission_requesting';
    var PERMISSION_REQUEST_GUARD_MS = 10 * 60 * 1000;
    var CLOSED_FAST_MS = 3000;
    var AUTO_BLOCKED_KEY = 'medya_push_auto_blocked_at';
    var AUTO_BLOCK_MAX_MS = 8 * 24 * 60 * 60 * 1000;
    var SW_READY_TIMEOUT_MS = 10000;
    var SETTLE_MAX_WAIT_MS = 10000;
    var RETRY_AFTER_KEY = 'medya_push_subscribe_retry_after';
    var TOKEN_RESET_AT_KEY = 'medya_push_token_reset_at';
    var REPAIR_WAIT_MS = 24 * 60 * 60 * 1000;
    var REPAIR_LOCK_NAME = 'medya-push-token-repair';
    var PENDING_KEY = 'medya_push_subscribe_pending';
    var PENDING_MAX_MS = 30 * 24 * 60 * 60 * 1000;
    var PENDING_LOCK_NAME = 'medya-push-pending';

    var messaging = null;
    var swRegistration = null;
    var subscribeInFlight = null;
    var swLoading = null;
    var firebaseLoading = null;
    var permissionRequestInFlight = false;
    var permissionRequest = null;
    var lastClick = { key: '', at: 0 };

    var styles = '' +
        '.medya-push-prompt-backdrop{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483000;width:94%;max-width:520px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}' +
        '.medya-push-prompt-card{background:#1a1a1a;color:#fff;border-radius:14px;padding:14px 16px 12px;box-shadow:0 4px 6px rgba(0,0,0,.2),0 16px 40px rgba(0,0,0,.45);border:1px solid #2d2d2d;display:flex;flex-direction:column;gap:12px;animation:medyaPushSlideIn .35s cubic-bezier(.16,1,.3,1);}' +
        '@keyframes medyaPushSlideIn{from{transform:translateY(-14px);opacity:0;}to{transform:translateY(0);opacity:1;}}' +
        '@media (prefers-reduced-motion:reduce){.medya-push-prompt-card{animation:none;}}' +
        '.medya-push-header{display:flex;align-items:center;gap:12px;}' +
        '.medya-push-bell-icon{width:40px;height:40px;background:rgba(204,0,0,.18);border-radius:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}' +
        '.medya-push-bell-icon svg{width:22px;height:22px;fill:#e11;}' +
        '.medya-push-title{font-size:15px;font-weight:700;color:#fff;margin:0;line-height:1.35;letter-spacing:-.01em;}' +
        '.medya-push-bell-slot{position:relative;display:flex;align-items:center;}' +
        '.medya-push-bell{position:relative;border:none;background:transparent;border-radius:10px;cursor:pointer;text-decoration:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px 8px;}' +
        '.medya-push-bell:hover{background:rgba(255,255,255,.16);}' +
        '.medya-push-bell:focus-visible{outline:2px solid #fff;outline-offset:2px;}' +
        '.medya-push-bell svg{width:22px;height:22px;fill:#fff;}' +
        '.medya-push-actions{display:flex;gap:8px;justify-content:flex-end;align-items:center;}' +
        '.medya-push-btn{padding:9px 18px;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;border:none;transition:background .15s ease,box-shadow .15s ease;text-align:center;white-space:nowrap;}' +
        '.medya-push-btn:focus-visible{outline:2px solid #c00;outline-offset:2px;}' +
        '.medya-push-btn-primary{background:#c00;color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);}' +
        '.medya-push-btn-primary:hover{background:#e11;box-shadow:0 3px 8px rgba(204,0,0,.4);}' +
        '.medya-push-btn-secondary{background:transparent;color:#9ca3af;}' +
        '.medya-push-btn-secondary:hover{background:rgba(255,255,255,.08);color:#fff;}' +
        '@media (max-width:600px){.medya-push-prompt-backdrop{top:8px;width:calc(100% - 12px);}.medya-push-title{font-size:14px;}.medya-push-btn{flex:1;padding:10px 12px;}}';

    function debugLog() {
        try {
            if (localStorage.getItem(DEBUG_KEY) !== '1') return;
            var args = Array.prototype.slice.call(arguments);
            args.unshift('[medya-push]');
            console.debug.apply(console, args);
        } catch (e) {}
    }

    function track(event, type) {
        try {
            if (event.indexOf('click_') === 0) {
                var key = event + ':' + type, now = Date.now();
                if (key === lastClick.key && now - lastClick.at < 1000) return;
                lastClick = { key: key, at: now };
            }
            var data = { webpush_type: String(type) };
            if (!hasGtmContainer() && typeof window.gtag === 'function') {
                window.gtag('event', event, data);
            } else {
                data.event = event;
                window.dataLayer = window.dataLayer || [];
                window.dataLayer.push(data);
            }
            debugLog('track', event, type);
        } catch (e) {}
    }

    function hasGtmContainer() {
        var dl = window.dataLayer;
        if (dl) for (var i = 0; i < dl.length; i++) if (dl[i] && dl[i].event === 'gtm.js') return true;
        var gtm = window.google_tag_manager;
        if (!gtm) return false;
        for (var key in gtm) if (key.indexOf('GTM-') === 0) return true;
        return false;
    }

    function trackDailyPermissionStatus() {
        if (document.visibilityState !== 'visible') return;
        try {
            var today = String(localDayNumber());
            if (localStorage.getItem(STATUS_TRACKED_DAY_KEY) === today) return;
            localStorage.setItem(STATUS_TRACKED_DAY_KEY, today);
        } catch (e) { return; }
        var status = Notification.permission;
        track('check_webpush_status', status === 'denied' && autoBlockedActive() ? 'auto_blocked' : status);
    }

    function autoBlockedActive() {
        try {
            var at = Number(localStorage.getItem(AUTO_BLOCKED_KEY) || 0);
            if (!at) return false;
            if (Date.now() - at < AUTO_BLOCK_MAX_MS) return true;
            localStorage.removeItem(AUTO_BLOCKED_KEY);
        } catch (e) {}
        return false;
    }

    function notePermissionChange() {
        if (isMobileDevice()) return;
        if (permissionRequestInFlight) return;
        if (document.visibilityState !== 'visible') return;
        var now = Notification.permission;
        var before, requestingAt, autoBlocked;
        try {
            before = localStorage.getItem(PERMISSION_SEEN_KEY);
            if (before === now) return;
            localStorage.setItem(PERMISSION_SEEN_KEY, now);
            requestingAt = Number(localStorage.getItem(PERMISSION_REQUESTING_KEY) || 0);
            if (before === 'denied') {
                autoBlocked = autoBlockedActive();
                localStorage.removeItem(AUTO_BLOCKED_KEY);
            }
        } catch (e) { return; }
        if (!before) return;
        if (Date.now() - requestingAt < PERMISSION_REQUEST_GUARD_MS) return;
        track('change_webpush_permission', now === 'granted' ? (before === 'denied' ? 'recovered' : 'allowed_outside')
            : now === 'denied' ? 'blocked_outside'
            : before === 'granted' ? 'revoked'
            : autoBlocked ? 'auto_unblocked' : 'reset');
    }

    function watchPermission() {
        notePermissionChange();
        try {
            navigator.permissions.query({ name: 'notifications' }).then(function (status) {
                status.addEventListener('change', notePermissionChange);
            }).catch(function () {});
        } catch (e) {}
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState !== 'visible') return;
            notePermissionChange();
            trackDailyPermissionStatus();
        });
    }

    function reportPushEvent(type, newsId) {
        var id = Number(newsId);
        if (!id || !SITE_CONFIG.apiBase) return;
        try {
            fetch(SITE_CONFIG.apiBase + '/api/v1/' + SITE_CONFIG.site + '/events', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: type, newsId: id }),
                keepalive: true
            }).catch(function () {});
        } catch (e) {}
    }

    function injectStyles() {
        if (document.getElementById('medyaPushStyles')) return;
        var styleEl = document.createElement('style');
        styleEl.id = 'medyaPushStyles';
        styleEl.innerHTML = styles;
        document.head.appendChild(styleEl);
    }

    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = function () { reject(new Error('Script load failed: ' + src)); };
            document.head.appendChild(s);
        });
    }

    function ensureFirebase() {
        if (messaging) return Promise.resolve(messaging);
        if (!firebaseLoading) {
            firebaseLoading = loadFirebase().catch(function (e) { firebaseLoading = null; throw e; });
        }
        return firebaseLoading;
    }

    async function loadFirebase() {
        if (messaging) return messaging;
        if (!window.firebase || !window.firebase.messaging) {
            var base = 'https://www.gstatic.com/firebasejs/' + FIREBASE_SDK_VERSION;
            await loadScript(base + '/firebase-app-compat.js');
            await loadScript(base + '/firebase-messaging-compat.js');
        }
        if (!firebase.apps.length) {
            firebase.initializeApp(SITE_CONFIG.firebaseConfig);
        }
        messaging = firebase.messaging();

        messaging.onMessage(async function (payload) {
            try {
                var reg = await ensureServiceWorker();
                var d = payload.data || {};
                await reg.showNotification(d.title || 'Haberler.com', {
                    body: d.body || '',
                    icon: d.icon || 'https://www.haberler.com/favicon.png',
                    image: d.image || undefined,
                    badge: d.icon || 'https://www.haberler.com/favicon.png',
                    requireInteraction: true,
                    actions: [{ action: 'close', title: 'Kapat' }],
                    tag: 'medya-push-' + (d.id || d.url || ''),
                    data: { url: d.url || '/', id: d.id || '' }
                });
                reportPushEvent('impression', d.id);
            } catch (e) {}
        });

        return messaging;
    }

    function ensureServiceWorker() {
        if (swRegistration) return Promise.resolve(swRegistration);
        if (!swLoading) {
            swLoading = registerServiceWorker().catch(function (e) { swLoading = null; throw e; });
        }
        return swLoading;
    }

    function prewarmSubscribe() {
        ensureServiceWorker().then(function () { return ensureFirebase(); }).catch(function () {});
    }

    async function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) throw new Error('Service Worker desteklenmiyor.');
        if (!swRegistration) {
            var reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
            if (!reg.active) {
                reg = await Promise.race([
                    navigator.serviceWorker.ready,
                    new Promise(function (r) { setTimeout(function () { r(reg); }, SW_READY_TIMEOUT_MS); })
                ]);
            }
            swRegistration = reg;
        }
        return swRegistration;
    }

    async function apiPost(path, body) {
        if (!SITE_CONFIG.apiBase) throw new Error('Medya Push apiBase yapılandırılmamış.');
        var res;
        try {
            res = await fetch(SITE_CONFIG.apiBase + '/api/v1/' + SITE_CONFIG.site + '/subscription/' + path, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
        } catch (e) {
            var netErr = new Error('API ' + path + ' failed: ' + ((e && e.message) || 'network'));
            netErr.status = 0;
            netErr.stage = 'api';
            throw netErr;
        }
        if (!res.ok) {
            var err = new Error('API ' + path + ' failed: HTTP ' + res.status);
            err.status = res.status;
            err.stage = 'api';
            throw err;
        }
        return res.json();
    }

    function readTime(key) {
        try { return Number(localStorage.getItem(key) || 0); } catch (e) { return 0; }
    }

    function writeTime(key, value) {
        try { localStorage.setItem(key, String(value)); } catch (e) {}
    }

    function stageError(stage, e) {
        var err = e && typeof e === 'object' ? e : new Error(String(e));
        try { if (!err.stage) err.stage = stage; } catch (x) {}
        return err;
    }

    async function getTokenWithMigration(reg, m) {
        try {
            return await m.getToken({ vapidKey: SITE_CONFIG.vapidKey, serviceWorkerRegistration: reg });
        } catch (e) {
            var msg = (e && e.message) || '';
            if (msg.indexOf('applicationServerKey') === -1 && msg.indexOf('subscription') === -1) throw e;
            var existing = await reg.pushManager.getSubscription();
            if (existing) await existing.unsubscribe();
            return await m.getToken({ vapidKey: SITE_CONFIG.vapidKey, serviceWorkerRegistration: reg });
        }
    }

    function subscribe() {
        if (!subscribeInFlight) {
            subscribeInFlight = doSubscribe()
                .then(function (done) {
                    debugLog('subscribe sonucu: ' + (done ? 'başarılı' : 'mobilde atlandı'));
                }, function (e) {
                    debugLog('subscribe sonucu: hata', (e && e.message) || e);
                    throw e;
                })
                .finally(function () { subscribeInFlight = null; });
        }
        return subscribeInFlight;
    }

    async function doSubscribe() {
        if (isMobileDevice()) return false;
        var reg, m, token;
        try { reg = await ensureServiceWorker(); } catch (e) { throw stageError('sw', e); }
        try { m = await ensureFirebase(); } catch (e) { throw stageError('sdk', e); }
        try { token = await getTokenWithMigration(reg, m); } catch (e) { throw stageError('token', e); }
        if (!token) throw stageError('token', new Error('FCM token alınamadı.'));
        var sub = await reg.pushManager.getSubscription();
        if (!sub) throw stageError('token', new Error('Push aboneliği oluşmadı.'));

        var previousToken = localStorage.getItem(TOKEN_STORAGE_KEY);
        if (previousToken && previousToken !== token) {
            apiPost('unsubscribe', { token: previousToken }).catch(function () {});
        }

        try {
            await apiPost('subscribe', { token: token });
        } catch (e) {
            if (e.status !== 400) throw e;
            token = await repairToken(reg, m, token, previousToken, e);
        }
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
        localStorage.setItem(TOKEN_SYNC_AT_KEY, String(Date.now()));
        try { localStorage.removeItem(RETRY_AFTER_KEY); } catch (e) {}
        return true;
    }

    async function repairToken(reg, m, rejectedToken, acceptedToken, apiError) {
        var outcome = 'skipped';
        var freshToken = null;
        async function attempt() {
            if (rejectedToken === acceptedToken) return;
            if (Date.now() - readTime(TOKEN_RESET_AT_KEY) < REPAIR_WAIT_MS) return;
            writeTime(TOKEN_RESET_AT_KEY, Date.now());
            outcome = 'failed';
            try {
                var sub = await reg.pushManager.getSubscription();
                if (sub) await sub.unsubscribe();
                var token = await getTokenWithMigration(reg, m);
                if (!token || token === rejectedToken) return;
                await apiPost('subscribe', { token: token });
                freshToken = token;
                outcome = 'repaired';
            } catch (e) {
                debugLog('onarım hatası', (e && e.message) || e);
            }
        }
        try {
            if (navigator.locks && navigator.locks.request) {
                await navigator.locks.request(REPAIR_LOCK_NAME, { ifAvailable: true }, function (lock) {
                    return lock ? attempt() : null;
                });
            } else {
                await attempt();
            }
        } catch (e) {}
        debugLog('onarım sonucu: ' + outcome);
        if (outcome === 'repaired') {
            track('subscribe_webpush', 'repaired');
            return freshToken;
        }
        if (outcome === 'failed') track('subscribe_webpush', 'repair_failed');
        writeTime(RETRY_AFTER_KEY, Date.now() + REPAIR_WAIT_MS);
        throw apiError;
    }

    function clearPending() {
        try { localStorage.removeItem(PENDING_KEY); } catch (e) {}
    }

    async function settlePending() {
        if (!readTime(PENDING_KEY)) return;
        function settle() {
            var at = readTime(PENDING_KEY);
            if (!at) return;
            clearPending();
            if (Date.now() - at < PENDING_MAX_MS) track('subscribe_webpush', 'ok_late');
        }
        try {
            if (navigator.locks && navigator.locks.request) {
                await navigator.locks.request(PENDING_LOCK_NAME, { ifAvailable: true }, function (lock) {
                    if (lock) settle();
                });
            } else {
                settle();
            }
        } catch (e) {}
    }

    async function unsubscribe() {
        var token = localStorage.getItem(TOKEN_STORAGE_KEY);
        try {
            if (token) await apiPost('unsubscribe', { token: token });
            var reg = await ensureServiceWorker();
            var sub = await reg.pushManager.getSubscription();
            if (sub) await sub.unsubscribe();
        } finally {
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            localStorage.removeItem(TOKEN_SYNC_AT_KEY);
        }
    }

    async function purgeMobileSubscription() {
        if (localStorage.getItem(MOBILE_PURGED_KEY) === 'true') {
            debugLog('purge atlandı: daha önce yapılmış');
            return;
        }
        try {
            var reg = await ensureServiceWorker();
            var sub = await reg.pushManager.getSubscription();
            debugLog('purge çalışıyor, abonelik: ' + (sub ? 'var' : 'yok'));
            var token = localStorage.getItem(TOKEN_STORAGE_KEY);
            if (sub && !token) {
                try {
                    var m = await ensureFirebase();
                    token = await m.getToken({ vapidKey: SITE_CONFIG.vapidKey, serviceWorkerRegistration: reg });
                } catch (e) {}
            }
            if (token) {
                await apiPost('unsubscribe', { token: token }).catch(function () {});
            }
            if (sub) await sub.unsubscribe();
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            localStorage.removeItem(TOKEN_SYNC_AT_KEY);
            localStorage.removeItem(MOBILE_PURGED_KEY_V1);
            localStorage.setItem(MOBILE_PURGED_KEY, 'true');
            debugLog('purge tamamlandı');
        } catch (e) {
            debugLog('purge hata', (e && e.message) || e);
        }
    }

    function requestNotificationPermission() {
        if (!permissionRequest) {
            permissionRequest = askPermissionAndSubscribe().finally(function () {
                permissionRequest = null;
                refreshPushUi();
            });
        }
        return permissionRequest;
    }

    async function askPermissionAndSubscribe() {
        var asked = Notification.permission === 'default';
        var permission = Notification.permission;
        var startedAt = Date.now();
        if (asked) try { localStorage.setItem(PERMISSION_REQUESTING_KEY, String(startedAt)); } catch (e) {}
        try {
            try {
                if (asked) permissionRequestInFlight = true;
                if (asked && !isMobileDevice()) prewarmSubscribe();
                permission = await Notification.requestPermission();
            } finally {
                if (asked) {
                    try {
                        localStorage.setItem(PERMISSION_SEEN_KEY, Notification.permission);
                        localStorage.removeItem(PERMISSION_REQUESTING_KEY);
                    } catch (e) {}
                    permissionRequestInFlight = false;
                }
            }
            if (asked) {
                var autoBlocked = permission === 'default' && Notification.permission === 'denied';
                if (autoBlocked) try { localStorage.setItem(AUTO_BLOCKED_KEY, String(Date.now())); } catch (e) {}
                track('change_webpush_permission', autoBlocked ? 'auto_blocked'
                    : permission !== 'default' ? permission
                    : Date.now() - startedAt < CLOSED_FAST_MS ? 'closed_fast' : 'closed');
            }
            refreshPushUi();
            try { document.dispatchEvent(new CustomEvent('medyapush:permission', { detail: permission })); } catch (e) {}
            if (permission === 'granted') {
                if (asked) writeTime(PENDING_KEY, Date.now());
                var finish = async function () {
                    try {
                        await subscribe();
                        if (asked) { clearPending(); track('subscribe_webpush', 'ok'); }
                    } catch (e) {
                        if (asked) { clearPending(); track('subscribe_webpush', 'error_' + ((e && e.stage) || 'token')); }
                        throw e;
                    }
                };
                if (asked && navigator.locks && navigator.locks.request) await navigator.locks.request(PENDING_LOCK_NAME, finish);
                else await finish();
            }
        } catch (e) {}
        return permission;
    }

    async function syncTokenIfNeeded() {
        if (Notification.permission !== 'granted') return;
        if (isMobileDevice()) return;
        if (Date.now() < readTime(RETRY_AFTER_KEY)) {
            debugLog('sync atlandı: abonelik reddedildi, bekleme sürüyor');
            return;
        }
        try {
            var reg = await ensureServiceWorker();
            var sub = await reg.pushManager.getSubscription();
            debugLog('izin: granted, abonelik: ' + (sub ? 'var' : 'yok'));
            if (sub) {
                var currentToken = null;
                try {
                    currentToken = await getTokenWithMigration(reg, await ensureFirebase());
                } catch (e) {}
                if (currentToken && currentToken !== localStorage.getItem(TOKEN_STORAGE_KEY)) {
                    debugLog('sync çalıştı: token değişmiş');
                    await subscribe();
                    await settlePending();
                    return;
                }
                var lastSync = Number(localStorage.getItem(TOKEN_SYNC_AT_KEY) || 0);
                var threshold = TOKEN_SYNC_MIN_MS + Math.random() * TOKEN_SYNC_JITTER_MS;
                if (Date.now() - lastSync < threshold) {
                    debugLog('sync atlandı: token aynı, eşik dolmadı');
                    if (currentToken) await settlePending();
                    return;
                }
                debugLog('sync çalıştı: token aynı, eşik doldu');
            } else {
                debugLog('sync çalıştı: abonelik yok, onarılıyor');
            }
            await subscribe();
            await settlePending();
        } catch (e) {}
    }

    function isMobileDevice() {
        if (navigator.userAgentData && typeof navigator.userAgentData.mobile === 'boolean') {
            return navigator.userAgentData.mobile;
        }
        var ua = navigator.userAgent || '';
        var iPadOs = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
        return /Android|iPhone|iPad|iPod|Mobi/i.test(ua) || iPadOs;
    }

    function localDayNumber() {
        var now = new Date();
        return Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
    }

    function loadPromptState() {
        try {
            var raw = localStorage.getItem(PROMPT_STATE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) {  }
        if (localStorage.getItem(DISMISSED_KEY) === 'true') {
            return { dismissCount: 1, lastDismissedAt: Date.now() };
        }
        return { dismissCount: 0, lastDismissedAt: 0 };
    }

    function savePromptState(state) {
        try { localStorage.setItem(PROMPT_STATE_KEY, JSON.stringify(state)); } catch (e) {}
    }

    function shouldShowPrompt() {
        var state = loadPromptState();
        if (state.dismissCount === 0) return true;
        var wait = state.dismissCount === 1 ? REPROMPT_AFTER_FIRST_DISMISS_MS
            : state.dismissCount === 2 ? REPROMPT_AFTER_SECOND_DISMISS_MS : PERIODIC_INTERVAL_MS;
        return Date.now() - (state.lastDismissedAt || 0) >= wait;
    }

    function recordDismiss() {
        var state = loadPromptState();
        savePromptState({
            dismissCount: Math.min(state.dismissCount + 1, 3),
            lastDismissedAt: Date.now()
        });
        try { localStorage.removeItem(DISMISSED_KEY); } catch (e) {}
    }

    function createSoftPrompt() {
        if (document.getElementById('medyaPushPromptModal')) return;
        if (document.getElementById('medyaPushPage')) return;
        if (Notification.permission !== 'default') return;
        if (!shouldShowPrompt()) return;

        var container = document.createElement('div');
        container.className = 'medya-push-prompt-backdrop';
        container.id = 'medyaPushPromptModal';
        container.innerHTML =
            '<div class="medya-push-prompt-card">' +
                '<div class="medya-push-header">' +
                    '<div class="medya-push-bell-icon">' +
                        '<svg viewBox="0 0 24 24"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>' +
                    '</div>' +
                    '<div>' +
                        '<h4 class="medya-push-title">' + SITE_CONFIG.brandTitle + '</h4>' +
                    '</div>' +
                '</div>' +
                '<div class="medya-push-actions">' +
                    '<button class="medya-push-btn medya-push-btn-secondary" id="medyaPushBtnDismiss">Şimdi Değil</button>' +
                    '<button class="medya-push-btn medya-push-btn-primary" id="medyaPushBtnAllow">İzin Ver</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(container);
        track('view_webpush_prompt', Math.min(loadPromptState().dismissCount, 2));

        document.getElementById('medyaPushBtnDismiss').addEventListener('click', function () {
            track('click_webpush_prompt', 'dismiss');
            recordDismiss();
            container.remove();
        });

        document.getElementById('medyaPushBtnAllow').addEventListener('click', async function () {
            if (permissionRequest) return;
            track('click_webpush_prompt', 'allow');
            container.remove();
            await requestNotificationPermission();
            if (Notification.permission === 'default') recordDismiss();
        });
    }

    var BELL_PATH = 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z';
    var BELL_OFF_PATH = 'M20 18.69L7.84 6.14 5.27 3.49 4 4.76l2.8 2.8v.01c-.52.99-.8 2.16-.8 3.42v5l-2 2v1h13.73l2 2L21 19.72l-1-1.03zM12 22c1.11 0 2-.89 2-2h-4c0 1.11.89 2 2 2zm6-7.32V11c0-3.08-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68c-.15.03-.29.08-.42.12-.1.03-.2.07-.3.11h-.01c-.01 0-.01 0-.02.01-.23.09-.46.2-.68.31 0 0-.01 0-.01.01L18 14.68z';

    var NOTIFICATIONS_PAGE_URL = '/bildirimler/';

    function svgIcon(path) {
        return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
    }

    function renderBell() {
        var slot = document.getElementById('medyaPushBellSlot');
        if (!slot || slot.getAttribute('data-ready')) return;
        slot.setAttribute('data-ready', '1');
        slot.classList.add('medya-push-bell-slot');
        var btn = document.getElementById('medyaPushBellBtn');
        if (!btn) {
            slot.innerHTML = '<a href="' + NOTIFICATIONS_PAGE_URL + '" class="medya-push-bell" id="medyaPushBellBtn">' +
                svgIcon(BELL_PATH) + '</a>';
            btn = document.getElementById('medyaPushBellBtn');
        }

        btn.addEventListener('click', function () {
            if (permissionRequest) return;
            track('click_webpush_bell', Notification.permission);
        });

        try {
            navigator.permissions.query({ name: 'notifications' }).then(function (status) {
                status.onchange = refreshPushUi;
            }).catch(function () {});
        } catch (e) {}
    }

    function updateBell() {
        var slot = document.getElementById('medyaPushBellSlot');
        var btn = document.getElementById('medyaPushBellBtn');
        if (!slot || !btn) return;
        var permission = Notification.permission;
        slot.setAttribute('data-state', permission);
        var label = permission === 'granted' ? 'Bildirimler açık'
            : permission === 'denied' ? 'Bildirimler engellendi' : 'Bildirimleri aç';
        btn.title = label;
        btn.setAttribute('aria-label', label);
        btn.setAttribute('href', NOTIFICATIONS_PAGE_URL +
            (permission === 'default' ? '#izin' : permission === 'denied' ? '#rehber' : ''));
        var icon = btn.querySelector('svg');
        if (icon) icon.outerHTML = svgIcon(permission === 'denied' ? BELL_OFF_PATH : BELL_PATH);
    }

    function refreshPushUi() {
        if (isMobileDevice()) return;
        updateBell();
        if (Notification.permission === 'default') return;
        var modal = document.getElementById('medyaPushPromptModal');
        if (modal) modal.remove();
    }

    window.medyaPush = {
        enable: function () { return requestNotificationPermission(); },
        disable: unsubscribe,
        permission: function () { return Notification.permission; },
        supported: function () { return 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window; },
        isMobile: isMobileDevice,
        track: track,
        checkPermission: notePermissionChange,
        isRequesting: function () { return !!permissionRequest; }
    };
    try { document.dispatchEvent(new Event('medyapush:ready')); } catch (e) {}

    function init() {
        if (!('Notification' in window) || !('serviceWorker' in navigator)) return;
        if (!SITE_CONFIG.apiBase) return;
        if (!isMobileDevice()) {
            watchPermission();
            trackDailyPermissionStatus();
            injectStyles();
            renderBell();
            updateBell();
            setTimeout(createSoftPrompt, 1500);
        }
        if (Notification.permission === 'granted') {
            if (isMobileDevice()) {
                purgeMobileSubscription();
            } else {
                ensureFirebase().catch(function () {});
                syncTokenIfNeeded();
            }
        }
    }

    function whenPageSettled(fn) {
        var started = false;
        function run() {
            if (started) return;
            started = true;
            if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 2000 });
            else setTimeout(fn, 0);
        }
        if (document.readyState === 'complete') {
            run();
        } else {
            window.addEventListener('load', run);
            setTimeout(run, SETTLE_MAX_WAIT_MS);
        }
    }

    whenPageSettled(init);
})();
