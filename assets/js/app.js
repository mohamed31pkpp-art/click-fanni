/* Generic controllers: forms, tabs, filtering, actions and rating.
   Data access goes through Api; dynamic DOM goes through Dom/UI.
   Demo business data lives only in demo-data.js; this file only
   renders the demo indicator, quick-login and reset controls. */
(function () {
  'use strict';
  var el = window.Dom.el;
  var t = function (source) { return window.I18n.t(source); };

  // Keep language, the session, and (only while enabled) the demo DB.
  try {
    var allowedKeys = [window.APP_CONFIG.LANGUAGE_KEY, window.APP_CONFIG.TOKEN_KEY, window.APP_CONFIG.USER_KEY,
      // Separate admin dashboard session on the same origin; never clear it here.
      'clickFanniAdminToken', 'clickFanniAdminUser'];
    if (window.APP_CONFIG.DEMO_MODE && window.APP_CONFIG.DEMO_DB_KEY) allowedKeys.push(window.APP_CONFIG.DEMO_DB_KEY);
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
    delete data[['place', 'Type'].join('')];
    if (form.id === 'technician-settings-form') {
      delete data.specialization;
      delete data.nationalId;
    }
    if (form.id === 'booking-form') {
      var requestType = data.requestType === 'direct' ? 'direct' : 'public';
      var technicianId = requestType === 'direct'
        ? (data.directTechnicianId || query('technicianId')) : '';
      data.requestType = requestType;
      delete data.directTechnicianId;
      delete data.technicianId;
      data.TechnicianId = technicianId
        ? (/^\d+$/.test(String(technicianId)) ? Number(technicianId) : technicianId)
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
    var draftPhoto = null;
    if (form.id === 'booking-form' && !hasFile) {
      try {
        var draft = JSON.parse(window.sessionStorage.getItem('clickFanniBookingDraft_v1') || 'null');
        if (draft && /^data:image\//.test(draft.photoDataUrl || '')) {
          var parts = draft.photoDataUrl.split(',');
          var mime = (parts[0].match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
          var binary = window.atob(parts[1] || '');
          var bytes = new Uint8Array(binary.length);
          for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
          draftPhoto = new File([bytes], draft.photoName || 'fault-photo.jpg', {type: mime});
          hasFile = true;
        }
      } catch (error) { draftPhoto = null; }
    }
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
    if (draftPhoto && !body.has('photo')) body.append('photo', draftPhoto, draftPhoto.name);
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
    form.querySelectorAll('[data-confirm-password]').forEach(function (field) {
      var target = form.querySelector(field.dataset.confirmPassword);
      var invalid = Boolean(field.value || (target && target.value)) && (!target || field.value !== target.value);
      if (invalid) {
        markInvalid(field, true); valid = false; firstInvalid = firstInvalid || field;
        window.UI.toast('كلمتا المرور غير متطابقتين', true);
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
  function demoEnabled() {
    return Boolean(window.APP_CONFIG.DEMO_MODE && window.DemoData && window.DemoData.isEnabled());
  }
  function demoResetButton(className) {
    return el('button', {
      className: className || 'btn btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button'}, dataset: {action: 'demo-reset'}
    }, [window.Dom.icon('ri-refresh-line', 'text-slate-500'), document.createTextNode(t('إعادة ضبط بيانات العرض'))]);
  }
  function renderDemoControls() {
    document.querySelectorAll('[data-demo-control]').forEach(function (node) { node.remove(); });
    if (!demoEnabled()) return;

    var indicator = el('button', {
      className: 'demo-indicator no-print',
      attrs: {
        type: 'button',
        'aria-label': t('وضع العرض التجريبي'), title: t('وضع العرض التجريبي'),
        'aria-expanded': 'true'
      },
      dataset: {demoControl: 'indicator'}
    }, [
      window.Dom.icon('ri-flask-line', 'text-amber-700'),
      el('span', {className: 'demo-indicator__label', text: t('وضع العرض التجريبي')})
    ]);
    document.body.appendChild(indicator);
    var compactTimer = null;
    function setIndicatorCompact(compact) {
      indicator.classList.toggle('is-compact', compact);
      indicator.setAttribute('aria-expanded', compact ? 'false' : 'true');
      if (compact) {
        try { window.sessionStorage.setItem('clickFanniDemoBadgeSeen', '1'); } catch (error) {}
      }
    }
    function scheduleIndicatorCompact() {
      window.clearTimeout(compactTimer);
      compactTimer = window.setTimeout(function () { setIndicatorCompact(true); }, 2600);
    }
    indicator.addEventListener('click', function () {
      var compact = !indicator.classList.contains('is-compact');
      setIndicatorCompact(compact);
      if (!compact) scheduleIndicatorCompact();
    });
    indicator.addEventListener('mouseenter', function () {
      window.clearTimeout(compactTimer);
      setIndicatorCompact(false);
    });
    indicator.addEventListener('mouseleave', scheduleIndicatorCompact);
    indicator.addEventListener('focus', function () {
      window.clearTimeout(compactTimer);
      setIndicatorCompact(false);
    });
    indicator.addEventListener('blur', scheduleIndicatorCompact);
    var badgeSeen = false;
    try { badgeSeen = window.sessionStorage.getItem('clickFanniDemoBadgeSeen') === '1'; } catch (error) {}
    if (badgeSeen || window.scrollY > 60) setIndicatorCompact(true);
    else scheduleIndicatorCompact();
    if (!renderDemoControls.scrollBound) {
      renderDemoControls.scrollBound = true;
      window.addEventListener('scroll', function () {
        var current = document.querySelector('.demo-indicator');
        if (!current || current.matches(':hover') || document.activeElement === current) return;
        if (window.scrollY > 60) {
          current.classList.add('is-compact');
          current.setAttribute('aria-expanded', 'false');
          try { window.sessionStorage.setItem('clickFanniDemoBadgeSeen', '1'); } catch (error) {}
        }
      }, {passive: true});
    }

    var loginForm = document.getElementById('login-form');
    if (loginForm && window.DemoData.accounts) {
      var accounts = window.DemoData.accounts;
      function accountCard(kind, title, account) {
        return el('div', {className: 'rounded-2xl border border-amber-200 bg-white p-4 min-w-0'}, [
          el('b', {className: 'block text-slate-900', text: t(title)}),
          el('p', {className: 'hint mt-2 break-all', attrs: {dir: 'ltr'}, text: account.email}),
          el('p', {className: 'hint break-all', attrs: {dir: 'ltr'}, text: account.password}),
          el('button', {
            className: 'btn btn-primary w-full mt-4 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
            attrs: {type: 'button'}, dataset: {action: 'demo-login', demoAccount: kind}
          }, [window.Dom.icon('ri-login-circle-line', 'text-white'),
            document.createTextNode(t(kind === 'customer' ? 'دخول سريع كعميل' : 'دخول سريع كفني'))])
        ]);
      }
      var panel = el('section', {
        className: 'card p-5 sm:p-6 max-w-xl mx-auto mt-6 !border-amber-200 bg-amber-50',
        attrs: {'aria-label': t('حسابات العرض التجريبي')},
        dataset: {demoControl: 'login-panel'}
      }, [
        el('div', {className: 'flex items-start gap-3'}, [
          el('span', {className: 'icon-box shrink-0'}, [window.Dom.icon('ri-flask-line', 'text-amber-700')]),
          el('div', {}, [
            el('h2', {className: 'font-bold text-xl text-slate-900', text: t('حسابات العرض التجريبي')}),
            el('p', {className: 'muted mt-1', text: t('استخدم أحد الحسابين لتجربة المنصة، أو أنشئ حسابًا جديدًا وسيتم حفظه محليًا أثناء العرض.')})
          ])
        ]),
        el('div', {className: 'grid sm:grid-cols-2 gap-4 mt-5'}, [
          accountCard('customer', 'حساب العميل', accounts.customer),
          accountCard('technician', 'حساب الفني', accounts.technician)
        ]),
        el('div', {className: 'flex flex-wrap items-center justify-between gap-3 mt-5'}, [
          el('p', {className: 'hint', text: t('البيانات التجريبية محفوظة في هذا المتصفح فقط.')}),
          demoResetButton()
        ])
      ]);
      loginForm.insertAdjacentElement('afterend', panel);
    }

    document.querySelectorAll('[data-demo-profile-reset]').forEach(function (slot) {
      var resetCard = el('article', {
        className: 'card p-5 sm:p-6 !border-amber-200 bg-amber-50',
        attrs: {'aria-label': t('بيانات العرض التجريبي')},
        dataset: {demoControl: 'profile-reset'}
      }, [
        el('span', {className: 'icon-box'}, [window.Dom.icon('ri-flask-line', 'text-amber-700')]),
        el('h3', {className: 'font-bold text-xl text-slate-900 mt-4', text: t('بيانات العرض التجريبي')}),
        el('p', {className: 'muted mt-2', text: t('أعد البيانات التجريبية إلى حالتها الأولى قبل العرض. لن يتم حذف اختيار اللغة.')}),
        el('div', {className: 'mt-5'}, [demoResetButton()])
      ]);
      slot.appendChild(resetCard);
    });

    var settingsForm = document.getElementById('settings-form');
    if (settingsForm) {
      var resetCard = el('section', {
        className: 'card p-5 sm:p-6 max-w-3xl mx-auto mt-6 !border-amber-200 bg-amber-50',
        attrs: {'aria-label': t('بيانات العرض التجريبي')},
        dataset: {demoControl: 'settings-reset'}
      }, [
        el('h2', {className: 'font-bold text-xl text-slate-900', text: t('بيانات العرض التجريبي')}),
        el('p', {className: 'muted mt-2', text: t('أعد البيانات التجريبية إلى حالتها الأولى قبل العرض. لن يتم حذف اختيار اللغة.')}),
        el('div', {className: 'mt-4'}, [demoResetButton()])
      ]);
      settingsForm.insertAdjacentElement('afterend', resetCard);
    }

    var technicianForm = document.getElementById('register-technician-form');
    if (technicianForm) {
      var note = technicianForm.querySelector('.bg-amber-50');
      if (note) {
        note.textContent = t('في وضع العرض التجريبي سيتم تفعيل حساب الفني مباشرة لتجربة المنصة، وستحفظ صورة البطاقة كاسم ملف فقط محليًا.');
      }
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
    if (form.id === 'location-form') {
      var locationData = formData(form);
      var draft = {};
      try { draft = JSON.parse(window.sessionStorage.getItem('clickFanniBookingDraft_v1') || '{}') || {}; } catch (error) { draft = {}; }
      draft.step = 3;
      draft.locationId = locationData.locationId || '';
      draft.address = locationData.address || '';
      draft.latitude = locationData.latitude || '';
      draft.longitude = locationData.longitude || '';
      try { window.sessionStorage.setItem('clickFanniBookingDraft_v1', JSON.stringify(draft)); } catch (error) {}
      var locationButton = form.querySelector('[type="submit"]');
      form.dataset.submitting = 'true';
      form.setAttribute('aria-busy', 'true');
      window.Dom.setBusy(locationButton, true, 'جاري الحفظ...');
      // Saving the address is useful, but continuing the booking must
      // never depend on it or send the customer back to step 1.
      window.Api.request('/locations', {method: 'POST', body: locationData}).catch(function () { return null; })
        .then(function () {
          window.UI.toast('تم حفظ الموقع، أكمل الموعد والدفع');
          setTimeout(function () { location.href = 'booking.html?step=3'; }, 350);
        });
      return;
    }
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
      var isAuthForm = form.id === 'login-form' ||
        form.id === 'register-client-form' || form.id === 'register-technician-form';
      var redirect = '';
      if (isAuthForm) {
        var payload = result.data && typeof result.data === 'object' ? result.data : result;
        var user = payload.user || result.user;
        var token = payload.token || payload.accessToken || result.token || result.accessToken;
        var role = user ? window.Auth.normalizeRole(user.role) : '';
        if (user && String(user.role || '').trim().toLowerCase() === 'admin') {
          window.Auth.clearSession();
          throw new Error('حساب الإدارة لا يدخل من هنا. استخدم لوحة الإدارة المنفصلة.');
        }
        if (token && user && role) {
          if (!window.Auth.saveSession(token, user)) {
            throw new Error('تعذر تسجيل الدخول حاليًا. حاول مرة أخرى لاحقًا.');
          }
          redirect = window.Auth.safeNext(query('next'), role) || window.Auth.roleHome(role);
        } else if (form.id === 'login-form') {
          window.Auth.clearSession();
          throw new Error('تعذر تسجيل الدخول حاليًا. حاول مرة أخرى لاحقًا.');
        } else {
          /* Registration without a token (for example a technician
             awaiting approval) goes to sign-in, never a fake session. */
          window.Auth.clearSession();
          redirect = 'login.html';
        }
      } else if (form.id === 'location-form') {
        redirect = 'booking.html?step=3';
      } else if (form.dataset.redirectTemplate) {
        redirect = resolveTemplate(form.dataset.redirectTemplate, result);
      } else if (form.dataset.redirect) {
        redirect = form.dataset.redirect;
      }
      window.UI.toast(form.dataset.success || result.message || 'تم بنجاح');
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
    if (action === 'demo-login' && demoEnabled()) {
      var demoAccount = window.DemoData.accounts[actionNode.dataset.demoAccount];
      var demoForm = document.getElementById('login-form');
      if (demoAccount && demoForm) {
        demoForm.elements.email.value = demoAccount.email;
        demoForm.elements.password.value = demoAccount.password;
        if (demoForm.requestSubmit) demoForm.requestSubmit();
        else demoForm.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
      }
      return;
    }
    if (action === 'demo-reset' && demoEnabled()) {
      window.UI.openModal({
        title: 'إعادة ضبط بيانات العرض',
        body: 'سيتم حذف الحسابات والطلبات والتعديلات التجريبية الحالية وإرجاع بيانات العرض الأولى. لن يتم حذف اختيار اللغة.',
        confirmText: 'إعادة الضبط',
        danger: true,
        onConfirm: function () {
          window.DemoData.reset();
          window.Auth.clearSession();
          window.UI.toast('تمت إعادة ضبط بيانات العرض التجريبي');
          setTimeout(function () { location.href = 'login.html'; }, 500);
        }
      });
      return;
    }
    if (action === 'logout') {
      window.UI.openModal({
        title: 'تسجيل الخروج',
        body: 'هل تريد تسجيل الخروج؟',
        confirmText: 'تسجيل الخروج',
        danger: true,
        onConfirm: function () {
          var finish = function () {
            window.Auth.clearSession();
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
      var performStatus = function (extra) {
      runAction(actionNode, window.Api.patch('/service-requests/' + encodeURIComponent(orderId), Object.assign({
        status: actionNode.dataset.status
      }, extra || {})), function () {
        window.UI.toast(t('تم تحديث حالة الطلب إلى:') + ' ' + t(actionNode.dataset.statusAr || ''));
        document.dispatchEvent(new CustomEvent('order-updated', {detail: {id: orderId, status: actionNode.dataset.status}}));
        if (actionNode.dataset.redirect) {
          var target = actionNode.dataset.redirect;
          if (target.indexOf('?') === -1 && /(task-execution|invoice|tracking|rating|chat|payment|client-order-details|technician-order-details)\.html$/.test(target)) {
            target += '?id=' + encodeURIComponent(orderId);
          }
          setTimeout(function () { location.href = target; }, 700);
        } else if (actionNode.dataset.status === 'rejected' && document.body.dataset.page === 'technician-order-details.html') {
          setTimeout(function () { location.href = 'nearby-orders.html'; }, 700);
        }
      });
      };
      if (actionNode.dataset.status === 'accepted') {
        window.UI.openModal({title: 'قبول الطلب المباشر', body: 'هل تريد قبول هذا الطلب المباشر؟ سيصل إشعار للعميل وسيُضاف الطلب إلى جدول مواعيدك.',
          confirmText: 'قبول الطلب المباشر', onConfirm: function () { performStatus(); }});
      } else if (actionNode.dataset.status === 'rejected') {
        var reason = document.createElement('textarea');
        reason.className = 'input'; reason.rows = 3;
        reason.placeholder = t('سبب الرفض (اختياري)');
        reason.setAttribute('aria-label', t('سبب الرفض (اختياري)'));
        var hidingPublic = actionNode.textContent.indexOf(t('إخفاء الطلب')) !== -1;
        window.UI.openModal({title: hidingPublic ? 'إخفاء الطلب العام' : 'رفض الطلب',
          body: hidingPublic ? 'سيختفي هذا الطلب العام من قائمتك فقط، ولن يُلغى على العميل وسيبقى متاحًا لبقية الفنيين.' : reason,
          confirmText: hidingPublic ? 'إخفاء الطلب' : 'رفض الطلب', danger: true,
          onConfirm: function () { performStatus({rejectionReason: reason.value.trim()}); }});
      } else performStatus();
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
    var input = (wrap.closest('form') || wrap.parentElement).querySelector('input[name="rating"]');
    if (input) input.value = value;
    var label = document.getElementById('rating-label');
    if (label) label.textContent = t(['', 'ضعيف', 'تقييم مقبول', 'جيد', 'جيد جدًا', 'ممتاز جدًا!'][value]);
  });


  /* ---------- Visual polish: reveal, counters, category colors, timeline ---------- */
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealObserver = null;
  function tagCategoryLinks(root) {
    (root.querySelectorAll ? root.querySelectorAll('a[href*="category="]') : []).forEach(function (link) {
      if (link.dataset.category) return;
      try {
        var category = new URL(link.getAttribute('href'), window.location.href).searchParams.get('category');
        if (category) link.dataset.category = category;
        var icons = {'سباكة':'ri-drop-line','كهرباء':'ri-plug-line','تكييف':'ri-temp-cold-line','نجارة':'ri-hammer-line','أجهزة منزلية':'ri-fridge-line','دهانات':'ri-palette-line','تنظيف':'ri-sparkling-line'};
        var iconNode = link.querySelector('.icon-box i');
        if (iconNode && icons[category]) iconNode.className = icons[category] + ' text-slate-500 icon-box__icon';
      } catch (error) { /* decorative only */ }
    });
  }
  function animateCounter(node) {
    if (node.dataset.counted) return;
    node.dataset.counted = '1';
    var original = node.textContent.trim();
    var western = original.replace(/[٠-٩]/g, function (digit) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(digit); })
      .replace(/[٫٬]/g, function (mark) { return mark === '٫' ? '.' : ','; });
    var match = western.match(/-?[\d,]+(?:\.\d+)?/);
    if (!match || reducedMotion) return;
    var target = parseFloat(match[0].replace(/,/g, ''));
    if (!isFinite(target) || target === 0) return;
    var decimals = (match[0].split('.')[1] || '').length;
    var prefix = western.slice(0, match.index);
    var suffix = western.slice(match.index + match[0].length);
    var english = window.I18n && window.I18n.isEnglish();
    var started = null;
    function frame(now) {
      if (!started) started = now;
      var progress = Math.min(1, (now - started) / 420);
      var eased = 1 - Math.pow(1 - progress, 3);
      var value = target * (0.82 + 0.18 * eased);
      node.textContent = prefix + value.toLocaleString(english ? 'en-EG' : 'ar-EG', {
        minimumFractionDigits: decimals, maximumFractionDigits: decimals
      }) + suffix;
      if (progress < 1) requestAnimationFrame(frame);
      else node.textContent = original;
    }
    requestAnimationFrame(frame);
  }
  function paintTimeline(root) {
    (root.querySelectorAll ? root.querySelectorAll('.order-timeline') : []).forEach(function (timeline) {
      var steps = timeline.querySelectorAll('.order-timeline__step');
      if (!steps.length) return;
      var current = -1, done = 0;
      steps.forEach(function (step, index) {
        if (step.classList.contains('is-current')) current = index;
        if (step.classList.contains('is-done')) done += 1;
      });
      var progress = done >= steps.length ? 1 : Math.max(0, current) / Math.max(1, steps.length - 1);
      timeline.style.setProperty('--timeline-progress', String(progress));
    });
  }
  function revealNode(node) {
    if (!node || !node.classList) return;
    node.classList.add('is-visible');
    node.querySelectorAll('.metric-value').forEach(animateCounter);
    if (node.classList.contains('metric-value')) animateCounter(node);
    if (revealObserver) revealObserver.unobserve(node);
  }
  function revealAll(root) {
    (root || document).querySelectorAll('.reveal-pending:not(.is-visible)').forEach(revealNode);
  }
  function enhanceVisuals(root) {
    root = root && root.querySelectorAll ? root : document;
    tagCategoryLinks(root);
    paintTimeline(root);
    root.querySelectorAll('a.btn-primary[href^="booking.html"], button.btn-primary[data-status="accepted"]').forEach(function (node) {
      node.classList.remove('btn-primary');
      node.classList.add('btn-accent');
    });
    if (reducedMotion || !('IntersectionObserver' in window)) {
      revealAll(root);
      root.querySelectorAll('.metric-value').forEach(animateCounter);
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) revealNode(entry.target);
        });
      }, {threshold: 0, rootMargin: '35% 0px 35% 0px'});
    }
    var targets = [];
    root.querySelectorAll('main .card, main .section-title, main .order-timeline').forEach(function (node) {
      if (!node.classList.contains('reveal-pending') && !node.closest('.modal-panel')) targets.push(node);
    });
    targets.forEach(function (node, index) {
      node.classList.add('reveal-pending');
      node.style.setProperty('--reveal-delay', String(Math.min(index % 4, 3) * 14) + 'ms');
      var rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.18 && rect.bottom > -80) {
        requestAnimationFrame(function () { revealNode(node); });
      } else {
        revealObserver.observe(node);
        /* Content must never depend on scrolling or observer support. */
        window.setTimeout(function () { revealNode(node); }, 1600);
      }
    });
    root.querySelectorAll('.metric-value').forEach(function (node) {
      if (!node.closest('.reveal-pending')) {
        var rect = node.getBoundingClientRect();
        if (rect.top < window.innerHeight * 1.18) animateCounter(node);
        else {
          revealObserver.observe(node);
          window.setTimeout(function () { animateCounter(node); }, 1600);
        }
      }
    });
  }
  var enhanceQueued = false;
  function queueEnhance() {
    if (enhanceQueued) return;
    enhanceQueued = true;
    requestAnimationFrame(function () { enhanceQueued = false; enhanceVisuals(document); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderDemoControls();
    var today = new Date();
    var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    function dateValue(date) {
      return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
    }
    var bookingDate = document.getElementById('date');
    if (bookingDate && document.body.dataset.page === 'booking.html') {
      bookingDate.min = dateValue(today);
      if (!bookingDate.value || bookingDate.value < bookingDate.min) bookingDate.value = dateValue(tomorrow);
    }
    /* Search/filter fields never offer browser-history suggestions. */
    document.querySelectorAll('input[type="search"], [data-search-target], [data-location-search], #client-query').forEach(function (input) {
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
    enhanceVisuals(document);
    if ('MutationObserver' in window) {
      new MutationObserver(queueEnhance).observe(document.body, {childList: true, subtree: true});
    }
    window.addEventListener('resize', function () { revealAll(document); queueEnhance(); }, {passive: true});
    window.addEventListener('orientationchange', function () { revealAll(document); queueEnhance(); }, {passive: true});
    window.addEventListener('pageshow', function () { revealAll(document); queueEnhance(); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { revealAll(document); queueEnhance(); }
    });
    document.querySelectorAll('[data-tab]').forEach(function (tab) {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', tab.classList.contains('active') ? 'true' : 'false');
    });
  });
  document.addEventListener('languagechange', function () {
    renderDemoControls();
    document.querySelectorAll('[data-language-select]').forEach(function (select) {
      select.value = window.I18n.getLanguage();
    });
  });

  window.AppUtil = {formData: formData, validate: validate, updateEmptyState: updateEmptyState, query: query};
})();
