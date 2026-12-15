/* Page controllers: render API data with safe DOM nodes and full UI states.
   Dynamic areas render API data, or clean Empty/Error states when a request fails. */
(function () {
  'use strict';
  var el = window.Dom.el;
  var icon = window.Dom.icon;
  var t = function (source) { return window.I18n.t(source); };
  function query(name) { return new URLSearchParams(location.search).get(name) || ''; }
  function hasValue(value) { return value !== null && value !== undefined && value !== ''; }
  function pick(item, names) {
    for (var i = 0; i < names.length; i += 1) {
      if (item && hasValue(item[names[i]])) return item[names[i]];
    }
    return '';
  }
  function normalizeList(result) {
    if (Array.isArray(result)) return result;
    if (!result || typeof result !== 'object') return [];
    var keys = ['items', 'results', 'records', 'rows', 'list'];
    for (var i = 0; i < keys.length; i += 1) {
      if (Array.isArray(result[keys[i]])) return result[keys[i]];
    }
    return [];
  }
  function searchText(values) {
    return values.filter(Boolean).map(function (value) { return value + ' ' + t(value); }).join(' ');
  }
  function locationValue(item) {
    var raw = pick(item, ['locationId', 'locationSlug', 'areaId', 'location', 'area', 'city']);
    if (raw && typeof raw === 'object') raw = raw.id || raw.slug || raw.nameAr || raw.name || '';
    var found = window.Locations.find(raw);
    if (found) return found.id;
    var areas = item && (item.serviceAreaIds || item.serviceAreas || item.areas);
    if (Array.isArray(areas) && areas.length) {
      var first = window.Locations.find(typeof areas[0] === 'object' ? (areas[0].id || areas[0].slug || areas[0].nameAr) : areas[0]);
      if (first) return first.id;
    }
    return '';
  }
  function locationLabel(item) {
    var id = locationValue(item);
    if (id) return window.Locations.nameFor(id);
    var raw = pick(item, ['locationName', 'areaName', 'cityName']);
    return raw ? String(raw) : '';
  }
  function matchesLocation(item, selected) {
    if (!selected) return true;
    if (locationValue(item) === selected) return true;
    var areas = item && (item.serviceAreaIds || item.serviceAreas || item.areas);
    if (!Array.isArray(areas)) return false;
    return areas.some(function (area) {
      var value = typeof area === 'object' ? (area.id || area.slug || area.nameAr || area.name) : area;
      var found = window.Locations.find(value);
      return found && found.id === selected;
    });
  }
  function formatDateTime(item) {
    var date = pick(item, ['date', 'scheduledDate', 'appointmentDate', 'createdAt']);
    var time = pick(item, ['time', 'scheduledTime', 'appointmentTime']);
    if (!date && !time) return '';
    var parsed = date ? new Date(date) : null;
    if (parsed && !isNaN(parsed.getTime()) && String(date).indexOf('T') !== -1) {
      return parsed.toLocaleString(window.I18n.isEnglish() ? 'en-EG' : 'ar-EG', {
        dateStyle: 'medium', timeStyle: 'short'
      });
    }
    return [date, time].filter(Boolean).join(' · ');
  }
  function linkButton(href, label, primary) {
    return el('a', {
      className: 'btn ' + (primary ? 'btn-primary' : 'btn-outline') + ' flex-1 !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {href: href}, text: t(label)
    });
  }
  function meta(iconName, text) {
    return el('span', {className: 'inline-flex items-center gap-2'}, [icon(iconName), document.createTextNode(text)]);
  }
  function detailRows(rows) {
    var list = el('dl', {className: 'grid sm:grid-cols-2 gap-4'});
    rows.filter(function (row) { return hasValue(row[1]); }).forEach(function (row) {
      list.appendChild(el('div', {className: 'bg-slate-50 rounded-2xl p-4'}, [
        el('dt', {className: 'hint', text: t(row[0])}),
        el('dd', {className: 'font-bold text-slate-900 mt-1 break-words', text: String(row[1])})
      ]));
    });
    return list;
  }
  function metricCards(metrics) {
    var entries = metrics.filter(function (metric) { return hasValue(metric[1]); });
    if (!entries.length) return null;
    return el('div', {className: 'grid sm:grid-cols-2 lg:grid-cols-4 gap-6'}, entries.map(function (metric) {
      return el('article', {className: 'card p-5 sm:p-6'}, [
        el('span', {className: 'icon-box'}, [icon(metric[2] || 'ri-bar-chart-box-line', 'text-brand-600')]),
        el('p', {className: 'muted mt-4', text: t(metric[0])}),
        el('b', {className: 'text-2xl text-slate-900 block mt-1', text: String(metric[1])})
      ]);
    }));
  }
  function moneyIfPresent(value) { return hasValue(value) ? window.UI.money(value) : ''; }
  function canonicalLabel(value) {
    var labels = {
      cash: 'نقدًا (كاش)', vodafone_cash: 'فودافون كاش', fawry: 'فوري',
      bank_transfer: 'تحويل بنكي', home: 'المنزل', work: 'العمل',
      customer: 'عميل', Customer: 'عميل', technician: 'فني', Technician: 'فني', admin: 'مدير نظام', Admin: 'مدير نظام',
      new: 'قيد الانتظار', pending: 'قيد الانتظار', accepted: 'مقبول', rejected: 'مرفوض', in_progress: 'جاري التنفيذ',
      completed: 'مكتمل', cancelled: 'ملغي'
    };
    return t(labels[value] || value || '');
  }

  function serviceCard(service) {
    var details = [];
    if (hasValue(service.rating)) details.push(window.UI.stars(service.rating));
    if (hasValue(service.duration)) details.push(meta('ri-time-line', String(service.duration)));
    if (hasValue(service.orders)) details.push(meta('ri-file-list-3-line', service.orders + ' ' + t('طلب')));
    var price = pick(service, ['basePrice', 'price', 'startingPrice']);
    return el('article', {
      className: 'card p-6 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
      dataset: {
        serviceCard: '', category: service.category || '', location: locationValue(service),
        search: searchText([service.name, service.category, service.desc, locationLabel(service)])
      }
    }, [
      el('div', {className: 'flex items-start justify-between gap-6'}, [
        el('span', {className: 'icon-box'}, [icon(service.icon || 'ri-tools-line', 'text-brand-600')]),
        service.category ? el('span', {className: 'badge', text: t(service.category)}) : null
      ]),
      el('h3', {className: 'font-bold text-lg mt-4 text-slate-900', text: service.name || ''}),
      service.desc ? el('p', {className: 'muted mt-2', text: service.desc}) : null,
      details.length ? el('div', {className: 'flex flex-wrap gap-2 text-sm mt-4 text-slate-600'}, details) : null,
      el('div', {className: 'flex flex-wrap items-center justify-between gap-6 mt-6'}, [
        hasValue(price) ? el('div', {}, [
          el('span', {className: 'hint block', text: t('يبدأ من')}),
          el('b', {className: 'text-brand-700 text-lg', text: window.UI.money(price)})
        ]) : el('span', {className: 'hint', text: t('السعر عند تأكيد الطلب')}),
        el('div', {className: 'flex gap-2'}, [
          linkButton('service-details.html?id=' + encodeURIComponent(service.id || ''), 'التفاصيل', false),
          linkButton('booking.html?serviceId=' + encodeURIComponent(service.id || '') +
            '&category=' + encodeURIComponent(service.category || ''), 'اطلب الآن', true)
        ])
      ])
    ]);
  }
  function technicianCard(technician) {
    var title = el('h3', {className: 'font-bold text-slate-900 inline-flex items-center gap-2'}, [
      document.createTextNode(technician.name || '')
    ]);
    if (technician.verified) {
      title.appendChild(el('span', {attrs: {title: t('موثق'), 'aria-label': t('موثق')}}, [icon('ri-checkbox-circle-fill', 'text-emerald-600')]));
    }
    var badges = [];
    if (typeof technician.available === 'boolean') {
      badges.push(el('span', {className: 'badge ' + (technician.available ? 'badge-green' : 'badge-gray'),
        text: t(technician.available ? 'متاح الآن' : 'غير متاح حاليًا')}));
    }
    if (hasValue(technician.distance)) badges.push(el('span', {className: 'badge', text: t('يبعد') + ' ' + technician.distance + ' ' + t('كم')}));
    var price = pick(technician, ['price', 'basePrice', 'visitPrice']);
    if (hasValue(price)) badges.push(el('span', {className: 'badge', text: t('من') + ' ' + window.UI.money(price)}));
    var ratingLine = [];
    if (hasValue(technician.rating)) ratingLine.push(window.UI.stars(technician.rating));
    var ratingMeta = [];
    if (hasValue(technician.reviews)) ratingMeta.push('(' + technician.reviews + ' ' + t('تقييم') + ')');
    if (hasValue(technician.experience)) ratingMeta.push(t('خبرة') + ' ' + technician.experience + ' ' + t('سنوات'));
    if (ratingMeta.length) ratingLine.push(el('span', {className: 'muted', text: ratingMeta.join(' · ')}));
    return el('article', {
      className: 'card p-6 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
      dataset: {
        techCard: '', category: technician.specialization || '', location: locationValue(technician),
        search: searchText([technician.name, technician.specialization, locationLabel(technician), technician.desc])
      }
    }, [
      el('div', {className: 'flex gap-6'}, [
        el('div', {className: 'w-16 h-16 aspect-square rounded-full bg-brand-50 grid place-items-center shrink-0'}, [
          icon('ri-user-settings-line', 'text-brand-600 text-3xl')
        ]),
        el('div', {className: 'min-w-0'}, [
          title,
          el('p', {className: 'muted', text: [technician.specialization ? t('فني') + ' ' + t(technician.specialization) : '', locationLabel(technician)].filter(Boolean).join(' — ')}),
          ratingLine.length ? el('p', {className: 'text-sm mt-2 inline-flex flex-wrap items-center gap-2'}, ratingLine) : null
        ])
      ]),
      technician.desc ? el('p', {className: 'muted mt-4', text: technician.desc}) : null,
      badges.length ? el('div', {className: 'flex flex-wrap gap-2 mt-4'}, badges) : null,
      el('div', {className: 'flex gap-2 mt-6'}, [
        linkButton('technician-profile.html?id=' + encodeURIComponent(technician.id || ''), 'الملف الشخصي', false),
        linkButton('booking.html?technicianId=' + encodeURIComponent(technician.id || '') +
          '&category=' + encodeURIComponent(technician.specialization || ''), 'احجز معه', true)
      ])
    ]);
  }
  function orderCard(order, href) {
    var total = pick(order, ['total', 'price', 'amount']);
    var address = pick(order, ['address', 'detailedAddress']) || locationLabel(order);
    return el('article', {
      className: 'card p-6 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
      dataset: {
        orderCard: '', category: order.category || '', status: order.status || '', location: locationValue(order),
        search: searchText([order.service, address, locationLabel(order), order.desc, order.customer, order.technician])
      }
    }, [
      el('div', {className: 'flex flex-wrap items-start justify-between gap-6'}, [
        el('div', {}, [
          el('span', {className: 'hint', text: [hasValue(order.id) ? t('رقم الطلب') + ' #' + order.id : '', formatDateTime(order)].filter(Boolean).join(' · ')}),
          el('h3', {className: 'font-bold text-lg text-slate-900 mt-2', text: order.service || order.title || ''}),
          address ? el('p', {className: 'muted mt-2 inline-flex items-center gap-2'}, [icon('ri-map-pin-line'), document.createTextNode(address)]) : null
        ]),
        order.status ? window.UI.statusBadge(order.status, order.statusAr) : null
      ]),
      order.desc ? el('p', {className: 'muted mt-4', text: order.desc}) : null,
      el('div', {className: 'flex flex-wrap items-center justify-between gap-6 mt-6'}, [
        hasValue(total) ? el('b', {className: 'text-brand-700', text: window.UI.money(total)}) : el('span', {className: 'hint', text: t('الإجمالي يظهر بعد تسعير الطلب')}),
        linkButton(href + '?id=' + encodeURIComponent(order.id || ''), 'عرض التفاصيل', false)
      ])
    ]);
  }
  function nearbyCard(order) {
    var price = hasValue(order.minPrice) && hasValue(order.maxPrice)
      ? window.UI.money(order.minPrice) + ' – ' + window.UI.money(order.maxPrice)
      : moneyIfPresent(pick(order, ['total', 'price', 'amount']));
    var address = pick(order, ['address', 'detailedAddress']) || locationLabel(order);
    return el('article', {
      className: 'card p-6 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
      dataset: {
        orderCard: '', category: order.category || '', status: order.status || '', location: locationValue(order),
        search: searchText([order.service, address, locationLabel(order), order.desc])
      }
    }, [
      el('div', {className: 'flex justify-between gap-6'}, [
        el('div', {}, [
          el('h3', {className: 'font-bold text-slate-900', text: order.service || order.title || ''}),
          address ? el('p', {className: 'muted mt-2 inline-flex items-center gap-2'}, [
            icon('ri-map-pin-line'),
            document.createTextNode([hasValue(order.distance) ? t('على بعد') + ' ' + order.distance + ' ' + t('كم') : '', address].filter(Boolean).join(' · '))
          ]) : null
        ]),
        order.urgent ? el('span', {className: 'badge badge-orange', text: t('عاجل')}) : null
      ]),
      order.desc ? el('p', {className: 'muted mt-4', text: order.desc}) : null,
      el('div', {className: 'flex flex-wrap justify-between items-center gap-6 mt-6'}, [
        hasValue(order.rating)
          ? el('span', {className: 'hint inline-flex items-center gap-2'}, [icon('ri-star-fill', 'text-amber-500'), document.createTextNode(t('تقييم العميل') + ' ' + order.rating)])
          : el('span', {className: 'hint', text: formatDateTime(order)}),
        price ? el('b', {className: 'text-brand-700', text: price}) : null
      ]),
      el('a', {
        className: 'btn btn-primary w-full mt-6 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {href: 'technician-order-details.html?id=' + encodeURIComponent(order.id || '')}, text: t('عرض التفاصيل')
      })
    ]);
  }
  function notificationCard(notification) {
    var children = [
      el('span', {className: 'icon-box shrink-0'}, [icon(notification.icon || 'ri-notification-3-line', 'text-brand-600')]),
      el('div', {className: 'flex-1'}, [
        el('h3', {className: 'font-bold text-slate-900', text: notification.title || ''}),
        notification.body ? el('p', {className: 'muted mt-2', text: notification.body}) : null,
        hasValue(notification.time || notification.createdAt)
          ? el('span', {className: 'hint', text: formatDateTime(notification) || notification.time}) : null
      ])
    ];
    if (!notification.read) children.push(el('span', {className: 'notification-dot w-3 h-3 rounded-full bg-brand-600 mt-2', attrs: {'aria-hidden': 'true'}}));
    return el('article', {
      className: 'card p-6 flex gap-6 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md' + (notification.read ? '' : ' !border-blue-200 bg-blue-50'),
      dataset: {filterItem: notification.type || '', search: searchText([notification.title, notification.body])}
    }, children);
  }
  function transactionCard(transaction) {
    var amount = Number(transaction.amount || 0);
    var positive = amount > 0;
    return el('article', {
      className: 'card p-6 flex flex-wrap gap-6 items-center justify-between transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
      dataset: {transaction: '', status: transaction.status || '', type: transaction.type || '',
        search: searchText([transaction.title, transaction.method, transaction.date, transaction.orderId])}
    }, [
      el('div', {className: 'flex gap-6 items-center'}, [
        el('span', {className: 'icon-box'}, [icon(positive ? 'ri-tools-line' : 'ri-bank-card-line', 'text-brand-600')]),
        el('div', {}, [
          el('h3', {className: 'font-bold text-slate-900', text: transaction.title || t('معاملة')}),
          el('p', {className: 'hint', text: [formatDateTime(transaction), transaction.method ? canonicalLabel(transaction.method) : '',
            transaction.status ? t(transaction.status === 'pending' ? 'قيد المعالجة' : 'مكتملة') : ''].filter(Boolean).join(' · ')})
        ])
      ]),
      el('b', {className: positive ? 'text-emerald-600' : 'text-red-600', text: (positive ? '+' : '') + window.UI.money(amount)})
    ]);
  }
  function complaintCard(complaint) {
    return el('article', {className: 'card p-5 sm:p-6'}, [
      el('div', {className: 'flex flex-wrap items-start justify-between gap-4'}, [
        el('div', {}, [
          el('h3', {className: 'font-bold text-slate-900', text: complaint.type || t('شكوى')}),
          el('p', {className: 'hint mt-1', text: [hasValue(complaint.orderId) ? t('طلب') + ' #' + complaint.orderId : '', formatDateTime(complaint)].filter(Boolean).join(' · ')})
        ]),
        complaint.status ? el('span', {className: 'badge badge-orange', text: t(complaint.status)}) : null
      ]),
      complaint.details ? el('p', {className: 'muted mt-3', text: complaint.details}) : null
    ]);
  }
  function appointmentCard(appointment) {
    return el('article', {
      className: 'card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-6',
      dataset: {scheduleItem: '', status: appointment.status || '', category: appointment.category || '',
        search: searchText([appointment.service, appointment.customer, appointment.address, locationLabel(appointment)])}
    }, [
      el('div', {}, [
        el('span', {className: 'hint', text: formatDateTime(appointment)}),
        el('h3', {className: 'font-bold text-slate-900 mt-1', text: appointment.service || appointment.title || ''}),
        el('p', {className: 'muted mt-1', text: [appointment.customer || '', pick(appointment, ['address', 'detailedAddress']) || locationLabel(appointment)].filter(Boolean).join(' · ')})
      ]),
      el('div', {className: 'flex flex-wrap items-center gap-2'}, [
        appointment.status ? window.UI.statusBadge(appointment.status, appointment.statusAr) : null,
        hasValue(appointment.orderId || appointment.id)
          ? linkButton('technician-order-details.html?id=' + encodeURIComponent(appointment.orderId || appointment.id), 'التفاصيل', false) : null
      ])
    ]);
  }

  function loadList(container, request, mapItem, emptyMessage, actions) {
    function run() {
      window.Dom.loading(container, 3);
      request().then(function (result) {
        var list = normalizeList(result);
        window.Dom.clear(container);
        container.removeAttribute('aria-busy');
        if (!list.length) { window.Dom.empty(container, emptyMessage, actions); return; }
        list.forEach(function (item) { container.appendChild(mapItem(item)); });
      }).catch(function (error) {
        window.Dom.error(container, error.message, run, actions);
      });
    }
    run();
  }
  function endpointWithParams(path, params) {
    var search = new URLSearchParams();
    Object.keys(params).forEach(function (key) {
      if (params[key]) search.set(key, params[key]);
    });
    var text = search.toString();
    return path + (text ? '?' + text : '');
  }
  function renderDynamic() {
    document.querySelectorAll('[data-render="services"]').forEach(function (container) {
      loadList(container, function () {
        var category = query('category');
        var text = query('q');
        var location = query('location');
        var categorySelect = document.getElementById('category-filter');
        if (categorySelect && category) categorySelect.value = category;
        var locationSelect = document.getElementById('location-filter');
        if (locationSelect && location) locationSelect.value = location;
        var search = document.getElementById('services-search');
        if (search && text) search.value = text;
        return window.Api.get(endpointWithParams('/services', {category: category, q: text, location: location}))
          .then(function (result) {
            return normalizeList(result).filter(function (service) {
              var haystack = searchText([service.name, service.category, service.desc, locationLabel(service)]).toLowerCase();
              return (!category || service.category === category) &&
                (!text || haystack.indexOf(text.toLowerCase()) !== -1) &&
                matchesLocation(service, location);
            });
          });
      }, serviceCard, 'لا توجد خدمات مطابقة حاليًا.', [{href: 'booking.html', label: 'اطلب صيانة', primary: true}]);
    });
    document.querySelectorAll('[data-render="featured-services"]').forEach(function (container) {
      loadList(container, function () {
        return window.Api.get('/services').then(function (result) { return normalizeList(result).slice(0, 4); });
      }, serviceCard, 'لا توجد خدمات متاحة حاليًا.', [{href: 'services.html', label: 'كل الخدمات'}]);
    });
    document.querySelectorAll('[data-render="technicians"]').forEach(function (container) {
      loadList(container, function () {
        var specialization = query('specialization') || query('category');
        var location = query('location');
        var specializationSelect = document.getElementById('specialization-filter');
        if (specializationSelect && specialization) specializationSelect.value = specialization;
        var locationSelect = document.getElementById('location-filter');
        if (locationSelect && location) locationSelect.value = location;
        return window.Api.get(endpointWithParams('/technicians', {specialization: specialization, location: location}))
          .then(function (result) {
            return normalizeList(result).filter(function (technician) {
              return (!specialization || technician.specialization === specialization) && matchesLocation(technician, location);
            });
          });
      }, technicianCard, 'لا يوجد فنيون مطابقون حاليًا.', [{href: 'booking.html', label: 'اطلب صيانة', primary: true}]);
    });
    document.querySelectorAll('[data-render="featured-technicians"]').forEach(function (container) {
      loadList(container, function () {
        return window.Api.get('/technicians').then(function (result) { return normalizeList(result).slice(0, 3); });
      }, technicianCard, 'لا يوجد فنيون متاحون حاليًا.', [{href: 'technicians.html', label: 'كل الفنيين'}]);
    });
    document.querySelectorAll('[data-render="client-orders"]').forEach(function (container) {
      loadList(container, function () { return window.Api.get('/service-requests'); },
        function (order) { return orderCard(order, 'client-order-details.html'); },
        'لا توجد طلبات في حسابك حاليًا.', [{href: 'booking.html', label: 'طلب صيانة جديد', primary: true}]);
    });
    document.querySelectorAll('[data-render="nearby-orders"]').forEach(function (container) {
      loadList(container, function () {
        return window.Api.get('/service-requests?scope=nearby').then(function (result) {
          return normalizeList(result).filter(function (order) { return !order.status || order.status === 'new'; });
        });
      }, nearbyCard, 'لا توجد طلبات قريبة حاليًا.');
    });
    document.querySelectorAll('[data-render="orders-history"]').forEach(function (container) {
      loadList(container, function () { return window.Api.get('/service-requests'); },
        function (order) { return orderCard(order, 'technician-order-details.html'); },
        'لا توجد طلبات سابقة حاليًا.');
    });
    document.querySelectorAll('[data-render="notifications"]').forEach(function (container) {
      loadList(container, function () { return window.Api.get('/notifications'); }, notificationCard,
        'لا توجد إشعارات حاليًا.');
    });
    document.querySelectorAll('[data-render="transactions"]').forEach(function (container) {
      loadList(container, function () { return window.Api.get('/transactions'); }, transactionCard,
        'لا توجد معاملات حاليًا.');
    });
    document.querySelectorAll('[data-render="complaints"]').forEach(function (container) {
      loadList(container, function () { return window.Api.get('/complaints'); }, complaintCard,
        'لا توجد شكاوى سابقة.');
    });
    document.querySelectorAll('[data-render="appointments"]').forEach(function (container) {
      loadList(container, function () { return window.Api.get('/appointments'); }, appointmentCard,
        'لا توجد مواعيد حاليًا.');
    });
    renderAdminTables();
    renderDetails();
    renderSummaries();
  }

  function actionButton(label, collection, id, payload, statusText, message, primary) {
    return el('button', {
      className: 'btn ' + (primary ? 'btn-primary' : 'btn-outline') + ' !py-2 !px-4 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button'},
      dataset: {action: 'admin-action', collection: collection, id: id,
        payload: JSON.stringify(payload), statusText: statusText || '', message: message || ''},
      text: t(label)
    });
  }
  function cell(content, attrs) {
    return el('td', {attrs: attrs || {}}, Array.isArray(content) ? content : [content]);
  }
  function adminRow(collection, item) {
    var row = el('tr', {dataset: {adminRow: '', search: searchText([item.name, item.service, item.customer, item.technician, item.type, item.category, locationLabel(item)])}});
    if (collection === 'technicians') {
      row.append(
        cell(el('b', {text: item.name || ''})), cell(t(item.specialization || '')), cell(locationLabel(item)),
        cell(hasValue(item.rating) ? window.UI.stars(item.rating) : '—'),
        cell(el('span', {className: 'badge ' + (item.verified ? 'badge-green' : 'badge-orange'), text: t(item.verified ? 'معتمد' : 'قيد المراجعة')}), {'data-status-cell': ''}),
        cell(el('div', {className: 'flex gap-2'}, [
          actionButton('اعتماد', 'technicians', item.id, {verified: true}, 'معتمد', 'تم اعتماد الفني', true),
          actionButton('رفض', 'technicians', item.id, {verified: false}, '', 'تم رفض/إيقاف الفني', false)
        ]))
      );
    } else if (collection === 'users') {
      row.append(
        cell(el('b', {text: item.name || ''})), cell(item.roleAr ? t(item.roleAr) : canonicalLabel(item.role)),
        cell(el('span', {attrs: {dir: 'ltr'}, text: item.phone || ''})), cell(locationLabel(item)),
        cell(el('span', {className: 'badge badge-green', text: t(item.status || '')}), {'data-status-cell': ''}),
        cell(actionButton('تفعيل/إيقاف', 'users', item.id, {status: 'موقوف'}, 'موقوف', 'تم تحديث حالة المستخدم', false))
      );
    } else if (collection === 'services') {
      var price = pick(item, ['basePrice', 'price']);
      row.append(
        cell(el('span', {className: 'inline-flex items-center gap-2'}, [icon(item.icon || 'ri-tools-line'), el('b', {text: item.name || ''})])),
        cell(t(item.category || '')), cell(hasValue(price) ? window.UI.money(price) : '—'),
        cell(hasValue(item.rating) ? window.UI.stars(item.rating) : '—'),
        cell(hasValue(item.orders) ? String(item.orders) : '—'),
        cell(linkButton('service-details.html?id=' + encodeURIComponent(item.id || ''), 'عرض', false))
      );
    } else if (collection === 'orders') {
      var total = pick(item, ['total', 'price']);
      row.append(
        cell('#' + item.id), cell(el('b', {text: item.service || ''})), cell(item.customer || ''), cell(item.technician || '—'),
        cell(window.UI.statusBadge(item.status, item.statusAr)), cell(hasValue(total) ? window.UI.money(total) : '—'),
        cell(linkButton('client-order-details.html?id=' + encodeURIComponent(item.id || ''), 'تفاصيل', false))
      );
    } else if (collection === 'complaints') {
      row.append(
        cell('#' + item.id), cell(hasValue(item.orderId) ? '#' + item.orderId : '—'),
        cell([el('b', {text: item.type || ''}), el('br'), el('span', {className: 'hint', text: item.details || ''})]),
        cell(el('span', {className: 'badge badge-orange', text: t(item.status || '')}), {'data-status-cell': ''}),
        cell(formatDateTime(item)),
        cell(actionButton('حل الشكوى', 'complaints', item.id, {status: 'تم الحل'}, 'تم الحل', 'تم حل الشكوى', true))
      );
    }
    return row;
  }
  function renderAdminTables() {
    document.querySelectorAll('[data-admin-table]').forEach(function (container) {
      var collection = container.dataset.adminTable;
      function run() {
        window.Dom.loading(container, 2);
        window.Api.get('/admin/' + collection).then(function (result) {
          var list = normalizeList(result);
          window.Dom.clear(container);
          container.removeAttribute('aria-busy');
          if (!list.length) { window.Dom.empty(container); return; }
          var heads = {
            technicians: ['الاسم', 'التخصص', 'منطقة الخدمة', 'التقييم', 'الحالة', 'إجراءات'],
            users: ['الاسم', 'الدور', 'الهاتف', 'منطقة الخدمة', 'الحالة', 'إجراءات'],
            services: ['الخدمة', 'الفئة', 'السعر الأساسي', 'التقييم', 'الطلبات', 'إجراءات'],
            orders: ['الطلب', 'الخدمة', 'العميل', 'الفني', 'الحالة', 'الإجمالي', 'إجراءات'],
            complaints: ['الشكوى', 'الطلب', 'النوع', 'الحالة', 'التاريخ', 'إجراءات']
          }[collection] || ['البيانات'];
          var table = el('table', {className: 'table'}, [
            el('caption', {className: 'sr-only', text: t('البيانات')}),
            el('thead', {}, [el('tr', {}, heads.map(function (head) {
              return el('th', {attrs: {scope: 'col'}, text: t(head)});
            }))]),
            el('tbody', {}, list.map(function (item) { return adminRow(collection, item); }))
          ]);
          container.appendChild(el('div', {className: 'table-wrap'}, [table]));
        }).catch(function (error) {
          window.Dom.error(container, error.message, run);
        });
      }
      run();
    });
  }

  function missingId(container, message, actions) {
    window.Dom.empty(container, message, actions);
  }
  function loadDetail(container, endpoint, render, actions) {
    function run() {
      window.Dom.loading(container, 2);
      window.Api.get(endpoint).then(function (result) {
        window.Dom.clear(container);
        container.removeAttribute('aria-busy');
        if (!result || (typeof result === 'object' && !Object.keys(result).length)) {
          window.Dom.empty(container, 'لا توجد بيانات لعرضها.', actions);
          return;
        }
        render(result);
      }).catch(function (error) {
        window.Dom.error(container, error.message, run, actions);
      });
    }
    run();
  }
  function orderActions(order, technicianView) {
    var id = encodeURIComponent(order.id || query('id'));
    var actions = [];
    if (technicianView) {
      actions.push(el('button', {
        className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'},
        dataset: {action: 'order-status', id: order.id || query('id'), status: 'accepted', statusAr: 'مقبول', redirect: 'task-execution.html'},
        text: t('قبول الطلب')
      }));
      actions.push(el('button', {
        className: 'btn btn-outline !text-red-600 !border-red-200 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'},
        dataset: {action: 'order-status', id: order.id || query('id'), status: 'rejected', statusAr: 'مرفوض', redirect: 'nearby-orders.html'},
        text: t('رفض الطلب')
      }));
      actions.push(linkButton('chat.html?id=' + id, 'مراسلة العميل', false));
    } else {
      actions.push(linkButton('tracking.html?id=' + id, 'متابعة حالة الطلب', true));
      actions.push(linkButton('chat.html?id=' + id, 'دردشة', false));
      actions.push(linkButton('payment.html?id=' + id, 'الدفع', false));
      actions.push(linkButton('invoice.html?id=' + id, 'الفاتورة', false));
      actions.push(linkButton('rating.html?id=' + id, 'تقييم', false));
      actions.push(linkButton('support.html?id=' + id, 'شكوى', false));
      actions.push(el('button', {
        className: 'btn btn-outline !text-red-600 !border-red-200 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'},
        dataset: {action: 'order-status', id: order.id || query('id'), status: 'cancelled', statusAr: 'ملغي'},
        text: t('إلغاء الطلب')
      }));
    }
    return el('div', {className: 'flex flex-wrap gap-2 mt-6'}, actions);
  }
  function renderOrderDetail(container, technicianView) {
    var id = query('id') || query('orderId');
    if (!id) {
      missingId(container, 'اختر طلبًا من قائمة الطلبات لعرض تفاصيله.',
        [{href: technicianView ? 'nearby-orders.html' : 'client-orders.html', label: technicianView ? 'الطلبات القريبة' : 'طلباتي', primary: true}]);
      return;
    }
    loadDetail(container, '/service-requests/' + encodeURIComponent(id), function (order) {
      var total = pick(order, ['total', 'price', 'amount']);
      container.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
        el('div', {className: 'flex flex-wrap items-start justify-between gap-6'}, [
          el('div', {}, [
            el('span', {className: 'hint', text: t('رقم الطلب') + ' #' + (order.id || id)}),
            el('h2', {className: 'font-bold text-2xl text-slate-900 mt-2', text: order.service || order.title || ''}),
            order.desc ? el('p', {className: 'muted mt-2', text: order.desc}) : null
          ]),
          order.status ? window.UI.statusBadge(order.status, order.statusAr) : null
        ]),
        el('div', {className: 'mt-6'}, [detailRows([
          ['العميل', order.customer || order.customerName],
          ['الفني', order.technician || order.technicianName],
          ['منطقة الخدمة', locationLabel(order)],
          ['العنوان التفصيلي', pick(order, ['address', 'detailedAddress'])],
          ['الموعد', formatDateTime(order)],
          ['طريقة الدفع', order.paymentMethod ? canonicalLabel(order.paymentMethod) : ''],
          ['الإجمالي', moneyIfPresent(total)]
        ])]),
        orderActions(order, technicianView)
      ]));
    }, [{href: technicianView ? 'nearby-orders.html' : 'client-orders.html', label: technicianView ? 'الطلبات القريبة' : 'طلباتي'}]);
  }
  function setFormEnabled(formId, enabled) {
    var form = document.getElementById(formId);
    if (!form) return;
    form.querySelectorAll('input,select,textarea,button').forEach(function (field) {
      field.disabled = !enabled;
    });
    form.setAttribute('aria-disabled', enabled ? 'false' : 'true');
  }
  function renderDetails() {
    document.querySelectorAll('[data-detail="service"]').forEach(function (container) {
      var id = query('id');
      if (!id) { missingId(container, 'اختر خدمة من قائمة الخدمات لعرض تفاصيلها.', [{href: 'services.html', label: 'الخدمات', primary: true}]); return; }
      loadDetail(container, '/services/' + encodeURIComponent(id), function (service) {
        var price = pick(service, ['basePrice', 'price', 'startingPrice']);
        var children = [
          el('article', {className: 'card p-5 sm:p-6'}, [
            el('div', {className: 'flex flex-wrap items-start justify-between gap-6'}, [
              el('div', {}, [
                service.category ? el('span', {className: 'badge', text: t(service.category)}) : null,
                el('h2', {className: 'font-bold text-2xl text-slate-900 mt-3', text: service.name || ''}),
                service.desc ? el('p', {className: 'muted mt-2', text: service.desc}) : null
              ]),
              hasValue(service.rating) ? window.UI.stars(service.rating) : null
            ]),
            el('div', {className: 'mt-6'}, [detailRows([
              ['يبدأ من', moneyIfPresent(price)],
              ['المدة المتوقعة', service.duration],
              ['طلبات مكتملة', service.orders]
            ])]),
            el('div', {className: 'flex flex-wrap gap-2 mt-6'}, [
              linkButton('booking.html?serviceId=' + encodeURIComponent(service.id || id) + '&category=' + encodeURIComponent(service.category || ''), 'اطلب الخدمة الآن', true),
              linkButton('technicians.html?specialization=' + encodeURIComponent(service.category || ''), 'قارن الفنيين', false)
            ])
          ])
        ];
        if (Array.isArray(service.includes) && service.includes.length) {
          children.push(el('article', {className: 'card p-5 sm:p-6 mt-6'}, [
            el('h3', {className: 'font-bold text-lg text-slate-900', text: t('ماذا تشمل الخدمة؟')}),
            el('ul', {className: 'grid sm:grid-cols-2 gap-3 mt-4'}, service.includes.map(function (item) {
              return el('li', {className: 'inline-flex items-center gap-2'}, [icon('ri-checkbox-circle-line', 'text-emerald-600'), document.createTextNode(String(item))]);
            }))
          ]));
        }
        var technicians = el('div', {className: 'grid md:grid-cols-3 gap-6 mt-6'});
        children.push(el('section', {className: 'mt-10'}, [
          el('h3', {className: 'section-title mb-6', text: t('فنيون يقدمون هذه الخدمة')}),
          technicians
        ]));
        children.forEach(function (child) { container.appendChild(child); });
        loadList(technicians, function () {
          return window.Api.get('/technicians?serviceId=' + encodeURIComponent(id));
        }, technicianCard, 'لا يوجد فنيون متاحون لهذه الخدمة حاليًا.');
      }, [{href: 'services.html', label: 'الخدمات'}]);
    });

    document.querySelectorAll('[data-detail="technician"]').forEach(function (container) {
      var id = query('id');
      if (!id) { missingId(container, 'اختر فنيًا من قائمة الفنيين لعرض ملفه.', [{href: 'technicians.html', label: 'الفنيون', primary: true}]); return; }
      loadDetail(container, '/technicians/' + encodeURIComponent(id), function (technician) {
        var price = pick(technician, ['price', 'basePrice', 'visitPrice']);
        container.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
          el('div', {className: 'flex flex-wrap gap-6 items-start'}, [
            el('div', {className: 'w-20 h-20 aspect-square rounded-full bg-brand-50 grid place-items-center shrink-0'}, [
              icon('ri-user-settings-line', 'text-brand-600 text-4xl')
            ]),
            el('div', {className: 'flex-1 min-w-0'}, [
              el('h2', {className: 'font-bold text-2xl text-slate-900', text: technician.name || ''}),
              el('p', {className: 'muted mt-1', text: [technician.specialization ? t('فني') + ' ' + t(technician.specialization) : '', locationLabel(technician)].filter(Boolean).join(' · ')}),
              technician.desc ? el('p', {className: 'muted mt-3', text: technician.desc}) : null
            ]),
            typeof technician.available === 'boolean'
              ? el('span', {className: 'badge ' + (technician.available ? 'badge-green' : 'badge-gray'), text: t(technician.available ? 'متاح الآن' : 'غير متاح حاليًا')}) : null
          ]),
          el('div', {className: 'mt-6'}, [detailRows([
            ['التقييم', hasValue(technician.rating) ? String(technician.rating) : ''],
            ['عدد التقييمات', technician.reviews],
            ['سنوات الخبرة', technician.experience],
            ['مهام مكتملة', technician.jobs],
            ['سعر الزيارة يبدأ من', moneyIfPresent(price)]
          ])]),
          el('div', {className: 'flex flex-wrap gap-2 mt-6'}, [
            linkButton('booking.html?technicianId=' + encodeURIComponent(technician.id || id) + '&category=' + encodeURIComponent(technician.specialization || ''), 'احجز معه', true),
            linkButton('chat.html?technicianId=' + encodeURIComponent(technician.id || id), 'مراسلة', false)
          ])
        ]));
        if (Array.isArray(technician.services) && technician.services.length) {
          container.appendChild(el('section', {className: 'mt-10'}, [
            el('h3', {className: 'section-title mb-6', text: t('الخدمات والأسعار')}),
            el('div', {className: 'grid md:grid-cols-2 gap-6'}, technician.services.map(function (service) {
              var servicePrice = pick(service, ['price', 'basePrice']);
              return el('article', {className: 'card p-5 flex flex-wrap justify-between gap-4'}, [
                el('b', {className: 'text-slate-900', text: service.name || ''}),
                hasValue(servicePrice) ? el('span', {className: 'font-bold text-brand-700', text: t('من') + ' ' + window.UI.money(servicePrice)}) : null
              ]);
            }))
          ]));
        }
        if (Array.isArray(technician.reviewsList) && technician.reviewsList.length) {
          container.appendChild(el('section', {className: 'mt-10'}, [
            el('h3', {className: 'section-title mb-6', text: t('أحدث التقييمات')}),
            el('div', {className: 'grid md:grid-cols-2 gap-6'}, technician.reviewsList.map(function (review) {
              return el('article', {className: 'card p-5'}, [
                el('b', {className: 'text-slate-900', text: review.customer || review.name || ''}),
                review.comment ? el('p', {className: 'muted mt-2', text: review.comment}) : null,
                hasValue(review.rating) ? el('p', {className: 'mt-3'}, [window.UI.stars(review.rating)]) : null
              ]);
            }))
          ]));
        }
      }, [{href: 'technicians.html', label: 'الفنيون'}]);
    });

    document.querySelectorAll('[data-detail="client-order"]').forEach(function (container) { renderOrderDetail(container, false); });
    document.querySelectorAll('[data-detail="technician-order"]').forEach(function (container) { renderOrderDetail(container, true); });

    document.querySelectorAll('[data-detail="invoice"]').forEach(function (container) {
      var id = query('id') || query('orderId');
      setFormEnabled('invoice-form', false);
      if (!id) {
        missingId(container, 'اختر طلبًا من طلباتك لعرض فاتورته.', [{href: 'client-orders.html', label: 'طلباتي', primary: true}]);
        return;
      }
      loadDetail(container, '/service-requests/' + encodeURIComponent(id) + '/invoice', function (invoice) {
        var order = invoice.order || invoice;
        container.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
          el('div', {className: 'flex flex-wrap justify-between gap-6'}, [
            el('div', {}, [
              el('span', {className: 'hint', text: t('رقم الطلب') + ' #' + (order.id || id)}),
              el('h2', {className: 'font-bold text-2xl text-slate-900 mt-2', text: order.service || invoice.service || ''})
            ]),
            order.status ? window.UI.statusBadge(order.status, order.statusAr) : null
          ]),
          el('div', {className: 'mt-6'}, [detailRows([
            ['الفني', order.technician || order.technicianName],
            ['تاريخ الطلب', formatDateTime(order)],
            ['منطقة الخدمة', locationLabel(order)],
            ['العنوان التفصيلي', pick(order, ['address', 'detailedAddress'])],
            ['طريقة الدفع', (invoice.paymentMethod || order.paymentMethod) ? canonicalLabel(invoice.paymentMethod || order.paymentMethod) : ''],
            ['تكلفة الخدمة', moneyIfPresent(pick(invoice, ['servicePrice', 'serviceCost']))],
            ['رسوم الانتقال', moneyIfPresent(invoice.travelFee)],
            ['المبلغ الإجمالي', moneyIfPresent(pick(invoice, ['total', 'amount']))]
          ])])
        ]));
        setFormEnabled('invoice-form', true);
      }, [{href: 'client-orders.html', label: 'طلباتي'}]);
    });

    document.querySelectorAll('[data-detail="payment-summary"]').forEach(function (container) {
      var id = query('id') || query('orderId');
      setFormEnabled('payment-form', false);
      if (!id) {
        missingId(container, 'اختر طلبًا من طلباتك لإتمام الدفع.', [{href: 'client-orders.html', label: 'طلباتي', primary: true}]);
        return;
      }
      loadDetail(container, '/service-requests/' + encodeURIComponent(id), function (order) {
        container.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
          el('span', {className: 'hint', text: t('رقم الطلب') + ' #' + (order.id || id)}),
          el('h2', {className: 'font-bold text-xl text-slate-900 mt-2', text: order.service || ''}),
          el('div', {className: 'mt-5'}, [detailRows([
            ['تكلفة الخدمة', moneyIfPresent(pick(order, ['servicePrice', 'serviceCost', 'price']))],
            ['رسوم الانتقال', moneyIfPresent(order.travelFee)],
            ['المبلغ الإجمالي', moneyIfPresent(pick(order, ['total', 'amount']))]
          ])]),
          !hasValue(pick(order, ['total', 'amount']))
            ? el('p', {className: 'muted mt-4', text: t('يظهر المبلغ النهائي لطلبك قبل تأكيد الدفع.')}) : null
        ]));
        setFormEnabled('payment-form', true);
      }, [{href: 'client-orders.html', label: 'طلباتي'}]);
    });

    document.querySelectorAll('[data-detail="tracking"]').forEach(function (container) {
      var id = query('id') || query('orderId');
      if (!id) {
        missingId(container, 'اختر طلبًا من طلباتك لمتابعة حالته.', [{href: 'client-orders.html', label: 'طلباتي', primary: true}]);
        return;
      }
      loadDetail(container, '/service-requests/' + encodeURIComponent(id) + '/tracking', function (tracking) {
        var order = tracking.order || tracking;
        var rawStatus = String(tracking.status || order.status || 'pending').toLowerCase();
        var statusMap = {
          new: 'pending', pending: 'pending', waiting: 'pending',
          accepted: 'accepted', in_progress: 'in_progress', inprogress: 'in_progress',
          completed: 'completed', rejected: 'rejected', cancelled: 'cancelled', canceled: 'cancelled'
        };
        var status = statusMap[rawStatus] || 'pending';
        var steps = [
          ['pending', 'قيد الانتظار', 'ri-time-line'],
          ['accepted', 'مقبول', 'ri-checkbox-circle-line'],
          ['in_progress', 'جاري التنفيذ', 'ri-tools-line'],
          ['completed', 'مكتمل', 'ri-check-double-line']
        ];
        var terminal = status === 'rejected' || status === 'cancelled';
        var currentIndex = terminal ? -1 : steps.findIndex(function (step) { return step[0] === status; });
        if (currentIndex < 0 && !terminal) currentIndex = 0;
        var timeline = el('ol', {className: 'order-timeline', attrs: {'aria-label': t('مراحل حالة الطلب')}},
          steps.map(function (step, index) {
            var state = terminal ? 'is-muted' : (index < currentIndex ? 'is-done' : (index === currentIndex ? 'is-current' : 'is-upcoming'));
            return el('li', {className: 'order-timeline__step ' + state,
              attrs: {'aria-current': !terminal && index === currentIndex ? 'step' : null}}, [
              el('span', {className: 'order-timeline__marker'}, [icon(step[2], 'text-current')]),
              el('span', {className: 'order-timeline__label', text: t(step[1])})
            ]);
          }));
        var children = [
          el('div', {className: 'flex flex-wrap justify-between gap-6'}, [
            el('div', {}, [
              el('span', {className: 'hint', text: t('رقم الطلب') + ' #' + (order.id || id)}),
              el('h2', {className: 'font-bold text-2xl text-slate-900 mt-2', text: order.service || order.title || t('حالة الطلب')}),
              tracking.message ? el('p', {className: 'muted mt-2', text: tracking.message}) : null
            ]),
            window.UI.statusBadge(status, tracking.statusAr || order.statusAr)
          ]),
          el('div', {className: 'mt-8'}, [timeline])
        ];
        if (terminal) {
          children.push(el('div', {className: 'mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800 font-bold',
            text: t(status === 'rejected' ? 'تم رفض الطلب' : 'تم إلغاء الطلب')}));
        }
        children.push(el('div', {className: 'mt-6'}, [detailRows([
          ['الفني', tracking.technicianName || order.technician || order.technicianName],
          ['منطقة الخدمة', locationLabel(order)],
          ['العنوان التفصيلي', pick(order, ['address', 'detailedAddress'])],
          ['الموعد', formatDateTime(order)],
          ['آخر تحديث', tracking.updatedAt ? formatDateTime({createdAt: tracking.updatedAt}) : '']
        ])]));
        children.push(el('div', {className: 'flex flex-wrap gap-2 mt-6'}, [
          linkButton('chat.html?id=' + encodeURIComponent(id), 'دردشة', true),
          linkButton('client-order-details.html?id=' + encodeURIComponent(id), 'تفاصيل الطلب', false),
          linkButton('support.html?id=' + encodeURIComponent(id), 'طلب مساعدة', false)
        ]));
        container.appendChild(el('article', {className: 'card p-5 sm:p-6'}, children));
      }, [{href: 'client-orders.html', label: 'طلباتي'}]);
    });

    document.querySelectorAll('[data-detail="rating-context"]').forEach(function (container) {
      var id = query('id') || query('orderId');
      setFormEnabled('rating-form', false);
      if (!id) {
        missingId(container, 'اختر طلبًا مكتملًا من طلباتك لتقييمه.', [{href: 'client-orders.html', label: 'طلباتي', primary: true}]);
        return;
      }
      loadDetail(container, '/service-requests/' + encodeURIComponent(id), function (order) {
        container.appendChild(el('article', {className: 'card p-5 sm:p-6 text-center'}, [
          el('span', {className: 'icon-box mx-auto'}, [icon('ri-user-settings-line', 'text-brand-600')]),
          el('h2', {className: 'font-bold text-xl text-slate-900 mt-4', text: order.technician || order.technicianName || ''}),
          el('p', {className: 'muted mt-1', text: [order.service || '', t('رقم الطلب') + ' #' + (order.id || id)].filter(Boolean).join(' · ')})
        ]));
        setFormEnabled('rating-form', true);
      }, [{href: 'client-orders.html', label: 'طلباتي'}]);
    });

    document.querySelectorAll('[data-detail="task"]').forEach(function (container) {
      var id = query('id') || query('orderId');
      setFormEnabled('task-form', false);
      if (!id) {
        missingId(container, 'اختر طلبًا من الطلبات القريبة أو جدول المواعيد لتنفيذ المهمة.',
          [{href: 'nearby-orders.html', label: 'الطلبات القريبة', primary: true}]);
        return;
      }
      loadDetail(container, '/service-requests/' + encodeURIComponent(id), function (order) {
        container.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
          el('div', {className: 'flex flex-wrap justify-between gap-6'}, [
            el('div', {}, [
              el('span', {className: 'hint', text: t('رقم الطلب') + ' #' + (order.id || id)}),
              el('h2', {className: 'font-bold text-2xl text-slate-900 mt-2', text: order.service || ''}),
              order.desc ? el('p', {className: 'muted mt-2', text: order.desc}) : null
            ]),
            order.status ? window.UI.statusBadge(order.status, order.statusAr) : null
          ]),
          el('div', {className: 'mt-6'}, [detailRows([
            ['العميل', order.customer || order.customerName],
            ['منطقة الخدمة', locationLabel(order)],
            ['العنوان التفصيلي', pick(order, ['address', 'detailedAddress'])],
            ['الموعد', formatDateTime(order)]
          ])]),
          el('div', {className: 'flex flex-wrap gap-2 mt-6'}, [
            el('button', {
              className: 'btn btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
              attrs: {type: 'button'},
              dataset: {action: 'order-status', id: order.id || id, status: 'in_progress', statusAr: 'قيد التنفيذ'},
              text: t('تحديث: قيد التنفيذ')
            }),
            linkButton('chat.html?id=' + encodeURIComponent(id), 'دردشة مع العميل', false),
            linkButton('support.html?id=' + encodeURIComponent(id), 'طلب دعم', false)
          ])
        ]));
        var checklist = document.getElementById('task-checklist');
        if (checklist) {
          window.Dom.clear(checklist);
          if (Array.isArray(order.checklist) && order.checklist.length) {
            order.checklist.forEach(function (item, index) {
              var labelText = typeof item === 'string' ? item : (item.label || item.title || '');
              checklist.appendChild(el('label', {className: 'flex gap-3 items-center border rounded-2xl p-5'}, [
                el('input', {className: 'w-5 h-5 accent-blue-700', attrs: {type: 'checkbox', name: 'checklist', value: labelText, id: 'task-check-' + index}}),
                el('span', {text: labelText})
              ]));
            });
          } else {
            checklist.appendChild(el('p', {className: 'muted', text: t('اكتب خطوات العمل المنفذة في تقرير المعاينة بالأسفل.')}));
          }
        }
        setFormEnabled('task-form', true);
      }, [{href: 'nearby-orders.html', label: 'الطلبات القريبة'}]);
    });

    document.querySelectorAll('[data-detail="chat"]').forEach(function (container) {
      var orderId = query('id') || query('orderId');
      var technicianId = query('technicianId');
      setFormEnabled('chat-form', false);
      if (!orderId && !technicianId) {
        missingId(container, 'اختر طلبًا من طلباتك لفتح المحادثة.', [{href: 'client-orders.html', label: 'طلباتي', primary: true}]);
        return;
      }
      var endpoint = endpointWithParams('/messages', {orderId: orderId, technicianId: technicianId});
      loadDetail(container, endpoint, function (result) {
        var messages = normalizeList(result);
        var box = el('div', {className: 'space-y-3', attrs: {id: 'chat-messages', 'aria-live': 'polite'}});
        if (!messages.length) {
          box.appendChild(el('p', {className: 'muted text-center py-8', text: t('لا توجد رسائل بعد. اكتب أول رسالة بالأسفل.')}));
        }
        messages.forEach(function (message) {
          var mine = message.mine === true || String(message.senderRole || '').toLowerCase() === 'customer' && document.body.dataset.page === 'chat.html' && message.fromCurrentUser === true;
          box.appendChild(el('div', {className: 'chat-bubble ' + (mine || message.fromCurrentUser ? 'chat-me' : 'chat-other'), text: message.body || message.text || ''}));
        });
        container.appendChild(box);
        setFormEnabled('chat-form', true);
      }, [{href: 'client-orders.html', label: 'طلباتي'}]);
    });
  }

  function renderSummary(container, endpoint, build, actions) {
    loadDetail(container, endpoint, function (result) {
      var node = build(result || {});
      if (node) container.appendChild(node);
      else window.Dom.empty(container, 'لا توجد بيانات لعرضها.', actions);
    }, actions);
  }
  function renderSummaries() {
    document.querySelectorAll('[data-summary="technician-home"]').forEach(function (container) {
      renderSummary(container, '/technicians/me', function (technician) {
        var toggle = document.getElementById('availability');
        if (toggle) {
          toggle.checked = technician.available === true || technician.isAvailable === true;
          toggle.disabled = false;
        }
        var heading = document.getElementById('technician-greeting');
        if (heading && technician.name) heading.textContent = t('أهلًا') + '، ' + technician.name;
        return el('div', {className: 'space-y-6'}, [
          el('article', {className: 'card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-6'}, [
            el('div', {}, [
              el('h2', {className: 'font-bold text-xl text-slate-900', text: technician.name || ''}),
              el('p', {className: 'muted mt-1', text: [technician.specialization ? t('فني') + ' ' + t(technician.specialization) : '', locationLabel(technician)].filter(Boolean).join(' · ')})
            ]),
            typeof technician.available === 'boolean' || typeof technician.isAvailable === 'boolean'
              ? el('span', {className: 'badge ' + ((technician.available || technician.isAvailable) ? 'badge-green' : 'badge-gray'),
                  text: t((technician.available || technician.isAvailable) ? 'متاح الآن' : 'غير متاح حاليًا')}) : null
          ]),
          metricCards([
            ['متوسط التقييم الحالي', technician.rating, 'ri-star-line'],
            ['طلبات نشطة حاليًا', technician.activeOrders, 'ri-file-list-3-line'],
            ['مهام مكتملة', technician.jobs, 'ri-checkbox-circle-line'],
            ['سنوات الخبرة', technician.experience, 'ri-briefcase-line']
          ])
        ]);
      });
    });
    document.querySelectorAll('[data-summary="earnings"]').forEach(function (container) {
      renderSummary(container, '/technician/earnings', function (data) {
        return metricCards([
          ['المتاح للسحب', moneyIfPresent(data.availableBalance), 'ri-wallet-3-line'],
          ['الرصيد الحالي', moneyIfPresent(data.balance), 'ri-bank-card-line'],
          ['إجمالي الطلبات', data.totalOrders, 'ri-file-list-3-line'],
          ['التقييم العام', data.rating, 'ri-star-line'],
          ['ساعات العمل', data.workHours, 'ri-time-line']
        ]);
      });
    });
    document.querySelectorAll('[data-summary="technician-stats"]').forEach(function (container) {
      renderSummary(container, '/technician/stats', function (data) {
        return metricCards([
          ['رصيد المحفظة الحالي', moneyIfPresent(data.walletBalance), 'ri-wallet-3-line'],
          ['إجمالي الأرباح', moneyIfPresent(data.totalEarnings), 'ri-money-dollar-circle-line'],
          ['الطلبات المنجزة', data.completedOrders, 'ri-checkbox-circle-line'],
          ['ساعات العمل', data.workHours, 'ri-time-line'],
          ['متوسط التقييم', data.rating, 'ri-star-line'],
          ['معدل قبول الطلبات', hasValue(data.acceptanceRate) ? data.acceptanceRate + '%' : '', 'ri-pie-chart-line']
        ]);
      });
    });
    document.querySelectorAll('[data-summary="transactions"]').forEach(function (container) {
      renderSummary(container, '/transactions/summary', function (data) {
        if (!hasValue(data.monthTotal)) return null;
        return el('div', {className: 'flex flex-wrap justify-between gap-3 bg-brand-50 rounded-2xl p-5'}, [
          el('b', {text: t('إجمالي أرباح هذا الشهر')}),
          el('b', {className: 'text-brand-700 text-xl', text: window.UI.money(data.monthTotal)})
        ]);
      });
    });
    document.querySelectorAll('[data-summary="admin-dashboard"]').forEach(function (container) {
      renderSummary(container, '/admin/dashboard', function (data) {
        var children = [metricCards([
          ['إجمالي المستخدمين', data.totalUsers, 'ri-group-line'],
          ['فنيون معتمدون', data.verifiedTechnicians, 'ri-user-settings-line'],
          ['طلبات اليوم', data.todayOrders, 'ri-file-list-3-line'],
          ['إيرادات الشهر', moneyIfPresent(data.monthRevenue), 'ri-money-dollar-circle-line']
        ])];
        if (Array.isArray(data.tasks) && data.tasks.length) {
          children.push(el('section', {className: 'card p-5 sm:p-6 mt-6'}, [
            el('h2', {className: 'font-bold text-lg text-slate-900', text: t('مهام تحتاج إجراء')}),
            el('ul', {className: 'space-y-3 mt-4'}, data.tasks.map(function (task) {
              return el('li', {className: 'flex flex-wrap justify-between gap-3 border-b border-slate-100 pb-3'}, [
                el('span', {text: task.title || String(task)}),
                hasValue(task.count) ? el('b', {className: 'text-brand-700', text: String(task.count)}) : null
              ]);
            }))
          ]));
        }
        return el('div', {}, children);
      });
    });
    document.querySelectorAll('[data-summary="admin-reports"]').forEach(function (container) {
      renderSummary(container, '/admin/reports', function (data) {
        var children = [metricCards([
          ['طلبات مكتملة', data.completedOrders, 'ri-checkbox-circle-line'],
          ['إجمالي المدفوعات', moneyIfPresent(data.totalPayments), 'ri-bank-card-line'],
          ['متوسط التقييم', data.averageRating, 'ri-star-line'],
          ['شكاوى محلولة', hasValue(data.resolvedComplaintsRate) ? data.resolvedComplaintsRate + '%' : data.resolvedComplaints, 'ri-shield-check-line']
        ])];
        function breakdown(title, values) {
          if (!values || typeof values !== 'object' || !Object.keys(values).length) return null;
          return el('article', {className: 'card p-5 sm:p-6'}, [
            el('h2', {className: 'font-bold text-lg text-slate-900', text: t(title)}),
            el('dl', {className: 'space-y-3 mt-4'}, Object.keys(values).map(function (key) {
              return el('div', {className: 'flex justify-between gap-4 border-b border-slate-100 pb-2'}, [
                el('dt', {text: canonicalLabel(key)}),
                el('dd', {className: 'font-bold text-slate-900', text: String(values[key])})
              ]);
            }))
          ]);
        }
        var byCategory = breakdown('الطلبات حسب التخصص', data.ordersByCategory);
        var byStatus = breakdown('حالات الطلبات', data.ordersByStatus);
        if (byCategory || byStatus) {
          children.push(el('div', {className: 'grid lg:grid-cols-2 gap-6 mt-6'}, [byCategory, byStatus]));
        }
        return el('div', {}, children);
      });
    });
  }

  var bookingState = null;
  function renderBookingSummary() {
    if (!bookingState) return;
    var summary = document.getElementById('booking-summary');
    if (!summary) return;
    var data = window.AppUtil.formData(bookingState.form);
    var rows = [
      t('الخدمة:') + ' ' + t(data.category || '—'),
      t('وصف العطل:') + ' ' + (data.description || '—'),
      t('منطقة الخدمة:') + ' ' + (data.locationId ? window.Locations.nameFor(data.locationId) : '—'),
      t('العنوان التفصيلي:') + ' ' + (data.address || '—'),
      t('الموعد:') + ' ' + (data.date || '') + ' ' + (data.time || ''),
      t('طريقة الدفع:') + ' ' + canonicalLabel(data.paymentMethod || 'cash')
    ];
    window.Dom.clear(summary);
    rows.forEach(function (row) {
      summary.appendChild(el('li', {className: 'py-2 border-b border-slate-100', text: row}));
    });
  }
  function initBooking() {
    var form = document.getElementById('booking-form');
    if (!form || bookingState) return;
    bookingState = {form: form, step: 1, total: 4};
    var category = form.querySelector('[name="category"]');
    if (category && query('category')) category.value = query('category');
    var serviceId = form.querySelector('[name="serviceId"]');
    if (serviceId) serviceId.value = query('serviceId');
    var locationSelect = form.querySelector('[name="locationId"]');
    if (locationSelect && query('location')) locationSelect.value = query('location');
    function showStep() {
      form.querySelectorAll('[data-booking-step]').forEach(function (panel) {
        var active = Number(panel.dataset.bookingStep) === bookingState.step;
        panel.classList.toggle('hidden', !active);
        panel.setAttribute('aria-hidden', active ? 'false' : 'true');
      });
      document.querySelectorAll('[data-step-dot]').forEach(function (dot) {
        var number = Number(dot.dataset.stepDot);
        dot.className = 'step ' + (number < bookingState.step ? 'done' : (number === bookingState.step ? 'current' : ''));
      });
      document.getElementById('booking-prev').classList.toggle('hidden', bookingState.step === 1);
      document.getElementById('booking-next').classList.toggle('hidden', bookingState.step === bookingState.total);
      document.getElementById('booking-submit').classList.toggle('hidden', bookingState.step !== bookingState.total);
      if (bookingState.step === bookingState.total) renderBookingSummary();
    }
    bookingState.showStep = showStep;
    document.getElementById('booking-next').addEventListener('click', function () {
      var panel = form.querySelector('[data-booking-step="' + bookingState.step + '"]');
      var valid = true;
      panel.querySelectorAll('[required]').forEach(function (field) {
        var invalid = !String(field.value || '').trim();
        field.classList.toggle('!border-red-400', invalid);
        if (invalid) { field.setAttribute('aria-invalid', 'true'); valid = false; }
        else field.removeAttribute('aria-invalid');
      });
      if (!valid) { window.UI.toast('أكمل بيانات هذه الخطوة أولًا', true); return; }
      bookingState.step = Math.min(bookingState.total, bookingState.step + 1);
      showStep();
      window.scrollTo({top: 0, behavior: 'smooth'});
    });
    document.getElementById('booking-prev').addEventListener('click', function () {
      bookingState.step = Math.max(1, bookingState.step - 1);
      showStep();
    });
    showStep();
  }

  function populateForm(form, data) {
    if (!form || !data) return;
    Object.keys(data).forEach(function (key) {
      var field = form.elements[key];
      if (!field || field.type === 'file' || field.type === 'password') return;
      if (field.type === 'checkbox') field.checked = data[key] === true;
      else if (field.multiple && Array.isArray(data[key])) {
        Array.prototype.forEach.call(field.options, function (option) {
          option.selected = data[key].indexOf(option.value) !== -1;
        });
      } else if (hasValue(data[key])) field.value = data[key];
    });
    var locationId = locationValue(data);
    var locationField = form.elements.locationId;
    if (locationField && locationId) locationField.value = locationId;
    var areasField = form.elements.serviceAreaIds;
    var areas = data.serviceAreaIds || data.serviceAreas;
    if (areasField && Array.isArray(areas)) {
      var ids = areas.map(function (area) {
        var found = window.Locations.find(typeof area === 'object' ? (area.id || area.slug || area.nameAr) : area);
        return found ? found.id : '';
      });
      Array.prototype.forEach.call(areasField.options, function (option) {
        option.selected = ids.indexOf(option.value) !== -1;
      });
    }
  }
  function loadFormData(formId, endpoint, stateId, onLoad) {
    var form = document.getElementById(formId);
    if (!form || form.dataset.loaded === 'true') return;
    form.dataset.loaded = 'true';
    var state = stateId ? document.getElementById(stateId) : null;
    if (state) window.Dom.loading(state, 1);
    window.Api.get(endpoint).then(function (data) {
      populateForm(form, data || {});
      if (state) { window.Dom.clear(state); state.removeAttribute('aria-busy'); }
      if (onLoad) onLoad(data || {});
    }).catch(function (error) {
      if (state) window.Dom.error(state, error.message, function () {
        delete form.dataset.loaded;
        loadFormData(formId, endpoint, stateId, onLoad);
      });
    });
  }
  function initProfile() {
    loadFormData('profile-form', '/users/me', 'profile-state', function (user) {
      var summary = document.getElementById('profile-summary');
      if (!summary) return;
      window.Dom.clear(summary);
      summary.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
        el('span', {className: 'icon-box'}, [icon('ri-user-line', 'text-brand-600')]),
        el('h2', {className: 'font-bold text-xl text-slate-900 mt-4', text: user.name || user.fullName || ''}),
        el('p', {className: 'muted mt-1', text: [user.role ? canonicalLabel(user.role) : '', locationLabel(user)].filter(Boolean).join(' · ')})
      ]));
    });
    loadFormData('settings-form', '/users/me/settings', 'settings-state');
    loadFormData('technician-settings-form', '/technicians/me', 'technician-settings-state');
  }
  function initSupport() {
    var select = document.getElementById('orderId');
    if (!select || select.dataset.loaded === 'true') return;
    select.dataset.loaded = 'true';
    window.Api.get('/service-requests').then(function (result) {
      normalizeList(result).forEach(function (order) {
        var option = document.createElement('option');
        option.value = order.id;
        option.textContent = '#' + order.id + (order.service ? ' - ' + order.service : '') +
          (formatDateTime(order) ? ' - ' + formatDateTime(order) : '');
        select.appendChild(option);
      });
      if (query('id')) select.value = query('id');
    }).catch(function () {
      var option = document.createElement('option');
      option.value = '';
      option.textContent = t('تعذر تحميل طلباتك حاليًا');
      option.disabled = true;
      select.appendChild(option);
    });
  }
  function initStaticControllers() {
    document.querySelectorAll('[data-query-id]').forEach(function (field) {
      field.value = query('id') || query('orderId');
    });
    document.querySelectorAll('[data-query-link]').forEach(function (link) {
      var id = query('id') || query('orderId');
      link.href = link.dataset.queryLink + (id ? '?id=' + encodeURIComponent(id) : '');
    });
    var heroSearch = document.getElementById('hero-search-form');
    if (heroSearch && !heroSearch.dataset.ready) {
      heroSearch.dataset.ready = 'true';
      heroSearch.addEventListener('submit', function (event) {
        event.preventDefault();
        var params = new URLSearchParams();
        var text = document.getElementById('hero-query').value.trim();
        var location = document.getElementById('hero-location').value;
        if (text) params.set('q', text);
        if (location) params.set('location', location);
        location.href = 'services.html' + (params.toString() ? '?' + params.toString() : '');
      });
    }
    var locationForm = document.getElementById('location-form');
    if (locationForm && query('location')) {
      var locationSelect = locationForm.querySelector('[name="locationId"]');
      if (locationSelect) locationSelect.value = query('location');
    }
    initBooking();
    initProfile();
    initSupport();

    var availability = document.getElementById('availability');
    if (availability && !availability.dataset.ready) {
      availability.dataset.ready = 'true';
      availability.addEventListener('change', function () {
        var desired = availability.checked;
        availability.disabled = true;
        window.Api.patch('/technicians/me/availability', {isAvailable: desired}).then(function () {
          window.UI.toast(desired ? 'أصبحت متاحًا لاستقبال الطلبات' : 'تم إيقاف استقبال الطلبات');
          renderSummaries();
        }).catch(function (error) {
          availability.checked = !desired;
          window.UI.toast(error.message || 'حدث خطأ', true);
        }).finally(function () { availability.disabled = false; });
      });
    }

    var chat = document.getElementById('chat-form');
    if (chat && !chat.dataset.ready) {
      chat.dataset.ready = 'true';
      chat.addEventListener('submit', function (event) {
        event.preventDefault();
        var input = document.getElementById('chat-input');
        var message = input.value.trim();
        if (!message || chat.dataset.sending === 'true') return;
        var button = chat.querySelector('[type="submit"]');
        chat.dataset.sending = 'true';
        window.Dom.setBusy(button, true, 'جاري الإرسال...');
        window.Api.post('/messages', {
          orderId: query('id') || query('orderId') || undefined,
          technicianId: query('technicianId') || undefined,
          body: message
        }).then(function (result) {
          var box = document.getElementById('chat-messages');
          if (box) {
            var empty = box.querySelector('p');
            if (empty && box.childNodes.length === 1) empty.remove();
            box.appendChild(el('div', {className: 'chat-bubble chat-me', text: (result && (result.body || result.text)) || message}));
            box.scrollTop = box.scrollHeight;
          }
          input.value = '';
        }).catch(function (error) {
          window.UI.toast(error.message || 'حدث خطأ', true);
        }).finally(function () {
          delete chat.dataset.sending;
          window.Dom.setBusy(button, false);
          input.focus();
        });
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderDynamic();
    initStaticControllers();
  });
  document.addEventListener('languagechange', function () {
    renderDynamic();
    renderBookingSummary();
  });
  document.addEventListener('admin-service-added', renderAdminTables);
  document.addEventListener('admin-data-updated', renderAdminTables);
  document.addEventListener('notifications-updated', renderDynamic);
  document.addEventListener('order-updated', renderDynamic);
})();
