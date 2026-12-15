/* ============================================================
   Real-time layer (ASP.NET Core SignalR).
   Inactive until APP_CONFIG.SIGNALR_HUB_URL is set by the backend team.
   Events: ReceiveMessage, ReceiveNotification.
   Dynamic content is inserted with createElement/textContent only.
   ============================================================ */
(function () {
  'use strict';
  var EVENTS = {message: 'ReceiveMessage', notification: 'ReceiveNotification'};
  var connection = null;
  var starting = null;

  function hubUrl() {
    if (window.APP_CONFIG && window.APP_CONFIG.DEMO_MODE) return '';
    return String((window.APP_CONFIG && window.APP_CONFIG.SIGNALR_HUB_URL) || '').trim();
  }
  function isConfigured() { return Boolean(hubUrl()); }
  function token() {
    try { return window.localStorage.getItem(window.APP_CONFIG.TOKEN_KEY) || ''; }
    catch (error) { return ''; }
  }
  function loadLibrary() {
    if (window.signalR) return Promise.resolve(window.signalR);
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@microsoft/signalr@8.0.0/dist/browser/signalr.min.js';
      script.async = true;
      script.onload = function () { resolve(window.signalR); };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  function appendChatMessage(message) {
    var box = document.getElementById('chat-messages');
    if (!box || !message) return;
    var empty = box.querySelector('p');
    if (empty && box.childNodes.length === 1) empty.remove();
    var mine = message.mine === true || message.fromCurrentUser === true;
    var bubble = document.createElement('div');
    bubble.className = 'chat-bubble ' + (mine ? 'chat-me' : 'chat-other');
    bubble.textContent = message.body || message.text || message.message || '';
    box.appendChild(bubble);
    box.scrollTop = box.scrollHeight;
  }
  function bumpNotificationBadges() {
    document.querySelectorAll('.notification-count').forEach(function (badge) {
      var count = parseInt(badge.textContent, 10);
      count = isNaN(count) ? 1 : count + 1;
      badge.textContent = String(count);
      badge.classList.remove('hidden');
    });
  }
  function prependNotification(notification) {
    bumpNotificationBadges();
    var list = document.querySelector('[data-render="notifications"]');
    if (!list || !notification) return;
    var empty = list.querySelector('.state-box');
    if (empty) empty.remove();
    var card = document.createElement('article');
    card.className = 'card p-6 flex gap-6 !border-blue-200 bg-blue-50';
    var iconWrap = document.createElement('span');
    iconWrap.className = 'icon-box shrink-0';
    var icon = document.createElement('i');
    icon.className = (notification.icon || 'ri-notification-3-line') + ' text-brand-600';
    icon.setAttribute('aria-hidden', 'true');
    iconWrap.appendChild(icon);
    var body = document.createElement('div');
    body.className = 'flex-1';
    var title = document.createElement('h3');
    title.className = 'font-bold text-slate-900';
    title.textContent = notification.title || '';
    body.appendChild(title);
    if (notification.body || notification.message) {
      var text = document.createElement('p');
      text.className = 'muted mt-2';
      text.textContent = notification.body || notification.message;
      body.appendChild(text);
    }
    card.appendChild(iconWrap);
    card.appendChild(body);
    list.insertBefore(card, list.firstChild);
  }
  function handleMessage(message) {
    appendChatMessage(message);
    document.dispatchEvent(new CustomEvent('realtime-message', {detail: message}));
  }
  function handleNotification(notification) {
    prependNotification(notification);
    document.dispatchEvent(new CustomEvent('realtime-notification', {detail: notification}));
  }
  function start() {
    if (!isConfigured()) return Promise.resolve(null);
    if (connection) return Promise.resolve(connection);
    if (starting) return starting;
    starting = loadLibrary().then(function (signalR) {
      if (!signalR) return null;
      connection = new signalR.HubConnectionBuilder()
        .withUrl(hubUrl(), {accessTokenFactory: token})
        .withAutomaticReconnect()
        .build();
      connection.on(EVENTS.message, handleMessage);
      connection.on(EVENTS.notification, handleNotification);
      return connection.start().then(function () { return connection; });
    }).catch(function () {
      connection = null;
      return null;
    }).finally(function () { starting = null; });
    return starting;
  }
  function stop() {
    if (!connection) return Promise.resolve();
    var current = connection;
    connection = null;
    return current.stop().catch(function () {});
  }

  window.Realtime = {
    events: EVENTS,
    isConfigured: isConfigured,
    start: start,
    stop: stop
  };
  document.addEventListener('DOMContentLoaded', function () { start(); });
})();
