/* Admin session and early route guard for the separate dashboard.
   Loaded in <head> so protected content never flashes to a guest.
   Only the Admin role may enter; Customer/Technician sessions from
   the public site are never accepted here (separate storage keys).
   This is navigation protection only; the backend must enforce JWT
   authentication and the Admin role on every /admin endpoint. */
(function () {
  'use strict';

  var TOKEN_KEY = 'clickFanniAdminToken';
  var USER_KEY = 'clickFanniAdminUser';
  var PUBLIC_PAGES = ['login.html', '404.html'];

  function storage() {
    try { return window.localStorage; } catch (error) { return null; }
  }
  function rawUser() {
    var store = storage();
    if (!store) return null;
    try { return JSON.parse(store.getItem(USER_KEY) || 'null'); }
    catch (error) { return null; }
  }
  function token() {
    var store = storage();
    return store ? store.getItem(TOKEN_KEY) : null;
  }
  function clearSession() {
    var store = storage();
    if (!store) return;
    store.removeItem(TOKEN_KEY);
    store.removeItem(USER_KEY);
  }
  function isAdmin(user) {
    return Boolean(user && String(user.role || '').trim().toLowerCase() === 'admin');
  }
  function currentUser() {
    var user = rawUser();
    if (!token() || !isAdmin(user)) return null;
    return user;
  }
  function role() {
    return currentUser() ? 'admin' : '';
  }
  function pageName(path) {
    var clean = String(path || '').split('?')[0].split('#')[0];
    var name = clean.substring(clean.lastIndexOf('/') + 1);
    return name || 'index.html';
  }
  function accessFor(page) {
    return PUBLIC_PAGES.indexOf(pageName(page)) !== -1 ? 'public' : 'admin';
  }
  function saveSession(newToken, user) {
    if (!newToken || !isAdmin(user)) {
      clearSession();
      return false;
    }
    var store = storage();
    if (!store) return false;
    store.setItem(TOKEN_KEY, newToken);
    store.setItem(USER_KEY, JSON.stringify(user));
    return true;
  }
  function updateSessionUser(user) {
    var current = currentUser();
    if (!current || !isAdmin(user)) return current;
    var merged = Object.assign({}, current, user);
    merged.name = merged.fullName || merged.name;
    var store = storage();
    if (store) store.setItem(USER_KEY, JSON.stringify(merged));
    return merged;
  }
  function loginUrl(next) {
    return 'login.html' + (next ? '?next=' + encodeURIComponent(next) : '');
  }
  function safeNext(value) {
    if (!value) return '';
    var next = String(value).trim();
    try { next = decodeURIComponent(next); } catch (error) { return ''; }
    if (!/^index\.html(?:#[a-z-]+)?$/.test(next)) return '';
    return next;
  }
  function guard() {
    var page = pageName(window.location.pathname);
    var user = currentUser();
    /* A stored non-admin session is never valid on the dashboard. */
    if (!user && (token() || rawUser())) clearSession();
    if (page === 'login.html' && user) {
      var next = safeNext(new URLSearchParams(window.location.search).get('next'));
      window.location.replace(next || 'index.html');
      return false;
    }
    if (accessFor(page) === 'public') return true;
    if (!user) {
      var hash = window.location.hash || '';
      window.location.replace(loginUrl(page + hash));
      return false;
    }
    return true;
  }

  window.Auth = {
    TOKEN_KEY: TOKEN_KEY,
    USER_KEY: USER_KEY,
    currentUser: currentUser,
    role: role,
    roleHome: function () { return 'index.html'; },
    profilePage: function () { return 'index.html#settings'; },
    accessFor: accessFor,
    canAccess: function (page) {
      return accessFor(page) === 'public' || Boolean(currentUser());
    },
    safeNext: safeNext,
    saveSession: saveSession,
    updateSessionUser: updateSessionUser,
    clearSession: clearSession,
    loginUrl: loginUrl,
    guard: guard
  };

  guard();
})();
