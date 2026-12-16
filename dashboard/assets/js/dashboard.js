/* Click Fanni admin dashboard controller.
   DOM rendering only: all data comes from AdminService (api.js ->
   shared demo database or the real backend). Dynamic text is
   always inserted with textContent/createElement via Dom.el. */
(function () {
  'use strict';
  var el = window.Dom.el;
  var append = window.Dom.append;
  var clear = window.Dom.clear;
  var icon = window.Dom.icon;
  var t = function (source) { return window.I18n.t(source); };
  var money = function (value) { return window.UI.money(value); };
  var S = window.AdminService;

  var CATEGORIES = ['سباكة', 'كهرباء', 'تكييف', 'نجارة', 'أجهزة منزلية', 'دهانات', 'تنظيف'];
  var PAYMENT_LABELS = {
    cash: 'نقدي', vodafone_cash: 'فودافون كاش', orange_cash: 'أورانج كاش',
    etisalat_cash: 'اتصالات كاش', we_pay: 'وي باي', instapay: 'إنستا باي',
    bank_transfer: 'تحويل بنكي'
  };
  var ORDER_STATUS_LABELS = {
    pending: 'تم إرسال الطلب', accepted: 'تم قبول الطلب', on_the_way: 'الفني في الطريق',
    completed: 'اكتملت الصيانة', cancelled: 'الطلب ملغي', rejected: 'مرفوض'
  };
  var COMPLAINT_LABELS = {
    new: 'جديدة', under_review: 'قيد المراجعة', resolved: 'تم الحل', rejected: 'مرفوضة'
  };
  var OFFER_LABELS = {
    pending: 'بانتظار قرار العميل', accepted: 'تم قبول العرض', rejected: 'رفض العميل العرض',
    withdrawn: 'سحب الفني العرض', closed: 'أُغلق العرض'
  };
  var WITHDRAWAL_LABELS = {
    pending: 'قيد المراجعة', approved: 'تمت الموافقة', transferred: 'تم التحويل',
    completed: 'تم التحويل', rejected: 'مرفوض', cancelled: 'ملغي'
  };
  var TX_LABELS = {earning: 'أرباح طلب', withdrawal: 'سحب أرباح'};
  var SERVICE_ICONS = [
    'ri-tools-line', 'ri-drop-line', 'ri-water-flash-line', 'ri-plug-line',
    'ri-lightbulb-line', 'ri-temp-cold-line', 'ri-windy-line', 'ri-hammer-line',
    'ri-sofa-line', 'ri-t-shirt-line', 'ri-fridge-line', 'ri-palette-line',
    'ri-home-heart-line', 'ri-sparkling-line', 'ri-home-smile-line'
  ];

  var SECTIONS = [
    {id: 'overview', label: 'نظرة عامة', icon: 'ri-dashboard-3-line', group: 'المنصة',
      subtitle: 'متابعة المنصة والطلبات والمدفوعات من مكان واحد'},
    {id: 'orders', label: 'الطلبات', icon: 'ri-file-list-3-line', group: 'المنصة',
      subtitle: 'بحث وفلترة ومتابعة حالات الطلبات وإسناد الفنيين'},
    {id: 'customers', label: 'العملاء', icon: 'ri-user-heart-line', group: 'المستخدمون',
      subtitle: 'حسابات العملاء وطلباتهم وحالة كل حساب'},
    {id: 'technicians', label: 'الفنيون', icon: 'ri-hammer-line', group: 'المستخدمون',
      subtitle: 'اعتماد الفنيين وتوفرهم وأرصدتهم وتقييماتهم'},
    {id: 'services', label: 'الخدمات', icon: 'ri-tools-line', group: 'المنصة',
      subtitle: 'خدمات الصيانة وأسعارها الأساسية وحالة ظهورها للعملاء'},
    {id: 'offers', label: 'عروض الفنيين', icon: 'ri-price-tag-3-line', group: 'المنصة',
      subtitle: 'عروض الفنيين على الطلبات العامة ومتابعة قرارات العملاء'},
    {id: 'payments', label: 'المدفوعات والمعاملات', icon: 'ri-bank-card-line', group: 'المالية',
      subtitle: 'مدفوعات العملاء وعمولة المنصة وصافي أرباح الفنيين'},
    {id: 'withdrawals', label: 'طلبات سحب الأرباح', icon: 'ri-wallet-3-line', group: 'المالية',
      subtitle: 'مراجعة طلبات سحب أرباح الفنيين واعتمادها وتحويلها'},
    {id: 'complaints', label: 'الشكاوى', icon: 'ri-customer-service-2-line', group: 'الدعم',
      subtitle: 'شكاوى العملاء والرد عليها ومتابعة حالتها'},
    {id: 'reviews', label: 'التقييمات', icon: 'ri-star-line', group: 'الدعم',
      subtitle: 'تقييمات العملاء للفنيين بعد اكتمال الصيانة'},
    {id: 'notifications', label: 'الإشعارات', icon: 'ri-notification-3-line', group: 'الدعم',
      subtitle: 'إرسال إشعار للمستخدمين ومتابعة آخر الإشعارات'},
    {id: 'reports', label: 'التقارير والإحصائيات', icon: 'ri-bar-chart-box-line', group: 'المالية',
      subtitle: 'أداء المنصة حسب الخدمة والمنطقة والفني والفترة الزمنية'},
    {id: 'settings', label: 'الإعدادات', icon: 'ri-settings-3-line', group: 'المنصة',
      subtitle: 'نسبة عمولة المنصة وطرق الدفع المعتمدة وحساب الإدارة'}
  ];
  var filters = {};
  var overviewCache = null;
  var renderToken = 0;

  function num(value) {
    return Number(value || 0).toLocaleString(window.I18n.isEnglish() ? 'en-EG' : 'ar-EG');
  }
  function pct(value) { return num(Math.round(Number(value || 0) * 1000) / 10) + '%'; }
  function fmtDate(value) {
    if (!value) return '—';
    var date = new Date(value);
    if (!isFinite(date.getTime())) return String(value).slice(0, 10);
    return date.toLocaleDateString(window.I18n.isEnglish() ? 'en-EG' : 'ar-EG',
      {year: 'numeric', month: 'short', day: 'numeric'});
  }
  function fmtDateTime(value) {
    if (!value) return '—';
    var date = new Date(value);
    if (!isFinite(date.getTime())) return String(value);
    return date.toLocaleString(window.I18n.isEnglish() ? 'en-EG' : 'ar-EG',
      {year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
  }
  function dayLabel(isoDay) {
    var date = new Date(isoDay + 'T12:00:00');
    return date.toLocaleDateString(window.I18n.isEnglish() ? 'en-EG' : 'ar-EG', {weekday: 'short'});
  }
  function locationLabel(id) {
    var location = window.Locations && window.Locations.find ? window.Locations.find(id) : null;
    if (!location) return id || '—';
    return window.I18n.isEnglish() ? location.nameEn : location.nameAr;
  }
  function paymentLabel(method) { return t(PAYMENT_LABELS[method] || method || '—'); }
  function badge(text, kind) {
    return el('span', {className: 'badge ' + (kind || ''), text: t(text)});
  }
  function accountBadge(user) {
    return user.accountStatus === 'suspended'
      ? badge('الحساب موقوف', 'badge-red') : badge('الحساب مفعّل', 'badge-green');
  }
  function identityBadge(user) {
    if (user.identityStatus === 'pending') return badge('قيد مراجعة الإدارة', 'badge-orange');
    if (user.identityStatus === 'rejected') return badge('غير معتمد', 'badge-red');
    return badge('معتمد', 'badge-green');
  }
  function complaintBadge(status) {
    var kind = status === 'resolved' ? 'badge-green'
      : status === 'rejected' ? 'badge-red'
      : status === 'new' ? 'badge-orange' : '';
    return badge(COMPLAINT_LABELS[status] || status, kind);
  }
  function withdrawalBadge(status) {
    var kind = status === 'transferred' || status === 'completed' ? 'badge-green'
      : status === 'rejected' || status === 'cancelled' ? 'badge-red'
      : status === 'approved' ? '' : 'badge-orange';
    return badge(WITHDRAWAL_LABELS[status] || status, kind);
  }
  function offerBadge(status) {
    var kind = status === 'accepted' ? 'badge-green'
      : status === 'rejected' || status === 'withdrawn' ? 'badge-red'
      : status === 'pending' ? 'badge-orange' : 'badge-gray';
    return badge(OFFER_LABELS[status] || status, kind);
  }
  function toastOk(result, fallback) {
    window.UI.toast((result && result.message) || fallback || 'تم التنفيذ بنجاح');
  }
  function toastError(error) {
    window.UI.toast((error && error.message) || 'حدث خطأ غير متوقع. حاول مرة أخرى.', true);
  }
  function confirmAction(options) {
    window.UI.openModal({
      title: options.title,
      body: options.body,
      confirmText: options.confirmText || 'تأكيد',
      cancelText: 'إلغاء',
      danger: Boolean(options.danger),
      onConfirm: function () {
        return Promise.resolve(options.action()).then(function (result) {
          toastOk(result, options.success);
          if (options.after) options.after(result);
          refreshAlerts();
        });
      }
    });
  }
  function sectionHead(title, subtitle, actions) {
    return el('div', {className: 'flex flex-wrap items-start justify-between gap-3 mb-5'}, [
      el('div', {}, [
        el('h2', {className: 'text-xl font-extrabold text-slate-900', text: t(title)}),
        subtitle ? el('p', {className: 'muted mt-1', text: t(subtitle)}) : null
      ]),
      actions && actions.length
        ? el('div', {className: 'flex flex-wrap gap-2 no-print'}, actions) : null
    ]);
  }
  function actionButton(label, iconName, onClick, kind) {
    return el('button', {
      className: 'btn ' + (kind || 'btn-outline') + ' !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button'},
      on: {click: onClick}
    }, [icon(iconName, kind === 'btn-primary' ? 'text-white' : 'text-slate-500'),
        document.createTextNode(t(label))]);
  }
  function iconButton(label, iconName, onClick, kind) {
    return el('button', {
      className: 'icon-btn ' + (kind || ''),
      attrs: {type: 'button', 'aria-label': t(label), title: t(label)},
      on: {click: onClick}
    }, [icon(iconName, '')]);
  }
  function kpiCard(label, value, iconName, kind, hint) {
    return el('article', {className: 'card kpi-card ' + (kind || '')}, [
      el('div', {className: 'flex items-start justify-between gap-3'}, [
        el('span', {className: 'icon-box'}, [icon(iconName, '')]),
        hint ? el('span', {className: 'badge badge-gray', text: t(hint)}) : null
      ]),
      el('p', {className: 'kpi-value mt-4', text: value}),
      el('p', {className: 'muted mt-1', text: t(label)})
    ]);
  }
  function cardWith(title, iconName, bodyNode, actions) {
    return el('section', {className: 'card p-5 sm:p-6'}, [
      el('div', {className: 'flex flex-wrap items-center justify-between gap-3 mb-4'}, [
        el('h3', {className: 'font-extrabold text-slate-900 text-lg inline-flex items-center gap-2'},
          [icon(iconName, 'text-brand-600'), document.createTextNode(t(title))]),
        actions && actions.length ? el('div', {className: 'flex flex-wrap gap-2 no-print'}, actions) : null
      ]),
      bodyNode
    ]);
  }
  function dataTable(headers, rows, emptyMessage) {
    if (!rows.length) {
      var emptyWrap = el('div');
      window.Dom.empty(emptyWrap, emptyMessage || 'لا توجد نتائج مطابقة حاليًا.');
      return emptyWrap;
    }
    var thead = el('thead', {}, [el('tr', {}, headers.map(function (header) {
      return el('th', {attrs: {scope: 'col'}, text: t(header)});
    }))]);
    var tbody = el('tbody', {}, rows.map(function (cells) {
      return el('tr', {}, cells.map(function (cell, index) {
        var label = {'data-label': t(headers[index] || '')};
        if (cell instanceof Node) return el('td', {attrs: label}, [cell]);
        if (cell && typeof cell === 'object') {
          return el('td', {className: cell.wrap ? 'wrap-cell' : '', attrs: label}, [cell.node]);
        }
        return el('td', {attrs: label, text: cell === null || cell === undefined || cell === '' ? '—' : String(cell)});
      }));
    }));
    return el('div', {className: 'table-wrap'}, [
      el('table', {className: 'table dash-table'}, [thead, tbody])
    ]);
  }
  function detailGrid(items) {
    return el('dl', {className: 'detail-grid'}, items.map(function (item) {
      return el('div', {className: 'detail-item'}, [
        el('dt', {text: t(item[0])}),
        el('dd', {}, [item[1] instanceof Node ? item[1]
          : document.createTextNode(item[1] === null || item[1] === undefined || item[1] === '' ? '—' : String(item[1]))])
      ]);
    }));
  }
  function field(labelText, control) {
    var id = control.id || ('f-' + Math.random().toString(36).slice(2, 9));
    control.id = id;
    return el('div', {className: 'field'}, [
      el('label', {attrs: {for: id}, text: t(labelText)}),
      control
    ]);
  }
  function searchInput(section, placeholder) {
    var input = el('input', {
      className: 'input', type: 'search', name: 'dashSearch-' + section,
      placeholder: t(placeholder || 'ابحث بالاسم أو الرقم أو الهاتف'),
      autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: false,
      value: filters[section].q || '',
      attrs: {'aria-label': t(placeholder || 'ابحث بالاسم أو الرقم أو الهاتف')}
    });
    var timer = null;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        filters[section].q = input.value.trim();
        renderSection(section, true);
      }, 350);
    });
    return input;
  }
  function selectInput(section, key, options, allLabel) {
    var select = el('select', {className: 'input', name: 'dashFilter-' + section + '-' + key,
      attrs: {'aria-label': t(allLabel)}});
    select.appendChild(el('option', {value: '', text: t(allLabel)}));
    options.forEach(function (option) {
      var value = Array.isArray(option) ? option[0] : option;
      var label = Array.isArray(option) ? option[1] : option;
      select.appendChild(el('option', {value: value, text: t(label)}));
    });
    select.value = filters[section][key] || '';
    select.addEventListener('change', function () {
      filters[section][key] = select.value;
      renderSection(section, true);
    });
    return select;
  }
  function dateInput(section, key, labelText) {
    var input = el('input', {className: 'input', type: 'date',
      name: 'dashDate-' + section + '-' + key, value: filters[section][key] || '',
      attrs: {'aria-label': t(labelText)}});
    input.addEventListener('change', function () {
      filters[section][key] = input.value;
      renderSection(section, true);
    });
    return input;
  }
  function locationOptions() {
    return (window.Locations ? window.Locations.all : []).map(function (location) {
      return [location.id, window.I18n.isEnglish() ? location.nameEn : location.nameAr];
    });
  }
  function filterBar(section, controls) {
    var reset = actionButton('إعادة تعيين الفلاتر', 'ri-filter-off-line', function () {
      filters[section] = {};
      renderSection(section, true);
    });
    return el('div', {className: 'card p-4 sm:p-5 mb-5 no-print'}, [
      el('div', {className: 'filter-bar'}, controls.concat([
        el('div', {className: 'field', style: 'flex:0 1 auto'}, [
          el('label', {text: '\u00a0', attrs: {'aria-hidden': 'true'}}), reset
        ])
      ]))
    ]);
  }
  function resultCount(count, label) {
    return el('p', {className: 'muted mb-3', text: t(label || 'عدد النتائج') + ': ' + num(count)});
  }
  function exportCsv(filename, headers, rows) {
    var escape = function (value) {
      var text = String(value === null || value === undefined ? '' : value);
      return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    var csv = '\ufeff' + [headers].concat(rows).map(function (row) {
      return row.map(escape).join(',');
    }).join('\r\n');
    var blob = new Blob([csv], {type: 'text/csv;charset=utf-8'});
    var url = URL.createObjectURL(blob);
    var link = el('a', {attrs: {href: url, download: filename}});
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    window.UI.toast('تم تصدير الملف بنجاح');
  }
  function printSection() { window.print(); }
  function barChart(items) {
    var max = Math.max.apply(null, items.map(function (i) { return Number(i.value) || 0; }).concat([1]));
    return el('div', {className: 'chart-bars', attrs: {role: 'img',
      'aria-label': items.map(function (i) { return i.label + ': ' + i.value; }).join('، ')}}, items.map(function (item) {
      var height = Math.max(4, Math.round(Number(item.value) / max * 100));
      return el('div', {className: 'chart-bar'}, [
        el('span', {className: 'chart-bar__value', text: num(item.value)}),
        el('div', {className: 'chart-bar__track'}, [
          el('div', {className: 'chart-bar__fill', style: 'height:' + height + '%'})
        ]),
        el('span', {className: 'chart-bar__label', text: item.label})
      ]);
    }));
  }
  function hBars(items) {
    var max = Math.max.apply(null, items.map(function (i) { return Number(i.value) || 0; }).concat([1]));
    return el('div', {}, items.map(function (item) {
      var width = Math.max(2, Math.round(Number(item.value) / max * 100));
      return el('div', {className: 'hbar'}, [
        el('span', {className: 'font-bold text-slate-700 text-sm', text: t(item.label)}),
        el('div', {className: 'hbar__track'}, [
          el('div', {className: 'hbar__fill ' + (item.kind || ''), style: 'width:' + width + '%'})
        ]),
        el('span', {className: 'font-extrabold text-slate-900', text: item.display || num(item.value)})
      ]);
    }));
  }
  function loadingRoot(root) {
    var grid = el('div', {className: 'grid sm:grid-cols-2 xl:grid-cols-4 gap-4'});
    clear(root);
    root.appendChild(grid);
    window.Dom.loading(grid, 4);
  }
  function loadSection(root, promise, render, token) {
    loadingRoot(root);
    return promise.then(function (data) {
      if (token !== renderToken) return;
      clear(root);
      root.removeAttribute('aria-busy');
      render(data);
      if (window.I18n.isEnglish()) window.I18n.translateTree(root);
    }).catch(function (error) {
      if (token !== renderToken) return;
      if (error && error.status === 401) return;
      window.Dom.error(root, error && error.message, function () {
        renderSection(currentSection(), true);
      });
    });
  }
  function currentSection() {
    var hash = (window.location.hash || '#overview').replace(/^#/, '');
    var id = hash.split('?')[0];
    return SECTIONS.some(function (s) { return s.id === id; }) ? id : 'overview';
  }
  function hashParams() {
    var hash = window.location.hash || '';
    var query = hash.split('?')[1] || '';
    var params = {};
    new URLSearchParams(query).forEach(function (value, key) { params[key] = value; });
    return params;
  }

  /* ================= Overview ================= */
  function renderOverview(root, token) {
    loadSection(root, S.overview(), function (data) {
      overviewCache = data;
      updateAlerts(data);
      var k = data.kpis;
      var alerts = [];
      if (k.pendingTechnicians) alerts.push(['technicians', 'فنيون بانتظار الاعتماد', k.pendingTechnicians, 'ri-user-settings-line']);
      if (k.pendingWithdrawals) alerts.push(['withdrawals', 'طلبات سحب قيد المراجعة', k.pendingWithdrawals, 'ri-wallet-3-line']);
      if (k.openComplaints) alerts.push(['complaints', 'شكاوى مفتوحة', k.openComplaints, 'ri-customer-service-2-line']);
      if (k.pendingOrders) alerts.push(['orders', 'طلبات بانتظار المتابعة', k.pendingOrders, 'ri-file-list-3-line']);
      append(root, [
        el('div', {className: 'grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4'}, [
          kpiCard('إجمالي العملاء', num(k.customers), 'ri-user-heart-line'),
          kpiCard('إجمالي الفنيين', num(k.technicians), 'ri-hammer-line', 'kpi-card--orange',
            num(k.availableTechnicians) + ' ' + t('متاح الآن')),
          kpiCard('طلبات اليوم', num(k.ordersToday), 'ri-calendar-check-line', 'kpi-card--green'),
          kpiCard('إجمالي الطلبات', num(k.ordersTotal), 'ri-file-list-3-line'),
          kpiCard('إيرادات المنصة', money(k.platformRevenue), 'ri-percent-line', 'kpi-card--orange',
            pct(k.platformRate)),
          kpiCard('صافي أرباح الفنيين', money(k.techniciansNet), 'ri-wallet-3-line', 'kpi-card--green'),
          kpiCard('طلبات بانتظار المتابعة', num(k.pendingOrders), 'ri-time-line', 'kpi-card--orange'),
          kpiCard('طلبات مكتملة', num(k.completedOrders), 'ri-checkbox-circle-line', 'kpi-card--green')
        ]),
        el('p', {className: 'muted mt-3', text: t('الفنيون المتاحون الآن') + ': ' + num(k.availableTechnicians) +
          ' · ' + t('عروض بانتظار قرار العملاء') + ': ' + num(k.pendingOffers) +
          ' · ' + t('متوسط التقييم') + ': ' + num(k.averageRating) + ' (' + num(k.reviews) + ' ' + t('تقييم') + ')'}),
        alerts.length ? el('div', {className: 'grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-5'}, alerts.map(function (alert) {
          return el('a', {className: 'card p-4 flex items-center gap-3 transition-all duration-200 ease-out hover:brightness-[0.98]',
            attrs: {href: '#' + alert[0]}}, [
            el('span', {className: 'icon-box'}, [icon(alert[3], '')]),
            el('span', {}, [
              el('b', {className: 'block text-slate-900', text: num(alert[2]) + ' ' + t(alert[1])}),
              el('span', {className: 'muted', text: t('اضغط للمتابعة الآن')})
            ])
          ]);
        })) : null,
        el('div', {className: 'grid xl:grid-cols-3 gap-5 mt-5'}, [
          cardWith('طلبات آخر 7 أيام', 'ri-bar-chart-box-line',
            barChart(data.last7Days.map(function (day) {
              return {label: dayLabel(day.date), value: day.orders};
            }))),
          cardWith('الطلبات حسب الحالة', 'ri-pie-chart-2-line', hBars([
            {label: ORDER_STATUS_LABELS.pending, value: data.byStatus.pending, kind: 'hbar__fill--orange'},
            {label: ORDER_STATUS_LABELS.accepted, value: data.byStatus.accepted},
            {label: ORDER_STATUS_LABELS.on_the_way, value: data.byStatus.on_the_way},
            {label: ORDER_STATUS_LABELS.completed, value: data.byStatus.completed, kind: 'hbar__fill--green'},
            {label: ORDER_STATUS_LABELS.cancelled, value: data.byStatus.cancelled, kind: 'hbar__fill--red'}
          ])),
          cardWith('الطلبات حسب نوع الخدمة', 'ri-tools-line', hBars(data.byCategory.map(function (row) {
            return {label: row.category, value: row.orders,
              display: num(row.orders) + ' · ' + money(row.revenue)};
          })))
        ]),
        el('div', {className: 'grid xl:grid-cols-3 gap-5 mt-5'}, [
          el('div', {className: 'xl:col-span-2'}, [
            cardWith('أحدث الطلبات', 'ri-history-line',
              dataTable(['رقم الطلب', 'العميل', 'الخدمة', 'الفني', 'المنطقة', 'الإجمالي', 'الحالة', 'إجراءات'],
                data.recentOrders.map(function (order) { return orderRow(order, true); }),
                'لا توجد طلبات بعد.'),
              [actionButton('كل الطلبات', 'ri-arrow-left-line', function () {
                window.location.hash = '#orders';
              })])
          ]),
          cardWith('أحدث النشاط', 'ri-pulse-line', data.activity.length
            ? el('div', {}, data.activity.map(function (item) {
                return el('div', {className: 'activity-item'}, [
                  el('span', {className: 'icon-box shrink-0'}, [icon(item.icon, '')]),
                  el('div', {className: 'min-w-0'}, [
                    el('b', {className: 'block text-slate-900', text: item.title}),
                    el('span', {className: 'muted block', text: t(item.body)}),
                    el('span', {className: 'text-xs text-slate-400 font-bold', text: fmtDateTime(item.at)})
                  ])
                ]);
              }))
            : el('p', {className: 'muted', text: t('لا يوجد نشاط حديث بعد.')}))
        ])
      ]);
    }, token);
  }
  function updateAlerts(data) {
    var k = data.kpis;
    var total = k.pendingTechnicians + k.pendingWithdrawals + k.openComplaints;
    var badgeNode = document.getElementById('alerts-count');
    if (badgeNode) {
      badgeNode.textContent = total ? num(total) : '';
      badgeNode.classList.toggle('hidden', !total);
    }
    setNavCount('technicians', k.pendingTechnicians);
    setNavCount('withdrawals', k.pendingWithdrawals);
    setNavCount('complaints', k.openComplaints);
    setNavCount('orders', k.pendingOrders);
  }
  function setNavCount(section, count) {
    var node = document.querySelector('[data-nav-count="' + section + '"]');
    if (!node) return;
    node.textContent = count ? num(count) : '';
    node.classList.toggle('hidden', !count);
  }
  function refreshAlerts() {
    S.overview().then(function (data) {
      overviewCache = data;
      updateAlerts(data);
    }).catch(function () {});
  }

  /* ================= Orders ================= */
  function orderRow(order, compact) {
    var cells = [
      '#' + order.id,
      order.customerName || '—',
      {wrap: true, node: el('span', {}, [
        el('b', {className: 'block text-slate-900', text: order.serviceName || order.service || ''}),
        el('span', {className: 'muted', text: t(order.category || '') + ' · ' + t(order.requestTypeAr || '')})
      ])},
      order.technicianName || t('غير مسند بعد'),
      locationLabel(order.locationId)
    ];
    if (!compact) cells.push(fmtDate(order.date) + ' ' + (order.time || ''));
    cells.push(money(order.total));
    if (!compact) cells.push(paymentLabel(order.paymentMethod));
    cells.push(window.UI.statusBadge(order.status, ORDER_STATUS_LABELS[order.status]));
    cells.push(el('div', {className: 'row-actions'}, [
      iconButton('عرض تفاصيل الطلب', 'ri-eye-line', function () { openOrderDetail(order.id); })
    ]));
    return cells;
  }
  function renderOrders(root, token) {
    var f = filters.orders;
    loadSection(root, S.orders(f), function (orders) {
      append(root, [
        filterBar('orders', [
          el('div', {className: 'field field--search'}, [
            el('label', {text: t('بحث')}),
            searchInput('orders', 'ابحث برقم الطلب أو العميل أو الفني أو الهاتف')
          ]),
          field('الحالة', selectInput('orders', 'status',
            Object.keys(ORDER_STATUS_LABELS).map(function (s) { return [s, ORDER_STATUS_LABELS[s]]; }),
            'كل الحالات')),
          field('نوع الطلب', selectInput('orders', 'type',
            [['public', 'طلب عام'], ['direct', 'طلب مباشر']], 'عام ومباشر')),
          field('نوع الخدمة', selectInput('orders', 'category', CATEGORIES, 'كل أنواع الخدمة')),
          field('المنطقة', selectInput('orders', 'locationId', locationOptions(), 'كل المناطق')),
          field('من تاريخ', dateInput('orders', 'from', 'من تاريخ')),
          field('إلى تاريخ', dateInput('orders', 'to', 'إلى تاريخ'))
        ]),
        resultCount(orders.length, 'عدد الطلبات'),
        cardWith('طلبات الصيانة', 'ri-file-list-3-line',
          dataTable(['رقم الطلب', 'العميل', 'الخدمة', 'الفني', 'المنطقة', 'الموعد', 'الإجمالي', 'الدفع', 'الحالة', 'إجراءات'],
            orders.map(function (order) { return orderRow(order, false); }),
            'لا توجد طلبات مطابقة للفلاتر الحالية.'),
          [actionButton('تصدير', 'ri-download-2-line', function () {
            exportCsv('click-fanni-orders.csv',
              ['رقم الطلب', 'العميل', 'الهاتف', 'الخدمة', 'نوع الخدمة', 'نوع الطلب', 'الفني', 'المنطقة', 'الموعد', 'الإجمالي', 'عمولة المنصة', 'صافي الفني', 'طريقة الدفع', 'الحالة'],
              orders.map(function (o) {
                return [o.id, o.customerName, o.customerPhone, o.serviceName, o.category,
                  o.requestTypeAr, o.technicianName, o.locationName, o.date + ' ' + o.time,
                  o.total, o.platformFee, o.netEarnings, PAYMENT_LABELS[o.paymentMethod],
                  ORDER_STATUS_LABELS[o.status]];
              }));
          }), actionButton('طباعة', 'ri-printer-line', printSection)])
      ]);
    }, token);
  }
  function openOrderDetail(id) {
    var body = el('div');
    window.Dom.loading(body, 1);
    window.UI.openModal({title: 'تفاصيل الطلب #' + id, body: body, confirmText: 'إغلاق',
      cancelText: null, onConfirm: function () {}});
    Promise.all([S.order(id), S.technicians({specialization: ''})]).then(function (results) {
      var order = results[0];
      var technicians = results[1].filter(function (tech) {
        return tech.specialization === order.category &&
          tech.accountStatus !== 'suspended' && tech.identityStatus === 'verified';
      });
      clear(body);
      var statusSelect = el('select', {className: 'input', name: 'dashOrderStatus',
        attrs: {'aria-label': t('حالة الطلب')}});
      ['pending', 'accepted', 'on_the_way', 'completed', 'cancelled'].forEach(function (status) {
        statusSelect.appendChild(el('option', {value: status, text: t(ORDER_STATUS_LABELS[status])}));
      });
      statusSelect.value = order.status === 'rejected' ? 'pending' : order.status;
      var assignSelect = el('select', {className: 'input', name: 'dashOrderTechnician',
        attrs: {'aria-label': t('إسناد إلى فني')}});
      assignSelect.appendChild(el('option', {value: '', text: t('اختر فنيًا مناسبًا')}));
      technicians.forEach(function (tech) {
        assignSelect.appendChild(el('option', {value: tech.id,
          text: tech.fullName + ' · ' + t(tech.specialization) + ' · ' +
            (tech.available ? t('متاح الآن') : t('غير متاح حاليًا'))}));
      });
      if (order.technicianId) assignSelect.value = String(order.technicianId);
      function afterChange() {
        window.UI.closeModal();
        refreshAlerts();
        renderSection(currentSection(), true);
      }
      append(body, [
        el('div', {className: 'flex flex-wrap items-center gap-2 mb-4'}, [
          window.UI.statusBadge(order.status, ORDER_STATUS_LABELS[order.status]),
          badge(order.requestTypeAr, order.requestType === 'direct' ? '' : 'badge-orange'),
          order.urgent ? badge('طلب عاجل', 'badge-red') : null,
          badge(order.category, 'badge-gray')
        ]),
        detailGrid([
          ['العميل', order.customerName], ['هاتف العميل', order.customerPhone],
          ['البريد الإلكتروني', order.customerEmail],
          ['الخدمة', order.serviceName], ['الفني', order.technicianName || t('غير مسند بعد')],
          ['هاتف الفني', order.technicianPhone],
          ['المنطقة', locationLabel(order.locationId)], ['العنوان', order.address],
          ['الموعد', fmtDate(order.date) + ' · ' + (order.time || '')],
          ['تاريخ إنشاء الطلب', fmtDateTime(order.createdAt)],
          ['سعر الخدمة', money(order.servicePrice)],
          ['تكاليف إضافية', money(order.extraCost || 0)],
          ['إجمالي الطلب', money(order.total)],
          ['عمولة المنصة', money(order.platformFee) + ' (' + pct(order.platformRate) + ')'],
          ['صافي الفني', money(order.netEarnings)],
          ['طريقة الدفع', paymentLabel(order.paymentMethod)],
          ['حالة الدفع', t({paid: 'تم الدفع', pending: 'بانتظار الدفع',
            cash_on_delivery: 'الدفع عند التنفيذ'}[order.paymentStatus] || order.paymentStatus)],
          ['عدد العروض', num(order.offersCount)],
          ['رسائل المحادثة', num(order.messagesCount)]
        ]),
        el('div', {className: 'mt-4 space-y-3'}, [
          el('div', {className: 'detail-item'}, [
            el('dt', {text: t('وصف العطل أو الخدمة')}),
            el('dd', {text: order.desc || order.description || '—'})
          ]),
          order.executionReport ? el('div', {className: 'detail-item'}, [
            el('dt', {text: t('تقرير تنفيذ المهمة')}),
            el('dd', {text: order.executionReport})
          ]) : null,
          order.cancellationReason ? el('div', {className: 'detail-item'}, [
            el('dt', {text: t('سبب الإلغاء')}),
            el('dd', {text: order.cancellationReason})
          ]) : null
        ]),
        order.offers && order.offers.length ? el('div', {className: 'mt-5'}, [
          el('h3', {className: 'font-extrabold text-slate-900 mb-3', text: t('عروض الفنيين على هذا الطلب')}),
          dataTable(['الفني', 'السعر', 'موعد الوصول', 'الحالة'],
            order.offers.map(function (offer) {
              return [offer.technicianName, money(offer.price),
                fmtDate(offer.arrivalDate) + ' ' + (offer.arrivalTime || ''),
                offerBadge(offer.status)];
            }))
        ]) : null,
        el('div', {className: 'grid sm:grid-cols-2 gap-4 mt-6'}, [
          el('div', {className: 'detail-item'}, [
            el('dt', {text: t('تغيير حالة الطلب')}),
            el('div', {className: 'flex gap-2 mt-2'}, [
              statusSelect,
              actionButton('حفظ الحالة', 'ri-save-line', function () {
                var next = statusSelect.value;
                if (next === order.status) { window.UI.toast('الطلب في هذه الحالة بالفعل', true); return; }
                confirmAction({
                  title: 'تغيير حالة الطلب',
                  body: 'سيتم تغيير حالة الطلب #' + order.id + ' إلى: ' + ORDER_STATUS_LABELS[next] +
                    ' وسيصل إشعار للعميل والفني.',
                  confirmText: 'تغيير الحالة', danger: next === 'cancelled',
                  action: function () { return S.setOrderStatus(order.id, next); },
                  after: afterChange
                });
              }, 'btn-primary')
            ])
          ]),
          el('div', {className: 'detail-item'}, [
            el('dt', {text: t('إسناد أو إعادة إسناد فني')}),
            el('div', {className: 'flex gap-2 mt-2'}, [
              assignSelect,
              actionButton('إسناد', 'ri-user-received-line', function () {
                if (!assignSelect.value) { window.UI.toast('اختر فنيًا مناسبًا أولًا', true); return; }
                confirmAction({
                  title: 'إسناد الطلب إلى فني',
                  body: 'سيُسند الطلب #' + order.id + ' إلى الفني المختار وتصبح حالته: تم قبول الطلب.',
                  confirmText: 'إسناد الطلب',
                  action: function () { return S.assignOrder(order.id, Number(assignSelect.value)); },
                  after: afterChange
                });
              }, 'btn-primary')
            ]),
            order.technicianId ? el('button', {
              className: 'btn btn-ghost !py-2 mt-2', attrs: {type: 'button'},
              text: t('إلغاء الإسناد وإعادة نشر الطلب عامًا'),
              on: {click: function () {
                confirmAction({
                  title: 'إعادة نشر الطلب عامًا',
                  body: 'سيُلغى إسناد الفني الحالي ويصبح الطلب عامًا لأقرب الفنيين المناسبين.',
                  confirmText: 'إعادة النشر',
                  action: function () { return S.assignOrder(order.id, null); },
                  after: afterChange
                });
              }}
            }) : null
          ])
        ])
      ]);
      if (window.I18n.isEnglish()) window.I18n.translateTree(body);
    }).catch(function (error) {
      window.Dom.error(body, error && error.message, function () { openOrderDetail(id); });
    });
  }

  /* ================= Customers ================= */
  function userOrdersTable(orders) {
    return dataTable(['رقم الطلب', 'الخدمة', 'الفني', 'المنطقة', 'الإجمالي', 'الحالة'],
      (orders || []).map(function (order) {
        return ['#' + order.id, order.serviceName || order.service,
          order.technicianName || t('غير مسند بعد'), locationLabel(order.locationId),
          money(order.total), window.UI.statusBadge(order.status, ORDER_STATUS_LABELS[order.status])];
      }), 'لا توجد طلبات لهذا الحساب بعد.');
  }
  function renderCustomers(root, token) {
    loadSection(root, S.customers(filters.customers), function (customers) {
      append(root, [
        filterBar('customers', [
          el('div', {className: 'field field--search'}, [
            el('label', {text: t('بحث')}),
            searchInput('customers', 'ابحث باسم العميل أو الهاتف أو البريد')
          ]),
          field('حالة الحساب', selectInput('customers', 'status',
            [['active', 'الحساب مفعّل'], ['suspended', 'الحساب موقوف']], 'كل الحسابات')),
          field('المنطقة', selectInput('customers', 'locationId', locationOptions(), 'كل المناطق'))
        ]),
        resultCount(customers.length, 'عدد العملاء'),
        cardWith('حسابات العملاء', 'ri-user-heart-line',
          dataTable(['العميل', 'الهاتف', 'المنطقة', 'الطلبات', 'مكتملة', 'إجمالي المدفوع', 'الحالة', 'إجراءات'],
            customers.map(function (customer) {
              return [
                {wrap: true, node: el('span', {}, [
                  el('b', {className: 'block text-slate-900', text: customer.fullName}),
                  el('span', {className: 'muted', text: customer.email, attrs: {dir: 'ltr'}})
                ])},
                customer.phone, locationLabel(customer.locationId),
                num(customer.ordersCount), num(customer.completedOrders),
                money(customer.totalSpent), accountBadge(customer),
                el('div', {className: 'row-actions'}, [
                  iconButton('عرض تفاصيل العميل', 'ri-eye-line', function () {
                    openCustomerDetail(customer.id);
                  }),
                  customer.accountStatus === 'suspended'
                    ? iconButton('تفعيل الحساب', 'ri-user-follow-line', function () {
                        confirmAction({title: 'تفعيل حساب العميل',
                          body: 'سيتم تفعيل حساب ' + customer.fullName + ' وسيصله إشعار بذلك.',
                          confirmText: 'تفعيل الحساب',
                          action: function () { return S.setCustomerStatus(customer.id, 'active'); },
                          after: function () { renderSection('customers', true); }});
                      }, 'icon-btn--green')
                    : iconButton('إيقاف الحساب', 'ri-user-forbid-line', function () {
                        confirmAction({title: 'إيقاف حساب العميل',
                          body: 'سيتم إيقاف حساب ' + customer.fullName +
                            ' ولن يستطيع تسجيل الدخول حتى تعيد تفعيله.',
                          confirmText: 'إيقاف الحساب', danger: true,
                          action: function () { return S.setCustomerStatus(customer.id, 'suspended'); },
                          after: function () { renderSection('customers', true); }});
                      }, 'icon-btn--danger')
                ])
              ];
            }), 'لا يوجد عملاء مطابقون للفلاتر الحالية.'))
      ]);
    }, token);
  }
  function openCustomerDetail(id) {
    var body = el('div');
    window.Dom.loading(body, 1);
    window.UI.openModal({title: 'تفاصيل العميل', body: body, confirmText: 'إغلاق',
      cancelText: null, onConfirm: function () {}});
    S.customer(id).then(function (customer) {
      clear(body);
      append(body, [
        el('div', {className: 'flex flex-wrap items-center gap-2 mb-4'}, [
          accountBadge(customer),
          badge('تقييم العميل', 'badge-gray'),
          window.UI.stars(customer.customerRating || 5)
        ]),
        detailGrid([
          ['الاسم', customer.fullName], ['البريد الإلكتروني', customer.email],
          ['الهاتف', customer.phone], ['المنطقة', locationLabel(customer.locationId)],
          ['العنوان', customer.address], ['تاريخ إنشاء الحساب', fmtDate(customer.createdAt)],
          ['إجمالي الطلبات', num(customer.ordersCount)],
          ['طلبات نشطة', num(customer.activeOrders)],
          ['طلبات مكتملة', num(customer.completedOrders)],
          ['طلبات ملغية', num(customer.cancelledOrders)],
          ['إجمالي المدفوع', money(customer.totalSpent)],
          ['شكاوى مفتوحة', num(customer.openComplaints)]
        ]),
        el('h3', {className: 'font-extrabold text-slate-900 mt-6 mb-3', text: t('طلبات العميل')}),
        userOrdersTable(customer.orders),
        customer.complaints && customer.complaints.length ? el('div', {}, [
          el('h3', {className: 'font-extrabold text-slate-900 mt-6 mb-3', text: t('شكاوى العميل')}),
          dataTable(['رقم الشكوى', 'النوع', 'الخدمة', 'الحالة'],
            customer.complaints.map(function (c) {
              return ['#' + c.id, c.type, c.service || '—', complaintBadge(c.status)];
            }))
        ]) : null
      ]);
      if (window.I18n.isEnglish()) window.I18n.translateTree(body);
    }).catch(function (error) {
      window.Dom.error(body, error && error.message, function () { openCustomerDetail(id); });
    });
  }

  /* ================= Technicians ================= */
  function renderTechnicians(root, token) {
    loadSection(root, S.technicians(filters.technicians), function (technicians) {
      append(root, [
        filterBar('technicians', [
          el('div', {className: 'field field--search'}, [
            el('label', {text: t('بحث')}),
            searchInput('technicians', 'ابحث باسم الفني أو الهاتف أو البريد')
          ]),
          field('التخصص', selectInput('technicians', 'specialization', CATEGORIES, 'كل التخصصات')),
          field('التوفر', selectInput('technicians', 'availability',
            [['available', 'متاح الآن'], ['unavailable', 'غير متاح حاليًا']], 'الكل')),
          field('حالة الاعتماد', selectInput('technicians', 'identityStatus',
            [['verified', 'معتمد'], ['pending', 'قيد مراجعة الإدارة'], ['rejected', 'غير معتمد']],
            'كل حالات الاعتماد')),
          field('حالة الحساب', selectInput('technicians', 'status',
            [['active', 'الحساب مفعّل'], ['suspended', 'الحساب موقوف']], 'كل الحسابات')),
          field('أقل تقييم', selectInput('technicians', 'minRating',
            [['4.5', '4.5 فأكثر'], ['4.7', '4.7 فأكثر'], ['4.9', '4.9 فأكثر']], 'أي تقييم'))
        ]),
        resultCount(technicians.length, 'عدد الفنيين'),
        cardWith('حسابات الفنيين', 'ri-hammer-line',
          dataTable(['الفني', 'التخصص', 'المنطقة', 'التقييم', 'التوفر', 'الرصيد المتاح', 'الاعتماد', 'الحالة', 'إجراءات'],
            technicians.map(function (tech) {
              return [
                {wrap: true, node: el('span', {}, [
                  el('b', {className: 'block text-slate-900', text: tech.fullName}),
                  el('span', {className: 'muted', text: tech.phone})
                ])},
                t(tech.specialization || ''), locationLabel(tech.locationId),
                window.UI.stars(tech.rating || 0),
                tech.available ? badge('متاح الآن', 'badge-green') : badge('غير متاح حاليًا', 'badge-gray'),
                money(tech.availableBalance), identityBadge(tech), accountBadge(tech),
                el('div', {className: 'row-actions'}, [
                  iconButton('عرض تفاصيل الفني', 'ri-eye-line', function () {
                    openTechnicianDetail(tech.id);
                  }),
                  tech.identityStatus === 'pending'
                    ? iconButton('اعتماد الفني', 'ri-shield-check-line', function () {
                        confirmAction({title: 'اعتماد حساب الفني',
                          body: 'سيتم اعتماد ' + tech.fullName +
                            ' وسيظهر للعملاء ويستطيع تسجيل الدخول واستقبال الطلبات.',
                          confirmText: 'اعتماد الفني',
                          action: function () { return S.setTechnicianIdentity(tech.id, 'verified'); },
                          after: function () { renderSection('technicians', true); }});
                      }, 'icon-btn--green')
                    : null,
                  tech.accountStatus === 'suspended'
                    ? iconButton('تفعيل الحساب', 'ri-user-follow-line', function () {
                        confirmAction({title: 'تفعيل حساب الفني',
                          body: 'سيتم تفعيل حساب ' + tech.fullName + ' وسيصله إشعار بذلك.',
                          confirmText: 'تفعيل الحساب',
                          action: function () { return S.setTechnicianStatus(tech.id, 'active'); },
                          after: function () { renderSection('technicians', true); }});
                      }, 'icon-btn--green')
                    : iconButton('إيقاف الحساب', 'ri-user-forbid-line', function () {
                        confirmAction({title: 'إيقاف حساب الفني',
                          body: 'سيتم إيقاف حساب ' + tech.fullName +
                            ' ولن يظهر للعملاء أو يستقبل طلبات جديدة حتى تعيد تفعيله.',
                          confirmText: 'إيقاف الحساب', danger: true,
                          action: function () { return S.setTechnicianStatus(tech.id, 'suspended'); },
                          after: function () { renderSection('technicians', true); }});
                      }, 'icon-btn--danger')
                ])
              ];
            }), 'لا يوجد فنيون مطابقون للفلاتر الحالية.'))
      ]);
    }, token);
  }
  function openTechnicianDetail(id) {
    var body = el('div');
    window.Dom.loading(body, 1);
    window.UI.openModal({title: 'تفاصيل الفني', body: body, confirmText: 'إغلاق',
      cancelText: null, onConfirm: function () {}});
    S.technician(id).then(function (tech) {
      clear(body);
      var payout = tech.payoutMethodsMasked || {};
      function afterChange() {
        window.UI.closeModal();
        refreshAlerts();
        renderSection(currentSection(), true);
      }
      append(body, [
        el('div', {className: 'flex flex-wrap items-center gap-2 mb-4'}, [
          identityBadge(tech), accountBadge(tech),
          tech.available ? badge('متاح الآن', 'badge-green') : badge('غير متاح حاليًا', 'badge-gray'),
          window.UI.stars(tech.rating || 0),
          el('span', {className: 'muted', text: '(' + num(tech.reviews || 0) + ' ' + t('تقييم') + ')'})
        ]),
        detailGrid([
          ['الاسم', tech.fullName], ['البريد الإلكتروني', tech.email],
          ['الهاتف', tech.phone], ['التخصص', t(tech.specialization || '')],
          ['الرقم القومي', tech.nationalId || tech.nationalIdMasked || '—'],
          ['سنوات الخبرة', num(tech.experience || 0)],
          ['المنطقة', locationLabel(tech.locationId)], ['العنوان', tech.address],
          ['مناطق العمل', (tech.serviceAreaIds || []).map(locationLabel).join('، ')],
          ['نطاق العمل', num(tech.radiusKm || 0) + ' ' + t('كم')],
          ['السعر الأساسي', money(tech.basePrice)],
          ['مهام مكتملة', num(tech.jobs || 0)],
          ['الرصيد المتاح للسحب', money(tech.availableBalance)],
          ['إجمالي الأرباح', money(tech.totalEarnings)],
          ['سحوبات قيد المراجعة', money(tech.pendingWithdrawal)],
          ['إجمالي المسحوب', money(tech.totalWithdrawn)],
          ['وسائل الاستلام', [
            payout.vodafoneCash ? t('فودافون كاش') + ': ' + payout.vodafoneCash : '',
            payout.orangeCash ? t('أورانج كاش') + ': ' + payout.orangeCash : '',
            payout.etisalatCash ? t('اتصالات كاش') + ': ' + payout.etisalatCash : '',
            payout.wePay ? t('وي باي') + ': ' + payout.wePay : '',
            payout.instapay ? t('إنستا باي') + ': ' + payout.instapay : '',
            payout.bankAccount ? t('تحويل بنكي') + ': ' + payout.bankAccount : ''
          ].filter(Boolean).join(' · ') || '—']
        ]),
        tech.bio || tech.desc ? el('div', {className: 'detail-item mt-4'}, [
          el('dt', {text: t('نبذة عن الفني')}),
          el('dd', {text: tech.bio || tech.desc})
        ]) : null,
        el('div', {className: 'flex flex-wrap gap-2 mt-5'}, [
          tech.identityStatus !== 'verified'
            ? actionButton('اعتماد الفني', 'ri-shield-check-line', function () {
                confirmAction({title: 'اعتماد حساب الفني',
                  body: 'سيتم اعتماد ' + tech.fullName + ' وسيظهر للعملاء ويستقبل الطلبات.',
                  confirmText: 'اعتماد الفني',
                  action: function () { return S.setTechnicianIdentity(tech.id, 'verified'); },
                  after: afterChange});
              }, 'btn-primary') : null,
          tech.identityStatus !== 'rejected'
            ? actionButton('رفض الاعتماد', 'ri-shield-cross-line', function () {
                confirmAction({title: 'رفض اعتماد الفني',
                  body: 'لن يظهر ' + tech.fullName + ' للعملاء ولن يستطيع تسجيل الدخول.',
                  confirmText: 'رفض الاعتماد', danger: true,
                  action: function () { return S.setTechnicianIdentity(tech.id, 'rejected'); },
                  after: afterChange});
              }) : null,
          actionButton(tech.available ? 'جعله غير متاح' : 'جعله متاحًا',
            tech.available ? 'ri-time-line' : 'ri-checkbox-circle-line', function () {
              confirmAction({title: 'تغيير توفر الفني',
                body: tech.available
                  ? 'سيصبح ' + tech.fullName + ' غير متاح لاستقبال طلبات جديدة.'
                  : 'سيصبح ' + tech.fullName + ' متاحًا لاستقبال الطلبات.',
                confirmText: 'تأكيد التغيير',
                action: function () { return S.setTechnicianAvailability(tech.id, !tech.available); },
                after: afterChange});
            }),
          tech.accountStatus === 'suspended'
            ? actionButton('تفعيل الحساب', 'ri-user-follow-line', function () {
                confirmAction({title: 'تفعيل حساب الفني',
                  body: 'سيتم تفعيل حساب ' + tech.fullName + '.',
                  confirmText: 'تفعيل الحساب',
                  action: function () { return S.setTechnicianStatus(tech.id, 'active'); },
                  after: afterChange});
              }, 'btn-primary')
            : actionButton('إيقاف الحساب', 'ri-user-forbid-line', function () {
                confirmAction({title: 'إيقاف حساب الفني',
                  body: 'سيتم إيقاف حساب ' + tech.fullName + ' ولن يستقبل طلبات جديدة.',
                  confirmText: 'إيقاف الحساب', danger: true,
                  action: function () { return S.setTechnicianStatus(tech.id, 'suspended'); },
                  after: afterChange});
              })
        ]),
        el('h3', {className: 'font-extrabold text-slate-900 mt-6 mb-3', text: t('طلبات الفني')}),
        userOrdersTable(tech.orders),
        tech.reviews && tech.reviews.length ? el('div', {}, [
          el('h3', {className: 'font-extrabold text-slate-900 mt-6 mb-3', text: t('أحدث تقييمات الفني')}),
          dataTable(['العميل', 'التقييم', 'التعليق', 'التاريخ'],
            tech.reviews.slice(0, 5).map(function (review) {
              return [review.customerName, window.UI.stars(review.rating),
                {wrap: true, node: el('span', {text: review.comment || '—'})},
                fmtDate(review.createdAt)];
            }))
        ]) : null
      ]);
      if (window.I18n.isEnglish()) window.I18n.translateTree(body);
    }).catch(function (error) {
      window.Dom.error(body, error && error.message, function () { openTechnicianDetail(id); });
    });
  }

  /* ================= Services ================= */
  function renderServices(root, token) {
    loadSection(root, S.services(filters.services), function (services) {
      append(root, [
        sectionHead('خدمات الصيانة', 'إضافة الخدمات وتعديل أسعارها وإيقاف ظهورها للعملاء عند الحاجة', [
          actionButton('إضافة خدمة جديدة', 'ri-add-circle-line', function () {
            openServiceForm(null);
          }, 'btn-primary')
        ]),
        filterBar('services', [
          el('div', {className: 'field field--search'}, [
            el('label', {text: t('بحث')}),
            searchInput('services', 'ابحث باسم الخدمة أو وصفها')
          ]),
          field('التصنيف', selectInput('services', 'category', CATEGORIES, 'كل التصنيفات')),
          field('حالة الخدمة', selectInput('services', 'status',
            [['active', 'ظاهرة للعملاء'], ['inactive', 'موقوفة']], 'كل الخدمات'))
        ]),
        resultCount(services.length, 'عدد الخدمات'),
        services.length ? el('div', {className: 'grid sm:grid-cols-2 xl:grid-cols-3 gap-4'},
          services.map(function (service) {
            return el('article', {className: 'card p-5 flex flex-col'}, [
              el('div', {className: 'flex items-start justify-between gap-3'}, [
                el('span', {className: 'icon-box'}, [icon(service.icon || 'ri-tools-line', '')]),
                service.isActive === false ? badge('موقوفة', 'badge-red') : badge('ظاهرة للعملاء', 'badge-green')
              ]),
              el('h3', {className: 'font-extrabold text-slate-900 text-lg mt-4', text: service.name}),
              el('p', {className: 'muted mt-1 flex-1', text: service.desc}),
              el('div', {className: 'flex flex-wrap gap-2 mt-4'}, [
                badge(service.category, 'badge-gray'),
                badge(service.duration || '', 'badge-gray'),
                el('span', {className: 'badge'}, [icon('ri-star-fill', 'text-amber-500'),
                  document.createTextNode(num(service.rating || 0))])
              ]),
              el('div', {className: 'flex items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-100'}, [
                el('span', {}, [
                  el('b', {className: 'text-brand-700 text-lg', text: money(service.basePrice)}),
                  el('span', {className: 'muted block', text: t('السعر الأساسي') + ' · ' +
                    num(service.ordersCount) + ' ' + t('طلب مرتبط')})
                ]),
                el('div', {className: 'row-actions'}, [
                  iconButton('تعديل الخدمة', 'ri-edit-line', function () { openServiceForm(service); }),
                  service.isActive === false
                    ? iconButton('تفعيل الخدمة', 'ri-eye-line', function () {
                        confirmAction({title: 'تفعيل الخدمة',
                          body: 'ستظهر خدمة «' + service.name + '» للعملاء من جديد.',
                          confirmText: 'تفعيل الخدمة',
                          action: function () { return S.updateService(service.id, {isActive: true}); },
                          after: function () { renderSection('services', true); }});
                      }, 'icon-btn--green')
                    : iconButton('إيقاف الخدمة', 'ri-eye-off-line', function () {
                        confirmAction({title: 'إيقاف الخدمة',
                          body: 'لن تظهر خدمة «' + service.name + '» للعملاء حتى تعيد تفعيلها.',
                          confirmText: 'إيقاف الخدمة', danger: true,
                          action: function () { return S.updateService(service.id, {isActive: false}); },
                          after: function () { renderSection('services', true); }});
                      }),
                  iconButton('حذف الخدمة', 'ri-delete-bin-line', function () {
                    confirmAction({title: 'حذف الخدمة',
                      body: 'سيتم حذف خدمة «' + service.name + '» نهائيًا. الخدمات المرتبطة بطلبات سابقة لا تُحذف، ويمكن إيقافها بدلًا من ذلك.',
                      confirmText: 'حذف الخدمة', danger: true,
                      action: function () { return S.deleteService(service.id); },
                      after: function () { renderSection('services', true); }});
                  }, 'icon-btn--danger')
                ])
              ])
            ]);
          }))
          : (function () {
              var wrap = el('div');
              window.Dom.empty(wrap, 'لا توجد خدمات مطابقة للفلاتر الحالية.');
              return wrap;
            })()
      ]);
    }, token);
  }
  function openServiceForm(service) {
    var isEdit = Boolean(service);
    var nameInput = el('input', {className: 'input', name: 'dashServiceName',
      value: service ? service.name : '', placeholder: t('اكتب اسم الخدمة'),
      autocomplete: 'off', attrs: {'aria-label': t('اسم الخدمة')}});
    var categorySelect = el('select', {className: 'input', name: 'dashServiceCategory',
      attrs: {'aria-label': t('تصنيف الخدمة')}});
    CATEGORIES.forEach(function (category) {
      categorySelect.appendChild(el('option', {value: category, text: t(category)}));
    });
    categorySelect.value = service ? service.category : CATEGORIES[0];
    var descInput = el('textarea', {className: 'input', name: 'dashServiceDesc', rows: 3,
      placeholder: t('اكتب وصفًا واضحًا للخدمة'), attrs: {'aria-label': t('وصف الخدمة')}});
    descInput.value = service ? service.desc : '';
    var priceInput = el('input', {className: 'input', name: 'dashServicePrice', type: 'number',
      min: '1', step: '1', value: service ? service.basePrice : '',
      placeholder: t('أدخل سعر الخدمة الأساسي'), attrs: {'aria-label': t('السعر الأساسي')}});
    var durationInput = el('input', {className: 'input', name: 'dashServiceDuration',
      value: service ? service.duration : '60 دقيقة', autocomplete: 'off',
      placeholder: t('مثال: 60–90 دقيقة'), attrs: {'aria-label': t('المدة المتوقعة')}});
    var locationSelect = el('select', {className: 'input', name: 'dashServiceLocation',
      attrs: {'aria-label': t('منطقة الخدمة')}});
    locationOptions().forEach(function (option) {
      locationSelect.appendChild(el('option', {value: option[0], text: option[1]}));
    });
    locationSelect.value = service ? service.locationId : 'university-district';
    var iconSelect = el('select', {className: 'input', name: 'dashServiceIcon',
      attrs: {'aria-label': t('أيقونة الخدمة')}});
    SERVICE_ICONS.forEach(function (iconName) {
      iconSelect.appendChild(el('option', {value: iconName, text: iconName.replace('ri-', '').replace('-line', '')}));
    });
    iconSelect.value = service && SERVICE_ICONS.indexOf(service.icon) !== -1 ? service.icon : 'ri-tools-line';
    var includesInput = el('input', {className: 'input', name: 'dashServiceIncludes',
      value: service ? (service.includes || []).join('، ') : '', autocomplete: 'off',
      placeholder: t('افصل بين عناصر الخدمة بفاصلة'), attrs: {'aria-label': t('تشمل الخدمة')}});
    var activeInput = el('input', {type: 'checkbox', className: 'switch',
      checked: !service || service.isActive !== false, name: 'dashServiceActive',
      attrs: {'aria-label': t('الخدمة ظاهرة للعملاء')}});
    var body = el('div', {className: 'space-y-4'}, [
      el('div', {className: 'grid sm:grid-cols-2 gap-4'}, [
        el('div', {}, [el('label', {className: 'label', text: t('اسم الخدمة')}), nameInput]),
        el('div', {}, [el('label', {className: 'label', text: t('تصنيف الخدمة')}), categorySelect])
      ]),
      el('div', {}, [el('label', {className: 'label', text: t('وصف الخدمة')}), descInput]),
      el('div', {className: 'grid sm:grid-cols-2 gap-4'}, [
        el('div', {}, [el('label', {className: 'label', text: t('السعر الأساسي') + ' (' + t('ج.م') + ')'}), priceInput]),
        el('div', {}, [el('label', {className: 'label', text: t('المدة المتوقعة')}), durationInput]),
        el('div', {}, [el('label', {className: 'label', text: t('منطقة الخدمة')}), locationSelect]),
        el('div', {}, [el('label', {className: 'label', text: t('أيقونة الخدمة')}), iconSelect])
      ]),
      el('div', {}, [el('label', {className: 'label', text: t('تشمل الخدمة')}), includesInput]),
      el('label', {className: 'flex items-center gap-3 font-bold text-slate-700'}, [
        activeInput, document.createTextNode(t('الخدمة ظاهرة للعملاء'))
      ])
    ]);
    window.UI.openModal({
      title: isEdit ? 'تعديل الخدمة' : 'إضافة خدمة جديدة',
      body: body, confirmText: 'حفظ الخدمة', cancelText: 'إلغاء',
      onConfirm: function () {
        var data = {
          name: nameInput.value.trim(), category: categorySelect.value,
          desc: descInput.value.trim(), basePrice: Number(priceInput.value),
          duration: durationInput.value.trim(), locationId: locationSelect.value,
          icon: iconSelect.value,
          includes: includesInput.value.split(/[،,]/).map(function (s) { return s.trim(); }).filter(Boolean),
          isActive: activeInput.checked
        };
        var request = isEdit ? S.updateService(service.id, data) : S.createService(data);
        return request.then(function (result) {
          toastOk(result, 'تم حفظ الخدمة بنجاح');
          renderSection('services', true);
        });
      }
    });
  }

  /* ================= Offers ================= */
  function renderOffers(root, token) {
    loadSection(root, S.offers(filters.offers), function (offers) {
      append(root, [
        filterBar('offers', [
          el('div', {className: 'field field--search'}, [
            el('label', {text: t('بحث')}),
            searchInput('offers', 'ابحث برقم الطلب أو الفني أو العميل')
          ]),
          field('حالة العرض', selectInput('offers', 'status',
            Object.keys(OFFER_LABELS).map(function (s) { return [s, OFFER_LABELS[s]]; }),
            'كل العروض')),
          field('من تاريخ', dateInput('offers', 'from', 'من تاريخ')),
          field('إلى تاريخ', dateInput('offers', 'to', 'إلى تاريخ'))
        ]),
        resultCount(offers.length, 'عدد العروض'),
        cardWith('عروض الفنيين على الطلبات العامة', 'ri-price-tag-3-line',
          dataTable(['رقم العرض', 'الطلب', 'العميل', 'الفني', 'السعر', 'موعد الوصول', 'رسالة الفني', 'الحالة', 'إجراءات'],
            offers.map(function (offer) {
              return ['#' + offer.id,
                {wrap: true, node: el('span', {}, [
                  el('b', {className: 'block text-slate-900', text: '#' + offer.orderId + ' · ' + (offer.serviceName || '')}),
                  el('span', {className: 'muted', text: offer.locationName || ''})
                ])},
                offer.customerName || '—',
                {wrap: true, node: el('span', {}, [
                  el('b', {className: 'block text-slate-900', text: offer.technicianName || ''}),
                  el('span', {className: 'muted', text: t(offer.technicianSpecialization || '')})
                ])},
                money(offer.price),
                fmtDate(offer.arrivalDate) + ' ' + (offer.arrivalTime || ''),
                {wrap: true, node: el('span', {className: 'muted', text: offer.message || '—'})},
                offerBadge(offer.status),
                el('div', {className: 'row-actions'}, [
                  iconButton('عرض تفاصيل الطلب', 'ri-eye-line', function () {
                    openOrderDetail(offer.orderId);
                  })
                ])
              ];
            }), 'لا توجد عروض مطابقة للفلاتر الحالية.'))
      ]);
    }, token);
  }

  /* ================= Payments & transactions ================= */
  function renderPayments(root, token) {
    var tab = filters.payments.tab || 'payments';
    var promise = tab === 'transactions'
      ? S.transactions(filters.payments) : S.payments(filters.payments);
    loadSection(root, promise, function (data) {
      var tabs = el('div', {className: 'flex flex-wrap gap-2 mb-5 no-print', attrs: {role: 'tablist',
        'aria-label': t('المدفوعات والمعاملات')}},
        [['payments', 'مدفوعات العملاء', 'ri-bank-card-line'],
         ['transactions', 'معاملات الفنيين', 'ri-exchange-funds-line']].map(function (item) {
          return el('button', {
            className: 'tab-btn' + (tab === item[0] ? ' active' : ''),
            attrs: {type: 'button', role: 'tab', 'aria-selected': tab === item[0] ? 'true' : 'false'},
            on: {click: function () {
              filters.payments.tab = item[0];
              renderSection('payments', true);
            }}
          }, [icon(item[2], tab === item[0] ? 'text-white' : 'text-slate-500'),
              document.createTextNode(t(item[1]))]);
        }));
      var filterControls = [
        el('div', {className: 'field field--search'}, [
          el('label', {text: t('بحث')}),
          searchInput('payments', 'ابحث برقم الطلب أو العميل أو الفني')
        ]),
        field('طريقة الدفع', selectInput('payments', 'method',
          Object.keys(PAYMENT_LABELS).filter(function (m) { return m !== 'bank_transfer'; })
            .map(function (m) { return [m, PAYMENT_LABELS[m]]; }), 'كل طرق الدفع')),
        field('من تاريخ', dateInput('payments', 'from', 'من تاريخ')),
        field('إلى تاريخ', dateInput('payments', 'to', 'إلى تاريخ'))
      ];
      if (tab === 'payments') {
        filterControls.splice(2, 0, field('حالة الدفع', selectInput('payments', 'status',
          [['paid', 'تم الدفع'], ['cash_on_delivery', 'الدفع عند التنفيذ'],
           ['pending', 'بانتظار الدفع']], 'كل الحالات')));
        var summary = data.summary;
        append(root, [
          tabs,
          el('div', {className: 'grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-5'}, [
            kpiCard('إجمالي المدفوعات', money(summary.total), 'ri-bank-card-line'),
            kpiCard('عمولة المنصة', money(summary.platformFees), 'ri-percent-line', 'kpi-card--orange'),
            kpiCard('صافي أرباح الفنيين', money(summary.techniciansNet), 'ri-wallet-3-line', 'kpi-card--green'),
            kpiCard('عدد عمليات الدفع', num(summary.count), 'ri-exchange-funds-line')
          ]),
          cardWith('المدفوعات حسب طريقة الدفع', 'ri-pie-chart-2-line',
            hBars(summary.byMethod.map(function (row) {
              return {label: PAYMENT_LABELS[row.method], value: row.total,
                display: num(row.count) + ' · ' + money(row.total)};
            }))),
          el('div', {className: 'mt-5'}, [filterBar('payments', filterControls)]),
          resultCount(data.items.length, 'عدد عمليات الدفع'),
          cardWith('مدفوعات العملاء', 'ri-bank-card-line',
            dataTable(['رقم العملية', 'الطلب', 'العميل', 'الفني', 'الخدمة', 'طريقة الدفع', 'المبلغ', 'عمولة المنصة', 'صافي الفني', 'الحالة', 'التاريخ'],
              data.items.map(function (payment) {
                return ['#' + payment.id, '#' + payment.orderId, payment.customerName,
                  payment.technicianName || t('غير مسند بعد'), payment.serviceName,
                  paymentLabel(payment.paymentMethod), money(payment.amount),
                  money(payment.platformFee), money(payment.netEarnings),
                  payment.status === 'paid' ? badge('تم الدفع', 'badge-green')
                    : badge('الدفع عند التنفيذ', 'badge-orange'),
                  fmtDateTime(payment.createdAt)];
              }), 'لا توجد مدفوعات مطابقة للفلاتر الحالية.'),
            [actionButton('تصدير', 'ri-download-2-line', function () {
              exportCsv('click-fanni-payments.csv',
                ['رقم العملية', 'رقم الطلب', 'العميل', 'الفني', 'الخدمة', 'طريقة الدفع', 'المبلغ', 'عمولة المنصة', 'صافي الفني', 'الحالة', 'التاريخ'],
                data.items.map(function (p) {
                  return [p.id, p.orderId, p.customerName, p.technicianName, p.serviceName,
                    PAYMENT_LABELS[p.paymentMethod], p.amount, p.platformFee, p.netEarnings,
                    p.status, p.createdAt];
                }));
            }), actionButton('طباعة', 'ri-printer-line', printSection)])
        ]);
      } else {
        filterControls.splice(2, 0, field('نوع المعاملة', selectInput('payments', 'type',
          [['earning', 'أرباح طلب'], ['withdrawal', 'سحب أرباح']], 'كل المعاملات')));
        append(root, [
          tabs,
          filterBar('payments', filterControls),
          resultCount(data.length, 'عدد المعاملات'),
          cardWith('معاملات الفنيين', 'ri-exchange-funds-line',
            dataTable(['رقم المعاملة', 'الفني', 'النوع', 'الطلب', 'الوسيلة', 'المبلغ', 'الحالة', 'التاريخ'],
              data.map(function (tx) {
                return ['#' + tx.id, tx.technicianName, t(TX_LABELS[tx.type] || tx.title || ''),
                  tx.orderId ? '#' + tx.orderId : '—', paymentLabel(tx.method),
                  el('b', {className: Number(tx.amount) < 0 ? 'text-red-600' : 'text-emerald-700',
                    text: money(tx.amount)}),
                  tx.type === 'withdrawal' ? withdrawalBadge(tx.status)
                    : badge('مكتملة', 'badge-green'),
                  fmtDateTime(tx.createdAt || tx.date)];
              }), 'لا توجد معاملات مطابقة للفلاتر الحالية.'),
            [actionButton('تصدير', 'ri-download-2-line', function () {
              exportCsv('click-fanni-transactions.csv',
                ['رقم المعاملة', 'الفني', 'النوع', 'رقم الطلب', 'الوسيلة', 'المبلغ', 'الحالة', 'التاريخ'],
                data.map(function (tx) {
                  return [tx.id, tx.technicianName, TX_LABELS[tx.type] || tx.title, tx.orderId || '',
                    PAYMENT_LABELS[tx.method] || tx.method, tx.amount, tx.status, tx.createdAt || tx.date];
                }));
            }), actionButton('طباعة', 'ri-printer-line', printSection)])
        ]);
      }
    }, token);
  }

  /* ================= Withdrawals ================= */
  function renderWithdrawals(root, token) {
    loadSection(root, S.withdrawals(filters.withdrawals), function (withdrawals) {
      var pending = withdrawals.filter(function (w) {
        return w.status === 'pending' || w.status === 'approved';
      });
      append(root, [
        el('div', {className: 'grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-5'}, [
          kpiCard('طلبات قيد المراجعة', num(pending.length), 'ri-time-line', 'kpi-card--orange'),
          kpiCard('إجمالي المبالغ المعلقة',
            money(pending.reduce(function (s, w) { return s + Number(w.amount || 0); }, 0)),
            'ri-wallet-3-line'),
          kpiCard('طلبات تم تحويلها',
            num(withdrawals.filter(function (w) { return w.status === 'transferred'; }).length),
            'ri-checkbox-circle-line', 'kpi-card--green')
        ]),
        filterBar('withdrawals', [
          el('div', {className: 'field field--search'}, [
            el('label', {text: t('بحث')}),
            searchInput('withdrawals', 'ابحث باسم الفني أو الهاتف')
          ]),
          field('حالة الطلب', selectInput('withdrawals', 'status',
            [['pending', 'قيد المراجعة'], ['approved', 'تمت الموافقة'],
             ['transferred', 'تم التحويل'], ['rejected', 'مرفوض'], ['cancelled', 'ملغي']],
            'كل الحالات')),
          field('وسيلة الاستلام', selectInput('withdrawals', 'method',
            Object.keys(PAYMENT_LABELS).filter(function (m) { return m !== 'cash'; })
              .map(function (m) { return [m, PAYMENT_LABELS[m]]; }), 'كل الوسائل'))
        ]),
        resultCount(withdrawals.length, 'عدد طلبات السحب'),
        cardWith('طلبات سحب أرباح الفنيين', 'ri-wallet-3-line',
          dataTable(['رقم الطلب', 'الفني', 'المبلغ', 'وسيلة الاستلام', 'بيانات الاستلام', 'الرصيد المتاح', 'الحالة', 'التاريخ', 'إجراءات'],
            withdrawals.map(function (item) {
              var masked = item.payoutDetailsMasked || {};
              var account = masked.walletPhone || masked.instapayAccount ||
                masked.bankAccount || masked.account || '—';
              var actions = [];
              if (item.status === 'pending') {
                actions.push(actionButton('اعتماد', 'ri-check-line', function () {
                  confirmAction({title: 'اعتماد طلب السحب',
                    body: 'سيتم اعتماد سحب ' + money(item.amount) + ' للفني ' + item.technicianName +
                      ' وسيصله إشعار بالاعتماد.',
                    confirmText: 'اعتماد الطلب',
                    action: function () { return S.decideWithdrawal(item.id, 'approved'); },
                    after: function () { renderSection('withdrawals', true); }});
                }, 'btn-primary'));
              }
              if (item.status === 'pending' || item.status === 'approved') {
                actions.push(actionButton('تم التحويل', 'ri-send-plane-line', function () {
                  confirmAction({title: 'تسجيل تحويل الأرباح',
                    body: 'تأكد من تحويل ' + money(item.amount) + ' إلى ' + item.technicianName +
                      ' عبر ' + paymentLabel(item.method) + ' قبل تسجيل التحويل.',
                    confirmText: 'تسجيل التحويل',
                    action: function () { return S.decideWithdrawal(item.id, 'transferred'); },
                    after: function () { renderSection('withdrawals', true); }});
                }));
                actions.push(actionButton('رفض', 'ri-close-line', function () {
                  confirmAction({title: 'رفض طلب السحب',
                    body: 'سيتم رفض طلب سحب ' + money(item.amount) + ' وسيعود المبلغ إلى رصيد ' +
                      item.technicianName + ' المتاح.',
                    confirmText: 'رفض الطلب', danger: true,
                    action: function () { return S.decideWithdrawal(item.id, 'rejected'); },
                    after: function () { renderSection('withdrawals', true); }});
                }));
              }
              return ['#' + item.id,
                {wrap: true, node: el('span', {}, [
                  el('b', {className: 'block text-slate-900', text: item.technicianName || ''}),
                  el('span', {className: 'muted', text: item.technicianPhone || ''})
                ])},
                el('b', {className: 'text-slate-900', text: money(item.amount)}),
                paymentLabel(item.method),
                {wrap: true, node: el('span', {}, [
                  el('span', {className: 'block', text: account, attrs: {dir: 'ltr'}}),
                  el('span', {className: 'muted', text: item.accountHolderName || ''})
                ])},
                money(item.availableBalance), withdrawalBadge(item.status),
                fmtDateTime(item.createdAt),
                actions.length ? el('div', {className: 'row-actions'}, actions) : '—'
              ];
            }), 'لا توجد طلبات سحب مطابقة للفلاتر الحالية.'))
      ]);
    }, token);
  }

  /* ================= Complaints ================= */
  function renderComplaints(root, token) {
    loadSection(root, S.complaints(filters.complaints), function (complaints) {
      append(root, [
        filterBar('complaints', [
          el('div', {className: 'field field--search'}, [
            el('label', {text: t('بحث')}),
            searchInput('complaints', 'ابحث برقم الشكوى أو العميل أو الفني')
          ]),
          field('حالة الشكوى', selectInput('complaints', 'status',
            Object.keys(COMPLAINT_LABELS).map(function (s) { return [s, COMPLAINT_LABELS[s]]; }),
            'كل الحالات')),
          field('من تاريخ', dateInput('complaints', 'from', 'من تاريخ')),
          field('إلى تاريخ', dateInput('complaints', 'to', 'إلى تاريخ'))
        ]),
        resultCount(complaints.length, 'عدد الشكاوى'),
        cardWith('شكاوى العملاء', 'ri-customer-service-2-line',
          dataTable(['رقم الشكوى', 'العميل', 'الطلب والخدمة', 'الفني', 'النوع', 'التفاصيل', 'الحالة', 'آخر تحديث', 'إجراءات'],
            complaints.map(function (complaint) {
              return ['#' + complaint.id,
                {wrap: true, node: el('span', {}, [
                  el('b', {className: 'block text-slate-900', text: complaint.customerName || ''}),
                  el('span', {className: 'muted', text: complaint.customerPhone || ''})
                ])},
                '#' + complaint.orderId + ' · ' + (complaint.serviceName || ''),
                complaint.technicianName || t('غير مسند بعد'),
                complaint.type,
                {wrap: true, node: el('span', {className: 'muted', text: complaint.details || ''})},
                complaintBadge(complaint.status),
                fmtDateTime(complaint.updatedAt || complaint.createdAt),
                el('div', {className: 'row-actions'}, [
                  actionButton('فتح والرد', 'ri-reply-line', function () {
                    openComplaintDetail(complaint);
                  }, 'btn-primary')
                ])
              ];
            }), 'لا توجد شكاوى مطابقة للفلاتر الحالية.'))
      ]);
    }, token);
  }
  function openComplaintDetail(complaint) {
    var replyInput = el('textarea', {className: 'input', rows: 3, name: 'dashComplaintReply',
      placeholder: t('اكتب رد الإدارة على العميل'), attrs: {'aria-label': t('رد الإدارة')}});
    var statusSelect = el('select', {className: 'input', name: 'dashComplaintStatus',
      attrs: {'aria-label': t('حالة الشكوى')}});
    Object.keys(COMPLAINT_LABELS).forEach(function (status) {
      statusSelect.appendChild(el('option', {value: status, text: t(COMPLAINT_LABELS[status])}));
    });
    statusSelect.value = complaint.status;
    var replies = (complaint.replies || []).map(function (reply) {
      var isAdmin = reply.authorRole === 'Admin';
      return el('div', {className: 'reply-bubble' + (isAdmin ? ' reply-bubble--admin' : '')}, [
        el('div', {className: 'flex flex-wrap items-center justify-between gap-2'}, [
          el('b', {className: 'text-slate-900', text: isAdmin ? t('فريق كليك فني') : reply.authorName}),
          el('span', {className: 'text-xs text-slate-400 font-bold', text: fmtDateTime(reply.createdAt)})
        ]),
        el('p', {className: 'mt-1 text-slate-700', text: reply.message})
      ]);
    });
    var body = el('div', {}, [
      el('div', {className: 'flex flex-wrap items-center gap-2 mb-4'}, [
        complaintBadge(complaint.status), badge(complaint.type, 'badge-gray')
      ]),
      detailGrid([
        ['العميل', complaint.customerName], ['هاتف العميل', complaint.customerPhone],
        ['رقم الطلب', '#' + complaint.orderId], ['الخدمة', complaint.serviceName],
        ['الفني', complaint.technicianName || t('غير مسند بعد')],
        ['تاريخ الشكوى', fmtDateTime(complaint.createdAt)]
      ]),
      el('div', {className: 'detail-item mt-4'}, [
        el('dt', {text: t('تفاصيل الشكوى')}),
        el('dd', {text: complaint.details || '—'})
      ]),
      el('h3', {className: 'font-extrabold text-slate-900 mt-6 mb-3', text: t('الردود')}),
      replies.length ? el('div', {className: 'reply-thread'}, replies)
        : el('p', {className: 'muted', text: t('لا توجد ردود على هذه الشكوى بعد.')}),
      el('div', {className: 'mt-5 space-y-3'}, [
        el('div', {}, [el('label', {className: 'label', text: t('رد الإدارة')}), replyInput]),
        el('div', {className: 'grid sm:grid-cols-2 gap-3 items-end'}, [
          el('div', {}, [el('label', {className: 'label', text: t('حالة الشكوى بعد الرد')}), statusSelect]),
          actionButton('حفظ الحالة فقط', 'ri-save-line', function () {
            confirmAction({title: 'تغيير حالة الشكوى',
              body: 'سيتم تغيير حالة الشكوى #' + complaint.id + ' إلى: ' +
                COMPLAINT_LABELS[statusSelect.value] + ' وسيصل إشعار للعميل.',
              confirmText: 'حفظ الحالة',
              action: function () { return S.setComplaintStatus(complaint.id, statusSelect.value); },
              after: function () {
                window.UI.closeModal();
                renderSection('complaints', true);
              }});
          })
        ])
      ])
    ]);
    window.UI.openModal({
      title: 'الشكوى #' + complaint.id, body: body,
      confirmText: 'إرسال الرد', cancelText: 'إلغاء',
      onConfirm: function () {
        if (!replyInput.value.trim()) {
          window.UI.toast('اكتب رد الإدارة أولًا', true);
          return Promise.reject(new Error(t('اكتب رد الإدارة أولًا')));
        }
        return S.replyComplaint(complaint.id, replyInput.value.trim(), statusSelect.value)
          .then(function (result) {
            toastOk(result, 'تم إرسال رد الإدارة إلى العميل');
            refreshAlerts();
            renderSection('complaints', true);
          });
      }
    });
  }

  /* ================= Reviews ================= */
  function renderReviews(root, token) {
    loadSection(root, S.reviews(filters.reviews), function (reviews) {
      var average = reviews.length
        ? Math.round(reviews.reduce(function (s, r) { return s + Number(r.rating || 0); }, 0) / reviews.length * 10) / 10
        : 0;
      append(root, [
        el('div', {className: 'grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-5'}, [
          kpiCard('إجمالي التقييمات', num(reviews.length), 'ri-star-line', 'kpi-card--orange'),
          kpiCard('متوسط التقييم', num(average), 'ri-medal-line', 'kpi-card--green'),
          kpiCard('تقييمات 5 نجوم',
            num(reviews.filter(function (r) { return Number(r.rating) === 5; }).length),
            'ri-award-line')
        ]),
        filterBar('reviews', [
          el('div', {className: 'field field--search'}, [
            el('label', {text: t('بحث')}),
            searchInput('reviews', 'ابحث باسم العميل أو الفني أو نص التقييم')
          ]),
          field('التقييم', selectInput('reviews', 'rating',
            [['5', '5 نجوم'], ['4', '4 نجوم'], ['3', '3 نجوم'], ['2', 'نجمتان'], ['1', 'نجمة واحدة']],
            'كل التقييمات'))
        ]),
        resultCount(reviews.length, 'عدد التقييمات'),
        reviews.length ? el('div', {className: 'grid md:grid-cols-2 xl:grid-cols-3 gap-4'},
          reviews.map(function (review) {
            return el('article', {className: 'card p-5 flex flex-col'}, [
              el('div', {className: 'flex items-start justify-between gap-3'}, [
                window.UI.stars(review.rating),
                el('span', {className: 'text-xs text-slate-400 font-bold', text: fmtDate(review.createdAt)})
              ]),
              el('p', {className: 'text-slate-700 mt-3 flex-1', text: review.comment || t('دون تعليق مكتوب')}),
              (review.tags || []).length ? el('div', {className: 'flex flex-wrap gap-2 mt-3'},
                review.tags.map(function (tag) { return badge(tag, 'badge-gray'); })) : null,
              el('div', {className: 'flex items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-100'}, [
                el('span', {className: 'muted', text: review.customerName + ' · ' +
                  t('للفني') + ' ' + review.technicianName +
                  (review.serviceName ? ' · ' + review.serviceName : '')}),
                iconButton('حذف التقييم', 'ri-delete-bin-line', function () {
                  confirmAction({title: 'حذف التقييم',
                    body: 'سيتم حذف تقييم ' + review.customerName + ' للفني ' +
                      review.technicianName + ' وتحديث متوسط تقييمه.',
                    confirmText: 'حذف التقييم', danger: true,
                    action: function () { return S.deleteReview(review.id); },
                    after: function () { renderSection('reviews', true); }});
                }, 'icon-btn--danger')
              ])
            ]);
          }))
          : (function () {
              var wrap = el('div');
              window.Dom.empty(wrap, 'لا توجد تقييمات مطابقة للفلاتر الحالية.');
              return wrap;
            })()
      ]);
    }, token);
  }

  /* ================= Notifications ================= */
  function renderNotifications(root, token) {
    var promise = Promise.all([
      S.notifications(filters.notifications),
      S.customers({}), S.technicians({})
    ]);
    loadSection(root, promise, function (results) {
      var notifications = results[0];
      var users = results[1].concat(results[2]);
      var audienceSelect = el('select', {className: 'input', name: 'dashNotifyAudience',
        attrs: {'aria-label': t('إرسال الإشعار إلى')}});
      [['all', 'كل المستخدمين'], ['customers', 'العملاء فقط'],
       ['technicians', 'الفنيون فقط'], ['user', 'مستخدم محدد']].forEach(function (option) {
        audienceSelect.appendChild(el('option', {value: option[0], text: t(option[1])}));
      });
      var userSelect = el('select', {className: 'input', name: 'dashNotifyUser',
        attrs: {'aria-label': t('اختر المستخدم')}});
      userSelect.appendChild(el('option', {value: '', text: t('اختر المستخدم')}));
      users.forEach(function (user) {
        userSelect.appendChild(el('option', {value: user.id,
          text: user.fullName + ' · ' + t(user.role === 'Customer' ? 'عميل' : 'فني')}));
      });
      var userField = el('div', {className: 'hidden'}, [
        el('label', {className: 'label', text: t('المستخدم')}), userSelect
      ]);
      audienceSelect.addEventListener('change', function () {
        userField.classList.toggle('hidden', audienceSelect.value !== 'user');
      });
      var titleInput = el('input', {className: 'input', name: 'dashNotifyTitle',
        placeholder: t('اكتب عنوان الإشعار'), autocomplete: 'off',
        attrs: {'aria-label': t('عنوان الإشعار')}});
      var bodyInput = el('textarea', {className: 'input', rows: 3, name: 'dashNotifyBody',
        placeholder: t('اكتب نص الإشعار الذي سيصل للمستخدمين'),
        attrs: {'aria-label': t('نص الإشعار')}});
      var sendButton = actionButton('إرسال الإشعار', 'ri-send-plane-line', function () {
        if (!titleInput.value.trim() || !bodyInput.value.trim()) {
          window.UI.toast('اكتب عنوان الإشعار ونصه أولًا', true);
          return;
        }
        if (audienceSelect.value === 'user' && !userSelect.value) {
          window.UI.toast('اختر المستخدم الذي سيصله الإشعار', true);
          return;
        }
        confirmAction({title: 'إرسال إشعار',
          body: 'سيصل إشعار «' + titleInput.value.trim() + '» إلى ' +
            audienceSelect.options[audienceSelect.selectedIndex].text + '.',
          confirmText: 'إرسال الإشعار',
          action: function () {
            return S.sendNotification({
              audience: audienceSelect.value,
              userId: userSelect.value ? Number(userSelect.value) : null,
              title: titleInput.value.trim(), body: bodyInput.value.trim()
            });
          },
          after: function () { renderSection('notifications', true); }});
      }, 'btn-primary');
      append(root, [
        el('div', {className: 'grid xl:grid-cols-3 gap-5 items-start'}, [
          cardWith('إرسال إشعار جديد', 'ri-send-plane-line', el('div', {className: 'space-y-4'}, [
            el('div', {}, [el('label', {className: 'label', text: t('إرسال الإشعار إلى')}), audienceSelect]),
            userField,
            el('div', {}, [el('label', {className: 'label', text: t('عنوان الإشعار')}), titleInput]),
            el('div', {}, [el('label', {className: 'label', text: t('نص الإشعار')}), bodyInput]),
            sendButton
          ])),
          el('div', {className: 'xl:col-span-2'}, [
            filterBar('notifications', [
              el('div', {className: 'field field--search'}, [
                el('label', {text: t('بحث')}),
                searchInput('notifications', 'ابحث في عنوان الإشعار أو اسم المستلم')
              ]),
              field('المستلمون', selectInput('notifications', 'audience',
                [['customer', 'العملاء'], ['technician', 'الفنيون']], 'كل المستلمين'))
            ]),
            resultCount(notifications.length, 'عدد الإشعارات'),
            cardWith('أحدث الإشعارات', 'ri-notification-3-line',
              dataTable(['المستلم', 'العنوان', 'النص', 'الحالة', 'التاريخ'],
                notifications.slice(0, 50).map(function (item) {
                  return [
                    {wrap: true, node: el('span', {}, [
                      el('b', {className: 'block text-slate-900', text: item.recipientName || ''}),
                      el('span', {className: 'muted',
                        text: t(item.recipientRole === 'Customer' ? 'عميل' :
                          item.recipientRole === 'Technician' ? 'فني' : 'الإدارة')})
                    ])},
                    {wrap: true, node: el('b', {className: 'text-slate-900', text: item.title})},
                    {wrap: true, node: el('span', {className: 'muted', text: item.body})},
                    item.read ? badge('تمت قراءته', 'badge-gray') : badge('غير مقروء', 'badge-orange'),
                    fmtDateTime(item.createdAt)
                  ];
                }), 'لا توجد إشعارات مطابقة للفلاتر الحالية.'))
          ])
        ])
      ]);
    }, token);
  }

  /* ================= Reports ================= */
  function reportTable(title, iconName, rows, labelHeader) {
    return cardWith(title, iconName,
      dataTable([labelHeader, 'الطلبات', 'مكتملة', 'ملغية', 'نسبة الإكمال', 'الإيرادات', 'عمولة المنصة', 'صافي الفنيين'],
        rows.map(function (row) {
          return [t(row.label), num(row.orders), num(row.completed), num(row.cancelled),
            num(row.completionRate) + '%', money(row.revenue), money(row.platformFees),
            money(row.techniciansNet)];
        }), 'لا توجد بيانات في الفترة المختارة.'));
  }
  function renderReports(root, token) {
    loadSection(root, S.reports(filters.reports), function (report) {
      var totals = report.totals;
      function preset(days, label) {
        return actionButton(label, 'ri-calendar-line', function () {
          if (days === null) {
            filters.reports.from = ''; filters.reports.to = '';
          } else {
            var to = new Date();
            var from = new Date(Date.now() - (days - 1) * 86400000);
            var fmt = function (d) {
              return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
                '-' + String(d.getDate()).padStart(2, '0');
            };
            filters.reports.from = fmt(from);
            filters.reports.to = fmt(to);
          }
          renderSection('reports', true);
        });
      }
      append(root, [
        el('div', {className: 'flex flex-wrap gap-2 mb-5 no-print'}, [
          preset(1, 'اليوم'), preset(7, 'آخر 7 أيام'), preset(30, 'آخر 30 يومًا'),
          preset(null, 'كل الفترة')
        ]),
        filterBar('reports', [
          field('من تاريخ', dateInput('reports', 'from', 'من تاريخ')),
          field('إلى تاريخ', dateInput('reports', 'to', 'إلى تاريخ'))
        ]),
        el('div', {className: 'grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-5'}, [
          kpiCard('طلبات الفترة', num(totals.orders), 'ri-file-list-3-line'),
          kpiCard('نسبة الإكمال', num(totals.completionRate) + '%', 'ri-checkbox-circle-line', 'kpi-card--green'),
          kpiCard('نسبة الإلغاء', num(totals.cancellationRate) + '%', 'ri-close-circle-line', 'kpi-card--red'),
          kpiCard('متوسط قيمة الطلب', money(totals.averageOrderValue), 'ri-calculator-line'),
          kpiCard('إجمالي إيرادات الطلبات المكتملة', money(totals.grossRevenue), 'ri-money-cny-circle-line'),
          kpiCard('إيرادات المنصة', money(totals.platformRevenue), 'ri-percent-line', 'kpi-card--orange',
            pct(totals.platformRate)),
          kpiCard('صافي أرباح الفنيين', money(totals.techniciansNet), 'ri-wallet-3-line', 'kpi-card--green'),
          kpiCard('طلبات بانتظار المتابعة', num(totals.pending), 'ri-time-line', 'kpi-card--orange')
        ]),
        el('div', {className: 'flex flex-wrap gap-2 mb-5 no-print'}, [
          actionButton('تصدير التقرير', 'ri-download-2-line', function () {
            var rows = [];
            [['حسب نوع الخدمة', report.byCategory], ['حسب الخدمة', report.byService],
             ['حسب المنطقة', report.byLocation], ['حسب الفني', report.byTechnician]]
              .forEach(function (group) {
                group[1].forEach(function (row) {
                  rows.push([group[0], row.label, row.orders, row.completed, row.cancelled,
                    row.completionRate + '%', row.revenue, row.platformFees, row.techniciansNet]);
                });
              });
            exportCsv('click-fanni-report.csv',
              ['التجميع', 'الاسم', 'الطلبات', 'مكتملة', 'ملغية', 'نسبة الإكمال', 'الإيرادات', 'عمولة المنصة', 'صافي الفنيين'],
              rows);
          }),
          actionButton('طباعة التقرير', 'ri-printer-line', printSection)
        ]),
        el('div', {className: 'grid xl:grid-cols-2 gap-5'}, [
          cardWith('الطلبات حسب الحالة', 'ri-pie-chart-2-line', hBars(report.byStatus.map(function (row) {
            return {label: row.label, value: row.orders,
              kind: row.status === 'completed' ? 'hbar__fill--green'
                : row.status === 'cancelled' ? 'hbar__fill--red'
                : row.status === 'pending' ? 'hbar__fill--orange' : ''};
          }))),
          cardWith('المدفوعات حسب طريقة الدفع', 'ri-bank-card-line',
            hBars(report.byPaymentMethod.map(function (row) {
              return {label: PAYMENT_LABELS[row.method], value: row.total,
                display: num(row.count) + ' · ' + money(row.total)};
            })))
        ]),
        el('div', {className: 'space-y-5 mt-5'}, [
          reportTable('الأداء حسب نوع الخدمة', 'ri-tools-line', report.byCategory, 'نوع الخدمة'),
          reportTable('الأداء حسب الخدمة', 'ri-service-line', report.byService, 'الخدمة'),
          reportTable('الأداء حسب المنطقة', 'ri-map-pin-line', report.byLocation, 'المنطقة'),
          reportTable('الأداء حسب الفني', 'ri-hammer-line', report.byTechnician, 'الفني')
        ])
      ]);
    }, token);
  }

  /* ================= Settings ================= */
  function renderSettings(root, token) {
    var promise = Promise.all([S.settings(), S.me()]);
    loadSection(root, promise, function (results) {
      var settings = results[0];
      var admin = results[1];
      var rateInput = el('input', {className: 'input', type: 'number', min: '0', max: '50',
        step: '0.5', name: 'dashCommissionRate',
        value: Math.round(settings.platformCommissionRate * 1000) / 10,
        attrs: {'aria-label': t('نسبة عمولة المنصة')}});
      var preview = el('p', {className: 'muted mt-2'});
      function updatePreview() {
        var rate = Number(rateInput.value);
        if (!isFinite(rate) || rate < 0 || rate > 50) {
          preview.textContent = t('أدخل نسبة بين 0% و50%.');
          return;
        }
        var example = 1000;
        var fee = Math.round(example * rate / 100);
        preview.textContent = t('مثال على طلب بقيمة') + ' ' + money(example) + ': ' +
          t('عمولة المنصة') + ' ' + money(fee) + ' · ' + t('صافي الفني') + ' ' + money(example - fee);
      }
      rateInput.addEventListener('input', updatePreview);
      updatePreview();
      var demoMode = Boolean(window.APP_CONFIG.DEMO_MODE);
      append(root, [
        el('div', {className: 'grid xl:grid-cols-2 gap-5 items-start'}, [
          cardWith('نسبة عمولة المنصة', 'ri-percent-line', el('div', {}, [
            el('p', {className: 'muted', text: t('تُخصم العمولة من أرباح الفني فقط ولا تُضاف على العميل. النسبة الحالية') +
              ' ' + pct(settings.platformCommissionRate) + ' ' + t('لمنصة') + ' · ' +
              pct(settings.technicianRate) + ' ' + t('للفني') + '.'}),
            el('div', {className: 'mt-4'}, [
              el('label', {className: 'label', text: t('نسبة عمولة المنصة') + ' (%)'}),
              rateInput, preview
            ]),
            el('div', {className: 'rounded-2xl border border-amber-200 bg-amber-50 text-amber-800 font-bold px-4 py-3 mt-4',
              text: t('تنبيه: تغيير النسبة يعيد حساب عمولة وصافي كل أرباح الطلبات المسجلة، وينعكس فورًا على الموقع والداشبورد.')}),
            actionButton('حفظ نسبة العمولة', 'ri-save-line', function () {
              var rate = Number(rateInput.value);
              if (!isFinite(rate) || rate < 0 || rate > 50) {
                window.UI.toast('نسبة المنصة يجب أن تكون بين 0% و50%.', true);
                return;
              }
              confirmAction({title: 'تغيير نسبة عمولة المنصة',
                body: 'ستصبح عمولة المنصة ' + rate + '% وصافي الفني ' + (100 - rate) +
                  '%، وسيُعاد حساب أرباح الطلبات المسجلة.',
                confirmText: 'حفظ النسبة',
                action: function () {
                  return S.updateSettings({platformCommissionRate: rate / 100});
                },
                after: function () { renderSection('settings', true); }});
            }, 'btn-primary')
          ])),
          cardWith('طرق الدفع المعتمدة', 'ri-bank-card-line', el('div', {}, [
            el('p', {className: 'muted mb-4',
              text: t('طرق دفع العملاء المتاحة على المنصة:')}),
            el('div', {className: 'flex flex-wrap gap-2'},
              settings.paymentMethods.map(function (method) {
                return badge(PAYMENT_LABELS[method], 'badge-green');
              })),
            el('p', {className: 'muted mt-5 mb-3',
              text: t('وسائل سحب أرباح الفنيين:')}),
            el('div', {className: 'flex flex-wrap gap-2'},
              settings.payoutMethods.map(function (method) {
                return badge(PAYMENT_LABELS[method], '');
              })),
            el('p', {className: 'muted mt-5 mb-3', text: t('أنواع الخدمات:')}),
            el('div', {className: 'flex flex-wrap gap-2'},
              settings.categories.map(function (category) {
                return badge(category, 'badge-gray');
              }))
          ])),
          cardWith('حساب الإدارة', 'ri-admin-line', detailGrid([
            ['الاسم', admin.fullName], ['البريد الإلكتروني', admin.email],
            ['الهاتف', admin.phone], ['المنطقة', locationLabel(admin.locationId)],
            ['حالة الحساب', t('الحساب مفعّل')]
          ])),
          demoMode ? cardWith('بيانات العرض التجريبي', 'ri-flask-line', el('div', {}, [
            el('p', {className: 'muted',
              text: t('إعادة ضبط بيانات العرض تعيد كل الطلبات والمستخدمين والمدفوعات إلى حالتها الأولى، وستحتاج إلى تسجيل الدخول من جديد.')}),
            el('div', {className: 'mt-4'}, [
              actionButton('إعادة ضبط بيانات العرض', 'ri-refresh-line', function () {
                confirmAction({title: 'إعادة ضبط بيانات العرض',
                  body: 'سيتم حذف كل التعديلات الحالية وإعادة البيانات إلى حالتها الأولى. هل أنت متأكد؟',
                  confirmText: 'إعادة الضبط', danger: true,
                  action: function () {
                    if (window.DemoData && window.DemoData.reset) window.DemoData.reset();
                    window.Auth.clearSession();
                    window.location.replace('login.html');
                    return {message: 'تمت إعادة ضبط بيانات العرض'};
                  }});
              })
            ])
          ])) : null
        ])
      ]);
    }, token);
  }

  /* ================= Shell, router, login ================= */
  var RENDERERS = {
    overview: renderOverview, orders: renderOrders, customers: renderCustomers,
    technicians: renderTechnicians, services: renderServices, offers: renderOffers,
    payments: renderPayments, withdrawals: renderWithdrawals, complaints: renderComplaints,
    reviews: renderReviews, notifications: renderNotifications, reports: renderReports,
    settings: renderSettings
  };
  SECTIONS.forEach(function (section) { filters[section.id] = {}; });

  function renderNav() {
    var nav = document.getElementById('dash-nav');
    if (!nav) return;
    clear(nav);
    var current = currentSection();
    var lastGroup = '';
    SECTIONS.forEach(function (section) {
      if (section.group !== lastGroup) {
        lastGroup = section.group;
        nav.appendChild(el('p', {className: 'dash-nav__label', text: t(section.group)}));
      }
      nav.appendChild(el('a', {
        className: section.id === current ? 'is-active' : '',
        attrs: {href: '#' + section.id,
          'aria-current': section.id === current ? 'page' : null}
      }, [
        icon(section.icon, ''),
        el('span', {text: t(section.label)}),
        el('span', {className: 'dash-nav__count hidden',
          dataset: {navCount: section.id}, attrs: {'aria-hidden': 'true'}})
      ]));
    });
    if (overviewCache) updateAlerts(overviewCache);
  }
  function renderSection(section, keepScroll) {
    var root = document.getElementById('section-root');
    if (!root) return;
    var meta = SECTIONS.find(function (s) { return s.id === section; }) || SECTIONS[0];
    var title = document.getElementById('section-title');
    var subtitle = document.getElementById('section-subtitle');
    if (title) title.textContent = t(meta.label);
    if (subtitle) subtitle.textContent = t(meta.subtitle);
    document.title = t(meta.label) + ' | ' + t('لوحة الإدارة') + ' | ' + t('كليك فني') + ' Click Fanni';
    renderNav();
    closeSidebar();
    if (!keepScroll) window.scrollTo({top: 0});
    renderToken += 1;
    RENDERERS[meta.id](root, renderToken);
  }
  function closeSidebar() {
    var sidebar = document.getElementById('dash-sidebar');
    var overlay = document.getElementById('dash-overlay');
    var menuBtn = document.getElementById('menu-btn');
    if (sidebar) sidebar.classList.remove('is-open');
    if (overlay) overlay.classList.remove('is-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }
  function languageControl() {
    function button(language, label) {
      var active = window.I18n.getLanguage() === language;
      return el('button', {
        className: 'px-2 sm:px-3 py-2 rounded-full text-sm font-bold transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98] ' +
          (active ? 'bg-brand-600 text-white' : 'text-slate-600'),
        attrs: {type: 'button', 'aria-pressed': active ? 'true' : 'false',
          'aria-label': t('اختيار اللغة') + ': ' + label},
        dataset: {language: language}, text: label,
        on: {click: function () { window.I18n.setLanguage(language); }}
      });
    }
    return el('div', {
      className: 'inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1',
      attrs: {role: 'group', 'aria-label': t('اختيار اللغة')}
    }, [icon('ri-global-line', 'hidden min-[420px]:inline-block text-slate-500 ms-1'),
        button('ar', 'عربي'), button('en', 'EN')]);
  }
  function mountChrome() {
    var logo = window.ClickFanniLogoDataUri;
    if (logo) {
      document.querySelectorAll('[data-logo-image]').forEach(function (image) { image.src = logo; });
      document.querySelectorAll('[data-logo-favicon]').forEach(function (link) { link.href = logo; });
    }
    var langSlot = document.getElementById('language-control');
    if (langSlot) {
      clear(langSlot);
      langSlot.appendChild(languageControl());
    }
    var demoBadge = document.getElementById('demo-badge');
    if (demoBadge) demoBadge.classList.toggle('hidden', !window.APP_CONFIG.DEMO_MODE);
    if (window.I18n.isEnglish()) window.I18n.translateTree(document.body);
  }
  function initDashboard() {
    var user = window.Auth.currentUser();
    if (!user) return;
    var nameNode = document.getElementById('admin-name');
    var emailNode = document.getElementById('admin-email');
    if (nameNode) nameNode.textContent = user.fullName || user.name || t('مدير كليك فني');
    if (emailNode) emailNode.textContent = user.email || '';
    var menuBtn = document.getElementById('menu-btn');
    var sidebar = document.getElementById('dash-sidebar');
    var overlay = document.getElementById('dash-overlay');
    if (menuBtn && sidebar) {
      menuBtn.addEventListener('click', function () {
        var open = sidebar.classList.toggle('is-open');
        if (overlay) overlay.classList.toggle('is-open', open);
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    if (overlay) overlay.addEventListener('click', closeSidebar);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeSidebar();
    });
    var logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        window.Dom.setBusy(logoutBtn, true);
        var finish = function () {
          window.Auth.clearSession();
          window.location.replace('login.html');
        };
        S.logout().then(finish).catch(finish);
      });
    }
    var searchForm = document.getElementById('global-search-form');
    if (searchForm) {
      searchForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var input = document.getElementById('global-search');
        filters.orders.q = input ? input.value.trim() : '';
        if (currentSection() === 'orders') renderSection('orders', true);
        else window.location.hash = '#orders';
      });
    }
    var params = hashParams();
    if (params.q) filters[currentSection()].q = params.q;
    window.addEventListener('hashchange', function () {
      var nextParams = hashParams();
      if (nextParams.q !== undefined) filters[currentSection()].q = nextParams.q;
      renderSection(currentSection(), false);
    });
    renderSection(currentSection(), false);
    refreshAlerts();
  }
  function initLogin() {
    var form = document.getElementById('admin-login-form');
    if (!form) return;
    var errorBox = document.getElementById('login-error');
    var submit = document.getElementById('login-submit');
    function showError(message) {
      errorBox.textContent = t(message);
      errorBox.classList.remove('hidden');
    }
    function doLogin(email, password) {
      errorBox.classList.add('hidden');
      window.Dom.setBusy(submit, true, 'جاري تسجيل الدخول...');
      return S.login(email, password).then(function (result) {
        if (!window.Auth.saveSession(result.token, result.user)) {
          throw new Error(t('لوحة الإدارة متاحة لحساب المدير فقط.'));
        }
        window.UI.toast(result.message || 'تم تسجيل الدخول إلى لوحة الإدارة بنجاح');
        var next = window.Auth.safeNext(new URLSearchParams(window.location.search).get('next'));
        window.location.replace(next || 'index.html');
      }).catch(function (error) {
        window.Dom.setBusy(submit, false);
        showError((error && error.message) || 'تعذر تسجيل الدخول. حاول مرة أخرى.');
      });
    }
    if (form.dataset.bound) { /* listeners already attached */ }
    else form.dataset.bound = '1';
    if (!form.dataset.listenersAttached) {
    form.dataset.listenersAttached = '1';
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var email = document.getElementById('email').value.trim();
      var password = document.getElementById('password').value;
      if (!email || !password) {
        showError('أدخل البريد الإلكتروني وكلمة المرور أولًا.');
        return;
      }
      doLogin(email, password);
    });
    }
    var toggle = document.getElementById('toggle-password');
    var passwordInput = document.getElementById('password');
    if (toggle && passwordInput && !toggle.dataset.bound) {
      toggle.dataset.bound = '1';
      toggle.addEventListener('click', function () {
        var show = passwordInput.type === 'password';
        passwordInput.type = show ? 'text' : 'password';
        toggle.setAttribute('aria-pressed', show ? 'true' : 'false');
        toggle.setAttribute('aria-label', t(show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'));
        clear(toggle);
        toggle.appendChild(icon(show ? 'ri-eye-off-line' : 'ri-eye-line', ''));
      });
    }
    var slot = document.getElementById('quick-login-slot');
    if (slot && window.APP_CONFIG.DEMO_MODE && window.DemoData && window.DemoData.accounts &&
        window.DemoData.accounts.admin) {
      var account = window.DemoData.accounts.admin;
      append(slot, [
        el('div', {className: 'flex items-center gap-3 my-5'}, [
          el('span', {className: 'flex-1 border-t border-slate-200'}),
          el('span', {className: 'text-sm font-bold text-slate-400', text: t('أو')}),
          el('span', {className: 'flex-1 border-t border-slate-200'})
        ]),
        el('button', {
          className: 'btn btn-outline w-full transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
          attrs: {type: 'button'},
          on: {click: function () {
            document.getElementById('email').value = account.email;
            passwordInput.value = account.password;
            doLogin(account.email, account.password);
          }}
        }, [icon('ri-flashlight-line', 'text-orange-500'),
            document.createTextNode(t('دخول سريع بحساب المدير التجريبي'))])
      ]);
    }
  }
  document.addEventListener('DOMContentLoaded', function () {
    mountChrome();
    var page = document.body.dataset.page || '';
    if (page === 'dashboard') initDashboard();
    else if (page === 'admin-login') initLogin();
  });
  document.addEventListener('languagechange', function () {
    mountChrome();
    var page = document.body.dataset.page || '';
    if (page === 'dashboard') {
      renderSection(currentSection(), true);
      var active = document.querySelector('[data-language="' + window.I18n.getLanguage() + '"]');
      if (active) active.focus();
    } else if (page === 'admin-login') {
      var form = document.getElementById('admin-login-form');
      var email = document.getElementById('email').value;
      var password = document.getElementById('password').value;
      var slot = document.getElementById('quick-login-slot');
      if (slot) clear(slot);
      initLogin();
      document.getElementById('email').value = email;
      document.getElementById('password').value = password;
      if (form) window.I18n.translateTree(form);
    }
  });
})();
