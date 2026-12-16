/* Page controllers: render API data with safe DOM nodes and full UI states.
   Demo data, when enabled, arrives through the same Api contract. */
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
      className: 'btn card-action ' + (primary ? 'btn-primary' : 'btn-outline') + ' !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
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
        el('b', {className: 'metric-value text-2xl text-slate-900 block mt-1', text: String(metric[1])})
      ]);
    }));
  }
  function moneyIfPresent(value) { return hasValue(value) ? window.UI.money(value) : ''; }
  function canonicalLabel(value) {
    var labels = {
      cash: 'دفع نقدي', vodafone_cash: 'فودافون كاش', orange_cash: 'أورانج كاش', etisalat_cash: 'اتصالات كاش', we_pay: 'وي باي', instapay: 'إنستا باي',
      bank_transfer: 'تحويل بنكي',
      customer: 'عميل', Customer: 'عميل', technician: 'فني', Technician: 'فني',
      paid: 'مدفوع', cash_on_delivery: 'الدفع عند الوصول', pending_payment: 'بانتظار الدفع',
      new: 'تم إرسال الطلب', pending: 'تم إرسال الطلب', accepted: 'تم قبول الطلب', rejected: 'مرفوض', on_the_way: 'الفني في الطريق',
      completed: 'اكتملت الصيانة', cancelled: 'الطلب ملغي', approved: 'تمت الموافقة', transferred: 'تم التحويل'
    };
    return t(labels[value] || value || '');
  }

  /* --- Technician earnings breakdown (platform commission) --- */
  function commissionRate() {
    var rate = window.APP_CONFIG && Number(window.APP_CONFIG.PLATFORM_COMMISSION_RATE);
    return rate > 0 && rate < 1 ? rate : 0.05;
  }
  function earningsBreakdown(amount) {
    var gross = Math.round(Number(amount) || 0);
    var rate = commissionRate();
    var fee = Math.round(gross * rate);
    return {gross: gross, rate: rate, fee: fee, net: gross - fee};
  }
  function earningsBox(amount) {
    var box = el('section', {
      className: 'earnings-box',
      attrs: {'aria-label': t('حساب أرباحك من هذا الطلب')},
      dataset: {earningsBox: ''}
    });
    function render(value) {
      window.Dom.clear(box);
      var breakdown = earningsBreakdown(value);
      var percent = Math.round(breakdown.rate * 100);
      box.appendChild(el('h3', {className: 'earnings-box__title'}, [
        icon('ri-wallet-3-line', 'text-brand-600'),
        document.createTextNode(t('حساب أرباحك من هذا الطلب'))
      ]));
      if (!breakdown.gross) {
        box.appendChild(el('p', {className: 'muted mt-2', text: t('أدخل سعر العرض لحساب صافي ربحك بعد عمولة المنصة.')}));
        return;
      }
      var rows = [
        ['إجمالي قيمة الخدمة', window.UI.money(breakdown.gross), ''],
        [t('عمولة المنصة') + ' (' + percent + '%)', '- ' + window.UI.money(breakdown.fee), 'earnings-box__fee'],
        ['صافي ربحك', window.UI.money(breakdown.net), 'earnings-box__net']
      ];
      rows.forEach(function (row) {
        var value = el('b', {text: row[1]});
        if (row[2] === 'earnings-box__fee') {
          // Keep the minus sign glued to the number in RTL: -١٠ ج.م
          var english = window.I18n.isEnglish();
          var feeNumber = breakdown.fee.toLocaleString(english ? 'en-EG' : 'ar-EG');
          value = el('b', {}, [
            el('span', {attrs: {dir: 'ltr'}, text: '-' + feeNumber}),
            document.createTextNode(' ' + (english ? window.APP_CONFIG.CURRENCY_EN : window.APP_CONFIG.CURRENCY))
          ]);
        }
        box.appendChild(el('div', {className: 'earnings-box__row ' + row[2]}, [
          el('span', {text: row[2] === 'earnings-box__fee' ? row[0] : t(row[0])}),
          value
        ]));
      });
      box.appendChild(el('p', {className: 'hint mt-2', text: t('تُقرّب المبالغ لأقرب جنيه، وتُخصم العمولة من مستحقاتك فقط دون أي رسوم إضافية على العميل.')}));
    }
    render(amount);
    box.updateAmount = render;
    return box;
  }
  function netEarningsLine(amount) {
    var breakdown = earningsBreakdown(amount);
    if (!breakdown.gross) return null;
    return el('p', {className: 'hint mt-2', dataset: {netEarningsLine: ''},
      text: t('صافي ربحك بعد عمولة المنصة') + ' (' + Math.round(breakdown.rate * 100) + '%): ' +
        window.UI.money(breakdown.net)});
  }

  /* --- Customer privacy before assignment --- */
  var ASSIGNED_STATUSES = ['accepted', 'on_the_way', 'completed'];
  function isAssignedStatus(order) {
    return ASSIGNED_STATUSES.indexOf(String(order && order.status || '').toLowerCase()) !== -1;
  }
  // Detailed address/phone/coords are visible to a technician only after the
  // order is assigned to them (direct accept or accepted public offer).
  function canSeeCustomerDetails(order, technicianView) {
    if (!technicianView) return true;
    return isAssignedStatus(order);
  }
  function visibleDetailedAddress(order) {
    var technicianViewer = Boolean(window.Auth && window.Auth.role && window.Auth.role() === 'technician');
    return canSeeCustomerDetails(order, technicianViewer)
      ? pick(order, ['address', 'detailedAddress']) : '';
  }
  function generalAreaLabel(order) {
    var location = window.Locations.find(locationValue(order) ||
      pick(order, ['locationId', 'locationSlug', 'areaId', 'location', 'area']));
    if (location) {
      var city = location.groupId === 'west-mansoura' || location.groupId === 'east-mansoura'
        ? t('المنصورة') : t('الدقهلية');
      return city + ' - ' + window.Locations.nameFor(location.id);
    }
    var raw = pick(order, ['generalArea', 'areaName', 'locationName', 'cityName']);
    return raw ? String(raw) : '';
  }
  function normalizeEgyptianPhone(raw) {
    var digits = String(raw || '')
      .replace(/[٠-٩]/g, function (digit) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(digit); })
      .replace(/\D/g, '');
    if (digits.indexOf('0020') === 0) digits = digits.slice(4);
    else if (digits.indexOf('20') === 0 && digits.length === 12) digits = digits.slice(2);
    // International format drops the trunk 0: +20 1xxxxxxxxx -> 01xxxxxxxxx.
    if (/^1[0-9]{9}$/.test(digits)) digits = '0' + digits;
    if (!/^01[0-9]{9}$/.test(digits)) return null;
    return {local: digits, international: '20' + digits.slice(1)};
  }
  function orderCoordinates(order) {
    var latitude = Number(pick(order, ['latitude', 'lat']));
    var longitude = Number(pick(order, ['longitude', 'lng', 'lon']));
    if (!isFinite(latitude) || !isFinite(longitude) || !latitude || !longitude) return null;
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
    return {latitude: latitude, longitude: longitude};
  }
  function mapDirectionsUrl(order) {
    var coordinates = orderCoordinates(order);
    var destination = coordinates
      ? coordinates.latitude + ',' + coordinates.longitude
      : [pick(order, ['address', 'detailedAddress']), generalAreaLabel(order), t('الدقهلية')]
          .filter(Boolean).join('، ');
    if (!destination) return '';
    return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destination);
  }
  function customerContactSection(order, technicianView) {
    if (!technicianView) return null;
    if (!canSeeCustomerDetails(order, true)) {
      return el('section', {className: 'privacy-box', dataset: {privacyNotice: ''}}, [
        el('h3', {className: 'font-bold text-slate-900 inline-flex items-center gap-2'}, [
          icon('ri-shield-check-line', 'text-brand-600'),
          document.createTextNode(t('المنطقة العامة فقط قبل القبول'))
        ]),
        el('p', {className: 'muted mt-2', text: generalAreaLabel(order)}),
        el('p', {className: 'hint mt-1', text: t(order.requestType === 'direct'
          ? 'يظهر العنوان التفصيلي ورقم هاتف العميل وأزرار الاتصال والواتساب والخريطة بعد قبولك الطلب وإسناده إليك.'
          : 'يظهر العنوان التفصيلي ورقم هاتف العميل وأزرار الاتصال والواتساب والخريطة بعد قبول العميل عرضك وإسناد الطلب إليك.')})
      ]);
    }
    var address = pick(order, ['address', 'detailedAddress']);
    var phone = normalizeEgyptianPhone(order.customerPhone);
    var mapUrl = mapDirectionsUrl(order);
    var actions = [];
    if (phone) {
      actions.push(el('a', {className: 'btn btn-primary card-action', dataset: {contactAction: 'call'},
        attrs: {href: 'tel:+' + phone.international}}, [
        icon('ri-phone-line', 'text-white'), document.createTextNode(t('اتصال بالعميل'))
      ]));
      actions.push(el('a', {className: 'btn btn-outline card-action', dataset: {contactAction: 'whatsapp'},
        attrs: {href: 'https://wa.me/' + phone.international, target: '_blank', rel: 'noopener noreferrer'}}, [
        icon('ri-whatsapp-line', 'text-emerald-600'), document.createTextNode(t('واتساب'))
      ]));
    }
    if (mapUrl) {
      actions.push(el('a', {className: 'btn btn-outline card-action', dataset: {contactAction: 'map'},
        attrs: {href: mapUrl, target: '_blank', rel: 'noopener noreferrer'}}, [
        icon('ri-map-pin-line', 'text-brand-600'), document.createTextNode(t('الاتجاهات'))
      ]));
    }
    return el('section', {className: 'contact-box', dataset: {customerContact: ''}}, [
      el('h3', {className: 'font-bold text-slate-900 inline-flex items-center gap-2'}, [
        icon('ri-user-location-line', 'text-brand-600'),
        document.createTextNode(t('بيانات التواصل مع العميل'))
      ]),
      address ? el('p', {className: 'muted mt-2 inline-flex items-center gap-2'}, [
        icon('ri-home-4-line'), document.createTextNode(address)
      ]) : null,
      phone ? el('p', {className: 'muted mt-1', attrs: {dir: 'ltr'}, text: phone.local}) : null,
      actions.length ? el('div', {className: 'card-actions mt-4'}, actions) : null
    ]);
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
      el('div', {className: 'mt-6'}, [
        hasValue(price) ? el('div', {className: 'flex items-baseline justify-between gap-4'}, [
          el('span', {className: 'hint', text: t('يبدأ من')}),
          el('b', {className: 'text-brand-700 text-lg whitespace-nowrap', text: window.UI.money(price)})
        ]) : el('span', {className: 'hint', text: t('السعر عند تأكيد الطلب')}),
        el('div', {className: 'card-actions mt-4'}, [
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
        technician.avatarThumb || technician.avatarUrl
          ? el('img', {className: 'w-16 h-16 aspect-square rounded-full object-cover border border-slate-200 shrink-0', attrs: {src: technician.avatarThumb || technician.avatarUrl, alt: technician.name || t('الصورة الشخصية')}})
          : el('div', {className: 'w-16 h-16 aspect-square rounded-full bg-brand-50 grid place-items-center shrink-0'}, [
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
      el('div', {className: 'card-actions mt-6'}, [
        linkButton('technician-profile.html?id=' + encodeURIComponent(technician.id || ''), 'الملف الشخصي', false),
        linkButton('booking.html?technicianId=' + encodeURIComponent(technician.id || '') +
          '&category=' + encodeURIComponent(technician.specialization || ''), 'احجز معه', true)
      ])
    ]);
  }
  function orderCard(order, href) {
    var total = pick(order, ['total', 'price', 'amount']);
    var technicianViewer = Boolean(window.Auth && window.Auth.role && window.Auth.role() === 'technician');
    var address = canSeeCustomerDetails(order, technicianViewer)
      ? (pick(order, ['address', 'detailedAddress']) || locationLabel(order))
      : generalAreaLabel(order);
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
        el('div',{className:'flex flex-col items-end gap-2'},[order.status ? window.UI.statusBadge(order.status, order.statusAr) : null, el('span',{className:'badge '+(order.requestType==='direct'?'badge-orange':''),text:t(order.requestType==='direct'?'طلب مباشر':'طلب عام')}), order.requestType==='public'&&order.status==='pending'&&order.offersCount?el('span',{className:'badge badge-green',text:t('عروض جديدة')+': '+order.offersCount}):null])
      ]),
      order.desc ? el('p', {className: 'muted mt-4', text: order.desc}) : null,
      el('div', {className: 'mt-6'}, [
        hasValue(total) ? el('b', {className: 'text-brand-700 block', text: window.UI.money(total)}) : el('span', {className: 'hint block', text: t('الإجمالي يظهر بعد تسعير الطلب')}),
        el('div', {className: 'card-actions card-actions--single mt-4'}, [
          linkButton(href + '?id=' + encodeURIComponent(order.id || ''), 'عرض التفاصيل', false)
        ])
      ])
    ]);
  }
  var nearbyAvailability = true;
  function requestTypeBadge(order) {
    return el('span', {className: 'badge ' + (order.requestType === 'direct' ? 'badge-orange' : ''),
      text: t(order.requestType === 'direct' ? 'طلب مباشر لك' : 'طلب عام قريب')});
  }

  function offerStatusLabel(offer, clientView) {
    var labels = clientView
      ? {pending: 'بانتظار قرارك', accepted: 'تم قبول العرض', rejected: 'رفضت العرض',
          withdrawn: 'سحب الفني العرض', closed: 'أُغلق العرض'}
      : {pending: 'بانتظار قرار العميل', accepted: 'قبل العميل عرضك', rejected: 'رفض العميل عرضك',
          withdrawn: 'سحبت عرضك', closed: 'اختار العميل عرضًا آخر'};
    return t(labels[offer.status] || offer.statusAr || offer.status || '');
  }
  function offerSummary(offer, clientView, showNetLine) {
    if (!offer) return null;
    return el('div', {className: 'mt-4 rounded-2xl border border-blue-200 bg-blue-50 p-4'}, [
      el('b', {className: 'text-slate-900', text: t(clientView ? 'عرض الفني' : 'عرضك الحالي') + ': ' + window.UI.money(offer.price)}),
      !clientView && showNetLine ? netEarningsLine(offer.price) : null,
      el('p', {className: 'muted mt-1', text: t('موعد الوصول') + ': ' + (offer.arrivalDate || '') + ' ' + (offer.arrivalTime || '') +
        (offer.etaMinutes ? ' · ' + t('وقت الوصول التقريبي') + ' ' + offer.etaMinutes + ' ' + t('دقيقة') : '')}),
      offer.message ? el('p', {className: 'muted mt-1', text: offer.message}) : null,
      el('span', {className: 'badge mt-2', text: offerStatusLabel(offer, clientView)})
    ]);
  }
  function nearbyCard(order) {
    var direct = order.requestType === 'direct';
    var price = hasValue(order.minPrice) && hasValue(order.maxPrice) && order.minPrice !== order.maxPrice
      ? window.UI.money(order.minPrice) + ' – ' + window.UI.money(order.maxPrice)
      : moneyIfPresent(pick(order, ['total', 'price', 'amount']));
    var area = generalAreaLabel(order) || locationLabel(order);
    var actions = [];
    if (direct) {
      actions.push(el('button', {className: 'btn card-action btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button', disabled: nearbyAvailability ? null : ''},
        dataset: {action: 'order-status', id: order.id, status: 'accepted', statusAr: 'تم قبول الطلب'},
        text: t('قبول الطلب المباشر')}));
      actions.push(el('button', {className: 'btn card-action btn-outline !text-red-600 !border-red-200 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'},
        dataset: {action: 'order-status', id: order.id, status: 'rejected', statusAr: 'مرفوض'},
        text: t('رفض الطلب')}));
    } else if (order.myOffer && order.myOffer.status === 'pending') {
      actions.push(el('button', {className: 'btn card-action btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button', disabled: nearbyAvailability ? null : ''},
        dataset: {offerOpen: String(order.id), offerPrice: order.myOffer.price, offerDate: order.myOffer.arrivalDate,
          offerTime: order.myOffer.arrivalTime, offerEta: order.myOffer.etaMinutes || '', offerMessage: order.myOffer.message || ''},
        text: t('تعديل عرضي')}));
      actions.push(el('button', {className: 'btn card-action btn-outline !text-red-600 !border-red-200 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'}, dataset: {offerDecision: 'withdraw', orderId: order.id, offerId: order.myOffer.id},
        text: t('سحب العرض')}));
    } else if (order.myOffer && order.myOffer.status === 'rejected') {
      actions.push(el('span', {className: 'badge badge-red card-action justify-center', text: t('رفض العميل عرضك')}));
      actions.push(el('button', {className: 'btn card-action btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'}, dataset: {action: 'order-status', id: order.id, status: 'rejected', statusAr: 'مرفوض'},
        text: t('إخفاء الطلب')}));
    } else {
      actions.push(el('button', {className: 'btn card-action btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button', disabled: nearbyAvailability ? null : ''},
        dataset: {offerOpen: String(order.id), offerDate: order.date || '', offerTime: order.time || ''},
        text: t('إرسال عرض للعميل')}));
      actions.push(el('button', {className: 'btn card-action btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'}, dataset: {action: 'order-status', id: order.id, status: 'rejected', statusAr: 'مرفوض'},
        text: t('إخفاء الطلب')}));
    }
    actions.push(el('a', {className: 'btn card-action card-action--wide btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {href: 'technician-order-details.html?id=' + encodeURIComponent(order.id || '')}, text: t('التفاصيل')}));
    return el('article', {
      className: 'card p-5 sm:p-6 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
      dataset: {
        orderCard: '', category: order.category || '', status: order.status || '', location: locationValue(order),
        requestType: order.requestType || '', search: searchText([order.service, area, order.desc, order.customer])
      }
    }, [
      el('div', {className: 'flex justify-between gap-4'}, [
        el('div', {className: 'min-w-0'}, [
          el('h3', {className: 'font-bold text-slate-900', text: order.service || order.title || ''}),
          el('p', {className: 'muted mt-2 inline-flex items-center gap-2'}, [
            icon('ri-map-pin-line'),
            document.createTextNode([hasValue(order.distance) ? t('على بعد') + ' ' + order.distance + ' ' + t('كم') : '', area].filter(Boolean).join(' · '))
          ])
        ]),
        el('div', {className: 'flex flex-col items-end gap-2 shrink-0'}, [
          window.UI.statusBadge(order.status || 'pending', order.statusAr),
          requestTypeBadge(order),
          order.urgent ? el('span', {className: 'badge badge-orange', text: t('عاجل')}) : null
        ])
      ]),
      order.desc ? el('p', {className: 'muted mt-4', text: order.desc}) : null,
      el('div', {className: 'flex flex-wrap gap-2 mt-4'}, [
        el('span', {className: 'badge', text: formatDateTime(order)}),
        order.paymentMethod ? el('span', {className: 'badge', text: canonicalLabel(order.paymentMethod)}) : null,
        hasValue(order.customerRating || order.rating) ? el('span', {className: 'badge', text: t('تقييم العميل') + ' ' + (order.customerRating || order.rating)}) : null,
        !direct && order.offersCount ? el('span', {className: 'badge badge-green', text: t('عروض مرسلة') + ': ' + order.offersCount}) : null
      ]),
      el('div', {className: 'flex flex-wrap justify-between items-center gap-4 mt-5'}, [
        el('span', {className: 'hint', text: t(direct ? 'قيمة الطلب التقديرية' : 'النطاق السعري التقديري')}),
        price ? el('b', {className: 'text-brand-700', text: price}) : null
      ]),
      direct ? netEarningsLine(pick(order, ['total', 'price', 'amount'])) : null,
      !direct && order.myOffer ? offerSummary(order.myOffer, false, true) : null,
      el('div', {className: 'card-actions mt-5'}, actions)
    ]);
  }
  var offerBound = false;
  function bindOffers() {
    if (offerBound) return;
    offerBound = true;
    document.addEventListener('click', function (event) {
      var open = event.target.closest('[data-offer-open]');
      if (open && !open.disabled) {
        var orderId = open.getAttribute('data-offer-open');
        var form = el('form', {className: 'space-y-5', attrs: {id: 'offer-form'}});
        var price = el('input', {className: 'input', attrs: {type: 'number', name: 'price', min: '1', step: '1', required: '',
          value: open.getAttribute('data-offer-price') || '', placeholder: t('مثال: 350'), 'aria-label': t('سعر العرض (ج.م)')}});
        var date = el('input', {className: 'input', attrs: {type: 'date', name: 'arrivalDate', required: '',
          value: open.getAttribute('data-offer-date') || '', 'aria-label': t('تاريخ الوصول')}});
        var time = el('input', {className: 'input', attrs: {type: 'time', name: 'arrivalTime', required: '',
          value: open.getAttribute('data-offer-time') || '', 'aria-label': t('وقت الوصول')}});
        var eta = el('input', {className: 'input', attrs: {type: 'number', name: 'etaMinutes', min: '0', step: '5',
          value: open.getAttribute('data-offer-eta') || '', placeholder: t('مثال: 45'), 'aria-label': t('وقت الوصول التقريبي بالدقائق')}});
        var message = el('textarea', {className: 'input', attrs: {name: 'message', rows: '3', maxlength: '500',
          placeholder: t('اكتب ما يشمله السعر وأي ملاحظة مهمة للعميل'), 'aria-label': t('رسالة قصيرة للعميل')}});
        message.value = open.getAttribute('data-offer-message') || '';
        form.appendChild(el('p', {className: 'muted', text: t('سيرى العميل سعرك وموعد وصولك وتقييمك ومسافتك، ويستطيع قبول العرض أو رفضه. عند قبول عرضك يصبح السعر وموعد الوصول هما المتفق عليهما.')}));
        form.appendChild(el('div', {}, [el('label', {className: 'label', text: t('سعر العرض (ج.م)')}), price]));
        var offerEarnings = earningsBox(price.value);
        price.addEventListener('input', function () { offerEarnings.updateAmount(price.value); });
        form.appendChild(offerEarnings);
        form.appendChild(el('div', {className: 'grid sm:grid-cols-2 gap-4'}, [
          el('div', {}, [el('label', {className: 'label', text: t('تاريخ الوصول')}), date]),
          el('div', {}, [el('label', {className: 'label', text: t('وقت الوصول')}), time])
        ]));
        form.appendChild(el('div', {}, [el('label', {className: 'label', text: t('وقت الوصول التقريبي بالدقائق (اختياري)')}), eta]));
        form.appendChild(el('div', {}, [el('label', {className: 'label', text: t('رسالة قصيرة للعميل')}), message]));
        window.UI.openModal({
          title: open.getAttribute('data-offer-price') ? 'تعديل عرضي' : 'إرسال عرض للعميل',
          body: form, confirmText: 'إرسال العرض',
          onConfirm: function () {
            if (!form.checkValidity()) { form.reportValidity(); return Promise.reject(new Error(t('أكمل سعر العرض وموعد الوصول.'))); }
            if (new Date(date.value + 'T' + time.value + ':00').getTime() <= Date.now()) {
              return Promise.reject(new Error(t('لا يمكن اختيار موعد وصول في الماضي.')));
            }
            return window.Api.post('/service-requests/' + encodeURIComponent(orderId) + '/offers', {
              price: Number(price.value), arrivalDate: date.value, arrivalTime: time.value,
              etaMinutes: eta.value ? Number(eta.value) : 0, message: message.value.trim()
            }).then(function (result) {
              window.UI.toast(t(result.message || 'تم إرسال عرضك إلى العميل'));
              renderDynamic();
            });
          }
        });
        return;
      }
      var decision = event.target.closest('[data-offer-decision]');
      if (decision && !decision.disabled) {
        var action = decision.getAttribute('data-offer-decision');
        var run = function () {
          decision.disabled = true;
          window.Api.patch('/service-requests/' + encodeURIComponent(decision.getAttribute('data-order-id')) +
            '/offers/' + encodeURIComponent(decision.getAttribute('data-offer-id')), {decision: action})
            .then(function (result) {
              window.UI.toast(t(result.message || 'تم تحديث العرض'));
              renderDynamic();
            }).catch(function (error) {
              decision.disabled = false;
              window.UI.toast(t(error.message || 'تعذر تحديث العرض.'), true);
            });
        };
        if (action === 'accept') {
          window.UI.openModal({title: 'قبول هذا العرض؟',
            body: 'سيُسند الطلب إلى هذا الفني بسعر عرضه وموعد وصوله، وستُغلق العروض الأخرى.',
            confirmText: 'قبول العرض', onConfirm: function () { run(); return Promise.resolve(); }});
        } else run();
        return;
      }
      var republish = event.target.closest('[data-republish-public]');
      if (republish && !republish.disabled) {
        republish.disabled = true;
        window.Api.post('/service-requests/' + encodeURIComponent(republish.getAttribute('data-republish-public')) + '/republish-public', {})
          .then(function (result) {
            window.UI.toast(t(result.message || 'تمت إعادة نشر الطلب عامًا'));
            renderDynamic();
          }).catch(function (error) {
            republish.disabled = false;
            window.UI.toast(t(error.message || 'تعذرت إعادة نشر الطلب.'), true);
          });
      }
    });
  }
  function notificationCard(notification) {
    var role = window.Auth && window.Auth.role ? window.Auth.role() : '';
    var action = notification.orderId
      ? el('a', {className: 'btn btn-outline notification-action transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
          attrs: {href: (role === 'technician' ? 'technician-order-details.html' : 'client-order-details.html') +
            '?id=' + encodeURIComponent(notification.orderId)},
          text: t(notification.type === 'offer' && role !== 'technician' ? 'مراجعة العروض' : 'عرض الطلب')})
      : null;
    return el('article', {
      className: 'card notification-card p-4 sm:p-5 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md' +
        (notification.read ? '' : ' !border-blue-200 bg-blue-50'),
      dataset: {filterItem: notification.type || '', search: searchText([notification.title, notification.body])}
    }, [
      el('span', {className: 'icon-box shrink-0'}, [icon(notification.icon || 'ri-notification-3-line', 'text-brand-600')]),
      el('div', {className: 'notification-card__body min-w-0 flex-1'}, [
        el('div', {className: 'flex items-start gap-2'}, [
          el('h3', {className: 'font-bold text-slate-900 min-w-0 flex-1', text: notification.title || ''}),
          !notification.read ? el('span', {className: 'notification-dot w-2.5 h-2.5 rounded-full bg-brand-600 mt-2 shrink-0', attrs: {'aria-hidden': 'true'}}) : null
        ]),
        notification.body ? el('p', {className: 'muted mt-1', text: notification.body}) : null,
        el('div', {className: 'notification-card__footer mt-3'}, [
          hasValue(notification.time || notification.createdAt)
            ? el('span', {className: 'hint', text: formatDateTime(notification) || notification.time}) : el('span'),
          action
        ])
      ])
    ]);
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
            transaction.status ? (transaction.type === 'withdrawal' && transaction.status === 'pending' ? t('قيد المراجعة') : transaction.type === 'withdrawal' && transaction.status === 'cancelled' ? t('ملغي') : canonicalLabel(transaction.status)) : ''].filter(Boolean).join(' · ')})
        ])
      ]),
      el('div', {className: 'flex flex-wrap items-center gap-3'}, [
        el('b', {className: positive ? 'text-emerald-600' : 'text-red-600', text: (positive ? '+' : '') + window.UI.money(amount)}),
        transaction.type === 'withdrawal' && transaction.status === 'pending' && transaction.withdrawalId
          ? el('button', {className: 'btn btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
              text: t('إلغاء طلب السحب'), attrs: {type: 'button'},
              dataset: {withdrawalCancel: String(transaction.withdrawalId)}}) : null
      ])
    ]);
  }
  function complaintCard(complaint) {
    return el('article', {className: 'card p-5 sm:p-6'}, [
      el('div', {className: 'flex flex-wrap items-start justify-between gap-4'}, [
        el('div', {}, [
          el('h3', {className: 'font-bold text-slate-900', text: complaint.type || t('شكوى')}),
          el('p', {className: 'hint mt-1', text: [hasValue(complaint.orderId) ? t('طلب') + ' #' + complaint.orderId : '', formatDateTime(complaint)].filter(Boolean).join(' · ')})
        ]),
        complaint.status ? el('span', {className: 'badge badge-orange', text: complaintStatusLabel(complaint)}) : null
      ]),
      complaint.details ? el('p', {className: 'muted mt-3', text: complaint.details}) : null
    ]);
  }
  function appointmentCard(appointment) {
    var appointmentAddress = canSeeCustomerDetails(appointment, true)
      ? (pick(appointment, ['address', 'detailedAddress']) || locationLabel(appointment))
      : generalAreaLabel(appointment);
    return el('article', {
      className: 'card appointment-card p-5 sm:p-6',
      dataset: {scheduleItem: '', status: appointment.status || '', category: appointment.category || '',
        search: searchText([appointment.service, appointment.customer, appointmentAddress, locationLabel(appointment)])}
    }, [
      el('div', {}, [
        el('span', {className: 'hint', text: formatDateTime(appointment)}),
        el('h3', {className: 'font-bold text-slate-900 mt-1', text: appointment.service || appointment.title || ''}),
        el('p', {className: 'muted mt-1', text: [appointment.customer || '', appointmentAddress].filter(Boolean).join(' · ')}),
        appointment.desc ? el('p', {className: 'muted mt-2', text: appointment.desc}) : null
      ]),
      el('div', {className: 'flex flex-wrap gap-2 mt-3'}, [
        appointment.paymentMethod ? el('span', {className: 'badge', text: canonicalLabel(appointment.paymentMethod)}) : null,
        hasValue(appointment.total) ? el('span', {className: 'badge', text: window.UI.money(appointment.total)}) : null,
        hasValue(appointment.distance) ? el('span', {className: 'badge', text: appointment.distance + ' ' + t('كم')}) : null
      ]),
      appointment.status ? el('div', {className: 'mt-4'}, [window.UI.statusBadge(appointment.status, appointment.statusAr)]) : null,
      el('div', {className: 'card-actions mt-4'}, [
        appointment.status === 'accepted' ? el('button', {className: 'btn card-action card-action--wide btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
          attrs: {type: 'button'}, text: t('أنا في الطريق'),
          dataset: {action: 'order-status', id: appointment.orderId || appointment.id, status: 'on_the_way', statusAr: 'الفني في الطريق'}}) : null,
        appointment.status === 'on_the_way' ? linkButton('task-execution.html?id=' + encodeURIComponent(appointment.orderId || appointment.id), 'تنفيذ المهمة', true) : null,
        linkButton('chat.html?id=' + encodeURIComponent(appointment.orderId || appointment.id), 'محادثة العميل', false),
        hasValue(appointment.orderId || appointment.id)
          ? linkButton('technician-order-details.html?id=' + encodeURIComponent(appointment.orderId || appointment.id), 'التفاصيل', false) : null,
        rescheduleButton(appointment)
      ]),
      reschedulePanel(appointment)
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
    document.querySelectorAll('[data-render="client-home-orders"]').forEach(function (container) {
      loadList(container, function () {
        return window.Api.get('/service-requests').then(function (result) {
          var orders = normalizeList(result);
          var active = orders.filter(function (order) {
            return ['new','pending','accepted','on_the_way'].indexOf(String(order.status || '').toLowerCase()) !== -1;
          });
          return (active.length ? active : orders).slice(0, 3);
        });
      }, function (order) { return orderCard(order, 'client-order-details.html'); },
      'لا توجد طلبات في حسابك حاليًا.', [{href: 'booking.html', label: 'طلب صيانة جديد', primary: true}]);
    });
    document.querySelectorAll('[data-render="nearby-orders"], [data-render="direct-orders"]').forEach(function (container) {
      var pageScope = query('scope');
      var scope = container.dataset.render === 'direct-orders' ? 'direct'
        : (document.body.dataset.page === 'nearby-orders.html' && pageScope === 'direct' ? 'direct' : 'nearby');
      var limit = Number(container.dataset.limit || 0);
      window.Dom.loading(container, 3);
      Promise.all([
        window.Api.get('/service-requests?scope=' + scope),
        window.Api.get('/service-requests?scope=direct').catch(function () { return []; }),
        window.Api.get('/service-requests?scope=nearby').catch(function () { return []; }),
        window.Api.get('/technicians/me').catch(function () { return {}; })
      ]).then(function (results) {
        var orders = normalizeList(results[0]).filter(function (order) {
          return !order.status || order.status === 'new' || order.status === 'pending';
        });
        var directCount = normalizeList(results[1]).length;
        var nearbyCount = normalizeList(results[2]).length;
        document.querySelectorAll('[data-direct-count]').forEach(function (node) { node.textContent = '(' + directCount + ')'; });
        document.querySelectorAll('[data-nearby-tab-count]').forEach(function (node) { node.textContent = '(' + nearbyCount + ')'; });
        var directTab = document.getElementById('direct-orders-tab');
        var nearbyTab = document.getElementById('nearby-orders-tab');
        if (directTab && nearbyTab) {
          directTab.classList.toggle('active', scope === 'direct');
          nearbyTab.classList.toggle('active', scope !== 'direct');
          directTab.setAttribute('aria-selected', scope === 'direct' ? 'true' : 'false');
          nearbyTab.setAttribute('aria-selected', scope !== 'direct' ? 'true' : 'false');
          var title = document.getElementById('technician-orders-title');
          if (title) title.textContent = t(scope === 'direct' ? 'طلبات مباشرة لي' : 'طلبات قريبة عامة');
        }
        var tech = results[3] || {};
        nearbyAvailability = tech.available !== false && tech.isAvailable !== false;
        document.querySelectorAll('[data-nearby-availability]').forEach(function (banner) {
          window.Dom.clear(banner);
          if (!nearbyAvailability) {
            banner.appendChild(el('div', {className: 'rounded-2xl border border-amber-200 bg-amber-50 p-5 flex flex-wrap items-center justify-between gap-4'}, [
              el('p', {className: 'font-bold text-amber-800', text: t('أنت غير متاح حاليًا لاستقبال طلبات جديدة. فعّل التوفر لقبول الطلبات المباشرة أو إرسال عروض على الطلبات العامة.')}),
              el('label', {className: 'flex items-center gap-3 font-bold text-slate-900'}, [
                document.createTextNode(t('استقبال طلبات جديدة')),
                el('input', {className: 'switch', attrs: {type: 'checkbox'}, dataset: {availabilityToggle: ''}})
              ])
            ]));
          }
        });
        function draw() {
          var list = orders.slice();
          var search = document.getElementById('nearby-search');
          var category = document.getElementById('nearby-category');
          var location = document.getElementById('location-filter');
          var date = document.getElementById('nearby-date');
          var sort = document.getElementById('nearby-sort');
          if (document.body.dataset.page === 'nearby-orders.html') {
            if (search && search.value.trim()) {
              var q = search.value.trim().toLowerCase();
              list = list.filter(function (order) {
                return searchText([order.service, order.desc, order.customer, locationLabel(order)]).indexOf(q) !== -1;
              });
            }
            if (category && category.value) list = list.filter(function (order) { return order.category === category.value; });
            if (location && location.value) list = list.filter(function (order) { return locationValue(order) === location.value; });
            if (date && date.value) list = list.filter(function (order) { return order.date === date.value; });
            var sortValue = sort ? sort.value : 'nearest';
            list.sort(function (a, b) {
              if (sortValue === 'newest') return String(b.createdAt).localeCompare(String(a.createdAt));
              if (sortValue === 'appointment') return String(a.date + a.time).localeCompare(String(b.date + b.time));
              if (sortValue === 'price') return Number(b.total || 0) - Number(a.total || 0);
              return Number(a.distance || 999) - Number(b.distance || 999);
            });
          }
          var count = document.querySelector('[data-nearby-count]');
          if (count && document.body.dataset.page === 'nearby-orders.html') {
            count.textContent = t(scope === 'direct' ? 'عدد الطلبات المباشرة' : 'عدد الطلبات القريبة') + ': ' + list.length;
          }
          if (limit) list = list.slice(0, limit);
          window.Dom.clear(container);
          container.removeAttribute('aria-busy');
          if (!list.length) {
            window.Dom.empty(container, scope === 'direct'
              ? 'لا توجد طلبات مباشرة موجهة إليك حاليًا.'
              : 'لا توجد طلبات عامة قريبة مطابقة حاليًا.');
            return;
          }
          list.forEach(function (order) { container.appendChild(nearbyCard(order)); });
        }
        if (document.body.dataset.page === 'nearby-orders.html') {
          ['nearby-search', 'nearby-category', 'location-filter', 'nearby-date', 'nearby-sort'].forEach(function (id) {
            var control = document.getElementById(id);
            if (control && !control.dataset.nearbyBound) {
              control.dataset.nearbyBound = 'true';
              control.addEventListener('input', draw);
              control.addEventListener('change', draw);
            }
          });
        }
        draw();
      }).catch(function (error) {
        window.Dom.error(container, error.message, function () { renderDynamic(); });
      });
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
    bindOffers();
    renderDetails();
    renderSummaries();
    renderWithdrawalCenters();
    renderScheduleCenters();
    renderPreviousOrders();
    renderSupportCenter();
    renderTransactionsCenter();
    renderProfilePage();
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
        if (!result || (typeof result === 'object' && !Array.isArray(result) && !Object.keys(result).length)) {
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

  function canReschedule(order) {
    return ['pending', 'accepted'].indexOf(String(order.status || '').toLowerCase()) !== -1 &&
      !order.pendingReschedule;
  }
  function rescheduleButton(order) {
    if (!canReschedule(order)) return null;
    return el('button', {className: 'btn card-action btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button'}, text: t('إعادة جدولة الموعد'),
      dataset: {rescheduleOpen: String(order.id), currentDate: order.date || '', currentTime: order.time || ''}});
  }
  function reschedulePanel(order) {
    var request = order.pendingReschedule;
    if (!request) return null;
    var user = window.Auth && window.Auth.currentUser ? window.Auth.currentUser() : null;
    var mine = user && String(request.requestedBy) === String(user.id);
    var children = [
      el('h3', {className: 'font-bold text-slate-900 inline-flex items-center gap-2'}, [
        icon('ri-calendar-line', 'text-brand-600'), document.createTextNode(t('طلب إعادة جدولة الموعد'))
      ]),
      el('p', {className: 'muted mt-2', text: t('الموعد الحالي') + ': ' + request.oldDate + ' ' + request.oldTime +
        ' · ' + t('الموعد الجديد') + ': ' + request.newDate + ' ' + request.newTime}),
      request.reason ? el('p', {className: 'muted mt-1', text: t('السبب') + ': ' + request.reason}) : null,
      request.conflictWarning ? el('p', {className: 'mt-2 font-bold text-amber-700', text: t(request.conflictWarning)}) : null,
      el('p', {className: 'hint mt-2', text: t(mine ? 'بانتظار موافقة الطرف الآخر، والموعد الأصلي ما زال ساريًا.' :
        'يبقى الموعد الأصلي ساريًا حتى توافق على الموعد الجديد.')})
    ];
    var buttons = [];
    if (mine) {
      buttons.push(el('button', {className: 'btn card-action btn-outline !text-red-600 !border-red-200 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'}, text: t('إلغاء طلب إعادة الجدولة'),
        dataset: {rescheduleDecision: 'cancel', orderId: order.id, requestId: request.id}}));
    } else {
      buttons.push(el('button', {className: 'btn card-action btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'}, text: t('قبول الموعد الجديد'),
        dataset: {rescheduleDecision: 'accept', orderId: order.id, requestId: request.id}}));
      buttons.push(el('button', {className: 'btn card-action btn-outline !text-red-600 !border-red-200 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'}, text: t('رفض الموعد الجديد'),
        dataset: {rescheduleDecision: 'reject', orderId: order.id, requestId: request.id}}));
    }
    children.push(el('div', {className: 'card-actions mt-4'}, buttons));
    return el('section', {className: 'mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5'}, children);
  }
  var rescheduleBound = false;
  function bindReschedule() {
    if (rescheduleBound) return;
    rescheduleBound = true;
    document.addEventListener('click', function (event) {
      var open = event.target.closest('[data-reschedule-open]');
      if (open) {
        var orderId = open.getAttribute('data-reschedule-open');
        var form = el('form', {className: 'space-y-6', attrs: {id: 'reschedule-form'}});
        var date = el('input', {className: 'input', attrs: {type: 'date', name: 'date', required: '', 'aria-label': t('التاريخ الجديد')}});
        var time = el('input', {className: 'input', attrs: {type: 'time', name: 'time', required: '', 'aria-label': t('الوقت الجديد')}});
        var reason = el('textarea', {className: 'input', attrs: {name: 'reason', rows: '3',
          placeholder: t('سبب إعادة الجدولة (اختياري)'), 'aria-label': t('سبب إعادة الجدولة (اختياري)')}});
        form.appendChild(el('p', {className: 'muted', text: t('الموعد الحالي') + ': ' +
          open.getAttribute('data-current-date') + ' ' + open.getAttribute('data-current-time')}));
        form.appendChild(el('div', {className: 'grid md:grid-cols-2 gap-6'}, [
          el('div', {}, [el('label', {className: 'label', text: t('التاريخ الجديد')}), date]),
          el('div', {}, [el('label', {className: 'label', text: t('الوقت الجديد')}), time])
        ]));
        form.appendChild(el('div', {}, [el('label', {className: 'label', text: t('سبب إعادة الجدولة (اختياري)')}), reason]));
        window.UI.openModal({
          title: 'إعادة جدولة الموعد', body: form, confirmText: 'تأكيد إعادة الجدولة',
          onConfirm: function () {
            if (!form.checkValidity()) { form.reportValidity(); return Promise.reject(new Error(t('اختر تاريخ ووقت الموعد الجديد.'))); }
            var target = new Date(date.value + 'T' + time.value + ':00');
            if (target.getTime() <= Date.now()) return Promise.reject(new Error(t('لا يمكن اختيار موعد في الماضي.')));
            return window.Api.post('/service-requests/' + encodeURIComponent(orderId) + '/reschedule', {
              date: date.value, time: time.value, reason: reason.value.trim()
            }).then(function (result) {
              window.UI.toast(t(result.message || 'تم إرسال طلب إعادة جدولة الموعد'));
              renderDynamic();
            });
          }
        });
        return;
      }
      var decision = event.target.closest('[data-reschedule-decision]');
      if (decision && !decision.disabled) {
        decision.disabled = true;
        window.Api.patch('/service-requests/' + encodeURIComponent(decision.getAttribute('data-order-id')) +
          '/reschedule/' + encodeURIComponent(decision.getAttribute('data-request-id')),
          {decision: decision.getAttribute('data-reschedule-decision')})
          .then(function (result) {
            window.UI.toast(t(result.message || 'تم تحديث طلب إعادة الجدولة'));
            renderDynamic();
          }).catch(function (error) {
            decision.disabled = false;
            window.UI.toast(t(error.message || 'تعذر تحديث طلب إعادة الجدولة.'), true);
          });
      }
    });
    document.addEventListener('order-updated', function () { renderDynamic(); });
  }
  // The two decision buttons for a pending technician order. The same builder
  // feeds the desktop action bar and the fixed mobile bar, so both stay in sync.
  function technicianDecisionButtons(order) {
    var status = String(order.status || '').toLowerCase();
    if (status !== 'pending' && status !== 'new') return [];
    function decisionButton(label, primary, dataset) {
      return el('button', {
        className: 'btn decision-btn ' + (primary ? 'btn-primary' : 'btn-outline !text-red-600 !border-red-200') +
          ' transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'}, dataset: dataset, text: t(label)
      });
    }
    if (order.requestType === 'direct') {
      return [
        decisionButton('قبول الطلب', true, {action: 'order-status', id: order.id || query('id'),
          status: 'accepted', statusAr: 'تم قبول الطلب', redirect: 'task-execution.html'}),
        decisionButton('رفض الطلب', false, {action: 'order-status', id: order.id || query('id'),
          status: 'rejected', statusAr: 'مرفوض', redirect: 'nearby-orders.html?scope=direct'})
      ];
    }
    if (order.myOffer && order.myOffer.status === 'pending') {
      return [
        decisionButton('تعديل عرضي', true, {offerOpen: String(order.id), offerPrice: order.myOffer.price,
          offerDate: order.myOffer.arrivalDate, offerTime: order.myOffer.arrivalTime,
          offerEta: order.myOffer.etaMinutes || '', offerMessage: order.myOffer.message || ''}),
        decisionButton('سحب العرض', false, {offerDecision: 'withdraw', orderId: order.id, offerId: order.myOffer.id})
      ];
    }
    if (order.myOffer && order.myOffer.status === 'rejected') return [];
    return [
      decisionButton('إرسال عرض للعميل', true,
        {offerOpen: String(order.id), offerDate: order.date || '', offerTime: order.time || ''}),
      decisionButton('إخفاء الطلب', false, {action: 'order-status', id: order.id || query('id'),
        status: 'rejected', statusAr: 'مرفوض', redirect: 'nearby-orders.html?scope=nearby'})
    ];
  }
  function orderMobileBar(order) {
    var buttons = technicianDecisionButtons(order);
    if (!buttons.length) return null;
    document.body.classList.add('has-order-mobile-bar');
    return el('div', {
      className: 'order-mobile-bar',
      attrs: {role: 'group', 'aria-label': t('قرارك على هذا الطلب')},
      dataset: {orderMobileBar: ''}
    }, buttons);
  }
  function clearOrderMobileBar() {
    document.body.classList.remove('has-order-mobile-bar');
    document.querySelectorAll('[data-order-mobile-bar]').forEach(function (bar) { bar.remove(); });
  }
  function orderActions(order, technicianView) {
    var id = encodeURIComponent(order.id || query('id'));
    var status = String(order.status || '').toLowerCase();
    var actions = [];
    function statusButton(label, nextStatus, statusAr, redirect, primary) {
      return el('button', {
        className: 'btn ' + (primary ? 'btn-primary' : 'btn-outline !text-red-600 !border-red-200') +
          ' transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'},
        dataset: {action: 'order-status', id: order.id || query('id'), status: nextStatus, statusAr: statusAr, redirect: redirect || ''},
        text: t(label)
      });
    }
    if (technicianView) {
      if (status === 'pending' || status === 'new') {
        technicianDecisionButtons(order).forEach(function (button) { actions.push(button); });
      } else if (status === 'accepted') {
        actions.push(statusButton('أنا في الطريق', 'on_the_way', 'الفني في الطريق', 'task-execution.html', true));
        actions.push(linkButton('task-execution.html?id=' + id, 'تنفيذ المهمة', false));
      } else if (status === 'on_the_way') {
        actions.push(linkButton('task-execution.html?id=' + id, 'تنفيذ المهمة', true));
      } else if (status === 'completed') {
        actions.push(linkButton('invoice.html?id=' + id, 'الفاتورة', true));
      }
      if (['accepted', 'on_the_way', 'completed'].indexOf(status) !== -1) {
        actions.push(linkButton('chat.html?id=' + id, 'مراسلة العميل', false));
      }
    } else {
      actions.push(linkButton('tracking.html?id=' + id, 'متابعة حالة الطلب', true));
      if (['accepted', 'on_the_way', 'completed'].indexOf(status) !== -1) {
        actions.push(linkButton('chat.html?id=' + id, 'دردشة', false));
      }
      if (status !== 'rejected' && status !== 'cancelled') {
        actions.push(linkButton('invoice.html?id=' + id, 'الفاتورة', false));
      }
      if (['accepted', 'on_the_way'].indexOf(status) !== -1 && order.paymentStatus !== 'paid') {
        actions.push(linkButton('payment.html?id=' + id, 'الدفع', false));
      }
      if (status === 'rejected' && order.requestType === 'direct') {
        actions.push(el('button', {className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
          attrs: {type: 'button'}, dataset: {republishPublic: String(order.id)},
          text: t('إعادة نشر الطلب عامًا لأقرب الفنيين')}));
      }
      if (['pending', 'new', 'accepted', 'on_the_way'].indexOf(status) !== -1) {
        actions.push(statusButton('إلغاء الطلب', 'cancelled', 'الطلب ملغي', '', false));
      }
      if (status === 'completed' && !order.reviewed) {
        actions.push(linkButton('rating.html?id=' + id, 'تقييم', false));
      }
      actions.push(linkButton('support.html?id=' + id, 'شكوى', false));
    }
    if (!technicianView || order.technicianId) {
      var reschedule = rescheduleButton(order);
      if (reschedule) actions.push(reschedule);
    }
    var decisionCount = technicianView ? technicianDecisionButtons(order).length : 0;
    var barClass = 'order-action-bar flex flex-wrap gap-2 mt-6';
    if (decisionCount) {
      barClass += ' order-action-bar--has-mobile-bar';
      if (actions.length <= decisionCount) barClass += ' order-action-bar--mobile-empty';
    }
    return el('div', {className: barClass}, actions);
  }
  function offersSection(order, technicianView) {
    if (order.requestType !== 'public') return null;
    if (technicianView) {
      if (!order.myOffer) return el('section', {className: 'mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-5'}, [
        el('h3', {className: 'font-bold text-slate-900', text: t('طلب عام قريب')}),
        el('p', {className: 'muted mt-2', text: t('هذا الطلب ليس موجهًا إليك مباشرة. أرسل عرضًا بسعرك وموعد وصولك، وسيختار العميل العرض المناسب.')})
      ]);
      return el('section', {className: 'mt-6'}, [
        el('h3', {className: 'font-bold text-slate-900', text: t('عرضك على الطلب العام')}),
        offerSummary(order.myOffer, false)
      ]);
    }
    var offers = Array.isArray(order.offers) ? order.offers : [];
    var children = [
      el('div', {className: 'flex flex-wrap items-center justify-between gap-3'}, [
        el('h3', {className: 'font-bold text-xl text-slate-900', text: t('عروض الفنيين')}),
        el('span', {className: 'badge badge-green', text: t('عروض بانتظار قرارك') + ': ' + offers.filter(function (offer) { return offer.status === 'pending'; }).length})
      ]),
      el('p', {className: 'muted mt-2', text: t('قارن السعر وموعد الوصول والتقييم والمسافة، ثم اقبل عرضًا واحدًا أو ارفض أي عرض لا يناسبك. رفض عرض يبقي طلبك عامًا لبقية الفنيين.')})
    ];
    if (!offers.length) {
      children.push(el('div', {className: 'mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center'}, [
        icon('ri-price-tag-3-line', 'text-slate-400 text-3xl'),
        el('p', {className: 'muted mt-2', text: t(order.status === 'pending'
          ? 'طلبك العام وصل لأقرب الفنيين المناسبين، وستظهر عروضهم هنا فور إرسالها.'
          : 'لا توجد عروض على هذا الطلب.')})
      ]));
    } else {
      children.push(el('div', {className: 'grid md:grid-cols-2 gap-4 mt-5'}, offers.map(function (offer) {
        var pending = offer.status === 'pending' && order.status === 'pending' && !order.technicianId;
        return el('article', {className: 'rounded-2xl border ' + (offer.status === 'accepted' ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white') + ' p-5'}, [
          el('div', {className: 'flex flex-wrap items-start justify-between gap-3'}, [
            el('div', {}, [
              el('h4', {className: 'font-bold text-slate-900', text: offer.technicianName || t('فني')}),
              el('p', {className: 'hint mt-1', text: [offer.technicianSpecialization ? t('فني') + ' ' + t(offer.technicianSpecialization) : '',
                hasValue(offer.technicianRating) ? t('التقييم') + ' ' + offer.technicianRating : '',
                hasValue(offer.distance) ? t('على بعد') + ' ' + offer.distance + ' ' + t('كم') : ''].filter(Boolean).join(' · ')})
            ]),
            el('span', {className: 'badge ' + (offer.status === 'accepted' ? 'badge-green' : offer.status === 'rejected' ? 'badge-red' : ''),
              text: offerStatusLabel(offer, true)})
          ]),
          el('b', {className: 'block text-2xl text-brand-700 mt-4', text: window.UI.money(offer.price)}),
          el('p', {className: 'muted mt-2', text: t('موعد الوصول') + ': ' + (offer.arrivalDate || '') + ' ' + (offer.arrivalTime || '') +
            (offer.etaMinutes ? ' · ' + t('وقت الوصول التقريبي') + ' ' + offer.etaMinutes + ' ' + t('دقيقة') : '')}),
          offer.message ? el('p', {className: 'muted mt-2', text: offer.message}) : null,
          pending ? el('div', {className: 'card-actions mt-5'}, [
            el('button', {className: 'btn card-action btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
              attrs: {type: 'button'}, dataset: {offerDecision: 'accept', orderId: order.id, offerId: offer.id},
              text: t('قبول هذا العرض')}),
            el('button', {className: 'btn card-action btn-outline !text-red-600 !border-red-200 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
              attrs: {type: 'button'}, dataset: {offerDecision: 'reject', orderId: order.id, offerId: offer.id},
              text: t('رفض العرض')})
          ]) : null
        ]);
      })));
    }
    return el('section', {className: 'mt-8 rounded-2xl border border-blue-200 bg-blue-50/60 p-5 sm:p-6'}, children);
  }
  function orderNotFound(container, technicianView) {
    clearOrderMobileBar();
    window.Dom.clear(container);
    container.removeAttribute('aria-busy');
    container.appendChild(el('div', {
      className: 'card state-box order-not-found',
      attrs: {role: 'alert'},
      dataset: {orderNotFound: ''}
    }, [
      el('span', {className: 'icon-box mx-auto'}, [icon('ri-file-search-line', 'text-slate-400')]),
      el('h2', {className: 'font-bold text-slate-900 text-xl mt-4', text: t('الطلب غير موجود أو تم إلغاؤه')}),
      el('p', {className: 'muted mt-2 max-w-xl mx-auto',
        text: t('ربما كان رقم الطلب غير صحيح، أو أُلغي الطلب، أو لم يعد متاحًا من حسابك الحالي. ارجع إلى قائمة الطلبات واختر طلبًا موجودًا.')}),
      el('div', {className: 'flex flex-wrap justify-center gap-2 mt-6'}, [
        el('a', {className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
          attrs: {href: technicianView ? 'nearby-orders.html' : 'client-orders.html'},
          text: t(technicianView ? 'العودة إلى طلبات الفني' : 'العودة إلى طلباتي')})
      ])
    ]));
  }
  function renderOrderDetail(container, technicianView) {
    var id = query('id') || query('orderId');
    clearOrderMobileBar();
    if (!id) {
      orderNotFound(container, technicianView);
      return;
    }
    function load() {
      window.Dom.loading(container, 2);
      window.Api.get('/service-requests/' + encodeURIComponent(id)).then(function (order) {
        window.Dom.clear(container);
        container.removeAttribute('aria-busy');
        if (!order || (typeof order === 'object' && !Object.keys(order).length)) {
          orderNotFound(container, technicianView);
          return;
        }
        renderOrder(order);
      }).catch(function (error) {
        if (error && (error.status === 404 || error.status === 403)) {
          orderNotFound(container, technicianView);
          return;
        }
        window.Dom.error(container, error && error.message, load,
          [{href: technicianView ? 'nearby-orders.html' : 'client-orders.html',
            label: technicianView ? 'طلبات الفني' : 'طلباتي'}]);
      });
    }
    function renderOrder(order) {
      var total = pick(order, ['total', 'price', 'amount']);
      var seeDetails = canSeeCustomerDetails(order, technicianView);
      var earningsAmount = technicianView && order.requestType === 'public' &&
        order.myOffer && order.myOffer.status === 'pending' ? order.myOffer.price : total;
      var showEarnings = technicianView && Number(earningsAmount) > 0 &&
        ['pending', 'new', 'accepted', 'on_the_way', 'completed'].indexOf(String(order.status || '').toLowerCase()) !== -1 &&
        !(order.requestType === 'public' && String(order.status || '').toLowerCase() === 'pending' &&
          !(order.myOffer && order.myOffer.status === 'pending'));
      container.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
        el('div', {className: 'flex flex-wrap items-start justify-between gap-6'}, [
          el('div', {}, [
            el('span', {className: 'hint', text: t('رقم الطلب') + ' #' + (order.id || id)}),
            el('h2', {className: 'font-bold text-2xl text-slate-900 mt-2', text: order.service || order.title || ''}),
            order.desc ? el('p', {className: 'muted mt-2', text: order.desc}) : null
          ]),
          order.status ? window.UI.statusBadge(order.status, order.statusAr) : null
        ]),
        el('div', {dataset: {detailAvailability: ''}}),
        el('div', {className: 'mt-6'}, [detailRows([
          ['نوع الطلب', t(order.requestType === 'direct' ? 'طلب مباشر لفني محدد' : 'طلب عام لأقرب الفنيين')],
          ['وقت إنشاء الطلب', order.createdAt ? formatDateTime({createdAt: order.createdAt}) : ''],
          ['التصنيف', order.category ? t(order.category) : ''],
          ['العميل', order.customer || order.customerName],
          ['تقييم العميل', order.customerRating || order.rating],
          ['الفني', order.technician || order.technicianName],
          [technicianView && !seeDetails ? 'المنطقة العامة' : 'منطقة الخدمة',
            technicianView && !seeDetails ? generalAreaLabel(order) : (locationLabel(order) || generalAreaLabel(order))],
          ['العنوان التفصيلي', technicianView ? '' : pick(order, ['address', 'detailedAddress'])],
          ['المسافة التقديرية', hasValue(order.distance) ? order.distance + ' ' + t('كم') : ''],
          ['الموعد', formatDateTime(order)],
          ['السعر التقديري', hasValue(order.minPrice) && hasValue(order.maxPrice) && order.minPrice !== order.maxPrice
            ? window.UI.money(order.minPrice) + ' – ' + window.UI.money(order.maxPrice) : ''],
          ['الإجمالي', technicianView ? '' : moneyIfPresent(total)],
          ['طريقة الدفع', order.paymentMethod ? canonicalLabel(order.paymentMethod) : ''],
          ['حالة الدفع', order.paymentStatus ? canonicalLabel(order.paymentStatus === 'pending' ? 'pending_payment' : order.paymentStatus) : ''],
          ['ملاحظات العميل', order.preferredTimeNote],
          ['صورة العطل', order.photoName],
          ['تقرير التنفيذ', order.executionReport]
        ])]),
        customerContactSection(order, technicianView),
        showEarnings ? earningsBox(earningsAmount) : null,
        order.photoThumb && /^data:image\//.test(order.photoThumb)
          ? el('a', {className: 'block mt-6 w-full max-w-sm', attrs: {href: order.photoThumb, target: '_blank', rel: 'noopener', 'aria-label': t('تكبير صورة العطل')}},
              [el('img', {className: 'w-full aspect-[4/3] object-cover rounded-2xl border border-slate-200', attrs: {src: order.photoThumb, alt: t('معاينة صورة العطل')}})])
          : null,
        Array.isArray(order.rescheduleHistory) && order.rescheduleHistory.length
          ? el('section', {className: 'mt-6'}, [
              el('h3', {className: 'font-bold text-slate-900 mb-4', text: t('سجل إعادة جدولة الموعد')}),
              el('div', {className: 'space-y-3'}, order.rescheduleHistory.map(function (item) {
                return el('p', {className: 'bg-slate-50 rounded-2xl p-4 muted', text: item.oldDate + ' ' + item.oldTime + ' ← ' +
                  item.newDate + ' ' + item.newTime + ' · ' + t({pending: 'قيد الانتظار', approved: 'تمت الموافقة', rejected: 'مرفوض', cancelled: 'ملغي'}[item.status] || item.status) +
                  (item.reason ? ' · ' + item.reason : '')});
              }))
            ]) : null,
        offersSection(order, technicianView),
        reschedulePanel(order),
        orderActions(order, technicianView)
      ]));
      if (technicianView) {
        var mobileBar = orderMobileBar(order);
        if (mobileBar) container.appendChild(mobileBar);
      }
    }
    load();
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
            technician.avatarThumb || technician.avatarUrl
              ? el('img', {className: 'w-20 h-20 aspect-square rounded-full object-cover border border-slate-200 shrink-0', attrs: {src: technician.avatarThumb || technician.avatarUrl, alt: technician.name || t('الصورة الشخصية')}})
              : el('div', {className: 'w-20 h-20 aspect-square rounded-full bg-brand-50 grid place-items-center shrink-0'}, [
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
            ['سعر الخدمة يبدأ من', moneyIfPresent(price)]
          ])]),
          el('div', {className: 'flex flex-wrap gap-2 mt-6'}, [
            linkButton('booking.html?technicianId=' + encodeURIComponent(technician.id || id) + '&category=' + encodeURIComponent(technician.specialization || ''), 'احجز معه', true),
            linkButton('chat.html?technicianId=' + encodeURIComponent(technician.id || id), 'مراسلة', false)
          ])
        ]));
        if (technician.skills || (Array.isArray(technician.serviceAreaIds) && technician.serviceAreaIds.length)) {
          container.appendChild(el('section', {className: 'card p-5 sm:p-6 mt-6'}, [
            el('h3', {className: 'font-bold text-lg text-slate-900', text: t('المهارات ومناطق العمل')}),
            technician.skills ? el('p', {className: 'muted mt-3', text: technician.skills}) : null,
            Array.isArray(technician.serviceAreaIds) && technician.serviceAreaIds.length
              ? el('div', {className: 'flex flex-wrap gap-2 mt-4'}, technician.serviceAreaIds.map(function (areaId) {
                  return el('span', {className: 'badge', text: window.Locations.nameFor(areaId)});
                })) : null,
            el('div', {className: 'mt-5'}, [detailRows([
              ['نطاق العمل (كم)', technician.radiusKm],
              ['سعر الخدمة الأساسي (ج.م)', moneyIfPresent(pick(technician, ['basePrice', 'price', 'visitPrice']))]
            ])])
          ]));
        }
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
            ['العنوان التفصيلي', visibleDetailedAddress(order)],
            ['طريقة الدفع', (invoice.paymentMethod || order.paymentMethod) ? canonicalLabel(invoice.paymentMethod || order.paymentMethod) : ''],
            ['حالة الدفع', (invoice.paymentStatus || order.paymentStatus) ? canonicalLabel((invoice.paymentStatus || order.paymentStatus) === 'pending' ? 'pending_payment' : (invoice.paymentStatus || order.paymentStatus)) : ''],
            ['تكلفة الخدمة', moneyIfPresent(pick(invoice, ['servicePrice', 'serviceCost']))],
            ['قطع غيار / مصاريف إضافية', moneyIfPresent(invoice.extraCost)],
            ['المبلغ الإجمالي', moneyIfPresent(pick(invoice, ['total', 'amount']))]
          ])])
        ]));
        var isTechnician = window.Auth && window.Auth.role() === 'technician';
        setFormEnabled('invoice-form', !isTechnician && order.status === 'completed' && !order.confirmed);
        var invoiceButton = document.querySelector('#invoice-form [type="submit"]');
        if (invoiceButton && isTechnician) invoiceButton.textContent = t('الفاتورة للعرض فقط');
        else if (invoiceButton && order.confirmed) invoiceButton.textContent = t('تم تأكيد إتمام الطلب');
        if (isTechnician) {
          document.querySelectorAll('[data-query-link="payment.html"]').forEach(function (link) {
            link.href = 'technician-earnings.html';
            link.textContent = t('الأرباح');
          });
          document.querySelectorAll('[data-query-link="support.html"]').forEach(function (link) {
            link.href = 'contact.html';
            link.textContent = t('طلب مساعدة');
          });
        }
      }, [{href: window.Auth && window.Auth.role() === 'technician' ? 'nearby-orders.html' : 'client-orders.html', label: window.Auth && window.Auth.role() === 'technician' ? 'طلبات الفني' : 'طلباتي'}]);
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
            ['حالة الدفع', order.paymentStatus ? canonicalLabel(order.paymentStatus === 'pending' ? 'pending_payment' : order.paymentStatus) : ''],
            ['المبلغ الإجمالي', moneyIfPresent(pick(order, ['total', 'amount']))]
          ])]),
          !hasValue(pick(order, ['total', 'amount']))
            ? el('p', {className: 'muted mt-4', text: t('يظهر المبلغ النهائي لطلبك قبل تأكيد الدفع.')}) : null,
          ['accepted', 'on_the_way', 'completed'].indexOf(order.status) === -1
            ? el('div', {className: 'mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4'}, [
                el('b', {className: 'text-amber-900', text: t(order.requestType === 'public' ? 'اقبل عرض فني أولًا' : 'بانتظار قبول الفني')}),
                el('p', {className: 'muted mt-1', text: t(order.requestType === 'public'
                  ? 'سيثبت السعر النهائي عند قبول عرض، وبعدها تستطيع الدفع دون فروق مفاجئة.'
                  : 'سيتاح الدفع بعد قبول الفني للطلب المباشر وثبات تفاصيله.')}),
                el('a', {className: 'btn btn-primary mt-4', attrs: {href: 'client-order-details.html?id=' + encodeURIComponent(id)},
                  text: t(order.requestType === 'public' ? 'مراجعة العروض' : 'عرض تفاصيل الطلب')})
              ]) : null,
          order.paymentStatus === 'paid'
            ? el('p', {className: 'mt-4 font-bold text-emerald-700', text: t('تم دفع هذا الطلب بالفعل.')}) : null
        ]));
        setFormEnabled('payment-form', ['accepted', 'on_the_way', 'completed'].indexOf(order.status) !== -1 && order.paymentStatus !== 'paid');
      }, [{href: window.Auth && window.Auth.role() === 'technician' ? 'nearby-orders.html' : 'client-orders.html', label: window.Auth && window.Auth.role() === 'technician' ? 'طلبات الفني' : 'طلباتي'}]);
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
          accepted: 'accepted', on_the_way: 'on_the_way', on_the_way: 'on_the_way',
          completed: 'completed', rejected: 'rejected', cancelled: 'cancelled', canceled: 'cancelled'
        };
        var status = statusMap[rawStatus] || 'pending';
        var steps = [
          ['pending', 'تم إرسال الطلب', 'ri-send-plane-line', order.createdAt],
          ['accepted', 'تم قبول الطلب', 'ri-checkbox-circle-line', order.acceptedAt],
          ['on_the_way', 'الفني في الطريق', 'ri-route-line', order.onTheWayAt],
          ['completed', 'اكتملت الصيانة', 'ri-check-double-line', order.completedAt]
        ];
        var terminal = status === 'rejected' || status === 'cancelled';
        var lastStage = terminal ? (order.cancelledFromStatus || tracking.cancelledFromStatus ||
          (order.completedAt ? 'completed' : order.onTheWayAt ? 'on_the_way' : order.acceptedAt ? 'accepted' : 'pending')) : status;
        var currentIndex = steps.findIndex(function (step) { return step[0] === lastStage; });
        if (currentIndex < 0 && !terminal) currentIndex = 0;
        var timeline = el('ol', {className: 'order-timeline', attrs: {'aria-label': t('مراحل حالة الطلب')}},
          steps.map(function (step, index) {
            var state = index < currentIndex ? 'is-done' : (index === currentIndex ? (terminal ? 'is-muted' : 'is-current') : 'is-upcoming');
            return el('li', {className: 'order-timeline__step ' + state,
              attrs: {'aria-current': index === currentIndex ? 'step' : null}}, [
              el('span', {className: 'order-timeline__marker'}, [icon(index < currentIndex || status === 'completed' ? 'ri-check-line' : step[2], 'text-current')]),
              el('span', {className: 'order-timeline__label', text: t(step[1])}),
              step[3] && index <= currentIndex ? el('span', {className: 'order-timeline__time', text: formatDateTime({createdAt: step[3]})}) : null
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
          var terminalText = t(status === 'rejected' ? 'تم رفض الطلب' : 'الطلب ملغي');
          if (status === 'cancelled' && (order.cancelledAt || tracking.cancelledAt)) {
            terminalText += ' · ' + formatDateTime({createdAt: order.cancelledAt || tracking.cancelledAt});
          }
          if (status === 'cancelled' && (order.cancellationReason || tracking.cancellationReason)) {
            terminalText += ' · ' + t('سبب الإلغاء') + ': ' + (order.cancellationReason || tracking.cancellationReason);
          }
          children.push(el('div', {className: 'mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800 font-bold',
            text: terminalText}));
        }
        var offerPanel = offersSection(order, false);
        if (offerPanel) children.push(offerPanel);
        var pendingPanel = reschedulePanel(order);
        if (pendingPanel) children.push(pendingPanel);
        children.push(el('div', {className: 'mt-6'}, [detailRows([
          ['الفني', tracking.technicianName || order.technician || order.technicianName],
          ['منطقة الخدمة', locationLabel(order)],
          ['العنوان التفصيلي', visibleDetailedAddress(order)],
          ['الموعد', formatDateTime(order)],
          ['آخر تحديث', tracking.updatedAt ? formatDateTime({createdAt: tracking.updatedAt}) : '']
        ])]));
        var trackingActions = [];
        if (['accepted', 'on_the_way', 'completed'].indexOf(status) !== -1) trackingActions.push(linkButton('chat.html?id=' + encodeURIComponent(id), 'دردشة', true));
        if (!terminal && (order.technicianPhone || tracking.technicianPhone)) {
          trackingActions.push(el('a', {className: 'btn btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
            attrs: {href: 'tel:' + (order.technicianPhone || tracking.technicianPhone)}, text: t('اتصال بالفني')}));
        }
        trackingActions.push(linkButton('client-order-details.html?id=' + encodeURIComponent(id),
          status === 'pending' && order.requestType === 'public' ? 'مراجعة العروض' : 'تفاصيل الطلب', false));
        if (status === 'rejected' && order.requestType === 'direct') {
          trackingActions.push(el('button', {className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
            attrs: {type: 'button'}, dataset: {republishPublic: String(order.id)},
            text: t('إعادة نشر الطلب عامًا لأقرب الفنيين')}));
        }
        if (status === 'completed' && !order.reviewed) {
          trackingActions.push(linkButton('rating.html?id=' + encodeURIComponent(id), 'تقييم الفني', true));
        }
        var reschedule = rescheduleButton(order);
        if (reschedule) trackingActions.push(reschedule);
        trackingActions.push(linkButton('support.html?id=' + encodeURIComponent(id), 'طلب مساعدة', false));
        children.push(el('div', {className: 'flex flex-wrap gap-2 mt-6'}, trackingActions));
        container.appendChild(el('article', {className: 'card p-5 sm:p-6'}, children));
      }, [{href: window.Auth && window.Auth.role() === 'technician' ? 'nearby-orders.html' : 'client-orders.html', label: window.Auth && window.Auth.role() === 'technician' ? 'طلبات الفني' : 'طلباتي'}]);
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
          el('p', {className: 'muted mt-1', text: [order.service || '', t('رقم الطلب') + ' #' + (order.id || id)].filter(Boolean).join(' · ')}),
          order.status !== 'completed'
            ? el('p', {className: 'hint mt-3', text: t('يمكن تقييم الفني بعد اكتمال الطلب.')})
            : (order.reviewed ? el('p', {className: 'hint mt-3', text: t('لقد قيّمت هذا الطلب، ويمكنك تحديث تقييمك.')}) : null)
        ]));
        var ratingForm = document.getElementById('rating-form');
        if (order.review) {
          if (ratingForm) {
            ratingForm.dataset.endpoint = '/reviews/' + order.review.id;
            ratingForm.dataset.method = 'PATCH';
            ratingForm.dataset.success = 'تم تحديث تقييمك';
            var ratingInput = ratingForm.elements.rating;
            if (ratingInput) ratingInput.value = order.review.rating;
            ['qualityRating', 'punctualityRating', 'cleanlinessRating', 'valueRating'].forEach(function (key) {
              if (ratingForm.elements[key] && order.review[key]) ratingForm.elements[key].value = order.review[key];
            });
            if (ratingForm.elements.comment) ratingForm.elements.comment.value = order.review.comment || '';
            ratingForm.querySelectorAll('[data-stars] .star-btn').forEach(function (btn) {
              var active = Number(btn.dataset.value) <= Number(order.review.rating);
              btn.classList.toggle('active', active);
              btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            var submitBtn = ratingForm.querySelector('[type="submit"]');
            if (submitBtn) submitBtn.textContent = t('تحديث التقييم');
          }
        }
        setFormEnabled('rating-form', order.status === 'completed');
      }, [{href: window.Auth && window.Auth.role() === 'technician' ? 'nearby-orders.html' : 'client-orders.html', label: window.Auth && window.Auth.role() === 'technician' ? 'طلبات الفني' : 'طلباتي'}]);
    });

    document.querySelectorAll('[data-detail="task"]').forEach(function (container) {
      var id = query('id') || query('orderId');
      setFormEnabled('task-form', false);
      if (!id) {
        missingId(container, 'اختر طلبًا من الطلبات القريبة أو جدول المواعيد لتنفيذ المهمة.',
          [{href: 'nearby-orders.html', label: 'طلبات الفني', primary: true}]);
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
            ['العنوان التفصيلي', visibleDetailedAddress(order)],
            ['الموعد', formatDateTime(order)]
          ])]),
          customerContactSection(order, true),
          el('div', {className: 'flex flex-wrap gap-2 mt-6'}, [
            order.status === 'accepted' ? el('button', {
              className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
              attrs: {type: 'button'},
              dataset: {action: 'order-status', id: order.id || id, status: 'on_the_way', statusAr: 'الفني في الطريق'},
              text: t('أنا في الطريق')
            }) : null,
            linkButton('chat.html?id=' + encodeURIComponent(id), 'دردشة مع العميل', false),
            linkButton('contact.html', 'طلب دعم', false)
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
        setFormEnabled('task-form', order.status === 'on_the_way' || order.status === 'completed');
      }, [{href: 'nearby-orders.html', label: 'طلبات الفني'}]);
    });

    document.querySelectorAll('[data-detail="chat"]').forEach(function (container) {
      var orderId = query('id') || query('orderId');
      var technicianId = query('technicianId');
      setFormEnabled('chat-form', false);
      function renderMessages(result, contextOrderId, contextTechnicianId) {
        var messages = normalizeList(result);
        var form = document.getElementById('chat-form');
        if (form) {
          form.dataset.orderId = contextOrderId || '';
          form.dataset.technicianId = contextTechnicianId || '';
        }
        var box = el('div', {className: 'space-y-3', attrs: {id: 'chat-messages', 'aria-live': 'polite'}});
        if (contextOrderId) {
          box.appendChild(el('p', {className: 'hint text-center pb-2', text: t('محادثة مرتبطة بالطلب') + ' #' + contextOrderId}));
        }
        if (!messages.length) {
          box.appendChild(el('p', {className: 'muted text-center py-8', text: t('لا توجد رسائل بعد. اكتب أول رسالة بالأسفل.')}));
        }
        messages.forEach(function (message) {
          var mine = message.mine === true || message.fromCurrentUser === true;
          box.appendChild(el('div', {
            className: 'chat-bubble ' + (mine ? 'chat-me' : 'chat-other'),
            dataset: {messageId: message.id || ''},
            text: message.body || message.text || ''
          }));
        });
        container.appendChild(box);
        box.scrollTop = box.scrollHeight;
        setFormEnabled('chat-form', true);
      }
      function loadMessages(contextOrderId, contextTechnicianId) {
        var endpoint = endpointWithParams('/messages', {orderId: contextOrderId, technicianId: contextTechnicianId});
        loadDetail(container, endpoint, function (result) {
          renderMessages(result, contextOrderId, contextTechnicianId);
        }, [{href: window.Auth && window.Auth.role() === 'technician' ? 'nearby-orders.html' : 'client-orders.html', label: window.Auth && window.Auth.role() === 'technician' ? 'طلبات الفني' : 'طلباتي'}]);
      }
      if (orderId || technicianId) {
        loadMessages(orderId, technicianId);
        return;
      }
      window.Dom.loading(container, 2);
      window.Api.get('/service-requests').then(function (result) {
        var orders = normalizeList(result).filter(function (order) {
          return ['accepted', 'on_the_way', 'completed'].indexOf(String(order.status || '').toLowerCase()) !== -1 && order.technicianId;
        });
        window.Dom.clear(container);
        container.removeAttribute('aria-busy');
        if (!orders.length) {
          missingId(container, 'اختر طلبًا من طلباتك لفتح المحادثة.',
            [{href: window.Auth && window.Auth.role() === 'technician' ? 'nearby-orders.html' : 'client-orders.html',
              label: window.Auth && window.Auth.role() === 'technician' ? 'طلبات الفني' : 'طلباتي', primary: true}]);
          return;
        }
        loadMessages(orders[0].id, '');
      }).catch(function (error) {
        window.Dom.error(container, error.message, function () { renderDynamic(); });
      });
    });
  }

  function renderSummary(container, endpoint, build, actions) {
    loadDetail(container, endpoint, function (result) {
      var node = build(result || {});
      if (node) container.appendChild(node);
      else window.Dom.empty(container, 'لا توجد بيانات لعرضها.', actions);
    }, actions);
  }

  function withdrawalStatusLabel(status) {
    return t({pending: 'قيد المراجعة', approved: 'تمت الموافقة', transferred: 'تم التحويل',
      completed: 'تم التحويل', rejected: 'مرفوض', cancelled: 'ملغي'}[status] || status || '');
  }
  function payoutSummaryText(method, details) {
    details = details || {};
    if (['vodafone_cash','orange_cash','etisalat_cash','we_pay'].indexOf(method) !== -1) return details.walletPhone || '';
    if (method === 'instapay') return details.instapayAccount || '';
    if (method === 'bank_transfer') return [details.bankName, details.bankAccount].filter(Boolean).join(' · ');
    return details.account || '';
  }
  function field(label, input) {
    return el('div', {}, [el('label', {className: 'label', text: t(label), attrs: {for: input.id}}), input]);
  }
  function textInput(id, name, placeholder, attrs) {
    return el('input', {className: 'input', attrs: Object.assign({
      id: id, name: name, type: 'text', placeholder: t(placeholder), 'aria-label': t(placeholder)
    }, attrs || {})});
  }
  function renderWithdrawalCenters() {
    document.querySelectorAll('[data-withdrawal-center]').forEach(function (container) {
      var suffix = container.getAttribute('data-withdrawal-center') || 'main';
      var showPayoutSettings = container.hasAttribute('data-payout-settings');
      window.Dom.loading(container, 3);
      Promise.all([
        window.Api.get('/technicians/me'),
        window.Api.get('/withdrawals').catch(function () { return []; })
      ]).then(function (results) {
        var tech = results[0] || {};
        var withdrawals = normalizeList(results[1]);
        var stats = tech.stats || {};
        var available = pick(tech, ['availableBalance']) !== '' ? tech.availableBalance : stats.availableBalance;
        var pending = pick(tech, ['pendingWithdrawal']) !== '' ? tech.pendingWithdrawal : stats.pendingWithdrawal;
        var withdrawn = pick(tech, ['totalWithdrawn']) !== '' ? tech.totalWithdrawn : stats.totalWithdrawn;
        var payout = tech.payoutMethods || {};
        var masked = tech.payoutMethodsMasked || {};
        window.Dom.clear(container);
        container.removeAttribute('aria-busy');
        container.appendChild(profileMetricCards([
          ['الرصيد المتاح للسحب', moneyIfPresent(available), 'ri-wallet-3-line'],
          ['المبلغ قيد المراجعة', moneyIfPresent(pending), 'ri-time-line'],
          ['إجمالي المسحوب', moneyIfPresent(withdrawn), 'ri-bank-card-line']
        ]));

        var form = el('form', {className: 'card p-5 sm:p-6', attrs: {id: 'withdrawal-form-' + suffix}});
        var amount = textInput('withdrawal-amount-' + suffix, 'amount', 'أدخل مبلغ السحب',
          {type: 'number', min: '0.01', step: '0.01', required: '', inputmode: 'decimal'});
        var method = el('select', {className: 'input', attrs: {
          id: 'withdrawal-method-' + suffix, name: 'method', required: '', 'aria-label': t('وسيلة السحب')
        }}, [
          el('option', {text: t('اختر...'), attrs: {value: ''}}),
          el('option', {text: t('فودافون كاش'), attrs: {value: 'vodafone_cash'}}),
          el('option', {text: t('أورانج كاش'), attrs: {value: 'orange_cash'}}),
          el('option', {text: t('اتصالات كاش'), attrs: {value: 'etisalat_cash'}}),
          el('option', {text: t('وي باي'), attrs: {value: 'we_pay'}}),
          el('option', {text: t('إنستا باي'), attrs: {value: 'instapay'}}),
          el('option', {text: t('تحويل بنكي'), attrs: {value: 'bank_transfer'}})
        ]);
        var wallet = textInput('withdrawal-wallet-' + suffix, 'walletPhone',
          'أدخل رقم المحفظة الإلكترونية', {type: 'tel', inputmode: 'tel', autocomplete: 'tel'});
        var walletLabel = null;
        var instapay = textInput('withdrawal-instapay-' + suffix, 'instapayAccount',
          'أدخل رقم الهاتف أو عنوان إنستا باي', {autocomplete: 'off'});
        instapay.value = payout.instapay || '';
        var bankName = textInput('withdrawal-bank-name-' + suffix, 'bankName', 'أدخل اسم البنك');
        bankName.value = payout.bankName || '';
        var bankAccount = textInput('withdrawal-bank-account-' + suffix, 'bankAccount',
          'أدخل رقم الحساب أو IBAN', {autocomplete: 'off', dir: 'ltr'});
        bankAccount.value = payout.bankAccount || '';
        var holder = textInput('withdrawal-holder-' + suffix, 'accountHolderName',
          'أدخل اسم صاحب الحساب', {required: '', autocomplete: 'name'});
        holder.value = payout.accountHolderName || tech.name || tech.fullName || '';
        var note = textInput('withdrawal-note-' + suffix, 'note', 'ملاحظة اختيارية عن طلب السحب');
        var groups = {
          wallet: el('div', {}, [field('رقم المحفظة الإلكترونية', wallet)]),
          instapay: el('div', {}, [field('رقم الهاتف أو عنوان إنستا باي', instapay)]),
          bank_transfer: el('div', {className: 'grid md:grid-cols-2 gap-6'}, [
            field('اسم البنك', bankName), field('رقم الحساب أو IBAN', bankAccount)
          ])
        };
        walletLabel = groups.wallet.querySelector('label');
        Object.keys(groups).forEach(function (key) { groups[key].classList.add('hidden'); });
        var submit = el('button', {className: 'btn btn-primary w-full transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
          text: t('تقديم طلب السحب'), attrs: {type: 'submit'}});
        form.appendChild(el('h3', {className: 'font-bold text-lg text-slate-900 inline-flex items-center gap-2'}, [
          icon('ri-wallet-3-line', 'text-brand-600'), document.createTextNode(t('طلب سحب الأرباح'))
        ]));
        form.appendChild(el('p', {className: 'muted mt-2', text: t('اختر وسيلة الاستلام وأدخل بياناتها، وسيُحجز المبلغ من رصيدك المتاح حتى مراجعة الطلب.')}));
        form.appendChild(el('div', {className: 'grid md:grid-cols-2 gap-6 mt-6'}, [
          field('المبلغ (ج.م)', amount), field('وسيلة السحب', method)
        ]));
        Object.keys(groups).forEach(function (key) {
          groups[key].classList.add('mt-6'); form.appendChild(groups[key]);
        });
        form.appendChild(el('div', {className: 'grid md:grid-cols-2 gap-6 mt-6'}, [
          field('اسم صاحب الحساب', holder), field('ملاحظة (اختياري)', note)
        ]));
        form.appendChild(el('div', {className: 'mt-6'}, [submit]));
        method.addEventListener('change', function () {
          var walletFields = {vodafone_cash: 'vodafoneCash', orange_cash: 'orangeCash',
            etisalat_cash: 'etisalatCash', we_pay: 'wePay'};
          var isWallet = Boolean(walletFields[method.value]);
          Object.keys(groups).forEach(function (key) {
            groups[key].classList.toggle('hidden', key !== (isWallet ? 'wallet' : method.value));
          });
          if (isWallet) {
            walletLabel.textContent = t('رقم محفظة') + ' ' + canonicalLabel(method.value);
            wallet.placeholder = t('أدخل رقم محفظة') + ' ' + canonicalLabel(method.value);
            wallet.setAttribute('aria-label', wallet.placeholder);
            wallet.value = payout[walletFields[method.value]] || '';
          }
          wallet.required = isWallet;
          instapay.required = method.value === 'instapay';
          bankName.required = method.value === 'bank_transfer';
          bankAccount.required = method.value === 'bank_transfer';
        });
        form.addEventListener('submit', function (event) {
          event.preventDefault();
          var value = Number(amount.value);
          if (!value || value <= 0) { window.UI.toast(t('أدخل مبلغ سحب صحيحًا أكبر من صفر.'), 'error'); return; }
          if (hasValue(available) && value > Number(available)) {
            window.UI.toast(t('مبلغ السحب أكبر من الرصيد المتاح للسحب.'), 'error'); return;
          }
          var details = {};
          if (['vodafone_cash','orange_cash','etisalat_cash','we_pay'].indexOf(method.value) !== -1) details.walletPhone = wallet.value.trim();
          if (method.value === 'instapay') details.instapayAccount = instapay.value.trim();
          if (method.value === 'bank_transfer') {
            details.bankName = bankName.value.trim(); details.bankAccount = bankAccount.value.trim();
          }
          submit.disabled = true;
          window.Api.post('/withdrawals', {
            amount: value, method: method.value, payoutDetails: details,
            accountHolderName: holder.value.trim(), note: note.value.trim()
          }).then(function (result) {
            window.UI.toast(t(result.message || 'تم إرسال طلب سحب الأرباح وهو قيد المراجعة'));
            renderDynamic();
          }).catch(function (error) {
            submit.disabled = false;
            window.UI.toast(t(error.message || 'تعذر إرسال طلب السحب.'), 'error');
          });
        });

        var history = el('section', {className: 'card p-5 sm:p-6'}, [
          el('h3', {className: 'font-bold text-lg text-slate-900 inline-flex items-center gap-2'}, [
            icon('ri-file-list-3-line', 'text-brand-600'), document.createTextNode(t('طلبات السحب'))
          ])
        ]);
        if (!withdrawals.length) {
          history.appendChild(el('p', {className: 'muted mt-4', text: t('لا توجد طلبات سحب بعد.')}));
        } else {
          var list = el('div', {className: 'space-y-4 mt-6'});
          withdrawals.slice(0, 6).forEach(function (item) {
            var summary = payoutSummaryText(item.method, item.payoutDetailsMasked);
            list.appendChild(el('article', {className: 'bg-slate-50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4'}, [
              el('div', {className: 'min-w-0'}, [
                el('b', {className: 'text-slate-900', text: t('طلب سحب') + ' #' + item.id + ' · ' + window.UI.money(item.amount)}),
                el('p', {className: 'hint mt-1 break-words', text: [canonicalLabel(item.method), summary,
                  formatDateTime(item)].filter(Boolean).join(' · ')})
              ]),
              el('div', {className: 'flex flex-wrap items-center gap-2'}, [
                el('span', {className: 'badge ' + (item.status === 'transferred' || item.status === 'completed' ? 'badge-green' :
                  item.status === 'cancelled' || item.status === 'rejected' ? 'badge-gray' : 'badge-orange'),
                  text: withdrawalStatusLabel(item.status)}),
                item.status === 'pending'
                  ? el('button', {className: 'btn btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
                      text: t('إلغاء طلب السحب'), attrs: {type: 'button'},
                      dataset: {withdrawalCancel: String(item.id)}}) : null
              ])
            ]));
          });
          history.appendChild(list);
        }
        container.appendChild(el('div', {className: 'grid lg:grid-cols-2 gap-6 mt-6'}, [form, history]));

        if (showPayoutSettings) {
          var payoutForm = el('form', {className: 'card p-5 sm:p-6 mt-6', attrs: {id: 'payout-methods-form'}});
          var pVodafone = textInput('payout-vodafone', 'vodafoneCash', 'أدخل رقم محفظة فودافون كاش', {type: 'tel', inputmode: 'tel'});
          pVodafone.value = payout.vodafoneCash || '';
          var pOrange = textInput('payout-orange', 'orangeCash', 'أدخل رقم محفظة أورانج كاش', {type: 'tel', inputmode: 'tel'});
          pOrange.value = payout.orangeCash || '';
          var pEtisalat = textInput('payout-etisalat', 'etisalatCash', 'أدخل رقم محفظة اتصالات كاش', {type: 'tel', inputmode: 'tel'});
          pEtisalat.value = payout.etisalatCash || '';
          var pWePay = textInput('payout-wepay', 'wePay', 'أدخل رقم محفظة وي باي', {type: 'tel', inputmode: 'tel'});
          pWePay.value = payout.wePay || '';
          var pInstapay = textInput('payout-instapay', 'instapay', 'أدخل رقم الهاتف أو عنوان إنستا باي');
          pInstapay.value = payout.instapay || '';
          var pBankName = textInput('payout-bank-name', 'bankName', 'أدخل اسم البنك');
          pBankName.value = payout.bankName || '';
          var pBankAccount = textInput('payout-bank-account', 'bankAccount', 'أدخل رقم الحساب أو IBAN', {dir: 'ltr'});
          pBankAccount.value = payout.bankAccount || '';
          var pHolder = textInput('payout-holder', 'accountHolderName', 'أدخل اسم صاحب الحساب');
          pHolder.value = payout.accountHolderName || '';
          var payoutSubmit = el('button', {className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
            text: t('حفظ وسائل الاستلام'), attrs: {type: 'submit'}});
          payoutForm.appendChild(el('h3', {className: 'font-bold text-lg text-slate-900 inline-flex items-center gap-2'}, [
            icon('ri-bank-card-line', 'text-brand-600'), document.createTextNode(t('وسائل استلام الأرباح المفضلة'))
          ]));
          payoutForm.appendChild(el('p', {className: 'muted mt-2', text: t('تُستخدم لتعبئة طلب السحب تلقائيًا، ولا تظهر في ملفك العام.')}));
          if (masked.vodafoneCash || masked.orangeCash || masked.etisalatCash || masked.wePay || masked.instapay || masked.bankAccount) {
            payoutForm.appendChild(el('p', {className: 'hint mt-3', text: [
              masked.vodafoneCash ? t('فودافون كاش') + ': ' + masked.vodafoneCash : '',
              masked.orangeCash ? t('أورانج كاش') + ': ' + masked.orangeCash : '',
              masked.etisalatCash ? t('اتصالات كاش') + ': ' + masked.etisalatCash : '',
              masked.wePay ? t('وي باي') + ': ' + masked.wePay : '',
              masked.instapay ? t('إنستا باي') + ': ' + masked.instapay : '',
              masked.bankAccount ? t('تحويل بنكي') + ': ' + masked.bankAccount : ''
            ].filter(Boolean).join(' · ')}));
          }
          payoutForm.appendChild(el('div', {className: 'grid md:grid-cols-2 gap-6 mt-6'}, [
            field('رقم محفظة فودافون كاش', pVodafone),
            field('رقم محفظة أورانج كاش', pOrange),
            field('رقم محفظة اتصالات كاش', pEtisalat),
            field('رقم محفظة وي باي', pWePay),
            field('رقم الهاتف أو عنوان إنستا باي', pInstapay),
            field('اسم البنك', pBankName),
            field('رقم الحساب أو IBAN', pBankAccount),
            field('اسم صاحب الحساب', pHolder)
          ]));
          payoutForm.appendChild(el('div', {className: 'mt-6'}, [payoutSubmit]));
          payoutForm.addEventListener('submit', function (event) {
            event.preventDefault();
            payoutSubmit.disabled = true;
            window.Api.patch('/technicians/me', {payoutMethods: {
              vodafoneCash: pVodafone.value.trim(), orangeCash: pOrange.value.trim(), etisalatCash: pEtisalat.value.trim(), wePay: pWePay.value.trim(), instapay: pInstapay.value.trim(),
              bankName: pBankName.value.trim(), bankAccount: pBankAccount.value.trim(),
              accountHolderName: pHolder.value.trim()
            }}).then(function () {
              window.UI.toast(t('تم حفظ وسائل استلام الأرباح'));
              renderDynamic();
            }).catch(function (error) {
              payoutSubmit.disabled = false;
              window.UI.toast(t(error.message || 'تعذر حفظ وسائل الاستلام.'), 'error');
            });
          });
          container.appendChild(payoutForm);
        }
      }).catch(function (error) {
        window.Dom.error(container, error.message, renderWithdrawalCenters);
      });
    });
  }
  var withdrawalCancelBound = false;
  function bindWithdrawalCancel() {
    if (withdrawalCancelBound) return;
    withdrawalCancelBound = true;
    document.addEventListener('click', function (event) {
      var button = event.target.closest('[data-withdrawal-cancel]');
      if (!button || button.disabled) return;
      button.disabled = true;
      window.Api.patch('/withdrawals/' + encodeURIComponent(button.getAttribute('data-withdrawal-cancel')) + '/cancel', {})
        .then(function (result) {
          window.UI.toast(t(result.message || 'تم إلغاء طلب السحب وعاد المبلغ إلى رصيدك المتاح'));
          renderDynamic();
        }).catch(function (error) {
          button.disabled = false;
          window.UI.toast(t(error.message || 'تعذر إلغاء طلب السحب.'), 'error');
        });
    });
  }

  function renderScheduleCenters() {
    document.querySelectorAll('[data-schedule-center]').forEach(function (container) {
      window.Dom.loading(container, 3);
      window.Api.get('/service-requests').then(function (result) {
        var orders = normalizeList(result).filter(function (order) {
          return ['accepted', 'on_the_way', 'completed', 'cancelled'].indexOf(order.status) !== -1;
        }).sort(function (a, b) { return String(a.date + a.time).localeCompare(String(b.date + b.time)); });
        var today = new Date(); today.setHours(0, 0, 0, 0);
        function dateKey(date) {
          return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
        }
        var state = {range: 'today', status: '', query: '', day: ''};
        window.Dom.clear(container); container.removeAttribute('aria-busy');
        var active = orders.filter(function (order) { return ['accepted', 'on_the_way'].indexOf(order.status) !== -1; });
        container.appendChild(profileMetricCards([
          ['مهام اليوم', active.filter(function (o) { return o.date === dateKey(today); }).length, 'ri-calendar-line'],
          ['مهام قادمة', active.filter(function (o) { return o.date > dateKey(today); }).length, 'ri-time-line'],
          ['مهام مكتملة', orders.filter(function (o) { return o.status === 'completed'; }).length, 'ri-checkbox-circle-line'],
          ['مواعيد تحتاج تأكيد إعادة جدولة', orders.filter(function (o) { return o.pendingReschedule; }).length, 'ri-calendar-check-line']
        ]));
        var controls = el('section', {className: 'card p-5 sm:p-6 mt-6'});
        var rangeButtons = [['today', 'اليوم'], ['tomorrow', 'غدًا'], ['week', 'هذا الأسبوع'], ['all', 'الكل']].map(function (item) {
          return el('button', {className: 'tab-btn transition-all duration-200 ease-out' + (state.range === item[0] ? ' active' : ''),
            attrs: {type: 'button'}, text: t(item[1]), dataset: {scheduleRange: item[0]}});
        });
        var statusSelect = el('select', {className: 'input', attrs: {'aria-label': t('حالة المهمة')}}, [
          el('option', {text: t('كل الحالات'), attrs: {value: ''}}),
          el('option', {text: t('تم قبول الطلب'), attrs: {value: 'accepted'}}),
          el('option', {text: t('الفني في الطريق'), attrs: {value: 'on_the_way'}}),
          el('option', {text: t('اكتملت الصيانة'), attrs: {value: 'completed'}}),
          el('option', {text: t('الطلب ملغي'), attrs: {value: 'cancelled'}})
        ]);
        var search = el('input', {className: 'input', attrs: {type: 'search', name: 'scheduleQuery',
          placeholder: t('ابحث بالعميل أو الخدمة أو المنطقة...'), 'aria-label': t('ابحث بالعميل أو الخدمة أو المنطقة...'),
          autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false'}});
        controls.appendChild(el('div', {className: 'flex flex-wrap gap-2'}, rangeButtons));
        controls.appendChild(el('div', {className: 'grid md:grid-cols-2 gap-4 mt-4'}, [search, statusSelect]));
        var calendar = el('div', {className: 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mt-6'});
        for (var i = 0; i < 7; i += 1) {
          (function (offset) {
            var day = new Date(today); day.setDate(today.getDate() + offset);
            var key = dateKey(day);
            var count = active.filter(function (o) { return o.date === key; }).length;
            calendar.appendChild(el('button', {className: 'rounded-2xl border border-slate-200 p-4 text-center transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
              attrs: {type: 'button'}, dataset: {scheduleDay: key}}, [
              el('b', {className: 'block text-slate-900', text: day.toLocaleDateString(window.I18n.getLanguage() === 'en' ? 'en-GB' : 'ar-EG', {weekday: 'short'})}),
              el('span', {className: 'hint block mt-1', text: key}),
              el('span', {className: 'badge mt-2', text: count + ' ' + t('مهام')})
            ]));
          })(i);
        }
        controls.appendChild(calendar);
        container.appendChild(controls);
        var list = el('div', {className: 'space-y-6 mt-6'});
        container.appendChild(list);
        function draw() {
          var tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
          var weekEnd = new Date(today); weekEnd.setDate(today.getDate() + 7);
          var filtered = orders.filter(function (order) {
            if (state.day && order.date !== state.day) return false;
            if (!state.day && state.range === 'today' && order.date !== dateKey(today)) return false;
            if (!state.day && state.range === 'tomorrow' && order.date !== dateKey(tomorrow)) return false;
            if (!state.day && state.range === 'week' && (order.date < dateKey(today) || order.date >= dateKey(weekEnd))) return false;
            if (state.status && order.status !== state.status) return false;
            if (!state.status && state.range !== 'all' && order.status === 'cancelled') return false;
            if (state.query && searchText([order.customer, order.service, locationLabel(order), visibleDetailedAddress(order)]).indexOf(state.query) === -1) return false;
            return true;
          });
          window.Dom.clear(list);
          var conflicts = {};
          active.forEach(function (order) {
            var key = order.date + ' ' + order.time;
            conflicts[key] = (conflicts[key] || 0) + 1;
          });
          var conflictKeys = Object.keys(conflicts).filter(function (key) { return conflicts[key] > 1; });
          if (conflictKeys.length) {
            list.appendChild(el('div', {className: 'rounded-2xl border border-red-200 bg-red-50 p-5 font-bold text-red-800',
              text: t('تنبيه تعارض: توجد مهام مقبولة متداخلة في الوقت نفسه') + ' · ' + conflictKeys.join('، ')}));
          }
          if (!filtered.length) { window.Dom.empty(list, 'لا توجد مهام مطابقة في هذا النطاق.'); return; }
          filtered.forEach(function (order) { list.appendChild(appointmentCard(order)); });
        }
        rangeButtons.forEach(function (button) {
          button.addEventListener('click', function () {
            state.range = button.getAttribute('data-schedule-range'); state.day = '';
            rangeButtons.forEach(function (b) { b.classList.toggle('active', b === button); });
            draw();
          });
        });
        calendar.querySelectorAll('[data-schedule-day]').forEach(function (button) {
          button.addEventListener('click', function () { state.day = button.getAttribute('data-schedule-day'); draw(); });
        });
        statusSelect.addEventListener('change', function () { state.status = statusSelect.value; draw(); });
        search.addEventListener('input', function () { state.query = search.value.trim().toLowerCase(); draw(); });
        draw();
      }).catch(function (error) {
        window.Dom.error(container, error.message, renderScheduleCenters);
      });
    });
  }

  function previousOrderCard(order, role) {
    var finishedAt = order.status === 'completed' ? order.completedAt : order.cancelledAt;
    var actions = [
      linkButton((role === 'technician' ? 'technician-order-details.html' : 'client-order-details.html') +
        '?id=' + encodeURIComponent(order.id), 'تفاصيل الطلب', false)
    ];
    if (role === 'customer') {
      actions.push(linkButton('tracking.html?id=' + encodeURIComponent(order.id), 'متابعة حالة الطلب', false));
      if (order.status === 'completed' && !order.reviewed) {
        actions.push(linkButton('rating.html?id=' + encodeURIComponent(order.id), 'تقييم الفني', false));
      }
      var rebook = 'booking.html?category=' + encodeURIComponent(order.category || '') +
        (order.serviceId ? '&serviceId=' + encodeURIComponent(order.serviceId) : '') +
        (order.technicianId ? '&technicianId=' + encodeURIComponent(order.technicianId) : '');
      actions.push(linkButton(rebook, 'اطلب الخدمة مرة أخرى', true));
    }
    return el('article', {className: 'card p-5 sm:p-6 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
      dataset: {orderCard: '', status: order.status, category: order.category || '', location: locationValue(order),
        search: searchText([order.service, order.customer, order.technician, locationLabel(order), order.desc])}}, [
      el('div', {className: 'flex flex-wrap items-start justify-between gap-4'}, [
        el('div', {}, [
          el('span', {className: 'hint', text: t('رقم الطلب') + ' #' + order.id}),
          el('h3', {className: 'font-bold text-lg text-slate-900 mt-1', text: order.service || ''}),
          el('p', {className: 'muted mt-1', text: [role === 'technician' ? order.customer : order.technician,
            locationLabel(order), formatDateTime(order)].filter(Boolean).join(' · ')})
        ]),
        window.UI.statusBadge(order.status, order.statusAr)
      ]),
      order.desc ? el('p', {className: 'muted mt-4', text: order.desc}) : null,
      el('div', {className: 'flex flex-wrap gap-2 mt-4'}, [
        finishedAt ? el('span', {className: 'badge', text: t(order.status === 'completed' ? 'تاريخ الإتمام' : 'تاريخ الإلغاء') +
          ': ' + formatDateTime({createdAt: finishedAt})}) : null,
        hasValue(order.total) ? el('span', {className: 'badge', text: window.UI.money(order.total)}) : null,
        role === 'technician' && hasValue(order.netEarnings) ? el('span', {className: 'badge', text: t('صافي أرباح الفني 95%') + ': ' + window.UI.money(order.netEarnings)}) : null,
        order.paymentMethod ? el('span', {className: 'badge', text: canonicalLabel(order.paymentMethod)}) : null,
        order.review ? el('span', {className: 'badge', text: t('تقييم العميل') + ' ' + order.review.rating}) : null
      ]),
      order.review && order.review.comment ? el('p', {className: 'muted mt-3', text: order.review.comment}) : null,
      order.cancellationReason ? el('p', {className: 'muted mt-3', text: t('سبب الإلغاء') + ': ' + order.cancellationReason}) : null,
      el('div', {className: 'flex flex-wrap gap-2 mt-6'}, actions)
    ]);
  }
  function skeletonCards(count) {
    var wrap = el('div', {className: 'space-y-4', attrs: {'aria-busy': 'true'}});
    for (var i = 0; i < (count || 3); i += 1) wrap.appendChild(window.Dom.skeletonCard());
    return wrap;
  }
  function emptyState(message, iconName) {
    return el('div', {className: 'card state-box text-center p-6'}, [
      el('span', {className: 'icon-box mx-auto'}, [icon(iconName || 'ri-inbox-line', 'text-slate-400')]),
      el('p', {className: 'muted mt-3', text: t(message)})
    ]);
  }
  function errorState(message) {
    return el('div', {className: 'card state-box text-center p-6', attrs: {role: 'alert'}}, [
      el('span', {className: 'icon-box mx-auto'}, [icon('ri-error-warning-line', 'text-slate-400')]),
      el('p', {className: 'muted mt-3', text: t(message || 'تعذر تحميل البيانات')})
    ]);
  }
  function complaintStatusLabel(complaint) {
    return t(complaint.statusLabel || ({new: 'جديدة', under_review: 'قيد المراجعة', resolved: 'تم الحل', rejected: 'مرفوضة'}[complaint.status] || complaint.status || ''));
  }
  function renderSupportCenter() {
    var tabs = document.querySelectorAll('[data-support-tab]');
    if (!tabs.length) return;
    var role = window.Auth ? window.Auth.role() : '';
    function show(name) {
      tabs.forEach(function (tab) { tab.classList.toggle('active', tab.dataset.supportTab === name); });
      document.querySelectorAll('[data-support-panel]').forEach(function (panel) {
        panel.classList.toggle('hidden', panel.dataset.supportPanel !== name);
      });
    }
    tabs.forEach(function (tab) { tab.addEventListener('click', function () { show(tab.dataset.supportTab); }); });
    if (role === 'technician') {
      var newTab = document.querySelector('[data-support-tab="new"]');
      if (newTab) newTab.classList.add('hidden');
      show('previous');
    }
    var orderSelect = document.getElementById('orderId');
    if (orderSelect && role !== 'technician' && !orderSelect.dataset.ready) {
      orderSelect.dataset.ready = '1';
      window.Api.get('/service-requests').then(function (orders) {
        (Array.isArray(orders) ? orders : []).forEach(function (order) {
          orderSelect.appendChild(el('option', {value: order.id,
            text: (order.service || t('طلب صيانة')) + ' #' + order.id + ' · ' + (order.statusAr || order.status || '')}));
        });
        var wanted = query('id') || query('orderId');
        if (wanted) orderSelect.value = wanted;
      }).catch(function () {});
    }
    var attachment = document.getElementById('attachment');
    if (attachment) attachment.addEventListener('change', function () {
      var preview = document.getElementById('attachment-preview');
      var file = attachment.files && attachment.files[0];
      if (preview && file && file.type.indexOf('image/') === 0) {
        preview.src = URL.createObjectURL(file);
        preview.classList.remove('hidden');
      }
    });
    document.querySelectorAll('[data-support-center]').forEach(function (container) {
      if (container.dataset.ready) return;
      container.dataset.ready = '1';
      var state = {items: [], tab: 'all', query: ''};
      var tabDefs = [['all', 'الكل'], ['new', 'جديدة'], ['under_review', 'قيد المراجعة'], ['resolved', 'تم الحل'], ['rejected', 'مرفوضة']];
      var tabBar = el('div', {className: 'flex flex-wrap gap-2'});
      var search = el('input', {className: 'input lg:max-w-sm', type: 'search', name: 'complaintQuery',
        placeholder: t('ابحث في الشكاوى...'), autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false',
        'aria-label': t('ابحث في الشكاوى...')});
      var list = el('div', {className: 'space-y-4 mt-6'});
      function draw() {
        tabBar.replaceChildren.apply(tabBar, tabDefs.map(function (def) {
          var count = def[0] === 'all' ? state.items.length : state.items.filter(function (item) { return item.status === def[0]; }).length;
          return el('button', {type: 'button', className: 'tab-btn transition-all duration-200 ease-out' + (state.tab === def[0] ? ' active' : ''),
            dataset: {complaintTab: def[0]}, text: t(def[1]) + ' (' + count + ')',
            onclick: function () { state.tab = def[0]; draw(); }});
        }));
        var items = state.items.filter(function (item) {
          if (state.tab !== 'all' && item.status !== state.tab) return false;
          return !state.query || searchText([item.id, item.title, item.type, item.details, item.service, item.technician, item.customer]).indexOf(state.query) !== -1;
        });
        if (!items.length) {
          list.replaceChildren(emptyState('لا توجد شكاوى سابقة مطابقة.', 'ri-customer-service-2-line'));
          return;
        }
        list.replaceChildren.apply(list, items.map(function (item) {
          var detail = el('div', {className: 'hidden mt-4 space-y-4'});
          var replyBox = el('textarea', {className: 'input', rows: '3', placeholder: t('اكتب ردك...'), 'aria-label': t('اكتب ردك...')});
          var replyFile = el('input', {className: 'input', type: 'file', accept: 'image/*', 'aria-label': t('إرفاق صورة')});
          var open = ['resolved', 'rejected'].indexOf(item.status) === -1;
          detail.appendChild(el('p', {className: 'muted', text: item.details || ''}));
          if (item.attachmentData) detail.appendChild(el('img', {src: item.attachmentData, alt: t('مرفق الشكوى'), className: 'max-h-56 rounded-2xl border border-slate-200 object-cover'}));
          else if (item.attachmentName) detail.appendChild(el('p', {className: 'hint', text: t('المرفق') + ': ' + item.attachmentName}));
          (item.replies || []).forEach(function (reply) {
            detail.appendChild(el('div', {className: 'bg-slate-50 border border-slate-200/80 rounded-2xl p-4'}, [
              el('b', {className: 'text-slate-900', text: (reply.authorName || t('الدعم')) + ' · ' + formatDateTime(reply)}),
              el('p', {className: 'muted mt-1', text: reply.message || ''}),
              reply.attachmentData ? el('img', {src: reply.attachmentData, alt: t('مرفق الرد'), className: 'mt-3 max-h-48 rounded-2xl border border-slate-200 object-cover'}) : null
            ]));
          });
          if (open) {
            detail.appendChild(el('div', {className: 'space-y-3'}, [replyBox, replyFile,
              el('button', {type: 'button', className: 'btn btn-primary', text: t('إرسال الرد'), onclick: function (event) {
                var btn = event.currentTarget;
                if (!replyBox.value.trim()) { window.UI.toast(t('اكتب ردك أولًا.'), 'error'); return; }
                btn.disabled = true;
                var payload = {message: replyBox.value.trim()};
                var file = replyFile.files && replyFile.files[0];
                if (file) {
                  payload = new FormData();
                  payload.append('message', replyBox.value.trim());
                  payload.append('attachment', file);
                }
                var send = function () {
                  window.Api.post('/complaints/' + item.id + '/replies', payload).then(function () {
                    window.UI.toast(t('تم إرسال الرد.'), 'success');
                    container.dataset.ready = '';
                    renderSupportCenter();
                    show('previous');
                  }).catch(function (error) { btn.disabled = false; window.UI.toast(error.message, 'error'); });
                };
                send();
              }})]));
          }
          return el('article', {className: 'card p-5', dataset: {complaintCard: '', status: item.status || ''}}, [
            el('div', {className: 'flex flex-wrap items-start justify-between gap-3'}, [
              el('div', {}, [
                el('h3', {className: 'font-bold text-slate-900', text: '#' + item.id + ' · ' + (item.title || item.type || t('شكوى'))}),
                el('p', {className: 'hint mt-1', text: [item.service || '', item.technician ? t('الفني') + ': ' + item.technician : '',
                  item.customer && role === 'technician' ? t('العميل') + ': ' + item.customer : '',
                  t('طلب') + ' #' + item.orderId, formatDateTime(item)].filter(Boolean).join(' · ')}),
                el('p', {className: 'hint mt-1', text: t('آخر تحديث') + ': ' + formatDateTime({createdAt: item.updatedAt || item.createdAt})})
              ]),
              el('span', {className: 'badge badge-orange', text: complaintStatusLabel(item)})
            ]),
            el('button', {type: 'button', className: 'btn btn-outline mt-4', text: t('عرض التفاصيل والردود'),
              onclick: function () { detail.classList.toggle('hidden'); }}),
            detail
          ]);
        }));
      }
      search.addEventListener('input', function () { state.query = search.value.trim().toLowerCase(); draw(); });
      container.replaceChildren(
        el('div', {className: 'card p-5 sm:p-6'}, [
          el('div', {className: 'flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between'}, [tabBar, search]),
          list
        ])
      );
      list.replaceChildren(skeletonCards(3));
      window.Api.get('/complaints').then(function (items) {
        state.items = Array.isArray(items) ? items : [];
        draw();
      }).catch(function (error) { list.replaceChildren(errorState(error.message)); });
    });
  }

  function renderTransactionsCenter() {
    document.querySelectorAll('[data-transactions-center]').forEach(function (container) {
      if (container.dataset.ready) return;
      container.dataset.ready = '1';
      var state = {items: [], tab: 'all', query: '', status: '', method: '', date: ''};
      var tabDefs = [['all', 'الكل'], ['earning', 'الأرباح'], ['withdrawal', 'السحوبات'], ['fee', 'الرسوم والخصومات'], ['refund', 'المبالغ المستردة']];
      var tabBar = el('div', {className: 'flex flex-wrap gap-2'});
      var search = el('input', {className: 'input', type: 'search', name: 'transactionQuery', placeholder: t('ابحث في المعاملات...'),
        autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': t('ابحث في المعاملات...')});
      var statusSelect = el('select', {className: 'input', 'aria-label': t('الحالة')}, [
        el('option', {value: '', text: t('كل الحالات')}),
        el('option', {value: 'completed', text: t('مكتملة')}),
        el('option', {value: 'pending', text: t('قيد المراجعة')}),
        el('option', {value: 'transferred', text: t('تم التحويل')}),
        el('option', {value: 'cancelled', text: t('ملغي')})
      ]);
      var methodSelect = el('select', {className: 'input', 'aria-label': t('وسيلة الدفع أو السحب')},
        [el('option', {value: '', text: t('كل الوسائل')})].concat(
          ['cash', 'vodafone_cash', 'orange_cash', 'etisalat_cash', 'we_pay', 'instapay', 'bank_transfer'].map(function (method) {
            return el('option', {value: method, text: canonicalLabel(method)});
          })));
      var dateInput = el('input', {className: 'input', type: 'date', 'aria-label': t('التاريخ')});
      var summary = el('div', {className: 'flex flex-wrap justify-between gap-3 bg-brand-50 rounded-2xl p-5 mt-6'});
      var list = el('div', {className: 'space-y-4 mt-6'});
      function filtered() {
        return state.items.filter(function (item) {
          if (state.tab !== 'all' && item.type !== state.tab) return false;
          if (state.status && item.status !== state.status) return false;
          if (state.method && item.method !== state.method) return false;
          if (state.date && String(item.createdAt || item.date || '').slice(0, 10) !== state.date) return false;
          return !state.query || searchText([item.title, item.method, item.orderId, item.id]).indexOf(state.query) !== -1;
        });
      }
      function draw() {
        tabBar.replaceChildren.apply(tabBar, tabDefs.map(function (def) {
          var count = def[0] === 'all' ? state.items.length : state.items.filter(function (item) { return item.type === def[0]; }).length;
          return el('button', {type: 'button', className: 'tab-btn transition-all duration-200 ease-out' + (state.tab === def[0] ? ' active' : ''),
            dataset: {transactionTab: def[0]}, text: t(def[1]) + ' (' + count + ')',
            onclick: function () { state.tab = def[0]; draw(); }});
        }));
        var items = filtered();
        var total = items.reduce(function (sum, item) { return sum + Number(item.amount || 0); }, 0);
        summary.replaceChildren(
          el('b', {text: t('عدد النتائج') + ': ' + items.length}),
          el('b', {className: 'text-brand-700', text: t('إجمالي النتائج') + ': ' + window.UI.money(total)})
        );
        if (!items.length) {
          list.replaceChildren(emptyState('لا توجد معاملات مطابقة.', 'ri-file-list-3-line'));
          return;
        }
        list.replaceChildren.apply(list, items.map(function (item) {
          var card = transactionCard(item);
          if (item.type === 'earning' && hasValue(item.platformFee)) {
            card.appendChild(el('p', {className: 'hint mt-3', text: t('قيمة الطلب') + ': ' + window.UI.money(item.orderTotal || 0) +
              ' · ' + t('نسبة المنصة 5%') + ': ' + window.UI.money(item.platformFee) +
              ' · ' + t('صافي أرباح الفني 95%') + ': ' + window.UI.money(item.netEarnings || item.amount)}));
          }
          if (hasValue(item.balanceAfter)) {
            card.appendChild(el('p', {className: 'hint mt-3', text: t('الرصيد بعد العملية') + ': ' + window.UI.money(item.balanceAfter)}));
          }
          return card;
        }));
      }
      search.addEventListener('input', function () { state.query = search.value.trim().toLowerCase(); draw(); });
      statusSelect.addEventListener('change', function () { state.status = statusSelect.value; draw(); });
      methodSelect.addEventListener('change', function () { state.method = methodSelect.value; draw(); });
      dateInput.addEventListener('change', function () { state.date = dateInput.value; draw(); });
      var exportBtn = el('button', {type: 'button', className: 'btn btn-outline', text: t('تصدير CSV'), onclick: function () {
        var rows = [[t('التاريخ'), t('الوصف'), t('رقم الطلب'), t('المبلغ'), t('الحالة'), t('الوسيلة'), t('الرصيد بعد العملية')]];
        filtered().forEach(function (item) {
          rows.push([item.createdAt || item.date || '', item.title || '', item.orderId || '', item.amount || 0,
            item.status || '', item.method || '', hasValue(item.balanceAfter) ? item.balanceAfter : '']);
        });
        var csv = rows.map(function (row) {
          return row.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + csv], {type: 'text/csv;charset=utf-8'});
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'click-fanni-transactions.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
      }});
      var printBtn = el('button', {type: 'button', className: 'btn btn-outline', text: t('طباعة كشف حساب'), onclick: function () { window.print(); }});
      container.replaceChildren(el('div', {className: 'card p-5 sm:p-6'}, [
        el('div', {className: 'flex flex-wrap items-center justify-between gap-3'}, [tabBar,
          el('div', {className: 'flex flex-wrap gap-2'}, [exportBtn, printBtn])]),
        el('div', {className: 'grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5'}, [search, statusSelect, methodSelect, dateInput]),
        summary, list
      ]));
      list.replaceChildren(skeletonCards(3));
      window.Api.get('/transactions').then(function (items) {
        state.items = Array.isArray(items) ? items : [];
        draw();
      }).catch(function (error) { list.replaceChildren(errorState(error.message)); });
    });
  }

  function renderPreviousOrders() {
    document.querySelectorAll('[data-previous-orders]').forEach(function (container) {
      var role = container.getAttribute('data-previous-orders');
      window.Dom.loading(container, 3);
      window.Api.get('/service-requests').then(function (result) {
        var all = normalizeList(result);
        var orders = role === 'technician'
          ? all.filter(function (o) { return ['completed', 'cancelled', 'rejected'].indexOf(o.status) !== -1; })
          : all;
        var state = {tab: 'all', query: '', date: '', category: '', location: '', sort: 'newest'};
        window.Dom.clear(container); container.removeAttribute('aria-busy');
        var tabs = role === 'technician'
          ? [['all', 'الكل'], ['completed', 'مكتملة'], ['cancelled', 'ملغية']]
          : [['all', 'الكل'], ['active', 'النشطة'], ['completed', 'المكتملة'], ['cancelled', 'الملغية']];
        function countFor(tab) {
          return orders.filter(function (o) {
            if (tab === 'all') return true;
            if (tab === 'active') return ['pending', 'accepted', 'on_the_way'].indexOf(o.status) !== -1;
            if (tab === 'cancelled') return o.status === 'cancelled' || o.status === 'rejected';
            return o.status === tab;
          }).length;
        }
        var tabButtons = tabs.map(function (item) {
          return el('button', {className: 'tab-btn transition-all duration-200 ease-out' + (state.tab === item[0] ? ' active' : ''),
            attrs: {type: 'button'}, text: t(item[1]) + ' (' + countFor(item[0]) + ')',
            dataset: {previousTab: item[0]}});
        });
        var search = el('input', {className: 'input', attrs: {type: 'search', name: 'previousQuery',
          placeholder: t('ابحث في الطلبات السابقة...'), 'aria-label': t('ابحث في الطلبات السابقة...'),
          autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false'}});
        var category = el('select', {className: 'input', attrs: {'aria-label': t('نوع الخدمة')}},
          [el('option', {text: t('كل الخدمات'), attrs: {value: ''}})].concat(
            ['سباكة', 'كهرباء', 'تكييف', 'نجارة', 'أجهزة منزلية', 'دهانات', 'تنظيف'].map(function (name) {
              return el('option', {text: t(name), attrs: {value: name}});
            })));
        var location = el('select', {className: 'input', attrs: {'aria-label': t('منطقة الخدمة'), 'data-location-select': '',
          'data-include-all': 'true', 'data-all-label': 'كل المناطق'}});
        var date = el('input', {className: 'input', attrs: {type: 'date', 'aria-label': t('تاريخ الموعد')}});
        var sort = el('select', {className: 'input', attrs: {'aria-label': t('ترتيب الطلبات')}}, [
          el('option', {text: t('الأحدث'), attrs: {value: 'newest'}}),
          el('option', {text: t('الأقدم'), attrs: {value: 'oldest'}})
        ]);
        var controls = el('section', {className: 'card p-5 sm:p-6'}, [
          el('div', {className: 'flex flex-wrap items-center justify-between gap-4'}, [
            el('div', {className: 'flex flex-wrap gap-2'}, tabButtons),
            role === 'customer' ? linkButton('booking.html', 'طلب صيانة جديد', true) : null
          ]),
          el('div', {className: 'grid md:grid-cols-2 lg:grid-cols-5 gap-4 mt-6'}, [search, category, location, date, sort])
        ]);
        container.appendChild(controls);
        if (window.Locations && window.Locations.init) window.Locations.init(container);
        var list = el('div', {className: 'grid md:grid-cols-2 gap-6 mt-6'});
        container.appendChild(list);
        function draw() {
          var filtered = orders.filter(function (order) {
            if (state.tab === 'active' && ['pending', 'accepted', 'on_the_way'].indexOf(order.status) === -1) return false;
            if (state.tab === 'completed' && order.status !== 'completed') return false;
            if (state.tab === 'cancelled' && ['cancelled', 'rejected'].indexOf(order.status) === -1) return false;
            if (state.query && searchText([order.service, order.customer, order.technician, locationLabel(order), order.desc]).indexOf(state.query) === -1) return false;
            if (state.category && order.category !== state.category) return false;
            if (state.location && locationValue(order) !== state.location) return false;
            if (state.date && order.date !== state.date) return false;
            return true;
          }).sort(function (a, b) {
            var av = a.completedAt || a.cancelledAt || a.createdAt || '';
            var bv = b.completedAt || b.cancelledAt || b.createdAt || '';
            return state.sort === 'oldest' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
          });
          window.Dom.clear(list);
          if (!filtered.length) {
            window.Dom.empty(list, state.tab === 'completed' ? 'لا توجد طلبات مكتملة.' :
              state.tab === 'cancelled' ? 'لا توجد طلبات ملغية.' : 'لا توجد طلبات سابقة مطابقة.');
            return;
          }
          filtered.forEach(function (order) { list.appendChild(previousOrderCard(order, role)); });
        }
        tabButtons.forEach(function (button) {
          button.addEventListener('click', function () {
            state.tab = button.getAttribute('data-previous-tab');
            tabButtons.forEach(function (b) { b.classList.toggle('active', b === button); });
            draw();
          });
        });
        search.addEventListener('input', function () { state.query = search.value.trim().toLowerCase(); draw(); });
        category.addEventListener('change', function () { state.category = category.value; draw(); });
        location.addEventListener('change', function () { state.location = location.value; draw(); });
        date.addEventListener('change', function () { state.date = date.value; draw(); });
        sort.addEventListener('change', function () { state.sort = sort.value; draw(); });
        draw();
      }).catch(function (error) {
        window.Dom.error(container, error.message, renderPreviousOrders);
      });
    });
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
            ['طلبات مباشرة بانتظارك', technician.stats && technician.stats.directOrders, 'ri-user-received-line'],
            ['طلبات عامة قريبة', technician.stats && technician.stats.publicNearbyOrders, 'ri-map-pin-line'],
            ['طلبات نشطة حاليًا', technician.activeOrders, 'ri-file-list-3-line'],
            ['مهام مكتملة', technician.jobs, 'ri-checkbox-circle-line'],
            ['سنوات الخبرة', technician.experience, 'ri-briefcase-line']
          ])
        ]);
      });
    });
    document.querySelectorAll('[data-summary="earnings"]').forEach(function (container) {
      renderSummary(container, '/technician/earnings', function (data) {
        var cards = metricCards([
          ['الرصيد المتاح للسحب', moneyIfPresent(data.availableBalance), 'ri-wallet-3-line'],
          ['أرباح قيد الانتظار', moneyIfPresent(data.pendingEarnings), 'ri-time-line'],
          ['المبلغ قيد المراجعة', moneyIfPresent(data.pendingWithdrawal), 'ri-hourglass-line'],
          ['إجمالي الأرباح', moneyIfPresent(data.totalEarnings), 'ri-money-dollar-circle-line'],
          ['إجمالي المسحوب', moneyIfPresent(data.totalWithdrawn), 'ri-bank-card-line'],
          ['أرباح اليوم', moneyIfPresent(data.earningsToday), 'ri-calendar-check-line'],
          ['أرباح الأسبوع', moneyIfPresent(data.earningsWeek), 'ri-calendar-2-line'],
          ['أرباح الشهر', moneyIfPresent(data.earningsMonth), 'ri-calendar-line']
        ]);
        var periods = Array.isArray(data.earningsPeriods) ? data.earningsPeriods : [];
        if (!periods.length) return cards;
        var max = Math.max.apply(null, periods.map(function (item) { return Number(item.amount || 0); }).concat([1]));
        var bars = el('div', {className: 'card p-5 sm:p-6 mt-6'}, [
          el('h2', {className: 'font-bold text-slate-900 mb-4', text: t('أرباح آخر 6 أشهر')}),
          el('div', {className: 'grid grid-cols-6 gap-2 sm:gap-4 items-end', dataset: {earningsPeriods: ''}},
            periods.map(function (item) {
              var height = Math.max(8, Math.round(Number(item.amount || 0) / max * 120));
              return el('div', {className: 'text-center'}, [
                el('div', {className: 'hint mb-2', text: window.UI.money(item.amount || 0)}),
                el('div', {className: 'earnings-bar bg-brand-600 rounded-t-2xl mx-auto w-full max-w-12', style: 'height:' + height + 'px'}),
                el('div', {className: 'hint mt-2 break-words', text: item.label})
              ]);
            }))
        ]);
        return el('div', {}, [cards, bars]);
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
  }

  var bookingState = null;
  var BOOKING_DRAFT_KEY = 'clickFanniBookingDraft_v1';
  function readBookingDraft() {
    try { return JSON.parse(window.sessionStorage.getItem(BOOKING_DRAFT_KEY) || 'null') || {}; }
    catch (error) { return {}; }
  }
  function writeBookingDraft(draft) {
    try { window.sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(draft || {})); } catch (error) {}
  }
  function renderBookingSummary() {
    if (!bookingState) return;
    var summary = document.getElementById('booking-summary');
    if (!summary) return;
    var data = window.AppUtil.formData(bookingState.form);
    var techSelect = bookingState.form.querySelector('[name="directTechnicianId"]');
    var techName = techSelect && techSelect.selectedIndex >= 0 ? techSelect.options[techSelect.selectedIndex].textContent : '';
    var rows = [
      t('نوع الطلب:') + ' ' + t(data.requestType === 'direct' ? 'طلب مباشر لفني محدد' : 'طلب عام لأقرب الفنيين'),
      data.requestType === 'direct' ? t('الفني المحدد:') + ' ' + (techName || '—') : t('طريقة الاختيار:') + ' ' + t('ستصلك عروض أقرب الفنيين المناسبين وتختار منها'),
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
    var draft = readBookingDraft();
    var requestedStep = Number(query('step') || draft.step || 1);
    bookingState = {form: form, step: Math.min(4, Math.max(1, requestedStep || 1)), total: 4};
    var category = form.querySelector('[name="category"]');
    var serviceId = form.querySelector('[name="serviceId"]');
    var locationSelect = form.querySelector('[name="locationId"]');
    var directSelect = form.querySelector('[name="directTechnicianId"]');
    var photoInput = form.querySelector('[name="photo"]');
    var photoPreview = document.getElementById('photo-preview');
    function field(name) { return form.querySelector('[name="' + name + '"]'); }
    function setValue(name, value) {
      var node = field(name);
      if (node && value !== undefined && value !== null && value !== '') node.value = value;
    }
    // Restore the draft first; explicit URL choices win over it.
    ['category', 'preferredTimeNote', 'description', 'locationId', 'address', 'date', 'time', 'paymentMethod', 'latitude', 'longitude'].forEach(function (name) {
      setValue(name, draft[name]);
    });
    if (serviceId) serviceId.value = query('serviceId') || draft.serviceId || '';
    if (category && query('category')) category.value = query('category');
    if (locationSelect && query('location')) locationSelect.value = query('location');
    var initialTechnicianId = query('technicianId') || draft.directTechnicianId || draft.TechnicianId || '';
    var initialType = query('technicianId') ? 'direct' : (draft.requestType || (initialTechnicianId ? 'direct' : 'public'));
    form.querySelectorAll('[name="requestType"]').forEach(function (radio) { radio.checked = radio.value === initialType; });
    if (draft.photoDataUrl && photoPreview) {
      photoPreview.src = draft.photoDataUrl;
      photoPreview.classList.remove('hidden');
      form.dataset.draftPhotoName = draft.photoName || 'fault-photo.jpg';
    }
    function collectDraft() {
      var data = window.AppUtil.formData(form);
      var previous = readBookingDraft();
      return {
        step: bookingState.step,
        serviceId: serviceId ? serviceId.value : '',
        category: data.category || '', preferredTimeNote: data.preferredTimeNote || '',
        description: data.description || '', requestType: data.requestType || 'public',
        directTechnicianId: data.directTechnicianId || '',
        locationId: data.locationId || '', address: data.address || '',
        latitude: data.latitude || previous.latitude || '', longitude: data.longitude || previous.longitude || '',
        date: data.date || '', time: data.time || '', paymentMethod: data.paymentMethod || 'cash',
        photoName: form.dataset.draftPhotoName || previous.photoName || '',
        photoDataUrl: previous.photoDataUrl || ''
      };
    }
    function saveDraft() { writeBookingDraft(collectDraft()); }
    bookingState.saveDraft = saveDraft;
    function selectedType() {
      var checked = form.querySelector('[name="requestType"]:checked');
      return checked ? checked.value : 'public';
    }
    function syncRequestType() {
      var direct = selectedType() === 'direct';
      var panel = document.getElementById('direct-technician-panel');
      if (panel) panel.classList.toggle('hidden', !direct);
      if (directSelect) directSelect.required = direct;
      saveDraft();
    }
    function loadDirectTechnicians() {
      if (!directSelect || !window.Api) return Promise.resolve();
      var wanted = String(initialTechnicianId || directSelect.value || '');
      var endpoint = '/technicians' + (category && category.value
        ? '?specialization=' + encodeURIComponent(category.value) : '');
      return window.Api.get(endpoint).then(function (result) {
        var technicians = normalizeList(result);
        window.Dom.clear(directSelect);
        directSelect.appendChild(el('option', {attrs: {value: ''}, text: t('اختر فنيًا مناسبًا...')}));
        technicians.forEach(function (technician) {
          var label = technician.name + ' — ' + t('فني') + ' ' + t(technician.specialization || '') +
            (technician.rating ? ' · ' + technician.rating : '') +
            (technician.available === false ? ' · ' + t('غير متاح حاليًا') : '');
          directSelect.appendChild(el('option', {attrs: {value: String(technician.id)}, text: label}));
        });
        if (wanted && technicians.some(function (item) { return String(item.id) === wanted; })) {
          directSelect.value = wanted;
        } else if (wanted && category && category.value) {
          var hint = document.getElementById('direct-technician-hint');
          if (hint) hint.textContent = t('الفني الذي اخترته لا يقدم نوع الخدمة الحالي. اختر فنيًا مناسبًا أو عودة للطلب العام.');
          directSelect.value = '';
          initialTechnicianId = '';
        }
        syncRequestType();
      }).catch(function () {
        if (wanted) {
          window.Dom.clear(directSelect);
          directSelect.appendChild(el('option', {attrs: {value: wanted}, text: t('الفني المحدد') + ' #' + wanted}));
          directSelect.value = wanted;
        }
        syncRequestType();
      });
    }
    if (window.Api && window.Api.isConfigured()) {
      window.Api.get('/users/me').then(function (user) {
        var address = field('address');
        if (locationSelect && !locationSelect.value && user && user.locationId) locationSelect.value = user.locationId;
        if (address && !address.value && user && user.address) address.value = user.address;
        saveDraft();
      }).catch(function () { /* booking remains usable without profile defaults */ });
    }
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
      saveDraft();
    }
    bookingState.showStep = showStep;
    function validateStep(step) {
      var panel = form.querySelector('[data-booking-step="' + step + '"]');
      var valid = true;
      var firstInvalid = null;
      panel.querySelectorAll('[required]').forEach(function (node) {
        if (node.offsetParent === null && node.type !== 'hidden') return;
        var invalid = node.type === 'checkbox' ? !node.checked : !String(node.value || '').trim();
        node.classList.toggle('!border-red-400', invalid);
        if (invalid) {
          node.setAttribute('aria-invalid', 'true'); valid = false; firstInvalid = firstInvalid || node;
        } else node.removeAttribute('aria-invalid');
      });
      if (step === 1 && selectedType() === 'direct' && directSelect && !directSelect.value) {
        valid = false; firstInvalid = directSelect;
        directSelect.classList.add('!border-red-400');
        window.UI.toast('اختر الفني الذي سيصله الطلب المباشر أو عودة للطلب العام', true);
      }
      if (step === 3) {
        var date = field('date'); var time = field('time');
        if (date && time && date.value && time.value &&
            new Date(date.value + 'T' + time.value + ':00').getTime() <= Date.now()) {
          valid = false; firstInvalid = date;
          window.UI.toast('اختر موعدًا في المستقبل', true);
        }
      }
      if (!valid && firstInvalid) firstInvalid.focus();
      return valid;
    }
    document.getElementById('booking-next').addEventListener('click', function () {
      if (!validateStep(bookingState.step)) {
        if (!(bookingState.step === 1 && selectedType() === 'direct' && directSelect && !directSelect.value)) {
          window.UI.toast('أكمل بيانات هذه الخطوة أولًا', true);
        }
        return;
      }
      bookingState.step = Math.min(bookingState.total, bookingState.step + 1);
      showStep();
      window.scrollTo({top: 0, behavior: 'smooth'});
    });
    document.getElementById('booking-prev').addEventListener('click', function () {
      bookingState.step = Math.max(1, bookingState.step - 1);
      showStep();
    });
    form.addEventListener('input', saveDraft);
    form.addEventListener('change', function (event) {
      if (event.target.name === 'requestType') syncRequestType();
      if (event.target.name === 'category') {
        initialTechnicianId = directSelect ? directSelect.value : '';
        loadDirectTechnicians();
      }
      saveDraft();
    });
    var clearDirect = document.getElementById('clear-direct-technician');
    if (clearDirect) clearDirect.addEventListener('click', function () {
      if (directSelect) directSelect.value = '';
      initialTechnicianId = '';
      form.querySelectorAll('[name="requestType"]').forEach(function (radio) { radio.checked = radio.value === 'public'; });
      syncRequestType();
    });
    var locationLink = document.getElementById('booking-location-link');
    if (locationLink) locationLink.addEventListener('click', function () {
      bookingState.step = 2;
      saveDraft();
    });
    if (photoInput) photoInput.addEventListener('change', function () {
      var file = photoInput.files && photoInput.files[0];
      if (!file) return;
      form.dataset.draftPhotoName = file.name;
      if (file.size <= 700000 && /^image\//.test(file.type)) {
        var reader = new FileReader();
        reader.onload = function () {
          var current = collectDraft();
          current.photoName = file.name;
          current.photoDataUrl = String(reader.result || '');
          writeBookingDraft(current);
        };
        reader.readAsDataURL(file);
      } else {
        var current = collectDraft();
        current.photoName = file.name;
        current.photoDataUrl = '';
        writeBookingDraft(current);
      }
    });
    form.addEventListener('submit', function (event) {
      for (var step = 1; step <= 3; step += 1) {
        if (!validateStep(step)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          bookingState.step = step;
          showStep();
          window.UI.toast('أكمل بيانات هذه الخطوة أولًا', true);
          return;
        }
      }
      saveDraft();
    }, true);
    document.addEventListener('api-form-success', function (event) {
      if (event.detail && event.detail.form === form) {
        try { window.sessionStorage.removeItem(BOOKING_DRAFT_KEY); } catch (error) {}
      }
    });
    loadDirectTechnicians().then(showStep);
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
  function initialsFor(name) {
    var generic = ['فني','عميل','العرض','التجريبي','تجريبي','حساب','demo','technician','customer','account'];
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    var meaningful = parts.filter(function (part) { return generic.indexOf(part.toLowerCase()) === -1; });
    if (!meaningful.length) return parts.length ? parts[0].charAt(0) : 'ك';
    return meaningful.slice(0, 2).map(function (part) { return part.charAt(0); }).join('');
  }
  function avatarNode(user, sizeClass, textClass) {
    var src = user && (user.avatarThumb || user.avatarUrl || user.avatar);
    if (src && (/^data:image\//.test(src) || /^https?:\/\//.test(src) || src.indexOf('/') !== -1)) {
      return el('img', {
        className: sizeClass + ' aspect-square rounded-full object-cover border border-slate-200 shrink-0',
        attrs: {src: src, alt: (user.name || user.fullName || t('الصورة الشخصية'))}
      });
    }
    return el('div', {
      className: sizeClass + ' aspect-square rounded-full bg-brand-50 text-brand-700 grid place-items-center font-extrabold shrink-0 ' + (textClass || 'text-2xl'),
      attrs: {'aria-hidden': 'true'}, text: initialsFor(user && (user.name || user.fullName))
    });
  }
  function formatDateOnly(value) {
    if (!value) return '';
    var parsed = new Date(value);
    if (isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString(window.I18n.isEnglish() ? 'en-EG' : 'ar-EG', {dateStyle: 'medium'});
  }
  function accountStatusLabel(value) {
    var labels = {active: 'حساب نشط', verified: 'موثق', pending: 'قيد المراجعة', suspended: 'موقوف', inactive: 'غير نشط'};
    return t(labels[value] || value || 'حساب نشط');
  }
  function profileMetricCards(metrics) {
    return el('div', {className: 'grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 sm:gap-6'}, metrics.map(function (metric) {
      return el('article', {className: 'card p-5'}, [
        el('span', {className: 'icon-box'}, [icon(metric[2], 'text-brand-600')]),
        el('p', {className: 'muted mt-4', text: t(metric[0])}),
        el('b', {className: 'metric-value text-xl sm:text-2xl text-slate-900 block mt-1 break-words', text: String(metric[1])})
      ]);
    }));
  }
  function activitySection(title, href, linkLabel, items, emptyText, renderItem) {
    var body;
    if (!items.length) {
      body = el('p', {className: 'muted py-4', text: t(emptyText)});
    } else {
      body = el('div', {className: 'space-y-3 mt-4'}, items.map(renderItem));
    }
    return el('article', {className: 'card p-5 sm:p-6'}, [
      el('div', {className: 'flex flex-wrap items-center justify-between gap-3'}, [
        el('h3', {className: 'font-bold text-lg text-slate-900', text: t(title)}),
        href ? el('a', {className: 'font-bold text-brand-700 inline-flex items-center gap-2 transition-all duration-200 ease-out hover:text-brand-600', attrs: {href: href}}, [
          document.createTextNode(t(linkLabel)), icon('ri-arrow-left-line dir-arrow', 'text-slate-400')
        ]) : null
      ]),
      body
    ]);
  }
  function compactOrder(order, technicianView) {
    var id = encodeURIComponent(order.id || '');
    var status = String(order.status || '').toLowerCase();
    var actions = [
      el('a', {className: 'font-bold text-brand-700', attrs: {href: (technicianView ? 'technician-order-details.html?id=' : 'client-order-details.html?id=') + id}, text: t('التفاصيل')})
    ];
    if (!technicianView) {
      actions.push(el('a', {className: 'font-bold text-brand-700', attrs: {href: 'tracking.html?id=' + id}, text: t('متابعة حالة الطلب')}));
      if (status === 'completed' && !order.reviewed) {
        actions.push(el('a', {className: 'font-bold text-brand-700', attrs: {href: 'rating.html?id=' + id}, text: t('تقييم')}));
      }
    } else if (status === 'accepted' || status === 'on_the_way') {
      actions.push(el('a', {className: 'font-bold text-brand-700', attrs: {href: 'task-execution.html?id=' + id}, text: t('تنفيذ المهمة')}));
    }
    return el('div', {className: 'rounded-2xl bg-slate-50 p-4'}, [
      el('div', {className: 'flex flex-wrap items-start justify-between gap-3'}, [
        el('div', {className: 'min-w-0'}, [
          el('b', {className: 'text-slate-900 block break-words', text: order.service || order.title || ''}),
          el('p', {className: 'hint mt-1', text: [hasValue(order.id) ? '#' + order.id : '', formatDateTime(order), locationLabel(order)].filter(Boolean).join(' · ')})
        ]),
        order.status ? window.UI.statusBadge(order.status, order.statusAr) : null
      ]),
      el('div', {className: 'flex flex-wrap gap-4 mt-3 text-sm'}, actions)
    ]);
  }
  function compactNotification(notification) {
    return el('div', {className: 'rounded-2xl bg-slate-50 p-4'}, [
      el('div', {className: 'flex items-start gap-3'}, [
        icon(notification.icon || 'ri-notification-3-line', 'text-brand-600 mt-1'),
        el('div', {className: 'min-w-0'}, [
          el('b', {className: 'text-slate-900 block break-words', text: notification.title || ''}),
          notification.body ? el('p', {className: 'muted mt-1', text: notification.body}) : null,
          el('p', {className: 'hint mt-1', text: formatDateTime(notification)})
        ]),
        notification.read ? null : el('span', {className: 'w-3 h-3 rounded-full bg-brand-600 mt-2 shrink-0', attrs: {'aria-label': t('غير مقروء')}})
      ])
    ]);
  }
  function compactComplaint(complaint) {
    return el('div', {className: 'rounded-2xl bg-slate-50 p-4'}, [
      el('div', {className: 'flex flex-wrap items-start justify-between gap-3'}, [
        el('div', {className: 'min-w-0'}, [
          el('b', {className: 'text-slate-900 block break-words', text: complaint.type || t('شكوى')}),
          el('p', {className: 'hint mt-1', text: [hasValue(complaint.orderId) ? t('طلب') + ' #' + complaint.orderId : '', formatDateTime(complaint)].filter(Boolean).join(' · ')})
        ]),
        complaint.status ? el('span', {className: 'badge badge-orange', text: complaintStatusLabel(complaint)}) : null
      ]),
      complaint.details ? el('p', {className: 'muted mt-2', text: complaint.details}) : null
    ]);
  }
  function compactTransaction(transaction) {
    var amount = Number(transaction.amount || 0);
    return el('div', {className: 'rounded-2xl bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3'}, [
      el('div', {className: 'min-w-0'}, [
        el('b', {className: 'text-slate-900 block break-words', text: transaction.title || t('معاملة')}),
        el('p', {className: 'hint mt-1', text: [formatDateTime(transaction), transaction.method ? canonicalLabel(transaction.method) : ''].filter(Boolean).join(' · ')})
      ]),
      el('b', {className: amount > 0 ? 'text-emerald-600' : 'text-red-600', text: (amount > 0 ? '+' : '') + window.UI.money(amount)})
    ]);
  }
  function compactReview(review) {
    return el('div', {className: 'rounded-2xl bg-slate-50 p-4'}, [
      el('div', {className: 'flex flex-wrap items-center justify-between gap-3'}, [
        el('b', {className: 'text-slate-900', text: review.customer || review.name || t('عميل')}),
        hasValue(review.rating) ? window.UI.stars(review.rating) : null
      ]),
      review.comment ? el('p', {className: 'muted mt-2', text: review.comment}) : null,
      review.createdAt ? el('p', {className: 'hint mt-2', text: formatDateTime(review)}) : null
    ]);
  }
  function settledList(result) {
    return result && result.status === 'fulfilled' ? normalizeList(result.value) : [];
  }
  function syncAvatarPreview(user) {
    var preview = document.getElementById('avatar-preview');
    var initials = document.getElementById('avatar-initials');
    if (!preview || !initials) return;
    var src = user && (user.avatarThumb || user.avatarUrl || user.avatar);
    initials.textContent = initialsFor(user && (user.name || user.fullName));
    if (src && (/^data:image\//.test(src) || /^https?:\/\//.test(src) || src.indexOf('/') !== -1)) {
      preview.src = src;
      preview.classList.remove('hidden');
      initials.classList.add('invisible');
    } else {
      preview.removeAttribute('src');
      preview.classList.add('hidden');
      initials.classList.remove('invisible');
    }
  }
  function renderCustomerProfile(user, orders, notifications, complaints) {
    var identity = document.getElementById('profile-identity');
    var statsNode = document.getElementById('profile-stats');
    var activity = document.getElementById('profile-activity');
    var stats = user.stats || {};
    var activeStatuses = ['pending', 'new', 'accepted', 'on_the_way'];
    var computed = {
      totalOrders: hasValue(stats.totalOrders) ? stats.totalOrders : orders.length,
      activeOrders: hasValue(stats.activeOrders) ? stats.activeOrders : orders.filter(function (order) { return activeStatuses.indexOf(order.status) !== -1; }).length,
      completedOrders: hasValue(stats.completedOrders) ? stats.completedOrders : orders.filter(function (order) { return order.status === 'completed'; }).length,
      cancelledOrders: orders.filter(function (order) { return order.status === 'cancelled'; }).length,
      totalSpent: hasValue(stats.totalSpent) ? stats.totalSpent : orders.filter(function (order) { return order.paymentStatus === 'paid' || order.status === 'completed'; }).reduce(function (sum, order) { return sum + Number(order.total || order.price || 0); }, 0),
      unreadNotifications: hasValue(stats.unreadNotifications) ? stats.unreadNotifications : notifications.filter(function (item) { return !item.read; }).length,
      openComplaints: hasValue(stats.openComplaints) ? stats.openComplaints : complaints.filter(function (item) { return ['new', 'under_review'].indexOf(item.status) !== -1; }).length
    };
    window.Dom.clear(identity);
    identity.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
      el('div', {className: 'flex flex-wrap items-start gap-5'}, [
        avatarNode(user, 'w-24 h-24', 'text-3xl'),
        el('div', {className: 'flex-1 min-w-56'}, [
          el('div', {className: 'flex flex-wrap items-center gap-2'}, [
            el('h2', {className: 'font-bold text-2xl text-slate-900 break-words', text: user.name || user.fullName || ''}),
            el('span', {className: 'badge', text: t('عميل')}),
            el('span', {className: 'badge badge-green', text: accountStatusLabel(user.accountStatus)})
          ]),
          el('p', {className: 'muted mt-2', text: [locationLabel(user), user.address].filter(Boolean).join(' · ')}),
          hasValue(user.customerRating) ? el('p', {className: 'mt-3 inline-flex items-center gap-2'}, [window.UI.stars(user.customerRating), el('span', {className: 'muted', text: t('تقييم العميل')})]) : null
        ]),
        el('a', {className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]', attrs: {href: '#edit-profile'}}, [icon('ri-edit-line', 'text-white'), document.createTextNode(t('تعديل الملف الشخصي'))])
      ]),
      el('div', {className: 'mt-6'}, [detailRows([
        ['رقم الهاتف', user.phone],
        ['البريد الإلكتروني', user.email],
        ['منطقة الخدمة', locationLabel(user)],
        ['العنوان التفصيلي الافتراضي', user.address],
        ['حالة الحساب', accountStatusLabel(user.accountStatus)],
        ['تاريخ الانضمام', formatDateOnly(user.createdAt)]
      ])])
    ]));
    window.Dom.clear(statsNode);
    statsNode.appendChild(profileMetricCards([
      ['إجمالي الطلبات', computed.totalOrders, 'ri-file-list-3-line'],
      ['طلبات نشطة', computed.activeOrders, 'ri-time-line'],
      ['طلبات مكتملة', computed.completedOrders, 'ri-checkbox-circle-line'],
      ['طلبات ملغية', hasValue(stats.cancelledOrders) ? stats.cancelledOrders : computed.cancelledOrders, 'ri-close-circle-line'],
      ['إجمالي المدفوع', window.UI.money(computed.totalSpent), 'ri-wallet-3-line'],
      ['إشعارات غير مقروءة', computed.unreadNotifications, 'ri-notification-3-line'],
      ['شكاوى مفتوحة', computed.openComplaints, 'ri-customer-service-2-line']
    ]));
    window.Dom.clear(activity);
    activity.appendChild(el('div', {className: 'grid lg:grid-cols-3 gap-6'}, [
      activitySection('أحدث الطلبات', 'client-orders.html', 'كل طلباتي', orders.slice(0, 3), 'لا توجد طلبات في حسابك حاليًا.', function (order) { return compactOrder(order, false); }),
      activitySection('آخر الإشعارات', 'notifications.html', 'كل الإشعارات', notifications.slice(0, 3), 'لا توجد إشعارات حاليًا.', compactNotification),
      activitySection('آخر الشكاوى', 'support.html', 'الدعم والشكاوى', complaints.slice(0, 3), 'لا توجد شكاوى سابقة.', compactComplaint)
    ]));
  }
  function renderTechnicianProfile(user, orders, appointments, transactions, complaints) {
    var identity = document.getElementById('profile-identity');
    var statsNode = document.getElementById('profile-stats');
    var activity = document.getElementById('profile-activity');
    var professional = document.getElementById('professional-profile');
    var stats = user.stats || {};
    var available = user.available === true || user.isAvailable === true;
    var publicLink = document.getElementById('public-profile-link');
    if (publicLink && hasValue(user.id)) publicLink.href = 'technician-profile.html?id=' + encodeURIComponent(user.id);
    window.Dom.clear(identity);
    identity.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
      el('div', {className: 'flex flex-wrap items-start gap-5'}, [
        avatarNode(user, 'w-24 h-24', 'text-3xl'),
        el('div', {className: 'flex-1 min-w-56'}, [
          el('div', {className: 'flex flex-wrap items-center gap-2'}, [
            el('h2', {className: 'font-bold text-2xl text-slate-900 break-words', text: user.name || user.fullName || ''}),
            el('span', {className: 'badge', text: t('فني')}),
            user.specialization ? el('span', {className: 'badge', text: t(user.specialization)}) : null,
            el('span', {className: 'badge ' + (available ? 'badge-green' : 'badge-gray'), dataset: {availabilityBadge: ''}, text: t(available ? 'متاح الآن' : 'غير متاح حاليًا')})
          ]),
          el('p', {className: 'muted mt-2', text: [user.specialization ? t('فني') + ' ' + t(user.specialization) : '', locationLabel(user), hasValue(user.experience) ? t('خبرة') + ' ' + user.experience + ' ' + t('سنوات') : ''].filter(Boolean).join(' · ')}),
          hasValue(user.rating) ? el('p', {className: 'mt-3 inline-flex flex-wrap items-center gap-2'}, [window.UI.stars(user.rating), el('span', {className: 'muted', text: '(' + (user.reviews || 0) + ' ' + t('تقييم') + ')'})]) : null
        ]),
        el('div', {className: 'flex flex-col items-stretch gap-3'}, [
          el('a', {className: 'btn btn-primary transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]', attrs: {href: '#edit-profile'}}, [icon('ri-edit-line', 'text-white'), document.createTextNode(t('تعديل الملف الشخصي'))]),
          el('label', {className: 'flex items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4 font-bold'}, [
            el('span', {text: t('استقبال طلبات جديدة')}),
            el('input', {className: 'switch', attrs: {type: 'checkbox', 'aria-label': t('استقبال طلبات جديدة')}, dataset: {availabilityToggle: ''}})
          ])
        ])
      ]),
      el('div', {className: 'mt-6'}, [detailRows([
        ['رقم الهاتف', user.phone],
        ['البريد الإلكتروني', user.email],
        ['التخصص الأساسي', user.specialization ? t(user.specialization) : ''],
        ['الرقم القومي', user.nationalIdMasked],
        ['سنوات الخبرة', user.experience],
        ['منطقة العمل الأساسية', locationLabel(user)],
        ['حالة توثيق البطاقة', accountStatusLabel(user.identityStatus || (user.verified ? 'verified' : 'pending'))],
        ['حالة الحساب', accountStatusLabel(user.accountStatus)],
        ['تاريخ الانضمام', formatDateOnly(user.createdAt)]
      ])]),
      el('p', {className: 'hint mt-4 inline-flex items-center gap-2'}, [icon('ri-lock-line', 'text-slate-400'), document.createTextNode(t('لا يمكن تعديل التخصص والرقم القومي من الملف الشخصي.'))])
    ]));
    var toggle = identity.querySelector('[data-availability-toggle]');
    if (toggle) toggle.checked = available;
    window.Dom.clear(statsNode);
    statsNode.appendChild(profileMetricCards([
      ['طلبات جديدة قريبة', hasValue(stats.nearbyOrders) ? stats.nearbyOrders : 0, 'ri-map-pin-line'],
      ['مهام نشطة', hasValue(stats.activeOrders) ? stats.activeOrders : (user.activeOrders || 0), 'ri-time-line'],
      ['مهام مكتملة', hasValue(stats.completedOrders) ? stats.completedOrders : (user.jobs || 0), 'ri-checkbox-circle-line'],
      ['طلبات ملغية', hasValue(stats.cancelledOrders) ? stats.cancelledOrders : 0, 'ri-close-circle-line'],
      ['متوسط التقييم', hasValue(stats.rating) ? stats.rating : (user.rating || 0), 'ri-star-line'],
      ['الأرباح المتاحة', window.UI.money(hasValue(stats.availableBalance) ? stats.availableBalance : user.availableBalance || 0), 'ri-wallet-3-line'],
      ['إجمالي الأرباح', window.UI.money(hasValue(stats.totalEarnings) ? stats.totalEarnings : user.totalEarnings || 0), 'ri-money-dollar-circle-line']
    ]));
    window.Dom.clear(activity);
    activity.appendChild(el('div', {className: 'grid lg:grid-cols-2 gap-6'}, [
      activitySection('أحدث الطلبات', 'orders-history.html', 'الطلبات السابقة', orders.slice(0, 3), 'لا توجد طلبات سابقة حاليًا.', function (order) { return compactOrder(order, true); }),
      activitySection('المواعيد القادمة', 'schedule.html', 'جدول المواعيد', appointments.slice(0, 3), 'لا توجد مواعيد حاليًا.', function (appointment) {
        return compactOrder({
          id: appointment.orderId || appointment.id, service: appointment.service, status: appointment.status,
          statusAr: appointment.statusAr, createdAt: appointment.createdAt, date: appointment.date, time: appointment.time,
          locationId: appointment.locationId
        }, true);
      }),
      activitySection('آخر المعاملات', 'transactions.html', 'كل المعاملات', transactions.slice(0, 3), 'لا توجد معاملات حاليًا.', compactTransaction),
      activitySection('شكاوى مرتبطة بي', 'support.html', 'الشكاوى', (complaints || []).slice(0, 3), 'لا توجد شكاوى مرتبطة بك.', compactComplaint),
      activitySection('أحدث التقييمات', '', '', (user.reviewsList || []).slice(0, 3), 'لا توجد تقييمات بعد.', compactReview)
    ]));
    window.Dom.clear(professional);
    var services = Array.isArray(user.services) ? user.services : [];
    var areas = Array.isArray(user.serviceAreaIds) ? user.serviceAreaIds : [];
    professional.appendChild(el('article', {className: 'card p-5 sm:p-6'}, [
      el('div', {className: 'grid lg:grid-cols-2 gap-6'}, [
        el('div', {}, [
          el('h3', {className: 'font-bold text-lg text-slate-900', text: t('نبذة مهنية')}),
          el('p', {className: 'muted mt-2', text: user.bio || user.desc || t('لا توجد نبذة مهنية بعد.')}),
          el('h3', {className: 'font-bold text-lg text-slate-900 mt-6', text: t('المهارات والخدمات')}),
          el('p', {className: 'muted mt-2', text: user.skills || t('لا توجد مهارات مضافة بعد.')})
        ]),
        el('div', {}, [detailRows([
          ['التخصص الأساسي', user.specialization ? t(user.specialization) : ''],
          ['سنوات الخبرة', user.experience],
          ['نطاق العمل (كم)', user.radiusKm],
          ['سعر الخدمة الأساسي (ج.م)', moneyIfPresent(pick(user, ['basePrice', 'price', 'visitPrice']))]
        ])])
      ]),
      services.length ? el('div', {className: 'mt-6'}, [
        el('h3', {className: 'font-bold text-lg text-slate-900 mb-4', text: t('الخدمات والأسعار')}),
        el('div', {className: 'grid md:grid-cols-2 gap-4'}, services.map(function (service) {
          return el('div', {className: 'rounded-2xl bg-slate-50 p-4 flex flex-wrap justify-between gap-3'}, [
            el('b', {className: 'text-slate-900', text: service.name || ''}),
            hasValue(service.price || service.basePrice) ? el('span', {className: 'font-bold text-brand-700', text: t('من') + ' ' + window.UI.money(service.price || service.basePrice)}) : null
          ]);
        }))
      ]) : null,
      areas.length ? el('div', {className: 'mt-6'}, [
        el('h3', {className: 'font-bold text-lg text-slate-900 mb-4', text: t('مناطق العمل')}),
        el('div', {className: 'flex flex-wrap gap-2'}, areas.map(function (areaId) {
          return el('span', {className: 'badge !py-2 !px-3', text: window.Locations.nameFor(areaId)});
        }))
      ]) : null
    ]));
  }
  var profileRequest = 0;
  function renderProfilePage() {
    var page = document.body.dataset.page;
    if (page !== 'profile.html' && page !== 'technician-settings.html') return;
    var technician = page === 'technician-settings.html';
    var identity = document.getElementById('profile-identity');
    var statsNode = document.getElementById('profile-stats');
    var activity = document.getElementById('profile-activity');
    var professional = document.getElementById('professional-profile');
    var formId = technician ? 'technician-settings-form' : 'profile-form';
    var state = document.getElementById(technician ? 'technician-settings-state' : 'profile-state');
    var requestId = ++profileRequest;
    [identity, statsNode, activity, professional].forEach(function (node) {
      if (node) window.Dom.loading(node, 1);
    });
    if (state) window.Dom.loading(state, 1);
    setFormEnabled(formId, false);
    var profilePromise = window.Api.get(technician ? '/technicians/me' : '/users/me');
    var related = technician
      ? [window.Api.get('/service-requests'), window.Api.get('/appointments'), window.Api.get('/transactions'), window.Api.get('/complaints').catch(function () { return []; })]
      : [window.Api.get('/service-requests'), window.Api.get('/notifications'), window.Api.get('/complaints')];
    Promise.all([profilePromise].concat(related.map(function (promise) {
      return promise.then(function (value) { return {status: 'fulfilled', value: value}; },
        function (error) { return {status: 'rejected', reason: error}; });
    }))).then(function (results) {
      if (requestId !== profileRequest) return;
      var user = results[0] || {};
      var first = settledList(results[1]);
      var second = settledList(results[2]);
      var third = settledList(results[3]);
      if (window.Auth) window.Auth.updateSessionUser(user);
      var form = document.getElementById(formId);
      populateForm(form, user);
      if (technician && form) {
        var lockedSpecialization = document.getElementById('lockedSpecialization');
        var lockedNationalId = document.getElementById('lockedNationalId');
        if (lockedSpecialization) lockedSpecialization.value = user.specialization ? t(user.specialization) : '';
        if (lockedNationalId) lockedNationalId.value = user.nationalIdMasked || '';
        var availabilityField = form.querySelector('[name="isAvailable"]');
        if (availabilityField) availabilityField.checked = user.available === true || user.isAvailable === true;
      }
      syncAvatarPreview(user);
      if (state) { window.Dom.clear(state); state.removeAttribute('aria-busy'); }
      setFormEnabled(formId, true);
      if (technician) renderTechnicianProfile(user, first, second, third);
      else renderCustomerProfile(user, first, second, third);
    }).catch(function (error) {
      if (requestId !== profileRequest) return;
      [identity, statsNode, activity, professional].forEach(function (node) {
        if (node) window.Dom.error(node, error.message, renderProfilePage);
      });
      if (state) window.Dom.error(state, error.message, renderProfilePage);
      setFormEnabled(formId, false);
    });
  }
  function initProfile() {
    loadFormData('settings-form', '/users/me/settings', 'settings-state');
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
  function initPaymentMethod() {
    var form = document.getElementById('payment-form');
    if (!form) return;
    var input = document.getElementById('walletPhone');
    var label = document.getElementById('walletPhone-label');
    function sync() {
      var selected = form.querySelector('input[name="paymentMethod"]:checked');
      var method = selected ? selected.value : 'cash';
      if (!input || !label) return;
      if (['vodafone_cash', 'orange_cash', 'etisalat_cash', 'we_pay'].indexOf(method) !== -1) {
        label.textContent = t('رقم محفظة') + ' ' + canonicalLabel(method);
        input.placeholder = t('أدخل رقم محفظة') + ' ' + canonicalLabel(method);
        input.setAttribute('aria-label', input.placeholder);
        input.inputMode = 'tel'; input.required = true; input.disabled = false;
      } else if (method === 'instapay') {
        label.textContent = t('رقم الهاتف أو عنوان إنستا باي');
        input.placeholder = t('أدخل رقم الهاتف أو عنوان إنستا باي');
        input.setAttribute('aria-label', t('أدخل رقم الهاتف أو عنوان إنستا باي'));
        input.inputMode = 'text'; input.required = true; input.disabled = false;
      } else {
        label.textContent = t('بيانات الدفع الإلكتروني (عند الحاجة)');
        input.placeholder = t('لا حاجة لبيانات إلكترونية عند الدفع نقدًا');
        input.setAttribute('aria-label', t('لا حاجة لبيانات إلكترونية عند الدفع نقدًا'));
        input.required = false; input.disabled = true; input.value = '';
      }
    }
    form.querySelectorAll('input[name="paymentMethod"]').forEach(function (radio) {
      radio.addEventListener('change', sync);
    });
    sync();
  }
  function initStaticControllers() {
    bindWithdrawalCancel();
    bindReschedule();
    initPaymentMethod();
    var sessionUser = window.Auth ? window.Auth.currentUser() : null;
    var clientGreeting = document.getElementById('client-greeting');
    if (clientGreeting && sessionUser && (sessionUser.name || sessionUser.fullName)) {
      clientGreeting.textContent = t('أهلًا') + '، ' + (sessionUser.name || sessionUser.fullName);
    }
    var technicianGreeting = document.getElementById('technician-greeting');
    if (technicianGreeting && sessionUser && (sessionUser.name || sessionUser.fullName)) {
      technicianGreeting.textContent = t('أهلًا') + '، ' + (sessionUser.name || sessionUser.fullName);
    }
    document.querySelectorAll('[data-query-id]').forEach(function (field) {
      field.value = query('id') || query('orderId');
    });
    document.querySelectorAll('[data-query-link]').forEach(function (link) {
      var id = query('id') || query('orderId');
      link.href = link.dataset.queryLink + (id ? '?id=' + encodeURIComponent(id) : '');
    });
    var heroSearch = document.getElementById('client-search-form') || document.getElementById('hero-search-form');
    if (heroSearch && !heroSearch.dataset.ready) {
      heroSearch.dataset.ready = 'true';
      heroSearch.addEventListener('submit', function (event) {
        event.preventDefault();
        var params = new URLSearchParams();
        var text = (document.getElementById('client-query') || document.getElementById('hero-query')).value.trim();
        var selectedLocation = (document.getElementById('client-location') || document.getElementById('hero-location')).value;
        if (text) params.set('q', text);
        if (selectedLocation) params.set('location', selectedLocation);
        window.location.href = 'services.html' + (params.toString() ? '?' + params.toString() : '');
      });
    }
    var locationForm = document.getElementById('location-form');
    if (locationForm) {
      var bookingDraft = readBookingDraft();
      var locationSelect = locationForm.querySelector('[name="locationId"]');
      var addressInput = locationForm.querySelector('[name="address"]');
      if (locationSelect && (query('location') || bookingDraft.locationId)) {
        locationSelect.value = query('location') || bookingDraft.locationId;
      }
      if (addressInput && bookingDraft.address) addressInput.value = bookingDraft.address;
      ['latitude', 'longitude'].forEach(function (name) {
        var node = locationForm.querySelector('[name="' + name + '"]');
        if (node && bookingDraft[name]) node.value = bookingDraft[name];
      });
    }
    initBooking();
    initProfile();
    initSupport();

    if (!document.body.dataset.availabilityReady) {
      document.body.dataset.availabilityReady = 'true';
      document.addEventListener('change', function (event) {
        var availability = event.target.closest('[data-availability-toggle], [data-availability-form-toggle], #availability');
        if (!availability || availability.disabled) return;
        var desired = availability.checked;
        var toggles = Array.prototype.slice.call(document.querySelectorAll('[data-availability-toggle], [data-availability-form-toggle], #availability'));
        toggles.forEach(function (toggle) { toggle.checked = desired; toggle.disabled = true; });
        window.Api.patch('/technicians/me/availability', {isAvailable: desired}).then(function (user) {
          if (window.Auth && user) window.Auth.updateSessionUser(user);
          document.querySelectorAll('[data-availability-badge]').forEach(function (badge) {
            badge.textContent = t(desired ? 'متاح الآن' : 'غير متاح حاليًا');
            badge.className = 'badge ' + (desired ? 'badge-green' : 'badge-gray');
          });
          window.UI.toast(desired ? 'أصبحت متاحًا لاستقبال الطلبات' : 'تم إيقاف استقبال الطلبات');
          renderSummaries();
        }).catch(function (error) {
          toggles.forEach(function (toggle) { toggle.checked = !desired; });
          window.UI.toast(error.message || 'حدث خطأ', true);
        }).finally(function () {
          toggles.forEach(function (toggle) { toggle.disabled = false; });
        });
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
        var contextOrderId = chat.dataset.orderId || query('id') || query('orderId') || '';
        var contextTechnicianId = chat.dataset.technicianId || query('technicianId') || '';
        window.Api.post('/messages', {
          orderId: contextOrderId || undefined,
          technicianId: contextTechnicianId || undefined,
          body: message
        }).then(function (result) {
          var box = document.getElementById('chat-messages');
          if (box) {
            var empty = Array.prototype.slice.call(box.querySelectorAll('p')).find(function (node) {
              return node.textContent === t('لا توجد رسائل بعد. اكتب أول رسالة بالأسفل.');
            });
            if (empty) empty.remove();
            box.appendChild(el('div', {
              className: 'chat-bubble chat-me',
              dataset: {messageId: (result && result.id) || ''},
              text: (result && (result.body || result.text)) || message
            }));
            box.scrollTop = box.scrollHeight;
          }
          input.value = '';
          document.dispatchEvent(new CustomEvent('notifications-count-refresh'));
          setTimeout(function () {
            var endpoint = endpointWithParams('/messages', {orderId: contextOrderId, technicianId: contextTechnicianId});
            window.Api.get(endpoint).then(function (messagesResult) {
              var currentBox = document.getElementById('chat-messages');
              if (!currentBox) return;
              normalizeList(messagesResult).forEach(function (item) {
                if (item.id && currentBox.querySelector('[data-message-id="' + item.id + '"]')) return;
                var mine = item.mine === true || item.fromCurrentUser === true;
                currentBox.appendChild(el('div', {
                  className: 'chat-bubble ' + (mine ? 'chat-me' : 'chat-other'),
                  dataset: {messageId: item.id || ''},
                  text: item.body || item.text || ''
                }));
              });
              currentBox.scrollTop = currentBox.scrollHeight;
              document.dispatchEvent(new CustomEvent('notifications-count-refresh'));
            }).catch(function () { /* the sent message is already visible */ });
          }, 1250);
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

  document.addEventListener('api-form-success', function (event) {
    var endpoint = event.detail && event.detail.form ? event.detail.form.dataset.endpoint : '';
    if (endpoint === '/users/me' || endpoint === '/technicians/me') {
      var result = event.detail.result || {};
      if (window.Auth) window.Auth.updateSessionUser(result);
      var fileInput = event.detail.form.querySelector('input[type="file"][name="avatar"]');
      if (fileInput) fileInput.value = '';
      if (window.UI && window.UI.renderChrome) window.UI.renderChrome(false);
      renderProfilePage();
    }
    if (endpoint === '/complaints' || endpoint === '/withdrawals') {
      if (endpoint === '/complaints') {
        document.querySelectorAll('[data-support-center]').forEach(function (c) { c.dataset.ready = ''; });
        var prevTab = document.querySelector('[data-support-tab="previous"]');
        if (prevTab) prevTab.click();
      }
      renderDynamic();
      document.dispatchEvent(new CustomEvent('notifications-count-refresh'));
    }
  });
  document.addEventListener('DOMContentLoaded', function () {
    renderDynamic();
    initStaticControllers();
  });
  document.addEventListener('languagechange', function () {
    renderDynamic();
    renderBookingSummary();
  });
  document.addEventListener('notifications-updated', renderDynamic);
  document.addEventListener('order-updated', renderDynamic);
})();
