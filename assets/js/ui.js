/* Shared UI components built exclusively with safe DOM APIs.
   Header, footer, bottom navigation, toast, badges and modal live here. */
(function () {
  'use strict';
  var el = window.Dom.el;
  var append = window.Dom.append;
  var icon = window.Dom.icon;
  var t = function (source) { return window.I18n.t(source); };

  function currentUser() {
    return window.Auth ? window.Auth.currentUser() : null;
  }
  function currentRole() {
    return window.Auth ? window.Auth.role() : '';
  }
  function roleHome() {
    return window.Auth ? window.Auth.roleHome() : 'index.html';
  }
  function money(amount) {
    if (amount === null || amount === undefined || amount === '' || isNaN(Number(amount))) return '—';
    var english = window.I18n.isEnglish();
    var formatted = Number(amount).toLocaleString(english ? 'en-EG' : 'ar-EG', {maximumFractionDigits: 2});
    return formatted + ' ' + (english ? window.APP_CONFIG.CURRENCY_EN : window.APP_CONFIG.CURRENCY);
  }
  function toast(message, isError) {
    var node = document.querySelector('.toast');
    if (!node) {
      node = el('div', {className: 'toast'});
      document.body.appendChild(node);
    }
    window.Dom.clear(node);
    append(node, [
      icon(isError ? 'ri-error-warning-line' : 'ri-checkbox-circle-line', 'text-white'),
      document.createTextNode(' ' + t(message))
    ]);
    node.setAttribute('role', isError ? 'alert' : 'status');
    node.setAttribute('aria-live', isError ? 'assertive' : 'polite');
    node.classList.toggle('error', Boolean(isError));
    requestAnimationFrame(function () { node.classList.add('show'); });
    clearTimeout(node._timer);
    node._timer = setTimeout(function () { node.classList.remove('show'); }, 3400);
  }
  function statusBadge(status, label) {
    var classes = {new:'badge-orange',accepted:'',on_the_way:'badge-orange',completed:'badge-green',cancelled:'badge-red',rejected:'badge-red',pending:'badge-orange'};
    var labels = {new:'تم إرسال الطلب',accepted:'تم قبول الطلب',on_the_way:'الفني في الطريق',completed:'اكتملت الصيانة',cancelled:'الطلب ملغي',rejected:'مرفوض',pending:'تم إرسال الطلب'};
    var live = ['new', 'pending', 'accepted', 'on_the_way'].indexOf(status) !== -1;
    return el('span', {className: 'badge ' + (classes[status] || 'badge-gray')}, [
      el('span', {className: 'status-dot' + (live ? ' status-dot--live' : ''), attrs: {'aria-hidden': 'true'}}),
      document.createTextNode(t(label || labels[status] || status || ''))
    ]);
  }
  function stars(rating) {
    return el('span', {className: 'inline-flex items-center gap-2 font-bold text-slate-900'}, [
      icon('ri-star-fill', 'text-amber-500'),
      document.createTextNode(String(rating))
    ]);
  }

  var NAV_ICONS = {
    'index.html': 'ri-home-5-line', 'client-home.html': 'ri-home-5-line', 'technician-home.html': 'ri-home-5-line',
    'services.html': 'ri-tools-line', 'technicians.html': 'ri-user-settings-line', 'booking.html': 'ri-add-circle-line',
    'client-orders.html': 'ri-file-list-3-line', 'profile.html': 'ri-user-line', 'technician-settings.html': 'ri-user-line',
    'nearby-orders.html': 'ri-map-pin-line', 'schedule.html': 'ri-calendar-line', 'technician-earnings.html': 'ri-wallet-3-line',
    'technician-stats.html': 'ri-bar-chart-box-line', 'about.html': 'ri-information-line', 'faq.html': 'ri-question-line',
    'contact.html': 'ri-customer-service-2-line', 'chat.html': 'ri-chat-3-line', 'notifications.html': 'ri-notification-3-line',
    'support.html': 'ri-lifebuoy-line', 'settings.html': 'ri-settings-3-line', 'orders-history.html': 'ri-history-line',
    'transactions.html': 'ri-exchange-funds-line', 'account-type.html': 'ri-user-add-line',
    'register-client.html': 'ri-home-heart-line', 'register-technician.html': 'ri-hammer-line', 'login.html': 'ri-login-circle-line'
  };
  function navLink(href, label, page, className) {
    var active = page === href;
    return el('a', {
      className: 'nav-link inline-flex items-center gap-2 ' + (className || '') + (active ? ' is-active' : ''),
      attrs: {href: href, 'aria-current': active ? 'page' : null}
    }, [icon(NAV_ICONS[href] || 'ri-arrow-left-s-line', ''), el('span', {className: 'nav-link__label', text: t(label)})]);
  }
  function languageControl() {
    function button(language, label) {
      var active = window.I18n.getLanguage() === language;
      return el('button', {
        className: 'language-option px-2 sm:px-3 py-2 rounded-full text-sm font-bold transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98] ' + (active ? 'bg-brand-600 text-white' : 'text-slate-600'),
        attrs: {type: 'button', 'aria-pressed': active ? 'true' : 'false', 'aria-label': t('اختيار اللغة') + ': ' + label},
        dataset: {language: language},
        text: label,
        on: {click: function () { window.I18n.setLanguage(language); }}
      });
    }
    return el('div', {
      className: 'language-pill inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1',
      attrs: {role: 'group', 'aria-label': t('اختيار اللغة')}
    }, [icon('ri-global-line', 'language-icon hidden min-[420px]:inline-block text-slate-500 ms-1'), button('ar', 'عربي'), button('en', 'EN')]);
  }
  function authControls(user, compact) {
    if (!user) {
      return [
        el('a', {className: 'header-login font-bold text-brand-700 inline-flex items-center gap-2 transition-all duration-200 ease-out hover:text-brand-600', attrs: {href: 'login.html'}, text: t('تسجيل الدخول')}),
        el('a', {className: 'header-register btn btn-primary !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]', attrs: {href: 'account-type.html'}, text: t('إنشاء حساب')})
      ];
    }
    var profile = window.Auth ? window.Auth.profilePage() : roleHome();
    return [
      el('a', {className: 'header-profile btn btn-outline !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]', attrs: {href: profile, 'aria-label': t('الملف الشخصي')}}, [
        icon('ri-user-line', 'text-slate-500 shrink-0'), el('span', {className: 'header-profile__name truncate', text: user.name || user.fullName || t('الملف الشخصي')})
      ]),
      el('button', {
        className: 'header-logout btn ' + (compact ? 'btn-outline' : 'btn-primary') + ' !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button', 'aria-label': t('خروج'), title: t('خروج')}, dataset: {action: 'logout'}
      }, [icon('ri-logout-box-r-line', compact ? 'text-slate-500' : 'text-white'), el('span', {className: 'header-logout__label', text: t('خروج')})])
    ];
  }
  function downloadButton(className) {
    var page = document.body.dataset.page || '';
    return el('a', {
      className: className + (page === 'download-app.html' ? ' !bg-brand-600 !text-white !border-brand-600' : ''),
      attrs: {href: 'download-app.html', 'aria-current': page === 'download-app.html' ? 'page' : null}
    }, [icon('ri-download-cloud-2-line', page === 'download-app.html' ? 'text-white' : 'text-slate-500'), el('span', {className: 'download-app-label', text: t('حمّل البرنامج الآن')})]);
  }
  function brandMark(dark) {
    return el('div', {className: 'header-brand brand-static flex items-center gap-2 shrink-0 cursor-default select-none', attrs: {'aria-label': t('كليك فني') + ' — ' + t('صلح بيتك بضغطة')}}, [
      el('img', {className: 'w-10 h-10 sm:w-12 sm:h-12 aspect-square rounded-2xl object-cover shadow-sm', attrs: {src: window.ClickFanniLogoDataUri || 'data:,', alt: t('شعار كليك فني')}}),
      el('span', {className: 'brand-copy leading-tight max-[359px]:hidden'}, [
        el('b', {className: 'brand-name text-lg sm:text-xl block ' + (dark ? 'text-white' : 'text-slate-900'), text: t('كليك فني')}),
        el('span', {className: 'brand-slogan hidden min-[420px]:block text-xs sm:text-sm font-bold ' + (dark ? 'text-blue-100' : 'text-brand-600'), text: t('صلح بيتك بضغطة')})
      ])
    ]);
  }
  function buildHeader() {
    var page = document.body.dataset.page || '';
    var user = currentUser();
    var role = currentRole();
    var links = role === 'customer'
      ? [['client-home.html','الرئيسية'],['services.html','الخدمات'],['technicians.html','الفنيون'],['booking.html','اطلب صيانة'],['client-orders.html','طلباتي'],['profile.html','الملف الشخصي']]
      : role === 'technician'
        ? [['technician-home.html','الرئيسية'],['nearby-orders.html','الطلبات القريبة'],['schedule.html','جدول المواعيد'],['technician-earnings.html','الأرباح'],['technician-stats.html','الإحصائيات'],['technician-settings.html','الملف الشخصي']]
        : [['index.html','الرئيسية'],['about.html','من نحن'],['faq.html','الأسئلة الشائعة'],['contact.html','اتصل بنا']];
    var mobileLinks = role === 'customer'
      ? links.concat([['chat.html','المحادثة'],['notifications.html','الإشعارات'],['support.html','الشكاوى والدعم'],['profile.html','الملف الشخصي'],['settings.html','الإعدادات']])
      : role === 'technician'
        ? links.concat([['orders-history.html','الطلبات السابقة'],['transactions.html','المعاملات'],['chat.html','المحادثة'],['notifications.html','الإشعارات'],['technician-settings.html','الملف الشخصي'],['settings.html','الإعدادات']])
        : links.concat([['account-type.html','إنشاء حساب'],['register-client.html','أنا عميل'],['register-technician.html','انضم كفني'],['login.html','تسجيل الدخول']]);
    var desktopNav = el('nav', {className: 'header-nav hidden xl:flex items-center gap-1 font-bold text-slate-700 text-sm', attrs: {'aria-label': t('القائمة')}},
      links.map(function (link) { return navLink(link[0], link[1], page); }));
    var notification = el('a', {
      className: 'header-notification relative hidden sm:inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-full border border-slate-200 bg-white transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {href: 'notifications.html', 'aria-label': t('الإشعارات'), 'aria-current': page === 'notifications.html' ? 'page' : null}
    }, [
      icon('ri-notification-3-line', 'text-slate-500 text-xl'),
      el('span', {className: 'notification-count absolute -top-1 -start-1 bg-brand-600 text-white text-[10px] leading-4 rounded-full px-1 hidden', attrs: {'aria-hidden': 'true'}})
    ]);
    var mobilePanelId = 'mobile-navigation';
    var mobileButton = el('button', {
      className: 'header-menu xl:hidden inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-full border border-slate-200 bg-white transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button', 'aria-label': t('القائمة'), 'aria-expanded': 'false', 'aria-controls': mobilePanelId}
    }, [icon('ri-menu-line', 'text-slate-600 text-xl')]);
    var mobileAuth = el('div', {className: 'grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80'});
    authControls(user, true).forEach(function (node) {
      node.classList.remove('hidden', 'md:inline-flex');
      node.classList.add('justify-center', 'text-center');
      mobileAuth.appendChild(node);
    });
    var mobilePanel = el('nav', {
      className: 'dropdown-panel mobile-nav-panel xl:hidden absolute inset-inline-4 top-[calc(100%+0.5rem)] z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 shadow-md',
      attrs: {id: mobilePanelId, 'aria-label': t('القائمة')}
    }, [
      downloadButton('btn btn-primary w-full mb-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]'),
      el('div', {className: 'grid gap-1 font-bold text-slate-700'},
        mobileLinks.map(function (link) { return navLink(link[0], link[1], page, 'flex w-full'); })),
      mobileAuth
    ]);
    function closeMobile(returnFocus) {
      mobilePanel.classList.remove('is-open');
      mobileButton.setAttribute('aria-expanded', 'false');
      mobileButton.setAttribute('aria-label', t('القائمة'));
      window.Dom.clear(mobileButton);
      mobileButton.appendChild(icon('ri-menu-line', 'text-slate-600 text-xl'));
      if (returnFocus) mobileButton.focus();
    }
    mobileButton.addEventListener('click', function (event) {
      event.stopPropagation();
      var open = mobilePanel.classList.toggle('is-open');
      mobileButton.setAttribute('aria-expanded', open ? 'true' : 'false');
      mobileButton.setAttribute('aria-label', t(open ? 'إغلاق القائمة' : 'القائمة'));
      window.Dom.clear(mobileButton);
      mobileButton.appendChild(icon(open ? 'ri-close-line' : 'ri-menu-line', 'text-slate-600 text-xl'));
    });
    document.addEventListener('click', function (event) {
      if (!mobilePanel.classList.contains('is-open')) return;
      if (mobilePanel.contains(event.target) || mobileButton.contains(event.target)) return;
      closeMobile(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && mobilePanel.classList.contains('is-open')) closeMobile(true);
    });
    var actionItems = [
      downloadButton('header-download btn btn-outline hidden lg:inline-flex !min-h-11 !px-4 !py-2 whitespace-nowrap transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]')
    ];
    if (user) actionItems.push(notification);
    actionItems.push(languageControl(), mobileButton);
    var actions = el('div', {className: 'header-actions flex items-center gap-2'}, actionItems);
    authControls(user, false).forEach(function (node, index) {
      node.classList.add('whitespace-nowrap'); if (!user) node.classList.add('header-guest-action');
      actions.appendChild(node);
    });
    return el('header', {className: 'site-header sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-sm'}, [
      el('div', {className: 'site-header__inner min-h-16 py-2 relative'}, [brandMark(false), desktopNav, actions, mobilePanel])
    ]);
  }
  function routesFor(role) {
    var home = role === 'technician' ? ['technician-home.html','الرئيسية للفني']
      : role === 'customer' ? ['client-home.html','الرئيسية للعميل']
      : ['index.html','الرئيسية'];
    return {
      'client-home.html': [home],
      'services.html': [home,['services.html','الخدمات']],
      'service-details.html': [home,['services.html','الخدمات'],['service-details.html','تفاصيل الخدمة']],
      'technicians.html': [home,['technicians.html','الفنيون']],
      'technician-profile.html': [home,['technicians.html','الفنيون'],['technician-profile.html','ملف الفني']],
      'booking.html': [home,['booking.html','إنشاء طلب صيانة']],
      'location.html': [home,['booking.html','إنشاء طلب صيانة'],['location.html','تحديد موقع الخدمة']],
      'payment.html': [home,['client-orders.html','طلباتي'],['payment.html','اختيار وسيلة الدفع']],
      'invoice.html': role === 'technician' ? [home,['nearby-orders.html','الطلبات القريبة'],['invoice.html','تفاصيل الفاتورة']] : [home,['client-orders.html','طلباتي'],['invoice.html','تفاصيل الفاتورة']],
      'tracking.html': [home,['client-orders.html','طلباتي'],['tracking.html','متابعة حالة الطلب']],
      'rating.html': [home,['client-orders.html','طلباتي'],['rating.html','تقييم الفني والخدمة']],
      'support.html': [home,['support.html','الشكاوى والدعم الفني']],
      'account-type.html': [['index.html','الرئيسية'],['account-type.html','اختر نوع الحساب']],
      'register-client.html': [['account-type.html','اختر نوع الحساب'],['register-client.html','تسجيل حساب عميل']],
      'register-technician.html': [['account-type.html','اختر نوع الحساب'],['register-technician.html','تسجيل حساب فني']],
      'login.html': [['index.html','الرئيسية'],['login.html','تسجيل الدخول']],
      'forgot-password.html': [['login.html','تسجيل الدخول'],['forgot-password.html','استعادة كلمة المرور']],
      'client-orders.html': [home,['client-orders.html','طلباتي']],
      'client-order-details.html': [home,['client-orders.html','طلباتي'],['client-order-details.html','تفاصيل طلبي']],
      'chat.html': [home,['chat.html','المحادثة']],
      'notifications.html': [home,['notifications.html','مركز الإشعارات']],
      'profile.html': [home,['profile.html','الملف الشخصي']],
      'settings.html': [home,['profile.html','الملف الشخصي'],['settings.html','الإعدادات']],
      'technician-home.html': [home],
      'nearby-orders.html': [home,['nearby-orders.html','الطلبات القريبة']],
      'technician-order-details.html': [home,['nearby-orders.html','الطلبات القريبة'],['technician-order-details.html','تفاصيل الطلب']],
      'task-execution.html': [home,['nearby-orders.html','الطلبات القريبة'],['task-execution.html','تنفيذ المهمة']],
      'schedule.html': [home,['schedule.html','جدول المواعيد والمهام']],
      'orders-history.html': [home,['orders-history.html','الطلبات السابقة والمهام']],
      'technician-earnings.html': [home,['technician-earnings.html','أرباح الفني']],
      'transactions.html': [home,['technician-earnings.html','أرباح الفني'],['transactions.html','سجل الأرباح والمعاملات']],
      'technician-stats.html': [home,['technician-stats.html','إحصائياتي والأرباح']],
      'technician-settings.html': [home,['technician-settings.html','الملف الشخصي للفني']],
      'about.html': [['index.html','الرئيسية'],['about.html','من نحن']],
      'faq.html': [['index.html','الرئيسية'],['faq.html','الأسئلة الشائعة']],
      'contact.html': [['index.html','الرئيسية'],['contact.html','اتصل بنا']],
      'terms.html': [['index.html','الرئيسية'],['terms.html','الشروط والأحكام']],
      'privacy.html': [['index.html','الرئيسية'],['privacy.html','سياسة الخصوصية']],
      'download-app.html': [home,['download-app.html','حمّل البرنامج الآن']]
    };
  }
  function buildBreadcrumb() {
    var page = document.body.dataset.page || '';
    var route = routesFor(currentRole())[page];
    if (!route) return document.createDocumentFragment();
    var list = el('ol', {className: 'flex items-center gap-2 min-w-max text-sm font-bold text-slate-500'});
    route.forEach(function (item, index) {
      var last = index === route.length - 1;
      var content = last
        ? el('span', {className: 'text-brand-700', attrs: {'aria-current': 'page'}, text: t(item[1])})
        : el('a', {className: 'inline-flex items-center gap-2 transition-all duration-200 ease-out hover:text-brand-700', attrs: {href: item[0]}, text: t(item[1])});
      var li = el('li', {className: 'inline-flex items-center gap-2'}, [content]);
      if (!last) li.appendChild(icon('ri-arrow-left-s-line dir-arrow', 'text-slate-400'));
      list.appendChild(li);
    });
    return el('nav', {className: 'breadcrumb-bar bg-white border-b border-slate-200/80', attrs: {'aria-label': t('مسار التنقل')}}, [
      el('div', {className: 'container-x max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-4 2xl:px-8 py-2 overflow-x-auto'}, [list])
    ]);
  }
  function footerColumn(title, links) {
    return el('nav', {attrs: {'aria-label': t(title)}}, [
      el('h3', {className: 'font-bold text-white mb-4', text: t(title)}),
      el('ul', {className: 'space-y-2 text-slate-300'}, links.map(function (link) {
        return el('li', {}, [el('a', {className: 'inline-flex items-center gap-2 transition-all duration-200 ease-out hover:text-white', attrs: {href: link[0]}, text: t(link[1])})]);
      }))
    ]);
  }
  function buildFooter() {
    var social = [
      ['ri-facebook-circle-line','فيسبوك'],['ri-instagram-line','انستجرام'],['ri-twitter-x-line','تويتر'],
      ['ri-youtube-line','يوتيوب'],['ri-linkedin-box-line','لينكدإن']
    ];
    var intro = el('div', {}, [
      el('div', {className: 'mb-4'}, [brandMark(true)]),
      el('p', {className: 'text-sm text-slate-400 leading-relaxed', text: t('صلح بيتك بضغطة') + '. ' + t('خدمات صيانة منزلية موثوقة في المنصورة ومدن ومراكز محافظة الدقهلية.')}),
      downloadButton('btn btn-primary mt-4 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]'),
      el('div', {className: 'flex gap-2 mt-4', attrs: {'aria-label': t('تابعنا على مواقع التواصل الاجتماعي')}}, social.map(function (item) {
        return el('span', {
          className: 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 cursor-default',
          attrs: {role: 'img', 'aria-label': t(item[1]), title: t(item[1])}
        }, [icon(item[0], 'text-slate-200 text-xl')]);
      }))
    ]);
    var role = currentRole();
    var columns = role === 'customer'
      ? [
          footerColumn('حسابي', [['client-home.html','الرئيسية للعميل'],['client-orders.html','طلباتي'],['notifications.html','الإشعارات'],['profile.html','الملف الشخصي'],['settings.html','الإعدادات']]),
          footerColumn('طلب الصيانة', [['services.html','الخدمات'],['technicians.html','الفنيون'],['booking.html','اطلب صيانة'],['chat.html','المحادثة'],['support.html','الشكاوى والدعم']]),
          footerColumn('الدعم', [['faq.html','أسئلة شائعة'],['contact.html','اتصل بنا'],['terms.html','الشروط والأحكام'],['privacy.html','خصوصية الموقع']])
        ]
      : role === 'technician'
        ? [
            footerColumn('حسابي', [['technician-home.html','الرئيسية للفني'],['notifications.html','الإشعارات'],['technician-settings.html','الملف الشخصي'],['settings.html','الإعدادات']]),
            footerColumn('عملي', [['nearby-orders.html','الطلبات القريبة'],['schedule.html','جدول المواعيد'],['orders-history.html','الطلبات السابقة'],['technician-earnings.html','الأرباح'],['transactions.html','المعاملات'],['technician-stats.html','الإحصائيات'],['chat.html','المحادثة']]),
            footerColumn('الدعم', [['faq.html','أسئلة شائعة'],['contact.html','اتصل بنا'],['terms.html','الشروط والأحكام'],['privacy.html','خصوصية الموقع']])
          ]
        : [
            footerColumn('شركتنا', [['about.html','من نحن'],['download-app.html','حمّل البرنامج الآن'],['contact.html','اتصل بنا']]),
            footerColumn('ابدأ الآن', [['account-type.html','إنشاء حساب'],['register-client.html','أنا عميل'],['register-technician.html','انضم كفني'],['login.html','تسجيل الدخول']]),
            footerColumn('الدعم', [['faq.html','أسئلة شائعة'],['contact.html','اتصل بنا'],['terms.html','الشروط والأحكام'],['privacy.html','خصوصية الموقع']])
          ];
    return el('footer', {className: 'site-footer bg-slate-900 text-slate-200'}, [
      el('div', {className: 'container-x max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-4 2xl:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6'},
        [intro].concat(columns)),
      el('div', {className: 'border-t border-white/10'}, [
        el('div', {className: 'container-x max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-4 2xl:px-8 py-6 text-sm text-slate-400 flex flex-wrap gap-2 justify-between'}, [
          el('span', {text: t('© 2026 كليك فني — جميع الحقوق محفوظة')}),
          el('span', {text: t(currentRole() ? 'للمساعدة تواصل معنا من صفحة الدعم أو المحادثة المباشرة' : 'للمساعدة تواصل معنا من صفحة اتصل بنا')})
        ])
      ])
    ]);
  }
  function buildBottomNav() {
    var page = document.body.dataset.page || '';
    var role = currentRole();
    var links = role === 'customer'
      ? [['client-home.html','ri-home-5-line','الرئيسية'],['services.html','ri-tools-line','الخدمات'],
         ['booking.html','ri-add-circle-line','اطلب'],['client-orders.html','ri-file-list-3-line','طلباتي'],
         ['profile.html','ri-user-line','الملف الشخصي']]
      : role === 'technician'
        ? [['technician-home.html','ri-home-5-line','الرئيسية'],['nearby-orders.html','ri-map-pin-line','الطلبات'],
           ['schedule.html','ri-calendar-line','المواعيد'],['technician-earnings.html','ri-wallet-3-line','الأرباح'],
           ['technician-settings.html','ri-user-line','الملف الشخصي']]
        : [['index.html','ri-home-5-line','الرئيسية'],['download-app.html','ri-download-cloud-2-line','حمّل البرنامج'],
           ['login.html','ri-login-circle-line','تسجيل الدخول'],['account-type.html','ri-user-add-line','إنشاء حساب']];
    return el('nav', {className: 'bottom-nav', attrs: {'aria-label': t('القائمة')}}, links.map(function (link) {
      return el('a', {
        className: page === link[0] ? 'active' : '',
        attrs: {href: link[0], 'aria-current': page === link[0] ? 'page' : null}
      }, [
        el('span', {className: 'bottom-nav__icon'}, [icon(link[1], page === link[0] ? 'text-brand-600' : 'text-slate-400')]),
        el('span', {text: t(link[2])})
      ]);
    }));
  }

  var modalState = null;
  function closeModal() {
    if (!modalState) return;
    var state = modalState;
    modalState = null;
    state.backdrop.classList.remove('is-open');
    document.removeEventListener('keydown', state.onKeydown, true);
    setTimeout(function () {
      state.backdrop.remove();
      if (state.opener && document.contains(state.opener)) state.opener.focus();
    }, 200);
  }
  function openModal(options) {
    closeModal();
    options = options || {};
    var opener = document.activeElement;
    var titleId = 'modal-title-' + Date.now();
    var closeButton = el('button', {
      className: 'inline-flex items-center justify-center w-10 h-10 rounded-full border border-slate-200 bg-white transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button', 'aria-label': t('إغلاق')}
    }, [icon('ri-close-line', 'text-slate-500 text-xl')]);
    var body = el('div', {className: 'mt-4'});
    if (options.body instanceof Node) body.appendChild(options.body);
    else body.appendChild(el('p', {className: 'muted', text: t(options.body || '')}));
    var cancelButton = el('button', {
      className: 'btn btn-outline transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button'}, text: t(options.cancelText || 'إلغاء')
    });
    var confirmButton = el('button', {
      className: 'btn ' + (options.danger ? 'btn-danger' : 'btn-primary') + ' transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button'}, text: t(options.confirmText || 'تأكيد')
    });
    var panel = el('section', {
      className: 'modal-panel p-6',
      attrs: {role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId}
    }, [
      el('div', {className: 'flex items-start justify-between gap-6'}, [
        el('h2', {className: 'font-bold text-slate-900 text-xl', attrs: {id: titleId}, text: t(options.title || 'تأكيد')}),
        closeButton
      ]),
      body,
      el('div', {className: 'flex flex-wrap justify-end gap-2 mt-6'}, [cancelButton, confirmButton])
    ]);
    var backdrop = el('div', {className: 'modal-backdrop'}, [panel]);
    function focusable() {
      return Array.prototype.slice.call(panel.querySelectorAll('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])'))
        .filter(function (node) { return node.offsetParent !== null; });
    }
    function onKeydown(event) {
      if (event.key === 'Escape') { event.preventDefault(); closeModal(); return; }
      if (event.key !== 'Tab') return;
      var items = focusable();
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    modalState = {backdrop: backdrop, opener: opener, onKeydown: onKeydown};
    closeButton.addEventListener('click', closeModal);
    cancelButton.addEventListener('click', closeModal);
    backdrop.addEventListener('click', function (event) { if (event.target === backdrop) closeModal(); });
    confirmButton.addEventListener('click', function () {
      var result = options.onConfirm && options.onConfirm(confirmButton);
      if (result && typeof result.then === 'function') {
        window.Dom.setBusy(confirmButton, true);
        result.then(closeModal).catch(function (error) {
          window.Dom.setBusy(confirmButton, false);
          toast(error.message || 'حدث خطأ', true);
        });
      } else closeModal();
    });
    document.body.appendChild(backdrop);
    document.addEventListener('keydown', onKeydown, true);
    requestAnimationFrame(function () {
      backdrop.classList.add('is-open');
      var firstInput = panel.querySelector('input,select,textarea');
      (firstInput || confirmButton).focus();
    });
    return backdrop;
  }

  var notificationCountPromise = null;
  function updateNotificationCount() {
    var badges = document.querySelectorAll('.notification-count');
    if (!badges.length) return;
    var token = null;
    try { token = localStorage.getItem(window.APP_CONFIG.TOKEN_KEY); } catch (error) { token = null; }
    if (!token || !window.Api || !window.Api.isConfigured()) {
      badges.forEach(function (badge) { badge.classList.add('hidden'); badge.textContent = ''; });
      return;
    }
    if (!notificationCountPromise) {
      notificationCountPromise = window.Api.get('/notifications/unread-count').then(function (result) {
        var count = typeof result === 'number' ? result : Number(result && (result.count !== undefined ? result.count : result.unreadCount));
        return isNaN(count) ? 0 : count;
      }).catch(function () { return 0; });
    }
    notificationCountPromise.then(function (count) {
      document.querySelectorAll('.notification-count').forEach(function (badge) {
        badge.textContent = count > 0 ? String(count) : '';
        badge.classList.toggle('hidden', !(count > 0));
      });
    });
  }

  function renderMaintenanceScene() {
    var scene = document.querySelector('.maintenance-scene');
    var page = document.body.dataset.page || 'index.html';
    var variant = /technician|nearby|schedule|earnings|transactions|orders-history/.test(page) ? 'technician'
      : /client|services|booking|payment|tracking|support|rating|profile/.test(page) ? 'client' : 'public';
    if (!scene) {
      scene = el('div', {className: 'maintenance-scene', attrs: {'aria-hidden': 'true'}});
      [
        ['scene-gear scene-gear--one', 'ri-settings-3-line'],
        ['scene-gear scene-gear--two', 'ri-settings-4-line'],
        ['scene-tool scene-tool--one', 'ri-tools-line'],
        ['scene-tool scene-tool--two', 'ri-drop-line'],
        ['scene-tool scene-tool--three', 'ri-plug-line'],
        ['scene-tool scene-tool--four', 'ri-temp-cold-line'],
        ['scene-tool scene-tool--five', 'ri-home-5-line'],
        ['scene-route scene-route--one', 'ri-route-line'],
        ['scene-route scene-route--two', 'ri-pulse-line']
      ].forEach(function (item) {
        scene.appendChild(el('span', {className: item[0]}, [icon(item[1], '')]));
      });
      document.body.insertBefore(scene, document.body.firstChild);
    }
    scene.dataset.variant = variant;
  }
  function renderChrome(restoreLanguageFocus) {
    renderMaintenanceScene();
    var headerSlot = document.getElementById('site-header');
    var footerSlot = document.getElementById('site-footer');
    var bottomSlot = document.getElementById('bottom-nav');
    if (headerSlot) { window.Dom.clear(headerSlot); headerSlot.appendChild(buildHeader()); headerSlot.appendChild(buildBreadcrumb()); }
    if (footerSlot) { window.Dom.clear(footerSlot); footerSlot.appendChild(buildFooter()); }
    if (bottomSlot) { window.Dom.clear(bottomSlot); bottomSlot.appendChild(buildBottomNav()); }
    if (!document.querySelector('.skip-link')) {
      var skip = el('a', {className: 'skip-link', attrs: {href: '#main-content'}, text: t('تخطي إلى المحتوى')});
      document.body.insertBefore(skip, document.body.firstChild);
    } else {
      document.querySelector('.skip-link').textContent = t('تخطي إلى المحتوى');
    }
    updateNotificationCount();
    document.querySelectorAll('.hero-wave').forEach(function (hero) {
      if (hero.querySelector('.hero-float')) return;
      [['hero-float hero-float--1', 'ri-tools-line'], ['hero-float hero-float--2', 'ri-flashlight-line'], ['hero-float hero-float--3', 'ri-snowy-line']]
        .forEach(function (item) {
          hero.appendChild(el('span', {className: item[0], attrs: {'aria-hidden': 'true'}}, [icon(item[1], '')]));
        });
    });
    if (restoreLanguageFocus) {
      var button = document.querySelector('[data-language="' + window.I18n.getLanguage() + '"]');
      if (button) button.focus();
    }
  }

  window.UI = {
    money: money,
    toast: toast,
    statusBadge: statusBadge,
    stars: stars,
    openModal: openModal,
    closeModal: closeModal,
    renderChrome: renderChrome
  };

  document.addEventListener('notifications-count-refresh', function () {
    notificationCountPromise = null;
    updateNotificationCount();
  });
  document.addEventListener('notifications-updated', function () {
    notificationCountPromise = null;
    updateNotificationCount();
  });
  var scrollTicking = false;
  window.addEventListener('scroll', function () {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(function () {
      var header = document.querySelector('.site-header');
      if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
      scrollTicking = false;
    });
  }, {passive: true});
  document.addEventListener('DOMContentLoaded', function () { renderChrome(false); });
  document.addEventListener('languagechange', function () { renderChrome(true); });
})();
