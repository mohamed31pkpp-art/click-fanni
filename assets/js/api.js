/* ============================================================
   API layer only. This module never reads or writes the DOM.
   Every request goes to APP_CONFIG.API_BASE_URL through fetch.
   There is no local fallback data: when a request fails, callers
   receive a generic error and render Empty/Error states.
   ============================================================ */
(function () {
  'use strict';
  var cfg = window.APP_CONFIG;
  var NOT_CONNECTED = 'تعذر تحميل البيانات حاليًا. حاول مرة أخرى لاحقًا.';

  function isConfigured() {
    return Boolean(cfg.API_BASE_URL && String(cfg.API_BASE_URL).trim());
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
          if (response.status === 401 && window.Auth &&
              path.indexOf('/auth/login') !== 0 && path.indexOf('/auth/register') !== 0) {
            var page = window.location.pathname.split('/').pop() || 'index.html';
            var wasAuthenticated = Boolean(window.Auth.currentUser());
            window.Auth.clearSession();
            if (wasAuthenticated && window.Auth.accessFor(page) !== 'public') {
              window.location.replace(window.Auth.loginUrl(page + window.location.search));
            }
          }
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
    isConfigured: isConfigured,
    request: request,
    get: function (path) { return request(path, {method: 'GET'}); },
    post: function (path, body) { return request(path, {method: 'POST', body: body}); },
    patch: function (path, body) { return request(path, {method: 'PATCH', body: body}); },
    remove: function (path) { return request(path, {method: 'DELETE'}); }
  };
})();
