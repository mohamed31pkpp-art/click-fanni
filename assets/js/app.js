/* Generic controllers: forms, tabs, filtering, actions and rating.
   Data access goes through Api; dynamic DOM goes through Dom/UI.
   No local business data is created here. */
(function () {
  'use strict';
  var el = window.Dom.el;
  var t = function (source) { return window.I18n.t(source); };

  // Keep only language + the real session returned after sign-in.
  try {
    var allowedKeys = [window.APP_CONFIG.LANGUAGE_KEY, window.APP_CONFIG.TOKEN_KEY, window.APP_CONFIG.USER_KEY];
    Object.keys(window.localStorage).forEach(function (key) {
      if (key.indexOf('clickFanni') === 0 && allowedKeys.indexOf(key) === -1) {
        window.localStorage.removeItem(key);
      }
    });
  } catch (error) { /* storage may be unavailable */ }

  function query(name) { return new URLSearchParams(location.search).get(name) || ''; }

  function applyLogo() {
    var logo = window.ClickFanniLogoDataUri;
    if (!logo) return;
    document.querySelectorAll('[data-logo-image]').forEach(function (image) { image.src = logo; });
    document.querySelectorAll('[data-logo-favicon]').forEach(function (link) { link.href = logo; });
  }
  applyLogo();

  function normalizePayload(form, data) {
    delete data.locationQuery;
    delete data.serviceQuery;
    if (form.id === 'booking-form') {
      var technicianId = query('technicianId');
      delete data.technicianId;
      data.TechnicianId = technicianId
        ? (/^\d+$/.test(technicianId) ? Number(technicianId) : technicianId)
        : null;
    }
    return data;
  }
  function formData(form) {
    var data = {};
    new FormData(form).forEach(function (value, key) {
      if (value instanceof File) return;
      var field = form.elements[key];
      if (field && field.dataset && field.dataset.valueType === 'int' && value !== '') {
        value = parseInt(value, 10);
      }
      if (data[key] !== undefined) {
        if (!Array.isArray(data[key])) data[key] = [data[key]];
        data[key].push(value);
      } else data[key] = value;
    });
    form.querySelectorAll('input[type="checkbox"]').forEach(function (checkbox) {
      if (checkbox.name && data[checkbox.name] === undefined && checkbox.value === 'on') {
        data[checkbox.name] = false;
      }
    });
    return normalizePayload(form, data);
  }
  function requestBody(form) {
    var fileInputs = Array.prototype.slice.call(form.querySelectorAll('input[type="file"]'));
    var hasFile = fileInputs.some(function (input) {
      return input.files && input.files.length && input.files[0].size > 0;
    });
    var forceMultipart = form.dataset.encoding === 'multipart' ||
      (form.getAttribute('enctype') || '').toLowerCase() === 'multipart/form-data';
    if (!hasFile && !forceMultipart) return formData(form);
    var data = formData(form);
    var body = new FormData();
    Object.keys(data).forEach(function (key) {
      var value = data[key];
      if (value === null || value === undefined) {
        if (key === 'TechnicianId') body.append(key, '');
        return;
      }
      if (Array.isArray(value)) value.forEach(function (item) { body.append(key, String(item)); });
      else body.append(key, String(value));
    });
    fileInputs.forEach(function (input) {
      if (input.files && input.files.length && input.files[0].size > 0) {
        body.append(input.name, input.files[0], input.files[0].name);
      }
    });
    return body;
  }
  function markInvalid(field, invalid) {
    field.classList.toggle('!border-red-400', invalid);
    if (invalid) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }
  function validate(form) {
    var valid = true;
    var firstInvalid = null;
    form.querySelectorAll('[required]').forEach(function (field) {
      var invalid = field.type === 'checkbox' ? !field.checked : !String(field.value || '').trim();
      markInvalid(field, invalid);
      if (invalid) {
        valid = false;
        if (!firstInvalid && field.type !== 'hidden') firstInvalid = field;
      }
    });
    form.querySelectorAll('input[type="tel"]').forEach(function (field) {
      var invalid = Boolean(field.value) && !/^01[0-9]{9}$/.test(field.value.replace(/\s/g, ''));
      if (invalid) {
        markInvalid(field, true); valid = false; firstInvalid = firstInvalid || field;
        window.UI.toast('رقم الهاتف يجب أن يكون 11 رقمًا ويبدأ بـ 01', true);
      }
    });
    form.querySelectorAll('[data-national-id]').forEach(function (field) {
      var invalid = Boolean(field.value) && !/^[0-9]{14}$/.test(field.value);
      if (invalid) {
        markInvalid(field, true); valid = false; firstInvalid = firstInvalid || field;
        window.UI.toast('الرقم القومي يجب أن يكون 14 رقمًا', true);
      }
    });
    var ratingInput = form.querySelector('input[name="rating"][required]');
    if (ratingInput && !ratingInput.value) {
      valid = false;
      window.UI.toast('اختر تقييمًا بالنجوم أولًا', true);
      firstInvalid = firstInvalid || form.querySelector('.star-btn');
    }
    if (!valid) {
      window.UI.toast('من فضلك أكمل الحقول المطلوبة بشكل صحيح', true);
      if (firstInvalid) firstInvalid.focus();
    }
    return valid;
  }
  function updateEmptyState(items) {
    if (!items.length) return;
    var parent = items[0].parentElement;
    if (!parent) return;
    var state = parent.querySelector(':scope > .filter-empty-state');
    var anyVisible = items.some(function (item) { return !item.classList.contains('hidden'); });
    if (anyVisible) { if (state) state.remove(); return; }
    if (!state) {
      state = el('div', {className: 'card state-box filter-empty-state', attrs: {role: 'status'}}, [
        el('span', {className: 'icon-box mx-auto'}, [window.Dom.icon('ri-inbox-line', 'text-slate-400')]),
        el('h3', {className: 'font-bold text-slate-900 text-lg mt-4', text: t('لا توجد بيانات لعرضها')}),
        el('p', {className: 'muted mt-2', text: t('لا توجد نتائج مطابقة حاليًا.')})
      ]);
      parent.appendChild(state);
    }
  }
  function resultId(result) {
    if (!result || typeof result !== 'object') return '';
    return result.id || result.orderId || result.requestId ||
      (result.item && result.item.id) || (result.order && result.order.id) || '';
  }
  function resolveTemplate(template, result) {
    if (!template) return '';
    var id = resultId(result) || query('id') || query('orderId');
    return template.replace(/\{id\}/g, encodeURIComponent(id));
  }

  document.addEventListener('submit', function (event) {
    var form = event.target.closest('form[data-api-form]');
    if (!form) return;
    event.preventDefault();
    if (form.dataset.submitting === 'true') return;
    if (form.dataset.requiresId === 'true' && !(query('id') || query('orderId'))) {
      window.UI.toast('رابط الطلب غير مكتمل. افتح الصفحة من طلب موجود في حسابك.', true);
      return;
    }
    if (!validate(form)) return;
    var endpoint = resolveTemplate(form.dataset.endpoint || form.getAttribute('action') || '', null);
    if (!endpoint || endpoint.indexOf('{id}') !== -1) {
      window.UI.toast('رابط الطلب غير مكتمل. افتح الصفحة من طلب موجود في حسابك.', true);
      return;
    }
    var method = (form.dataset.method || 'POST').toUpperCase();
    var data = formData(form);
    var button = form.querySelector('[type="submit"]');
    form.dataset.submitting = 'true';
    form.setAttribute('aria-busy', 'true');
    window.Dom.setBusy(button, true, 'جاري الإرسال...');
    window.Api.request(endpoint, {method: method, body: requestBody(form)}).then(function (result) {
      result = result || {};
      if (form.id === 'login-form') {
        var user = result.user || (result.data && result.data.user);
        var token = result.token || result.accessToken || (result.data && result.data.token);
        if (!token || !user || !user.role) {
          throw new Error('تعذر تسجيل الدخول حاليًا. حاول مرة أخرى لاحقًا.');
        }
        localStorage.setItem(window.APP_CONFIG.TOKEN_KEY, token);
        localStorage.setItem(window.APP_CONFIG.USER_KEY, JSON.stringify(user));
      }
      window.UI.toast(form.dataset.success || result.message || 'تم بنجاح');
      var redirect = '';
      if (form.id === 'login-form') {
        var role = String(JSON.parse(localStorage.getItem(window.APP_CONFIG.USER_KEY) || '{}').role || '').toLowerCase();
        redirect = role === 'admin' ? 'admin-dashboard.html' :
          (role === 'technician' ? 'technician-home.html' : 'client-orders.html');
      } else if (form.id === 'location-form') {
        redirect = 'booking.html?location=' + encodeURIComponent(data.locationId || '');
      } else if (form.dataset.redirectTemplate) {
        redirect = resolveTemplate(form.dataset.redirectTemplate, result);
      } else if (form.dataset.redirect) {
        redirect = form.dataset.redirect;
      }
      document.dispatchEvent(new CustomEvent('api-form-success', {detail: {form: form, data: data, result: result}}));
      if (form.dataset.reset !== undefined) form.reset();
      if (redirect) setTimeout(function () { location.href = redirect; }, 650);
    }).catch(function (error) {
      window.UI.toast(error.message || 'حدث خطأ', true);
    }).finally(function () {
      delete form.dataset.submitting;
      form.removeAttribute('aria-busy');
      window.Dom.setBusy(button, false);
    });
  });

  function runAction(button, promise, onSuccess) {
    if (button.disabled) return Promise.resolve();
    window.Dom.setBusy(button, true);
    return promise.then(onSuccess).catch(function (error) {
      window.UI.toast(error.message || 'حدث خطأ', true);
    }).finally(function () { window.Dom.setBusy(button, false); });
  }

  document.addEventListener('click', function (event) {
    var tab = event.target.closest('[data-tab]');
    if (tab) {
      var group = tab.closest('[data-tabs]') || document;
      group.querySelectorAll('[data-tab]').forEach(function (button) {
        var active = button === tab;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.querySelectorAll('[data-tab-panel]').forEach(function (panel) {
        panel.classList.toggle('hidden', panel.dataset.tabPanel !== tab.dataset.tab && tab.dataset.tab !== 'all');
      });
      var items = Array.prototype.slice.call(document.querySelectorAll('[data-filter-item],[data-order-card],[data-transaction],[data-schedule-item]'));
      items.forEach(function (item) {
        var match = tab.dataset.tab === 'all' || item.dataset.filterItem === tab.dataset.tab ||
          item.dataset.status === tab.dataset.tab || item.dataset.category === tab.dataset.tab || item.dataset.type === tab.dataset.tab;
        item.classList.toggle('hidden', !match);
      });
      updateEmptyState(items);
    }

    var actionNode = event.target.closest('[data-action]');
    if (!actionNode) return;
    var action = actionNode.dataset.action;
    if (action === 'logout') {
      window.UI.openModal({
        title: 'تسجيل الخروج',
        body: 'هل تريد تسجيل الخروج؟',
        confirmText: 'تسجيل الخروج',
        danger: true,
        onConfirm: function () {
          var finish = function () {
            localStorage.removeItem(window.APP_CONFIG.TOKEN_KEY);
            localStorage.removeItem(window.APP_CONFIG.USER_KEY);
            window.UI.toast('تم تسجيل الخروج');
            setTimeout(function () { location.href = 'index.html'; }, 500);
          };
          if (!window.Api.isConfigured()) { finish(); return Promise.resolve(); }
          return window.Api.post('/auth/logout', {}).then(finish).catch(finish);
        }
      });
    }
    if (action === 'toast') window.UI.toast(actionNode.dataset.message || 'تم');
    if (action === 'app-download' || action === 'store-download') {
      var kind = actionNode.dataset.download || (actionNode.dataset.store === 'ios' ? 'app-store' : 'google-play');
      var downloadUrl = kind === 'apk' ? window.APP_CONFIG.APK_DOWNLOAD_URL
        : (kind === 'app-store' ? window.APP_CONFIG.APP_STORE_URL : window.APP_CONFIG.GOOGLE_PLAY_URL);
      if (downloadUrl) window.open(downloadUrl, '_blank', 'noopener,noreferrer');
      else if (kind === 'app-store') window.UI.toast('نسخة iOS متاحة قريبًا. يمكنك استخدام الموقع الآن.');
      else window.UI.toast('متاح بنسخة تجريبية APK قريبًا');
    }
    if (action === 'geolocation') {
      if (!navigator.geolocation) {
        window.UI.toast('المتصفح لا يدعم تحديد الموقع الحالي.', true);
        return;
      }
      window.Dom.setBusy(actionNode, true, 'جاري تحديد الموقع...');
      navigator.geolocation.getCurrentPosition(function (position) {
        var latitude = document.querySelector('[name="latitude"]');
        var longitude = document.querySelector('[name="longitude"]');
        if (latitude) latitude.value = position.coords.latitude;
        if (longitude) longitude.value = position.coords.longitude;
        window.Dom.setBusy(actionNode, false);
        window.UI.toast('تم الحصول على إحداثيات موقعك الحالي. اختر المنطقة وأكمل العنوان التفصيلي.');
      }, function () {
        window.Dom.setBusy(actionNode, false);
        window.UI.toast('تعذر الحصول على موقعك الحالي. اختر المنطقة يدويًا من القائمة.', true);
      }, {enableHighAccuracy: true, timeout: 10000});
    }
    if (action === 'mark-all-read') {
      runAction(actionNode, window.Api.patch('/notifications/read-all', {}), function () {
        document.dispatchEvent(new CustomEvent('notifications-updated'));
        window.UI.toast('تم تحديد كل الإشعارات كمقروءة');
      });
    }
    if (action === 'order-status') {
      var orderId = actionNode.dataset.id || query('id') || query('orderId');
      if (!orderId) {
        window.UI.toast('رابط الطلب غير مكتمل. افتح الصفحة من طلب موجود في حسابك.', true);
        return;
      }
      runAction(actionNode, window.Api.patch('/service-requests/' + encodeURIComponent(orderId), {
        status: actionNode.dataset.status
      }), function () {
        window.UI.toast(t('تم تحديث حالة الطلب إلى:') + ' ' + t(actionNode.dataset.statusAr || ''));
        document.dispatchEvent(new CustomEvent('order-updated', {detail: {id: orderId, status: actionNode.dataset.status}}));
        if (actionNode.dataset.redirect) {
          var target = actionNode.dataset.redirect;
          if (target.indexOf('?') === -1 && /(task-execution|invoice|tracking|rating|chat|payment|client-order-details|technician-order-details)\.html$/.test(target)) {
            target += '?id=' + encodeURIComponent(orderId);
          }
          setTimeout(function () { location.href = target; }, 700);
        }
      });
    }
    if (action === 'admin-action') {
      var payload = {};
      try { payload = JSON.parse(actionNode.dataset.payload || '{}'); } catch (error) { payload = {}; }
      runAction(actionNode, window.Api.patch('/admin/' + actionNode.dataset.collection + '/' + encodeURIComponent(actionNode.dataset.id), payload), function () {
        window.UI.toast(actionNode.dataset.message || 'تم تنفيذ الإجراء');
        document.dispatchEvent(new CustomEvent('admin-data-updated'));
      });
    }
    if (action === 'admin-export') {
      runAction(actionNode, window.Api.get('/admin/reports/export'), function (result) {
        if (result && result.downloadUrl) window.open(result.downloadUrl, '_blank', 'noopener,noreferrer');
        else window.UI.toast('تم تجهيز التقرير بنجاح.');
      });
    }
    if (action === 'add-service') {
      var categories = ['سباكة', 'كهرباء', 'تكييف', 'نجارة', 'أجهزة منزلية', 'دهانات', 'تنظيف'];
      var categorySelect = el('select', {className: 'input', attrs: {id: 'new-service-category', name: 'category', required: true, autocomplete: 'off'}},
        [el('option', {attrs: {value: ''}, text: t('اختر...')})].concat(categories.map(function (category) {
          return el('option', {attrs: {value: category}, text: t(category)});
        })));
      var form = el('form', {className: 'grid gap-4', attrs: {novalidate: true}}, [
        el('div', {}, [
          el('label', {className: 'label', attrs: {for: 'new-service-name'}, text: t('اسم الخدمة')}),
          el('input', {className: 'input', attrs: {id: 'new-service-name', name: 'serviceName', required: true, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false'}})
        ]),
        el('div', {}, [
          el('label', {className: 'label', attrs: {for: 'new-service-category'}, text: t('الفئة')}),
          categorySelect
        ]),
        el('div', {}, [
          el('label', {className: 'label', attrs: {for: 'new-service-price'}, text: t('السعر الأساسي (ج.م)')}),
          el('input', {className: 'input', attrs: {id: 'new-service-price', name: 'basePrice', type: 'number', min: '0', required: true}})
        ]),
        el('div', {}, [
          el('label', {className: 'label', attrs: {for: 'new-service-description'}, text: t('وصف الخدمة')}),
          el('textarea', {className: 'input', attrs: {id: 'new-service-description', name: 'desc', rows: '3'}})
        ])
      ]);
      window.UI.openModal({
        title: 'إضافة خدمة جديدة',
        body: form,
        confirmText: 'حفظ الخدمة',
        onConfirm: function () {
          if (!validate(form)) return Promise.reject(new Error(t('من فضلك أكمل الحقول المطلوبة بشكل صحيح')));
          var data = formData(form);
          data.basePrice = Number(data.basePrice || 0);
          return window.Api.post('/admin/services', data).then(function () {
            window.UI.toast('تمت إضافة الخدمة بنجاح');
            document.dispatchEvent(new CustomEvent('admin-service-added'));
          });
        }
      });
    }
    if (action === 'print') window.print();
    if (action === 'copy-code') {
      var code = actionNode.dataset.code || '';
      var done = function () { window.UI.toast(t('تم نسخ الكود:') + ' ' + code); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done).catch(done);
      else done();
    }
  });

  document.addEventListener('input', function (event) {
    var search = event.target.closest('[data-search-target]');
    if (!search) return;
    var queryText = search.value.trim().toLowerCase();
    var items = Array.prototype.slice.call(document.querySelectorAll(search.dataset.searchTarget));
    items.forEach(function (item) {
      var haystack = ((item.dataset.search || '') + ' ' + item.textContent).toLowerCase();
      item.classList.toggle('hidden', Boolean(queryText) && haystack.indexOf(queryText) === -1);
    });
    updateEmptyState(items);
  });
  document.addEventListener('change', function (event) {
    var languageSelect = event.target.closest('[data-language-select]');
    if (languageSelect) {
      window.I18n.setLanguage(languageSelect.value);
      return;
    }
    var filter = event.target.closest('[data-filter-select]');
    if (!filter) return;
    var items = Array.prototype.slice.call(document.querySelectorAll(filter.dataset.filterSelect));
    items.forEach(function (item) {
      var haystack = (item.dataset.category || '') + ' ' + (item.dataset.status || '') + ' ' +
        (item.dataset.location || '') + ' ' + (item.dataset.search || '') + ' ' + item.textContent;
      item.classList.toggle('hidden', filter.value !== 'all' && filter.value !== '' && haystack.indexOf(filter.value) === -1);
    });
    updateEmptyState(items);
  });

  document.addEventListener('click', function (event) {
    var star = event.target.closest('.star-btn');
    if (!star) return;
    var wrap = star.closest('[data-stars]');
    var value = Number(star.dataset.value);
    wrap.querySelectorAll('.star-btn').forEach(function (button) {
      var active = Number(button.dataset.value) <= value;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    var input = wrap.parentElement.querySelector('input[name="rating"]');
    if (input) input.value = value;
    var label = document.getElementById('rating-label');
    if (label) label.textContent = t(['', 'ضعيف', 'تقييم مقبول', 'جيد', 'جيد جدًا', 'ممتاز جدًا!'][value]);
  });

  document.addEventListener('DOMContentLoaded', function () {
    /* Search/filter fields never offer browser-history suggestions. */
    document.querySelectorAll('input[type="search"], [data-search-target], [data-location-search], #hero-query').forEach(function (input) {
      input.setAttribute('autocomplete', 'off');
      input.setAttribute('autocorrect', 'off');
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('spellcheck', 'false');
    });
    document.querySelectorAll('[data-image-preview]').forEach(function (input) {
      input.addEventListener('change', function () {
        var preview = document.querySelector(input.dataset.imagePreview || '');
        if (!preview) return;
        var file = input.files && input.files[0];
        if (!file || !window.URL || !URL.createObjectURL) { preview.classList.add('hidden'); return; }
        if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
        preview.dataset.objectUrl = URL.createObjectURL(file);
        preview.src = preview.dataset.objectUrl;
        preview.classList.remove('hidden');
      });
    });
    document.querySelectorAll('[data-language-select]').forEach(function (select) {
      select.value = window.I18n.getLanguage();
    });
    document.querySelectorAll('[data-tab]').forEach(function (tab) {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', tab.classList.contains('active') ? 'true' : 'false');
    });
  });
  document.addEventListener('languagechange', function () {
    document.querySelectorAll('[data-language-select]').forEach(function (select) {
      select.value = window.I18n.getLanguage();
    });
  });

  window.AppUtil = {formData: formData, validate: validate, updateEmptyState: updateEmptyState, query: query};
})();
