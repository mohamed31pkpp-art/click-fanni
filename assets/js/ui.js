/* Shared UI components built exclusively with safe DOM APIs.
   Header, footer, bottom navigation, toast, badges and modal live here. */
(function () {
  'use strict';
  var el = window.Dom.el;
  var append = window.Dom.append;
  var icon = window.Dom.icon;
  var t = function (source) { return window.I18n.t(source); };

  function currentUser() {
    try { return JSON.parse(localStorage.getItem(window.APP_CONFIG.USER_KEY) || 'null'); }
    catch (error) { return null; }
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
    var classes = {new:'badge-orange',accepted:'',in_progress:'badge-orange',completed:'badge-green',cancelled:'badge-red',rejected:'badge-red',pending:'badge-orange'};
    var labels = {new:'جديد',accepted:'مقبول',in_progress:'قيد التنفيذ',completed:'مكتمل',cancelled:'ملغي',rejected:'مرفوض',pending:'قيد المعالجة'};
    return el('span', {className: 'badge ' + (classes[status] || 'badge-gray'), text: t(label || labels[status] || status || '')});
  }
  function stars(rating) {
    return el('span', {className: 'inline-flex items-center gap-2 font-bold text-slate-900'}, [
      icon('ri-star-fill', 'text-amber-500'),
      document.createTextNode(String(rating))
    ]);
  }

  function navLink(href, label, page, className) {
    var active = page === href;
    return el('a', {
      className: (className || 'inline-flex items-center gap-2 transition-all duration-200 ease-out hover:text-brand-600') + (active ? ' text-brand-700' : ''),
      attrs: {href: href, 'aria-current': active ? 'page' : null},
      text: t(label)
    });
  }
  function languageControl() {
    function button(language, label) {
      var active = window.I18n.getLanguage() === language;
      return el('button', {
        className: 'px-2 sm:px-3 py-2 rounded-full text-sm font-bold transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98] ' + (active ? 'bg-brand-600 text-white' : 'text-slate-600'),
        attrs: {type: 'button', 'aria-pressed': active ? 'true' : 'false', 'aria-label': t('اختيار اللغة') + ': ' + label},
        dataset: {language: language},
        text: label,
        on: {click: function () { window.I18n.setLanguage(language); }}
      });
    }
    return el('div', {
      className: 'inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1',
      attrs: {role: 'group', 'aria-label': t('اختيار اللغة')}
    }, [icon('ri-global-line', 'hidden min-[420px]:inline-block text-slate-500 ms-1'), button('ar', 'عربي'), button('en', 'EN')]);
  }
  function authControls(user, compact) {
    if (!user) {
      return [
        el('a', {className: 'font-bold text-brand-700 inline-flex items-center gap-2 transition-all duration-200 ease-out hover:text-brand-600', attrs: {href: 'login.html'}, text: t('تسجيل الدخول')}),
        el('a', {className: 'btn btn-primary !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]', attrs: {href: 'account-type.html'}, text: t('إنشاء حساب')})
      ];
    }
    var home = user.role === 'admin' ? 'admin-dashboard.html' : (user.role === 'technician' ? 'technician-home.html' : 'client-orders.html');
    return [
      el('a', {className: 'btn btn-outline !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]', attrs: {href: home}}, [
        icon('ri-user-line', 'text-slate-500'), document.createTextNode(user.name || t('حسابي'))
      ]),
      el('button', {
        className: 'btn ' + (compact ? 'btn-outline' : 'btn-primary') + ' !py-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
        attrs: {type: 'button'}, dataset: {action: 'logout'}
      }, [icon('ri-logout-box-r-line', compact ? 'text-slate-500' : 'text-white'), document.createTextNode(t('خروج'))])
    ];
  }
  function downloadButton(className) {
    var page = document.body.dataset.page || '';
    return el('a', {
      className: className + (page === 'download-app.html' ? ' !bg-brand-600 !text-white !border-brand-600' : ''),
      attrs: {href: 'download-app.html', 'aria-current': page === 'download-app.html' ? 'page' : null}
    }, [icon('ri-download-cloud-2-line', page === 'download-app.html' ? 'text-white' : 'text-slate-500'), document.createTextNode(t('حمّل البرنامج الآن'))]);
  }
  function brandMark(dark) {
    return el('div', {className: 'brand-static flex items-center gap-2 shrink-0 cursor-default select-none', attrs: {'aria-label': t('كليك فني') + ' — ' + t('صلح بيتك بضغطة')}}, [
      el('img', {className: 'w-10 h-10 sm:w-12 sm:h-12 aspect-square rounded-2xl object-cover shadow-sm', attrs: {src: window.ClickFanniLogoDataUri || 'data:,', alt: t('شعار كليك فني')}}),
      el('span', {className: 'leading-tight max-[359px]:hidden'}, [
        el('b', {className: 'text-lg sm:text-xl block ' + (dark ? 'text-white' : 'text-slate-900'), text: t('كليك فني')}),
        el('span', {className: 'brand-slogan hidden min-[420px]:block text-xs sm:text-sm font-bold ' + (dark ? 'text-blue-100' : 'text-brand-600'), text: t('صلح بيتك بضغطة')})
      ])
    ]);
  }
  function buildHeader() {
    var page = document.body.dataset.page || '';
    var user = currentUser();
    var links = [['index.html','الرئيسية'],['services.html','الخدمات'],['technicians.html','الفنيون'],['booking.html','اطلب صيانة'],['offers.html','العروض']];
    var mobileLinks = links.concat([['faq.html','الأسئلة الشائعة'],['notifications.html','الإشعارات'],['register-technician.html','انضم كفني']]);
    var desktopNav = el('nav', {className: 'hidden xl:flex items-center gap-1 2xl:gap-4 mx-auto font-bold text-slate-700 text-sm whitespace-nowrap', attrs: {'aria-label': t('القائمة')}},
      links.map(function (link) { return navLink(link[0], link[1], page); }));
    var notification = el('a', {
      className: 'relative hidden sm:inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-full border border-slate-200 bg-white transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {href: 'notifications.html', 'aria-label': t('الإشعارات'), 'aria-current': page === 'notifications.html' ? 'page' : null}
    }, [
      icon('ri-notification-3-line', 'text-slate-500 text-xl'),
      el('span', {className: 'notification-count absolute -top-1 -start-1 bg-brand-600 text-white text-[10px] leading-4 rounded-full px-1 hidden', attrs: {'aria-hidden': 'true'}})
    ]);
    var mobilePanelId = 'mobile-navigation';
    var mobileButton = el('button', {
      className: 'xl:hidden inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-full border border-slate-200 bg-white transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]',
      attrs: {type: 'button', 'aria-label': t('القائمة'), 'aria-expanded': 'false', 'aria-controls': mobilePanelId}
    }, [icon('ri-menu-line', 'text-slate-600 text-xl')]);
    var mobileAuth = el('div', {className: 'grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80'});
    authControls(user, true).forEach(function (node) {
      node.classList.remove('hidden', 'md:inline-flex');
      node.classList.add('justify-center', 'text-center');
      mobileAuth.appendChild(node);
    });
    var mobilePanel = el('nav', {
      className: 'dropdown-panel xl:hidden absolute inset-inline-4 top-[calc(100%+0.5rem)] z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 shadow-md',
      attrs: {id: mobilePanelId, 'aria-label': t('القائمة')}
    }, [
      downloadButton('btn btn-primary w-full mb-2 transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]'),
      el('div', {className: 'grid gap-1 font-bold text-slate-700'},
        mobileLinks.map(function (link) { return navLink(link[0], link[1], page, 'flex items-center gap-2 rounded-xl px-4 py-2 transition-all duration-200 ease-out hover:bg-slate-50'); })),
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
    mobileButton.addEventListener('click', function () {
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
    var actions = el('div', {className: 'header-actions ms-auto xl:ms-0 flex items-center gap-2 shrink-0'}, [
      downloadButton('btn btn-outline hidden lg:inline-flex !min-h-11 !px-4 !py-2 whitespace-nowrap transition-all duration-200 ease-out hover:brightness-95 active:scale-[0.98]'),
      notification,
      languageControl(),
      mobileButton
    ]);
    authControls(user, false).forEach(function (node) {
      node.classList.add('hidden', 'md:inline-flex', 'whitespace-nowrap');
      actions.appendChild(node);
    });
    return el('header', {className: 'site-header sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-sm'}, [
      el('div', {className: 'container-x max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 relative flex items-center gap-2'}, [brandMark(false), desktopNav, actions, mobilePanel])
    ]);
  }
  var ROUTES = {
    'services.html': [['index.html','الرئيسية'],['services.html','الخدمات']],
    'service-details.html': [['index.html','الرئيسية'],['services.html','الخدمات'],['service-details.html','تفاصيل الخدمة']],
    'technicians.html': [['index.html','الرئيسية'],['technicians.html','الفنيون']],
    'technician-profile.html': [['index.html','الرئيسية'],['technicians.html','الفنيون'],['technician-profile.html','ملف الفني']],
    'booking.html': [['index.html','الرئيسية'],['services.html','الخدمات'],['booking.html','إنشاء طلب صيانة']],
    'location.html': [['index.html','الرئيسية'],['booking.html','إنشاء طلب صيانة'],['location.html','تحديد موقع الخدمة']],
    'payment.html': [['index.html','الرئيسية'],['booking.html','إنشاء طلب صيانة'],['payment.html','اختيار وسيلة الدفع']],
    'invoice.html': [['index.html','الرئيسية'],['client-orders.html','طلباتي'],['invoice.html','تفاصيل الفاتورة']],
    'tracking.html': [['index.html','الرئيسية'],['client-orders.html','طلباتي'],['tracking.html','تتبع الفني']],
    'rating.html': [['index.html','الرئيسية'],['client-orders.html','طلباتي'],['rating.html','تقييم الفني والخدمة']],
    'support.html': [['index.html','الرئيسية'],['support.html','الشكاوى والدعم الفني']],
    'account-type.html': [['welcome.html','أهلًا بك في كليك فني'],['account-type.html','اختر نوع الحساب']],
    'register-client.html': [['account-type.html','اختر نوع الحساب'],['register-client.html','تسجيل حساب عميل']],
    'register-technician.html': [['account-type.html','اختر نوع الحساب'],['register-technician.html','تسجيل حساب فني']],
    'login.html': [['index.html','الرئيسية'],['login.html','تسجيل الدخول']],
    'forgot-password.html': [['login.html','تسجيل الدخول'],['forgot-password.html','استعادة كلمة المرور']],
    'client-orders.html': [['index.html','الرئيسية'],['client-orders.html','طلباتي']],
    'client-order-details.html': [['client-orders.html','طلباتي'],['client-order-details.html','تفاصيل طلبي']],
    'chat.html': [['client-orders.html','طلباتي'],['chat.html','المحادثة']],
    'notifications.html': [['index.html','الرئيسية'],['notifications.html','مركز الإشعارات']],
    'profile.html': [['index.html','الرئيسية'],['profile.html','حسابي']],
    'settings.html': [['profile.html','حسابي'],['settings.html','الإعدادات']],
    'technician-home.html': [['index.html','الرئيسية'],['technician-home.html','الرئيسية للفني']],
    'nearby-orders.html': [['technician-home.html','الرئيسية للفني'],['nearby-orders.html','الطلبات القريبة']],
    'technician-order-details.html': [['nearby-orders.html','الطلبات القريبة'],['technician-order-details.html','تفاصيل الطلب']],
    'task-execution.html': [['technician-order-details.html','تفاصيل الطلب'],['task-execution.html','تنفيذ المهمة']],
    'schedule.html': [['technician-home.html','الرئيسية للفني'],['schedule.html','جدول المواعيد والمهام']],
    'orders-history.html': [['technician-home.html','الرئيسية للفني'],['orders-history.html','تاريخ الطلبات والمهام']],
    'technician-earnings.html': [['technician-home.html','الرئيسية للفني'],['technician-earnings.html','أرباح الحرفي']],
    'transactions.html': [['technician-earnings.html','أرباح الحرفي'],['transactions.html','سجل الأرباح والمعاملات']],
    'technician-stats.html': [['technician-home.html','الرئيسية للفني'],['technician-stats.html','إحصائياتي والأرباح']],
    'technician-settings.html': [['technician-home.html','الرئيسية للفني'],['technician-settings.html','ملف وإعدادات الفني']],
    'admin-dashboard.html': [['index.html','الرئيسية'],['admin-dashboard.html','لوحة تحكم الإدارة']],
    'admin-technicians.html': [['admin-dashboard.html','لوحة تحكم الإدارة'],['admin-technicians.html','إدارة الفنيين']],
    'admin-users.html': [['admin-dashboard.html','لوحة تحكم الإدارة'],['admin-users.html','إدارة المستخدمين']],
    'admin-services.html': [['admin-dashboard.html','لوحة تحكم الإدارة'],['admin-services.html','إدارة الخدمات والتخصصات']],
    'admin-orders.html': [['admin-dashboard.html','لوحة تحكم الإدارة'],['admin-orders.html','مراقبة طلبات الصيانة']],
    'admin-complaints.html': [['admin-dashboard.html','لوحة تحكم الإدارة'],['admin-complaints.html','إدارة الشكاوى']],
    'admin-reports.html': [['admin-dashboard.html','لوحة تحكم الإدارة'],['admin-reports.html','تقارير الإدارة']],
    'about.html': [['index.html','الرئيسية'],['about.html','من نحن']],
    'faq.html': [['index.html','الرئيسية'],['faq.html','الأسئلة الشائعة']],
    'offers.html': [['index.html','الرئيسية'],['offers.html','العروض']],
    'contact.html': [['index.html','الرئيسية'],['contact.html','اتصل بنا']],
    'terms.html': [['index.html','الرئيسية'],['terms.html','الشروط والأحكام']],
    'privacy.html': [['index.html','الرئيسية'],['privacy.html','سياسة الخصوصية']],
    'download-app.html': [['index.html','الرئيسية'],['download-app.html','حمّل البرنامج الآن']],
    'sitemap.html': [['index.html','الرئيسية'],['sitemap.html','خريطة الموقع']]
  };
  function buildBreadcrumb() {
    var page = document.body.dataset.page || '';
    var route = ROUTES[page];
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
      el('div', {className: 'container-x max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 overflow-x-auto'}, [list])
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
    return el('footer', {className: 'bg-slate-900 text-slate-200'}, [
      el('div', {className: 'container-x max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-5 gap-6'}, [
        intro,
        footerColumn('شركتنا', [['about.html','من نحن'],['register-technician.html','انضم كفني'],['offers.html','العروض'],['sitemap.html','خريطة الموقع']]),
        footerColumn('الخدمات الشائعة', [['services.html?category=سباكة','سباكة'],['services.html?category=كهرباء','كهرباء'],['services.html?category=تكييف','تكييف'],['services.html?category=نجارة','نجارة']]),
        footerColumn('مناطق الخدمة', [
          ['services.html?location=university-district','حي الجامعة'],
          ['services.html?location=new-toriel','توريل الجديدة'],
          ['services.html?location=talkha','طلخا'],
          ['services.html?location=meet-ghamr','ميت غمر'],
          ['index.html#service-coverage','كل مناطق الخدمة']
        ]),
        footerColumn('الدعم', [['faq.html','أسئلة شائعة'],['support.html','الشكاوى والدعم'],['contact.html','اتصل بنا'],['terms.html','الشروط والأحكام'],['privacy.html','خصوصية الموقع']])
      ]),
      el('div', {className: 'border-t border-white/10'}, [
        el('div', {className: 'container-x max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-sm text-slate-400 flex flex-wrap gap-2 justify-between'}, [
          el('span', {text: t('© 2026 كليك فني — جميع الحقوق محفوظة')}),
          el('span', {text: t('للمساعدة تواصل معنا من صفحة الدعم أو المحادثة المباشرة')})
        ])
      ])
    ]);
  }
  function buildBottomNav() {
    var page = document.body.dataset.page || '';
    var links = [
      ['index.html','ri-home-5-line','الرئيسية'],['services.html','ri-tools-line','الخدمات'],
      ['booking.html','ri-add-circle-line','اطلب'],['notifications.html','ri-notification-3-line','الإشعارات'],
      ['profile.html','ri-user-line','حسابي']
    ];
    return el('nav', {className: 'bottom-nav', attrs: {'aria-label': t('القائمة')}}, links.map(function (link) {
      return el('a', {
        className: page === link[0] ? 'active' : '',
        attrs: {href: link[0], 'aria-current': page === link[0] ? 'page' : null}
      }, [icon(link[1], page === link[0] ? 'text-brand-600' : 'text-slate-400'), document.createTextNode(t(link[2]))]);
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

  function renderChrome(restoreLanguageFocus) {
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

  document.addEventListener('DOMContentLoaded', function () { renderChrome(false); });
  document.addEventListener('languagechange', function () { renderChrome(true); });
})();
