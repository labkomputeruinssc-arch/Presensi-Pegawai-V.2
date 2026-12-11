/**
 * GAS HTTP Bridge untuk Frontend Standalone (Vercel / Netlify)
 * Menggantikan google.script.run agar aplikasi berjalan penuh di domain sendiri
 * tanpa redirect ke script.google.com.
 */
(function initGasHttpBridge() {
    if (typeof window.google !== 'undefined' && window.google.script && window.google.script.run) {
        return; // Sudah berjalan native di Google Apps Script
    }

    function createRunner(successHandler, failureHandler) {
        return new Proxy({}, {
            get: function (_, prop) {
                if (prop === 'withSuccessHandler') {
                    return function (fn) {
                        return createRunner(typeof fn === 'function' ? fn : null, failureHandler);
                    };
                }
                if (prop === 'withFailureHandler') {
                    return function (fn) {
                        return createRunner(successHandler, typeof fn === 'function' ? fn : null);
                    };
                }
                if (prop === 'withUserObject') {
                    return function () {
                        return createRunner(successHandler, failureHandler);
                    };
                }
                return function () {
                    var args = Array.prototype.slice.call(arguments);
                    var gasUrl = String(window.PRESENSI_GAS_URL || '').trim();
                    if (!gasUrl || !/^https:\/\//i.test(gasUrl)) {
                        var cfgErr = new Error('URL backend GAS belum dikonfigurasi di frontend/config.js');
                        if (failureHandler) failureHandler(cfgErr);
                        return;
                    }

                    fetch(gasUrl, {
                        method: 'POST',
                        mode: 'cors',
                        redirect: 'follow',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify({ action: String(prop), args: args })
                    })
                        .then(function (resp) {
                            return resp.text().then(function (txt) {
                                var parsed = null;
                                try {
                                    parsed = JSON.parse(txt);
                                } catch (e) {
                                    throw new Error('Respon backend bukan JSON valid. Pastikan Code.gs terbaru sudah di-deploy ke New version.');
                                }
                                if (!resp.ok || !parsed || parsed.ok === false) {
                                    throw new Error((parsed && parsed.error) || ('HTTP ' + resp.status));
                                }
                                return parsed.result;
                            });
                        })
                        .then(function (result) {
                            if (successHandler) successHandler(result);
                        })
                        .catch(function (err) {
                            console.error('[GAS Bridge Error]', prop, err);
                            if (failureHandler) failureHandler(err);
                        });
                };
            }
        });
    }

    window.google = window.google || {};
    window.google.script = window.google.script || {};
    window.google.script.run = createRunner(null, null);
})();
