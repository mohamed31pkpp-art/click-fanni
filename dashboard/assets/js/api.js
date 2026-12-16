/* ============================================================
   API layer only. This module never reads or writes the DOM.
   When DEMO_MODE is true, requests are delegated to the isolated
   DemoData adapter. When it is false, every request uses real
   fetch to APP_CONFIG.API_BASE_URL with no demo fallback.
   ============================================================ */
(function () {
  'use strict';
  var cfg = window.APP_CONFIG;
  var NOT_CONNECTED = 'تعذر تحميل البيانات حاليًا. حاول مرة أخرى لاحقًا.';

  function isDemoMode() {
    return Boolean(cfg.DEMO_MODE && window.DemoData && window.DemoData.isEnabled());
  }
  function isConfigured() {
    return isDemoMode() || Boolean(cfg.API_BASE_URL && String(cfg.API_BASE_URL).trim());
  }
  function handleUnauthorized(path) {
    if (!window.Auth || path.indexOf('/auth/login') === 0 || path.indexOf('/auth/register') === 0) return;
    var page = window.location.pathname.split('/').pop() || 'index.html';
    var wasAuthenticated = Boolean(window.Auth.currentUser());
    window.Auth.clearSession();
    if (wasAuthenticated && window.Auth.accessFor(page) !== 'public') {
      window.location.replace(window.Auth.loginUrl(page + window.location.search));
    }
  }
  function notConnectedError() {
    var error = new Error(NOT_CONNECTED);
    error.code = 'SERVER_NOT_CONNECTED';
    return error;
  }
  function unwrap(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return payload;
    if (!Object.prototype.hasOwnProperty.call(payload, 'data')) return payload;
    var keys = Object.keys(payload);
    var envelope = keys.every(function (key) {
      return ['data', 'message', 'meta', 'success'].indexOf(key) !== -1;
    });
    if (!envelope) return payload;
    var result = payload.data;
    if (result && typeof result === 'object' && !Array.isArray(result) &&
        payload.message && !result.message) {
      result.message = payload.message;
    }
    return result;
  }

  function request(path, options) {
    options = options || {};
    if (cfg.DEMO_MODE) {
      if (!window.DemoData || !window.DemoData.isEnabled()) return Promise.reject(notConnectedError());
      return window.DemoData.request(path, options).catch(function (error) {
        if (error && error.status === 401) handleUnauthorized(path);
        throw error;
      });
    }
    if (!isConfigured()) return Promise.reject(notConnectedError());

    var headers = {'Accept': 'application/json'};
    try {
      headers['Accept-Language'] = window.localStorage.getItem(cfg.LANGUAGE_KEY) === 'en' ? 'en' : 'ar';
    } catch (error) { headers['Accept-Language'] = 'ar'; }
    var token = null;
    try { token = window.localStorage.getItem(cfg.TOKEN_KEY); } catch (error) { token = null; }
    if (token) headers.Authorization = 'Bearer ' + token;

    var body;
    if (options.body !== undefined && options.body !== null) {
      if (typeof FormData !== 'undefined' && options.body instanceof FormData) {
        body = options.body;
      } else {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(options.body);
      }
    }

    return fetch(String(cfg.API_BASE_URL).replace(/\/$/, '') + path, {
      method: options.method || 'GET',
      headers: headers,
      body: body
    }).then(function (response) {
      return response.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (error) { data = text || null; }
        if (!response.ok) {
          if (response.status === 401) handleUnauthorized(path);
          var message = data && typeof data === 'object' ? (data.message || data.error) : null;
          var requestError = new Error(message || 'حدث خطأ غير متوقع. حاول مرة أخرى لاحقًا.');
          requestError.status = response.status;
          requestError.payload = data;
          throw requestError;
        }
        return unwrap(data);
      });
    }).catch(function (error) {
      if (error instanceof TypeError) {
        var networkError = new Error('تعذر تحميل البيانات حاليًا. حاول مرة أخرى لاحقًا.');
        networkError.code = 'NETWORK_ERROR';
        throw networkError;
      }
      throw error;
    });
  }

  window.Api = {
    isDemoMode: isDemoMode,
    isConfigured: isConfigured,
    request: request,
    get: function (path) { return request(path, {method: 'GET'}); },
    post: function (path, body) { return request(path, {method: 'POST', body: body}); },
    patch: function (path, body) { return request(path, {method: 'PATCH', body: body}); },
    remove: function (path) { return request(path, {method: 'DELETE'}); }
  };
})();
