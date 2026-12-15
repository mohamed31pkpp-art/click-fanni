/* Session, role classification and early route guard.
   Loaded in <head> so protected content never flashes to a guest.
   This is navigation protection only; the backend must enforce
   JWT authentication and role authorization on every endpoint. */
(function () {
  'use strict';

  var TOKEN_KEY = 'clickFanniToken';
  var USER_KEY = 'clickFanniUser';

  var PUBLIC_PAGES = [
    'index.html', 'account-type.html', 'register-client.html',
    'register-technician.html', 'login.html', 'forgot-password.html',
    'download-app.html', 'about.html', 'faq.html', 'contact.html',
    'terms.html', 'privacy.html', '404.html'
  ];
  var CLIENT_PAGES = [
    'client-home.html', 'services.html', 'service-details.html',
    'technicians.html', 'technician-profile.html', 'booking.html',
    'location.html', 'payment.html', 'tracking.html',
    'rating.html', 'client-orders.html', 'client-order-details.html',
    'profile.html'
  ];
  var TECHNICIAN_PAGES = [
    'technician-home.html', 'nearby-orders.html',
    'technician-order-details.html', 'task-execution.html',
    'schedule.html', 'orders-history.html', 'technician-earnings.html',
    'transactions.html', 'technician-stats.html', 'technician-settings.html'
  ];
  var SHARED_PAGES = [
    'chat.html', 'notifications.html', 'settings.html', 'invoice.html', 'support.html'
  ];
  var AUTH_ENTRY_PAGES = [
    'account-type.html', 'register-client.html', 'register-technician.html',
    'login.html', 'forgot-password.html'
  ];

  function storage() {
    try { return window.localStorage; } catch (error) { return null; }
  }
  function normalizeRole(role) {
    var value = String(role || '').trim().toLowerCase();
    if (value === 'customer' || value === 'client') return 'customer';
    if (value === 'technician') return 'technician';
    return '';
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
  function currentUser() {
    var user = rawUser();
    if (!token() || !user || !normalizeRole(user.role)) return null;
    return user;
  }
  function role() {
    var user = currentUser();
    return user ? normalizeRole(user.role) : '';
  }
  function roleHome(value) {
    var normalized = normalizeRole(value || role());
    if (normalized === 'customer') return 'client-home.html';
    if (normalized === 'technician') return 'technician-home.html';
    return 'index.html';
  }
  function pageName(path) {
    var clean = String(path || '').split('?')[0].split('#')[0];
    var name = clean.substring(clean.lastIndexOf('/') + 1);
    return name || 'index.html';
  }
  function accessFor(page) {
    var name = pageName(page);
    if (PUBLIC_PAGES.indexOf(name) !== -1) return 'public';
    if (CLIENT_PAGES.indexOf(name) !== -1) return 'customer';
    if (TECHNICIAN_PAGES.indexOf(name) !== -1) return 'technician';
    if (SHARED_PAGES.indexOf(name) !== -1) return 'authenticated';
    return 'unknown';
  }
  function canAccess(page, value) {
    var access = accessFor(page);
    var normalized = normalizeRole(value || role());
    if (access === 'public') return true;
    if (!normalized) return false;
    if (access === 'authenticated') return true;
    return access === normalized;
  }
  function safeNext(value, valueRole) {
    if (!value) return '';
    var next = String(value).trim();
    try { next = decodeURIComponent(next); } catch (error) { return ''; }
    if (!/^[a-z0-9-]+\.html(?:\?[^#\s]*)?$/i.test(next)) return '';
    if (next.indexOf('//') !== -1 || next.indexOf('\\') !== -1) return '';
    return canAccess(next, valueRole) && accessFor(next) !== 'public' ? next : '';
  }
  function saveSession(newToken, user) {
    var normalized = user && normalizeRole(user.role);
    if (!newToken || !user || !normalized) {
      clearSession();
      return false;
    }
    var store = storage();
    if (!store) return false;
    store.setItem(TOKEN_KEY, newToken);
    store.setItem(USER_KEY, JSON.stringify(user));
    return true;
  }
  function profilePage(value) {
    var normalized = normalizeRole(value || role());
    if (normalized === 'customer') return 'profile.html';
    if (normalized === 'technician') return 'technician-settings.html';
    return 'login.html';
  }
  function updateSessionUser(user) {
    var current = currentUser();
    if (!current || !user || normalizeRole(user.role || current.role) !== normalizeRole(current.role)) return current;
    var merged = Object.assign({}, current, user);
    merged.name = merged.fullName || merged.name;
    var store = storage();
    if (store) store.setItem(USER_KEY, JSON.stringify(merged));
    return merged;
  }
  function loginUrl(next) {
    return 'login.html' + (next ? '?next=' + encodeURIComponent(next) : '');
  }
  function guard() {
    var page = pageName(window.location.pathname);
    var access = accessFor(page);
    var user = currentUser();
    var currentRole = user ? normalizeRole(user.role) : '';

    /* A stored Admin/unknown session is never valid on this site. */
    if (!user && (token() || rawUser())) clearSession();

    if (access === 'unknown') {
      window.location.replace(roleHome(currentRole));
      return false;
    }
    if (user && AUTH_ENTRY_PAGES.indexOf(page) !== -1) {
      var next = safeNext(new URLSearchParams(window.location.search).get('next'), currentRole);
      window.location.replace(next || roleHome(currentRole));
      return false;
    }
    if (access === 'public') return true;
    if (!user) {
      var target = page + window.location.search;
      window.location.replace(loginUrl(target));
      return false;
    }
    if (!canAccess(page, currentRole)) {
      var previewId = new URLSearchParams(window.location.search).get('id');
      var ownPublicPreview = page === 'technician-profile.html' && currentRole === 'technician' &&
        previewId && String(previewId) === String(user.id);
      if (!ownPublicPreview) {
        window.location.replace(roleHome(currentRole));
        return false;
      }
    }
    return true;
  }

  window.Auth = {
    TOKEN_KEY: TOKEN_KEY,
    USER_KEY: USER_KEY,
    PUBLIC_PAGES: PUBLIC_PAGES.slice(),
    CLIENT_PAGES: CLIENT_PAGES.slice(),
    TECHNICIAN_PAGES: TECHNICIAN_PAGES.slice(),
    SHARED_PAGES: SHARED_PAGES.slice(),
    normalizeRole: normalizeRole,
    currentUser: currentUser,
    role: role,
    roleHome: roleHome,
    accessFor: accessFor,
    canAccess: canAccess,
    safeNext: safeNext,
    saveSession: saveSession,
    profilePage: profilePage,
    updateSessionUser: updateSessionUser,
    clearSession: clearSession,
    loginUrl: loginUrl,
    guard: guard
  };

  guard();
})();
