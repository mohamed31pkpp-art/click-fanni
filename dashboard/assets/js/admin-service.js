/* Admin API service layer only. Never reads or writes the DOM.
   Every call goes through Api.request: in DEMO_MODE it is served
   by the shared demo database (same key/collections as the public
   site); with DEMO_MODE false it becomes a real fetch to
   API_BASE_URL + '/admin/...' with the admin JWT. See docs/API.md. */
(function () {
  'use strict';

  function qs(params) {
    var parts = [];
    Object.keys(params || {}).forEach(function (key) {
      var value = params[key];
      if (value === undefined || value === null || value === '') return;
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }
  var get = function (path) { return window.Api.get(path); };
  var post = function (path, body) { return window.Api.post(path, body || {}); };
  var patch = function (path, body) { return window.Api.patch(path, body || {}); };
  var remove = function (path) { return window.Api.remove(path); };

  window.AdminService = {
    login: function (email, password) {
      return post('/admin/auth/login', {email: email, password: password});
    },
    logout: function () { return post('/admin/auth/logout', {}); },
    me: function () { return get('/admin/me'); },
    overview: function () { return get('/admin/overview'); },

    orders: function (filters) { return get('/admin/orders' + qs(filters)); },
    order: function (id) { return get('/admin/orders/' + id); },
    setOrderStatus: function (id, status, reason) {
      return patch('/admin/orders/' + id + '/status', {status: status, reason: reason || ''});
    },
    assignOrder: function (id, technicianId) {
      return patch('/admin/orders/' + id + '/assign', {technicianId: technicianId});
    },
    cancelOrder: function (id, reason) {
      return post('/admin/orders/' + id + '/cancel', {reason: reason || ''});
    },

    customers: function (filters) { return get('/admin/customers' + qs(filters)); },
    customer: function (id) { return get('/admin/customers/' + id); },
    setCustomerStatus: function (id, accountStatus) {
      return patch('/admin/customers/' + id + '/status', {accountStatus: accountStatus});
    },

    technicians: function (filters) { return get('/admin/technicians' + qs(filters)); },
    technician: function (id) { return get('/admin/technicians/' + id); },
    setTechnicianStatus: function (id, accountStatus) {
      return patch('/admin/technicians/' + id + '/status', {accountStatus: accountStatus});
    },
    setTechnicianIdentity: function (id, identityStatus) {
      return patch('/admin/technicians/' + id + '/identity', {identityStatus: identityStatus});
    },
    setTechnicianAvailability: function (id, isAvailable) {
      return patch('/admin/technicians/' + id + '/availability', {isAvailable: isAvailable});
    },

    services: function (filters) { return get('/admin/services' + qs(filters)); },
    createService: function (data) { return post('/admin/services', data); },
    updateService: function (id, data) { return patch('/admin/services/' + id, data); },
    deleteService: function (id) { return remove('/admin/services/' + id); },

    offers: function (filters) { return get('/admin/offers' + qs(filters)); },
    payments: function (filters) { return get('/admin/payments' + qs(filters)); },
    transactions: function (filters) { return get('/admin/transactions' + qs(filters)); },

    withdrawals: function (filters) { return get('/admin/withdrawals' + qs(filters)); },
    decideWithdrawal: function (id, decision) {
      return patch('/admin/withdrawals/' + id, {decision: decision});
    },

    complaints: function (filters) { return get('/admin/complaints' + qs(filters)); },
    replyComplaint: function (id, message, status) {
      return post('/admin/complaints/' + id + '/replies', {message: message, status: status});
    },
    setComplaintStatus: function (id, status) {
      return patch('/admin/complaints/' + id + '/status', {status: status});
    },

    reviews: function (filters) { return get('/admin/reviews' + qs(filters)); },
    deleteReview: function (id) { return remove('/admin/reviews/' + id); },

    notifications: function (filters) { return get('/admin/notifications' + qs(filters)); },
    sendNotification: function (data) { return post('/admin/notifications', data); },

    reports: function (filters) { return get('/admin/reports' + qs(filters)); },
    settings: function () { return get('/admin/settings'); },
    updateSettings: function (data) { return patch('/admin/settings', data); }
  };
})();
