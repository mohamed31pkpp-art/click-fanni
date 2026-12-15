/* Safe DOM construction helpers.
   All dynamic text goes through textContent; no HTML string parsing anywhere. */
(function () {
  'use strict';

  function append(parent, children) {
    (Array.isArray(children) ? children : [children]).forEach(function (child) {
      if (child === null || child === undefined || child === false) return;
      parent.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return parent;
  }

  function el(tag, options, children) {
    options = options || {};
    var node = document.createElement(tag);
    if (options.className) node.className = options.className;
    if (options.text !== undefined) node.textContent = options.text;
    if (options.attrs) Object.keys(options.attrs).forEach(function (name) {
      var value = options.attrs[name];
      if (value !== null && value !== undefined && value !== false) node.setAttribute(name, value === true ? '' : String(value));
    });
    if (options.dataset) Object.keys(options.dataset).forEach(function (name) { node.dataset[name] = String(options.dataset[name]); });
    if (options.on) Object.keys(options.on).forEach(function (name) { node.addEventListener(name, options.on[name]); });
    ['type', 'name', 'value', 'placeholder', 'href', 'src', 'alt', 'rows', 'min', 'max', 'step', 'accept', 'autocomplete', 'autocorrect', 'autocapitalize', 'spellcheck', 'disabled', 'checked', 'selected', 'readOnly', 'required', 'id', 'htmlFor'].forEach(function (name) {
      if (options[name] !== undefined) node[name] = options[name];
    });
    if (options.style) node.setAttribute('style', options.style);
    if (options.onclick) node.addEventListener('click', options.onclick);
    Object.keys(options).forEach(function (name) {
      if (name.indexOf('aria-') === 0 || name.indexOf('data-') === 0) node.setAttribute(name, String(options[name]));
    });
    if (children !== undefined) append(node, children);
    return node;
  }

  function icon(name, className) {
    return el('i', {className: name + ' ' + (className || 'text-slate-500'), attrs: {'aria-hidden': 'true'}});
  }

  function iconText(name, text, className) {
    return el('span', {className: 'inline-flex items-center gap-2 ' + (className || '')}, [icon(name), document.createTextNode(text)]);
  }

  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); return node; }

  function skeletonCard() {
    return el('article', {className: 'card p-6', attrs: {'aria-hidden': 'true'}}, [
      el('div', {className: 'flex items-start justify-between gap-6'}, [
        el('div', {className: 'skeleton w-14 h-14 aspect-square rounded-2xl'}),
        el('div', {className: 'skeleton w-20 h-6 rounded-full'})
      ]),
      el('div', {className: 'skeleton h-6 w-3/4 mt-6'}),
      el('div', {className: 'skeleton h-4 w-full mt-4'}),
      el('div', {className: 'skeleton h-4 w-2/3 mt-2'}),
      el('div', {className: 'flex justify-between gap-6 mt-6'}, [
        el('div', {className: 'skeleton h-10 w-24 rounded-full'}),
        el('div', {className: 'skeleton h-10 w-28 rounded-full'})
      ])
    ]);
  }

  function loading(container, count) {
    clear(container);
    container.setAttribute('aria-busy', 'true');
    var label = el('p', {className: 'sr-only', text: window.I18n.t('جاري تحميل البيانات...'), attrs: {role: 'status'}});
    container.appendChild(label);
    for (var i = 0; i < (count || 3); i += 1) container.appendChild(skeletonCard());
  }

  function state(container, kind, message, onRetry, actions) {
    clear(container);
    container.removeAttribute('aria-busy');
    var isError = kind === 'error';
    var box = el('div', {
      className: 'card state-box',
      attrs: {role: isError ? 'alert' : 'status'}
    }, [
      el('span', {className: 'icon-box mx-auto'}, [
        icon(isError ? 'ri-error-warning-line' : 'ri-inbox-line', 'text-slate-400')
      ]),
      el('h3', {className: 'font-bold text-slate-900 text-lg mt-4', text: window.I18n.t(isError ? 'تعذر تحميل البيانات' : 'لا توجد بيانات لعرضها')}),
      el('p', {className: 'muted mt-2 max-w-xl mx-auto', text: window.I18n.t(message || (isError ? 'حدث خطأ غير متوقع. حاول مرة أخرى.' : 'لا توجد نتائج مطابقة حاليًا.'))})
    ]);
    var actionRow = el('div', {className: 'flex flex-wrap justify-center gap-2 mt-6'});
    if (isError && onRetry) {
      actionRow.appendChild(el('button', {
        className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'},
        on: {click: onRetry}
      }, [icon('ri-refresh-line', 'text-white'), document.createTextNode(window.I18n.t('إعادة المحاولة'))]));
    }
    (actions || []).forEach(function (action) {
      actionRow.appendChild(el('a', {
        className: 'btn ' + (action.primary ? 'btn-primary' : 'btn-outline') + ' transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {href: action.href},
        text: window.I18n.t(action.label)
      }));
    });
    if (actionRow.childNodes.length) box.appendChild(actionRow);
    container.appendChild(box);
  }

  var busyOriginals = new WeakMap();
  function setBusy(button, busy, busyText) {
    if (!button) return;
    if (busy) {
      if (!busyOriginals.has(button)) {
        busyOriginals.set(button, Array.prototype.map.call(button.childNodes, function (node) {
          return node.cloneNode(true);
        }));
      }
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      clear(button);
      append(button, [icon('ri-loader-4-line', 'animate-spin text-current'), document.createTextNode(window.I18n.t(busyText || 'جاري التنفيذ...'))]);
    } else {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      clear(button);
      var originals = busyOriginals.get(button) || [];
      originals.forEach(function (node) { button.appendChild(node.cloneNode(true)); });
      if (window.I18n) window.I18n.translateTree(button);
    }
  }

  window.Dom = {
    el: el,
    append: append,
    clear: clear,
    icon: icon,
    iconText: iconText,
    loading: loading,
    skeletonCard: skeletonCard,
    empty: function (container, message, actions) { state(container, 'empty', message, null, actions); },
    error: function (container, message, onRetry, actions) { state(container, 'error', message, onRetry, actions); },
    setBusy: setBusy
  };
})();
