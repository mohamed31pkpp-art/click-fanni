/* ============================================================
   Temporary presentation adapter.
   This file is intentionally isolated from the DOM and from the
   real API contract. It is used only when APP_CONFIG.DEMO_MODE
   is true. Setting DEMO_MODE to false in config.js disables it
   completely; api.js then uses real fetch requests with no demo
   fallback. Demo state lives only in this browser's localStorage.
   Passwords are hashed only to avoid plain text in the demo DB;
   this is not production authentication and nothing is sent to a
   server while demo mode is enabled.
   Dashboard copy: identical shared database/collections as the
   public site, plus the Admin-only routes at the end of this
   file. The public site copy has no admin routes and rejects
   the Admin role at login.
   ============================================================ */
(function () {
  'use strict';

  var cfg = window.APP_CONFIG || {};
  var DB_KEY = cfg.DEMO_DB_KEY || 'clickFanniDemoDB_v1';
  var DB_VERSION = 1;
  var CATEGORIES = ['سباكة', 'كهرباء', 'تكييف', 'نجارة', 'أجهزة منزلية', 'دهانات', 'تنظيف'];
  var WALLET_METHODS = ['vodafone_cash', 'orange_cash', 'etisalat_cash', 'we_pay'];
  var PAYMENT_METHODS = ['cash'].concat(WALLET_METHODS, ['instapay']);
  var PAYOUT_METHODS = WALLET_METHODS.concat(['instapay', 'bank_transfer']);
  var LEGACY_PAYMENT_METHOD = ['fa', 'wry'].join('');
  var EXPERIENCE_VALUES = [0, 1, 4, 8, 13];
  var STATUS_AR = {
    pending: 'تم إرسال الطلب', accepted: 'تم قبول الطلب', on_the_way: 'الفني في الطريق',
    completed: 'اكتملت الصيانة', rejected: 'مرفوض', cancelled: 'الطلب ملغي'
  };
  var ACCOUNTS = {
    customer: {email: 'customer@clickfanni.demo', password: '123456', role: 'Customer'},
    technician: {email: 'technician@clickfanni.demo', password: '123456', role: 'Technician'},
    admin: {email: 'admin@clickfanni.demo', password: '123456', role: 'Admin'}
  };

  function isEnabled() { return Boolean(cfg.DEMO_MODE); }
  function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
  function nowIso() { return new Date().toISOString(); }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function isoOffsetHours(hours) { return new Date(Date.now() + hours * 3600000).toISOString(); }
  function dateOffset(days) {
    var date = new Date();
    date.setDate(date.getDate() + days);
    var month = String(date.getMonth() + 1).padStart(2, '0');
    var day = String(date.getDate()).padStart(2, '0');
    return date.getFullYear() + '-' + month + '-' + day;
  }
  function fail(message, status) {
    var error = new Error(message);
    error.status = status || 400;
    throw error;
  }
  function text(value) { return String(value === null || value === undefined ? '' : value).trim(); }
  function lower(value) { return text(value).toLowerCase(); }
  function digits(value) { return text(value).replace(/\D/g, ''); }
  function numberValue(value, fallback) {
    var number = Number(value);
    return isFinite(number) ? number : (fallback || 0);
  }
  function boolValue(value) {
    return value === true || value === 'true' || value === 'on' || value === 1 || value === '1';
  }
  function asArray(value) {
    if (Array.isArray(value)) return value;
    if (value === null || value === undefined || value === '') return [];
    return [value];
  }
  function hashPassword(password, salt) {
    var input = String(salt || '') + '::' + String(password || '');
    var hash = 2166136261;
    for (var i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return 'demo-' + (hash >>> 0).toString(16);
  }
  function passwordHashFor(password) { return hashPassword(password, 'clickfanni-demo-account'); }
  function verifyPassword(user, password) {
    return user.passwordHash === passwordHashFor(password) ||
      user.passwordHash === hashPassword(password, user.email);
  }
  function maskedNationalId(value) {
    var national = digits(value);
    return national ? '**********' + national.slice(-4) : '';
  }
  function locationIds() {
    return window.Locations && Array.isArray(window.Locations.all)
      ? window.Locations.all.map(function (location) { return location.id; }) : [];
  }
  function validLocation(id) {
    return Boolean(window.Locations && window.Locations.find(id));
  }
  function checklistFor(category) {
    var common = ['فحص مكان العمل', 'تحديد سبب المشكلة', 'تنفيذ الإصلاح', 'اختبار النتيجة وتنظيف المكان'];
    var specific = {
      'سباكة': ['غلق مصدر المياه عند الحاجة', 'فحص التسريب والوصلات', 'تنفيذ الإصلاح أو الاستبدال', 'فتح المياه واختبار التسريب'],
      'كهرباء': ['فصل التيار عن الدائرة', 'فحص الأسلاك والقواطع', 'تنفيذ الإصلاح بأمان', 'إعادة التيار واختبار التشغيل'],
      'تكييف': ['فحص الفلاتر والوحدة الداخلية', 'قياس التبريد والغاز', 'تنظيف أو إصلاح العطل', 'تشغيل التكييف واختبار التبريد'],
      'نجارة': ['معاينة القطعة والمقاسات', 'تجهيز الخشب والإكسسوارات', 'تنفيذ التركيب أو الإصلاح', 'ضبط الحركة والتشطيب'],
      'أجهزة منزلية': ['فحص الجهاز وتشخيص العطل', 'اختبار القطع الكهربائية', 'استبدال أو إصلاح القطعة', 'تشغيل الجهاز واختبار النتيجة'],
      'دهانات': ['حماية الأرضيات والأثاث', 'معالجة الشروخ والرطوبة', 'دهان الطبقة الأساسية والنهائية', 'مراجعة التشطيب وتنظيف المكان'],
      'تنظيف': ['تجهيز أدوات ومواد التنظيف', 'تنظيف الأسطح والأرضيات', 'تعقيم الحمامات والمطبخ', 'مراجعة النتيجة مع العميل']
    };
    return (specific[category] || common).slice();
  }

  function seedUser(user) {
    user.name = user.fullName;
    user.passwordHash = passwordHashFor(user.password || '123456');
    delete user.password;
    user.createdAt = user.createdAt || isoOffsetHours(-24 * (90 + Number(user.id || 1) * 7));
    user.accountStatus = user.accountStatus || 'active';
    if (user.role === 'Technician') {
      user.identityStatus = user.identityStatus || (user.verified ? 'verified' : 'pending');
      user.bio = user.bio || user.desc || user.skills || '';
      user.payoutMethods = user.payoutMethods || {
        vodafoneCash: user.phone || '', orangeCash: '', etisalatCash: '', wePay: '', instapay: user.phone || '',
        bankName: '', bankAccount: '', accountHolderName: user.fullName || ''
      };
    }
    user.settings = user.settings || {
      orderNotifications: true, smsNotifications: false,
      language: 'ar', defaultLocationId: user.locationId
    };
    return user;
  }
  function seedService(id, name, category, desc, icon, basePrice, rating, duration, orders, locationId, includes) {
    return {
      id: id, name: name, category: category, desc: desc, icon: icon,
      basePrice: basePrice, price: basePrice, rating: rating, duration: duration,
      orders: orders, locationId: locationId, serviceAreaIds: locationIds(), includes: includes, isActive: true
    };
  }
  function seedOrder(db, data) {
    var service = db.services.find(function (item) { return item.id === data.serviceId; }) || {};
    var technician = db.users.find(function (item) { return item.id === data.technicianId; });
    var servicePrice = data.servicePrice || service.basePrice || (technician && technician.basePrice) || 300;
    var extraCost = data.extraCost || 0;
    return {
      id: data.id,
      customerId: data.customerId,
      requestType: data.requestType || (data.technicianId ? 'direct' : 'public'),
      directTechnicianId: data.directTechnicianId || ((data.requestType === 'direct' || (!data.requestType && data.technicianId)) ? data.technicianId : null),
      technicianId: data.technicianId || null,
      TechnicianId: data.technicianId || null,
      acceptedOfferId: data.acceptedOfferId || null,
      serviceId: data.serviceId || '',
      service: data.service || service.name || data.category,
      category: data.category || service.category,
      desc: data.desc,
      description: data.desc,
      preferredTimeNote: data.preferredTimeNote || '',
      photoName: data.photoName || '',
      photoThumb: '',
      locationId: data.locationId,
      address: data.address,
      date: data.date,
      time: data.time,
      paymentMethod: data.paymentMethod || 'cash',
      paymentStatus: data.paymentStatus || 'pending',
      walletPhone: data.walletPhone || '',
      servicePrice: servicePrice,
      extraCost: extraCost,
      extraDesc: data.extraDesc || '',
      total: servicePrice + extraCost,
      minPrice: Math.round(servicePrice * 0.85),
      maxPrice: Math.round(servicePrice * 1.2),
      distance: data.distance || 2.5,
      rating: data.customerRating || 4.8,
      urgent: Boolean(data.urgent),
      status: data.status,
      checklist: checklistFor(data.category || service.category),
      executionReport: data.executionReport || '',
      beforePhotoName: '', afterPhotoName: '', beforePhotoThumb: '', afterPhotoThumb: '',
      reviewed: Boolean(data.reviewed),
      confirmed: Boolean(data.confirmed),
      earningRecorded: Boolean(data.earningRecorded),
      rejectedBy: [],
      createdAt: data.createdAt || isoOffsetHours(-24),
      acceptedAt: data.acceptedAt || ((['accepted', 'on_the_way', 'completed'].indexOf(data.status) !== -1 || (data.status === 'cancelled' && data.technicianId)) ? (data.updatedAt || data.createdAt || isoOffsetHours(-23)) : ''),
      onTheWayAt: data.onTheWayAt || (['on_the_way', 'completed'].indexOf(data.status) !== -1 ? (data.updatedAt || data.createdAt || isoOffsetHours(-22)) : ''),
      completedAt: data.completedAt || (data.status === 'completed' ? (data.updatedAt || data.createdAt || isoOffsetHours(-21)) : ''),
      cancelledAt: data.cancelledAt || (data.status === 'cancelled' ? (data.updatedAt || data.createdAt || isoOffsetHours(-20)) : ''),
      cancellationReason: data.cancellationReason || '',
      cancelledFromStatus: data.cancelledFromStatus || (data.status === 'cancelled' ? (data.technicianId ? 'accepted' : 'pending') : ''),
      updatedAt: data.updatedAt || data.createdAt || isoOffsetHours(-24)
    };
  }

  function createSeed() {
    var db = {
      version: DB_VERSION,
      dispatchExamplesVersion: 1,
      adminExamplesVersion: 1,
      settings: {platformCommissionRate: 0.05, paymentMethods: PAYMENT_METHODS.slice(), updatedAt: nowIso()},
      instanceId: 'demo-' + Date.now() + '-' + Math.random().toString(16).slice(2),
      createdAt: nowIso(),
      sequences: {user: 100, order: 2000, offer: 3003, notification: 5011, message: 7000, complaint: 8000, transaction: 9008, payment: 10000, review: 11000, contact: 12000, withdrawal: 13002, reschedule: 14000},
      sessions: {},
      users: [],
      services: [],
      orders: [],
      offers: [],
      notifications: [],
      messages: [],
      complaints: [],
      transactions: [],
      withdrawals: [],
      rescheduleRequests: [],
      payments: [],
      reviews: [],
      contacts: [],
      savedLocations: []
    };

    db.users = [
      seedUser({id: 1, role: 'Customer', fullName: 'عميل العرض التجريبي', email: ACCOUNTS.customer.email, phone: '01000000001', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', customerRating: 4.9}),
      seedUser({id: 2, role: 'Technician', fullName: 'فني العرض التجريبي', email: ACCOUNTS.technician.email, phone: '01000000002', locationId: 'university-district', address: 'حي الجامعة، المنصورة', nationalId: '00000000000002', specialization: 'سباكة', experience: 8, skills: 'إصلاح التسريبات وتسليك الصرف وتركيب الخلاطات والسخانات.', desc: 'فني سباكة بخبرة عملية في إصلاح التسريبات وتسليك الصرف وتركيب الخلاطات.', serviceAreaIds: ['university-district', 'upper-mashaya', 'lower-mashaya', 'al-gomhoria-street', 'al-galaa', 'ahmed-maher', 'samia-al-gamal', 'sandub', 'new-toriel', 'gedila', 'talkha'], radiusKm: 18, basePrice: 250, price: 250, rating: 4.9, reviews: 86, jobs: 128, verified: true, available: true, isAvailable: true, distance: 1.8, workHours: 640, historicalEarnings: 84500, acceptanceRate: 94, idCardImageName: 'demo-id-card.jpg'}),
      seedUser({id: 3, role: 'Customer', fullName: 'سارة محمود', email: 'sara.customer@clickfanni.demo', phone: '01000000003', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 3', customerRating: 4.8}),
      seedUser({id: 4, role: 'Customer', fullName: 'كريم عادل', email: 'karim.customer@clickfanni.demo', phone: '01000000004', locationId: 'talkha', address: 'طلخا، شارع تجريبي، عمارة 4', customerRating: 4.7}),
      seedUser({id: 5, role: 'Customer', fullName: 'منى حسن', email: 'mona.customer@clickfanni.demo', phone: '01000000005', locationId: 'gedila', address: 'جديلة، عمارة تجريبية 5', customerRating: 5}),
      seedUser({id: 6, role: 'Customer', fullName: 'عمر فاروق', email: 'omar.customer@clickfanni.demo', phone: '01000000006', locationId: 'ahmed-maher', address: 'أحمد ماهر، عمارة تجريبية 6', customerRating: 4.6}),
      seedUser({id: 10, role: 'Technician', fullName: 'محمود الشاذلي', email: 'mahmoud.electric@clickfanni.demo', phone: '01000000010', locationId: 'gedila', address: 'جديلة، المنصورة', nationalId: '00000000000010', specialization: 'كهرباء', experience: 13, skills: 'تأسيس وتشطيب الكهرباء وإصلاح الأعطال وتركيب الإضاءة.', desc: 'فني كهرباء متخصص في الأعطال المنزلية ولوحات التوزيع والإضاءة.', serviceAreaIds: ['gedila', 'new-toriel', 'old-toriel', 'suez-canal-street', 'al-derasat', 'university-district', 'talkha'], radiusKm: 20, basePrice: 220, price: 220, rating: 4.8, reviews: 74, jobs: 112, verified: true, available: true, isAvailable: true, distance: 3.2, workHours: 590, historicalEarnings: 72800, acceptanceRate: 92, idCardImageName: 'demo-id-card.jpg'}),
      seedUser({id: 11, role: 'Technician', fullName: 'هاني سمير', email: 'hany.ac@clickfanni.demo', phone: '01000000011', locationId: 'samia-al-gamal', address: 'سامية الجمل، المنصورة', nationalId: '00000000000011', specialization: 'تكييف', experience: 8, skills: 'صيانة وتنظيف وشحن فريون وتركيب التكييفات.', desc: 'فني تكييف لصيانة وتنظيف وشحن وتركيب أجهزة التكييف.', serviceAreaIds: ['samia-al-gamal', 'ahmed-maher', 'university-district', 'sandub', 'talkha', 'nabaroh'], radiusKm: 24, basePrice: 350, price: 350, rating: 4.9, reviews: 63, jobs: 96, verified: true, available: true, isAvailable: true, distance: 4.1, workHours: 520, historicalEarnings: 68900, acceptanceRate: 95, idCardImageName: 'demo-id-card.jpg'}),
      seedUser({id: 12, role: 'Technician', fullName: 'وليد حسن', email: 'walid.carpentry@clickfanni.demo', phone: '01000000012', locationId: 'sandub', address: 'سندوب، المنصورة', nationalId: '00000000000012', specialization: 'نجارة', experience: 13, skills: 'إصلاح الأبواب والمطابخ وتركيب الأثاث والإكسسوارات.', desc: 'نجار متخصص في إصلاح الأبواب وتركيب الأثاث والمطابخ.', serviceAreaIds: ['sandub', 'al-magzar', 'university-district', 'ahmed-maher', 'talkha'], radiusKm: 16, basePrice: 300, price: 300, rating: 4.7, reviews: 41, jobs: 78, verified: true, available: false, isAvailable: false, distance: 5.4, workHours: 430, historicalEarnings: 51200, acceptanceRate: 89, idCardImageName: 'demo-id-card.jpg'}),
      seedUser({id: 13, role: 'Technician', fullName: 'سامح رضا', email: 'sameh.appliances@clickfanni.demo', phone: '01000000013', locationId: 'al-galaa', address: 'الجلاء، المنصورة', nationalId: '00000000000013', specialization: 'أجهزة منزلية', experience: 8, skills: 'صيانة الغسالات والثلاجات والسخانات والبوتاجازات.', desc: 'فني صيانة أجهزة منزلية للغسالات والثلاجات والسخانات.', serviceAreaIds: ['al-galaa', 'al-gomhoria-street', 'university-district', 'upper-mashaya', 'new-toriel', 'talkha'], radiusKm: 22, basePrice: 280, price: 280, rating: 4.8, reviews: 58, jobs: 104, verified: true, available: true, isAvailable: true, distance: 2.9, workHours: 560, historicalEarnings: 66400, acceptanceRate: 93, idCardImageName: 'demo-id-card.jpg'}),
      seedUser({id: 14, role: 'Technician', fullName: 'علاء محمود', email: 'alaa.paint@clickfanni.demo', phone: '01000000014', locationId: 'al-derasat', address: 'الدراسات، المنصورة', nationalId: '00000000000014', specialization: 'دهانات', experience: 4, skills: 'دهانات داخلية ومعالجة رطوبة وشروخ وتشطيبات حديثة.', desc: 'فني دهانات للتشطيبات الداخلية ومعالجة الرطوبة والشروخ.', serviceAreaIds: ['al-derasat', 'gedila', 'new-toriel', 'suez-canal-street', 'university-district'], radiusKm: 18, basePrice: 500, price: 500, rating: 4.6, reviews: 35, jobs: 61, verified: true, available: true, isAvailable: true, distance: 4.8, workHours: 390, historicalEarnings: 47300, acceptanceRate: 90, idCardImageName: 'demo-id-card.jpg'}),
      seedUser({id: 15, role: 'Technician', fullName: 'نادية السيد', email: 'nadia.cleaning@clickfanni.demo', phone: '01000000015', locationId: 'upper-mashaya', address: 'المشاية العلوية، المنصورة', nationalId: '00000000000015', specialization: 'تنظيف', experience: 4, skills: 'تنظيف عميق للشقق والمطابخ والحمامات بعد التشطيب.', desc: 'خدمة تنظيف عميق للشقق والمطابخ والحمامات.', serviceAreaIds: ['upper-mashaya', 'lower-mashaya', 'university-district', 'new-toriel', 'talkha'], radiusKm: 15, basePrice: 450, price: 450, rating: 4.9, reviews: 92, jobs: 143, verified: true, available: true, isAvailable: true, distance: 2.2, workHours: 610, historicalEarnings: 59800, acceptanceRate: 97, idCardImageName: 'demo-id-card.jpg'}),
      seedUser({id: 16, role: 'Technician', fullName: 'إسلام فتحي', email: 'islam.plumbing@clickfanni.demo', phone: '01000000016', locationId: 'talkha', address: 'طلخا، الدقهلية', nationalId: '00000000000016', specialization: 'سباكة', experience: 4, skills: 'تركيب الأدوات الصحية وإصلاح التسريبات وتسليك الصرف.', desc: 'فني سباكة لتركيب الأدوات الصحية وإصلاح التسريبات.', serviceAreaIds: ['talkha', 'university-district', 'sandub', 'nabaroh', 'mahalla-damana'], radiusKm: 20, basePrice: 230, price: 230, rating: 4.7, reviews: 39, jobs: 72, verified: true, available: true, isAvailable: true, distance: 6.1, workHours: 410, historicalEarnings: 43800, acceptanceRate: 91, idCardImageName: 'demo-id-card.jpg'}),
      seedUser({id: 99, role: 'Admin', fullName: 'مدير كليك فني', email: ACCOUNTS.admin.email, phone: '01000000099', locationId: 'university-district', address: 'المنصورة، الدقهلية'}),
      seedUser({id: 17, role: 'Technician', fullName: 'أحمد سامي', email: 'ahmed.pending@clickfanni.demo', phone: '01000000017', locationId: 'gedila', address: 'جديلة، المنصورة', nationalId: '00000000000017', specialization: 'كهرباء', experience: 4, skills: 'إصلاح أعطال الكهرباء وتركيب الإضاءة والمفاتيح.', desc: 'فني كهرباء بانتظار اعتماد الإدارة لبدء استقبال الطلبات.', serviceAreaIds: ['gedila', 'new-toriel', 'old-toriel', 'al-derasat'], radiusKm: 15, basePrice: 200, price: 200, rating: 5, reviews: 0, jobs: 0, verified: false, identityStatus: 'pending', available: false, isAvailable: false, distance: 3.6, workHours: 0, historicalEarnings: 0, acceptanceRate: 100, idCardImageName: 'demo-id-card.jpg', demoExampleKey: 'admin-pending-technician-v1'})
    ];

    db.services = [
      seedService(101, 'إصلاح تسريب المياه', 'سباكة', 'فحص مصدر التسريب وإصلاح الوصلات والخلاطات مع اختبار نهائي.', 'ri-drop-line', 300, 4.9, '60–90 دقيقة', 420, 'university-district', ['فحص التسريب', 'إصلاح الوصلات', 'اختبار المياه']),
      seedService(102, 'تسليك صرف الحمام والمطبخ', 'سباكة', 'تسليك الانسداد وتنظيف الصرف وفحص الروائح والتسريبات.', 'ri-water-flash-line', 350, 4.8, '45–75 دقيقة', 365, 'new-toriel', ['تسليك الصرف', 'تنظيف البالوعات', 'فحص التسريب']),
      seedService(103, 'إصلاح أعطال الكهرباء', 'كهرباء', 'تشخيص فصل التيار والأحمال الزائدة وإصلاح الدوائر المنزلية بأمان.', 'ri-plug-line', 250, 4.8, '45–90 دقيقة', 510, 'gedila', ['فحص الدوائر', 'إصلاح القواطع', 'اختبار الأمان']),
      seedService(104, 'تركيب إضاءة ومراوح', 'كهرباء', 'تركيب النجف والإضاءة والمراوح والمفاتيح والبرايز.', 'ri-lightbulb-line', 200, 4.7, '30–60 دقيقة', 298, 'ahmed-maher', ['تركيب الإضاءة', 'تركيب المراوح', 'اختبار التشغيل']),
      seedService(105, 'صيانة وتنظيف التكييف', 'تكييف', 'تنظيف الفلاتر والوحدة وفحص التبريد والصرف.', 'ri-temp-cold-line', 400, 4.9, '60–90 دقيقة', 340, 'samia-al-gamal', ['تنظيف الفلاتر', 'فحص التبريد', 'تنظيف الصرف']),
      seedService(106, 'شحن فريون التكييف', 'تكييف', 'فحص التسريب وقياس الضغط وشحن الفريون المناسب.', 'ri-windy-line', 650, 4.8, '60–120 دقيقة', 214, 'talkha', ['فحص التسريب', 'قياس الضغط', 'شحن الفريون']),
      seedService(107, 'إصلاح الأبواب والكوالين', 'نجارة', 'ضبط الأبواب وإصلاح المفصلات والكوالين والمقابض.', 'ri-hammer-line', 280, 4.7, '45–90 دقيقة', 176, 'sandub', ['ضبط الباب', 'إصلاح الكالون', 'تغيير المفصلات']),
      seedService(108, 'تركيب وإصلاح الأثاث', 'نجارة', 'تجميع وتركيب الأثاث وإصلاح الدواليب والمطابخ.', 'ri-sofa-line', 450, 4.8, '90–180 دقيقة', 159, 'university-district', ['تجميع الأثاث', 'ضبط الدواليب', 'إصلاح الإكسسوارات']),
      seedService(109, 'صيانة الغسالات', 'أجهزة منزلية', 'تشخيص أعطال الغسالة والصرف والموتور ولوحة التحكم.', 'ri-t-shirt-line', 400, 4.8, '60–120 دقيقة', 286, 'al-galaa', ['تشخيص العطل', 'فحص الصرف', 'اختبار الغسيل']),
      seedService(110, 'صيانة الثلاجات والسخانات', 'أجهزة منزلية', 'فحص التبريد والتسريب والثرموستات وعناصر التسخين.', 'ri-fridge-line', 420, 4.7, '60–120 دقيقة', 231, 'new-toriel', ['فحص التبريد', 'فحص التسريب', 'اختبار التشغيل']),
      seedService(111, 'دهان غرفة أو شقة', 'دهانات', 'دهانات داخلية بتشطيب نظيف وحماية للأثاث والأرضيات.', 'ri-palette-line', 1200, 4.7, 'يوم أو أكثر', 143, 'al-derasat', ['حماية الأثاث', 'معالجة الشروخ', 'دهان نهائي']),
      seedService(112, 'معالجة الرطوبة والشروخ', 'دهانات', 'معالجة الرطوبة والشروخ وتجهيز الحائط للدهان.', 'ri-home-heart-line', 700, 4.6, '3–6 ساعات', 118, 'gedila', ['كشف الرطوبة', 'معالجة الشروخ', 'تجهيز الحائط']),
      seedService(113, 'تنظيف عميق للشقة', 'تنظيف', 'تنظيف عميق للغرف والمطبخ والحمامات والأسطح.', 'ri-sparkling-line', 800, 4.9, '3–5 ساعات', 390, 'upper-mashaya', ['تنظيف الغرف', 'تعقيم الحمامات', 'تنظيف المطبخ']),
      seedService(114, 'تنظيف بعد التشطيب', 'تنظيف', 'إزالة بقايا الدهانات والأتربة وتجهيز الشقة للسكن.', 'ri-home-smile-line', 1100, 4.8, '4–7 ساعات', 167, 'talkha', ['إزالة الأتربة', 'تنظيف الزجاج', 'تجهيز للسكن'])
    ];

    db.orders = [
      seedOrder(db, {id: 1001, customerId: 1, technicianId: 2, serviceId: 101, desc: 'يوجد تسريب بسيط أسفل حوض المطبخ ويزيد عند فتح المياه.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(1), time: '11:00', paymentMethod: 'vodafone_cash', paymentStatus: 'paid', status: 'accepted', createdAt: isoOffsetHours(-5)}),
      seedOrder(db, {id: 1002, customerId: 1, technicianId: 10, serviceId: 103, desc: 'الكهرباء تفصل عند تشغيل السخان والتكييف معًا.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(0), time: '16:00', paymentMethod: 'cash', paymentStatus: 'cash_on_delivery', status: 'on_the_way', urgent: true, createdAt: isoOffsetHours(-3)}),
      seedOrder(db, {id: 1003, customerId: 1, technicianId: 2, serviceId: 102, desc: 'انسداد صرف الحمام وبطء تصريف المياه.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(-1), time: '12:00', paymentMethod: 'cash', paymentStatus: 'paid', status: 'completed', executionReport: 'تم تسليك الصرف وتنظيف البالوعة واختبار تصريف المياه بنجاح.', earningRecorded: true, createdAt: isoOffsetHours(-30), updatedAt: isoOffsetHours(-26)}),
      seedOrder(db, {id: 1004, customerId: 1, technicianId: null, serviceId: 113, desc: 'تنظيف عميق لشقة ثلاث غرف قبل استقبال ضيوف.', locationId: 'upper-mashaya', address: 'المشاية العلوية، عمارة تجريبية 8', date: dateOffset(2), time: '10:00', paymentMethod: 'instapay', status: 'pending', createdAt: isoOffsetHours(-2)}),
      seedOrder(db, {id: 1005, customerId: 1, technicianId: 11, serviceId: 105, desc: 'ضعف تبريد التكييف مع صوت بسيط في الوحدة الداخلية.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(-7), time: '13:00', paymentMethod: 'vodafone_cash', paymentStatus: 'paid', status: 'completed', reviewed: true, confirmed: true, executionReport: 'تم تنظيف الفلاتر والوحدة وفحص التبريد والصرف.', earningRecorded: true, createdAt: isoOffsetHours(-180)}),
      seedOrder(db, {id: 1006, customerId: 1, technicianId: 12, serviceId: 107, desc: 'باب الغرفة لا يغلق بإحكام.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(-3), time: '15:00', status: 'cancelled', createdAt: isoOffsetHours(-80)}),
      seedOrder(db, {id: 1007, customerId: 3, technicianId: 2, serviceId: 101, desc: 'تسريب من وصلة السخان في الحمام.', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 3', date: dateOffset(1), time: '14:00', paymentMethod: 'cash', status: 'pending', distance: 3.4, customerRating: 4.8, createdAt: isoOffsetHours(-1)}),
      seedOrder(db, {id: 1008, customerId: 4, technicianId: null, serviceId: 102, desc: 'انسداد حوض المطبخ ورجوع المياه.', locationId: 'talkha', address: 'طلخا، شارع تجريبي، عمارة 4', date: dateOffset(1), time: '17:00', paymentMethod: 'orange_cash', status: 'pending', distance: 5.2, customerRating: 4.7, createdAt: isoOffsetHours(-0.5)}),
      seedOrder(db, {id: 1009, customerId: 5, technicianId: null, serviceId: 103, desc: 'انقطاع الكهرباء عن غرفة واحدة بعد تشغيل الدفاية.', locationId: 'gedila', address: 'جديلة، عمارة تجريبية 5', date: dateOffset(0), time: '19:00', paymentMethod: 'cash', status: 'pending', urgent: true, distance: 4.4, customerRating: 5, createdAt: isoOffsetHours(-0.25)}),
      seedOrder(db, {id: 1010, customerId: 3, technicianId: 2, serviceId: 102, desc: 'تنظيف وتسليك صرف المطبخ قبل نقل السكن.', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 3', date: dateOffset(2), time: '12:00', paymentMethod: 'instapay', paymentStatus: 'paid', status: 'accepted', distance: 3.4, customerRating: 4.8, createdAt: isoOffsetHours(-20)}),
      seedOrder(db, {id: 1011, customerId: 4, technicianId: 2, serviceId: 101, desc: 'تسريب خلاط الحمام ويحتاج تغيير قلب الخلاط.', locationId: 'talkha', address: 'طلخا، شارع تجريبي، عمارة 4', date: dateOffset(0), time: '13:00', paymentMethod: 'cash', paymentStatus: 'cash_on_delivery', status: 'on_the_way', distance: 5.2, customerRating: 4.7, createdAt: isoOffsetHours(-8)}),
      seedOrder(db, {id: 1012, customerId: 5, technicianId: 2, serviceId: 101, desc: 'إصلاح تسريب وصلة الغسالة.', locationId: 'gedila', address: 'جديلة، عمارة تجريبية 5', date: dateOffset(-2), time: '11:00', paymentMethod: 'vodafone_cash', paymentStatus: 'paid', status: 'completed', reviewed: true, confirmed: true, executionReport: 'تم تغيير الوصلة واختبار التشغيل دون تسريب.', earningRecorded: true, distance: 4.4, customerRating: 5, createdAt: isoOffsetHours(-55)}),
      seedOrder(db, {id: 1013, customerId: 3, technicianId: 10, serviceId: 104, desc: 'تركيب نجفة ومراوح في غرفتين.', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 3', date: dateOffset(-5), time: '16:00', paymentMethod: 'cash', paymentStatus: 'paid', status: 'completed', reviewed: true, confirmed: true, earningRecorded: true, createdAt: isoOffsetHours(-130)}),
      seedOrder(db, {id: 1014, customerId: 4, technicianId: null, serviceId: 106, desc: 'التكييف يعمل دون تبريد كافٍ.', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 9', date: dateOffset(3), time: '12:00', paymentMethod: 'instapay', status: 'pending', distance: 3.8, customerRating: 4.7, createdAt: isoOffsetHours(-4)}),
      seedOrder(db, {id: 1015, customerId: 5, technicianId: 13, serviceId: 109, desc: 'الغسالة تتوقف قبل دورة العصر.', locationId: 'gedila', address: 'جديلة، عمارة تجريبية 5', date: dateOffset(1), time: '15:00', paymentMethod: 'cash', status: 'accepted', createdAt: isoOffsetHours(-12)}),
      seedOrder(db, {id: 1016, customerId: 1, technicianId: 14, serviceId: 112, desc: 'رطوبة وشروخ بسيطة في حائط غرفة النوم.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(4), time: '10:00', paymentMethod: 'cash', status: 'pending', createdAt: isoOffsetHours(-6)}),
      seedOrder(db, {id: 1017, customerId: 1, technicianId: 15, serviceId: 114, desc: 'تنظيف شقة بعد دهان غرفتين.', locationId: 'upper-mashaya', address: 'المشاية العلوية، عمارة تجريبية 8', date: dateOffset(-4), time: '09:00', status: 'rejected', createdAt: isoOffsetHours(-100)}),
      seedOrder(db, {id: 1018, customerId: 1, technicianId: null, requestType: 'public', serviceId: 101, desc: 'تسريب واضح من وصلة الغسالة وأحتاج فني سباكة قريبًا.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(1), time: '11:00', paymentMethod: 'cash', status: 'pending', distance: 1.8, createdAt: isoOffsetHours(-0.75)}),
      seedOrder(db, {id: 1019, customerId: 6, technicianId: 2, requestType: 'direct', serviceId: 102, desc: 'انسداد صرف المطبخ، وأطلب الفني مباشرة لخبرته السابقة.', locationId: 'ahmed-maher', address: 'أحمد ماهر، عمارة تجريبية 6', date: dateOffset(2), time: '15:00', paymentMethod: 'instapay', status: 'pending', distance: 3.1, customerRating: 4.6, createdAt: isoOffsetHours(-0.4)})
    ];
    db.orders.forEach(function (order) {
      if (order.id === 1007) order.demoExampleKey = 'dispatch-direct-existing-v1';
      if (order.id === 1018) order.demoExampleKey = 'dispatch-public-offers-v1';
      if (order.id === 1019) order.demoExampleKey = 'dispatch-direct-new-v1';
    });
    db.offers = [
      {id: 3001, orderId: 1018, technicianId: 16, price: 320, arrivalDate: dateOffset(1), arrivalTime: '12:00', etaMinutes: 60, message: 'أستطيع الحضور في الموعد وفحص الوصلة واستبدالها عند الحاجة.', status: 'pending', createdAt: isoOffsetHours(-0.5), updatedAt: isoOffsetHours(-0.5), decidedAt: ''},
      {id: 3002, orderId: 1018, technicianId: 2, price: 300, arrivalDate: dateOffset(1), arrivalTime: '11:00', etaMinutes: 45, message: 'قريب منك وسأفحص التسريب وأختبر التشغيل بعد الإصلاح.', status: 'pending', createdAt: isoOffsetHours(-0.35), updatedAt: isoOffsetHours(-0.35), decidedAt: ''},
      {id: 3003, orderId: 1004, technicianId: 15, price: 760, arrivalDate: dateOffset(2), arrivalTime: '10:00', etaMinutes: 90, message: 'تنظيف عميق للغرف والمطبخ والحمامات مع مواد التنظيف.', status: 'pending', createdAt: isoOffsetHours(-1.5), updatedAt: isoOffsetHours(-1.5), decidedAt: ''}
    ];
    db.offers.forEach(function (offer) {
      if (offer.id === 3001) offer.demoExampleKey = 'dispatch-public-offer-other-v1';
      if (offer.id === 3002) offer.demoExampleKey = 'dispatch-public-offer-demo-v1';
    });

    function addNotification(id, userId, type, title, body, icon, read, hoursAgo, orderId) {
      db.notifications.push({id: id, userId: userId, type: type, title: title, body: body, icon: icon, read: read, createdAt: isoOffsetHours(-hoursAgo), time: isoOffsetHours(-hoursAgo), orderId: orderId || null});
    }
    addNotification(5001, 1, 'order', 'تم قبول الطلب', 'تم قبول الطلب وسيتواصل معك الفني قبل الموعد.', 'ri-checkbox-circle-line', false, 4, 1001);
    addNotification(5002, 1, 'order', 'الفني في الطريق', 'الفني في الطريق إليك الآن، ويمكنك متابعة حالة الطلب.', 'ri-tools-line', false, 2, 1002);
    addNotification(5003, 1, 'order', 'اكتملت الصيانة', 'اكتملت الصيانة ويمكنك تأكيد الإتمام وتقييم الفني.', 'ri-check-double-line', false, 26, 1003);
    addNotification(5004, 1, 'support', 'تم استلام شكواك', 'استلم فريق الدعم شكواك وسيتابع معك قريبًا.', 'ri-customer-service-2-line', true, 50, 1005);
    addNotification(5005, 2, 'direct', 'طلب مباشر جديد لك', 'وصلك طلب مباشر جديد بانتظار قبولك أو رفضك.', 'ri-user-received-line', false, 1, 1007);
    addNotification(5009, 1, 'offer', 'وصلك عرض جديد', 'أرسل فني قريب عرضًا على طلبك العام. راجع السعر وموعد الوصول ثم اقبل أو ارفض.', 'ri-price-tag-3-line', false, 0.35, 1018);
    addNotification(5010, 2, 'nearby', 'طلب عام قريب منك', 'يوجد طلب عام مناسب لتخصصك ومنطقتك، ويمكنك إرسال عرض للعميل.', 'ri-map-pin-line', false, 0.5, 1008);
    addNotification(5006, 2, 'order', 'موعد قادم', 'لديك موعد صيانة قادم، راجع جدول المواعيد للتفاصيل.', 'ri-calendar-line', false, 3, 1001);
    addNotification(5007, 2, 'order', 'تقييم جديد', 'حصلت على تقييم جديد من أحد العملاء.', 'ri-star-line', true, 48, 1012);
    addNotification(5008, 10, 'order', 'طلب كهرباء جديد', 'يوجد طلب كهرباء جديد بانتظار القبول.', 'ri-flashlight-line', false, 0.25, 1009);
    addNotification(5011, 2, 'direct', 'طلب مباشر جديد لك', 'اختارك عميل مباشرة لطلب صيانة جديد، ويمكنك قبوله أو رفضه.', 'ri-user-received-line', false, 0.4, 1019);

    db.notifications.forEach(function (notification) {
      if (notification.id === 5005) notification.demoExampleKey = 'dispatch-direct-existing-notification-v1';
      if (notification.id === 5009) notification.demoExampleKey = 'dispatch-public-offer-notification-v1';
      if (notification.id === 5010) notification.demoExampleKey = 'dispatch-public-nearby-notification-v1';
      if (notification.id === 5011) notification.demoExampleKey = 'dispatch-direct-new-notification-v1';
    });

    function addMessage(id, orderId, customerId, technicianId, senderId, senderRole, body, hoursAgo) {
      db.messages.push({id: id, orderId: orderId, customerId: customerId, technicianId: technicianId, senderId: senderId, senderRole: senderRole, body: body, text: body, createdAt: isoOffsetHours(-hoursAgo)});
    }
    addMessage(7001, 1001, 1, 2, 1, 'Customer', 'أهلًا، التسريب أسفل حوض المطبخ ويظهر عند فتح المياه.', 4.5);
    addMessage(7002, 1001, 1, 2, 2, 'Technician', 'أهلًا بك، سأفحص الوصلات والخلاط في الموعد المحدد.', 4.2);
    addMessage(7003, 1001, 1, 2, 1, 'Customer', 'تمام، سأكون موجودًا قبل الموعد بربع ساعة.', 4);
    addMessage(7004, 1002, 1, 10, 10, 'Technician', 'بدأت فحص لوحة الكهرباء والأحمال، وسأخبرك بالنتيجة.', 1.5);
    addMessage(7005, 1003, 1, 2, 2, 'Technician', 'تم تسليك الصرف واختبار تصريف المياه بنجاح.', 26);
    addMessage(7006, null, 1, 2, 1, 'Customer', 'هل يمكنك فحص خلاط الحمام في زيارة قادمة؟', 20);
    addMessage(7007, null, 1, 2, 2, 'Technician', 'بالتأكيد، أنشئ طلبًا واختر الموعد المناسب وسأراجعه.', 19.5);

    db.complaints = [
      {id: 8001, customerId: 1, orderId: 1005, type: 'تأخير عن الموعد', details: 'وصل الفني بعد الموعد بنصف ساعة، لكن تم تنفيذ الخدمة بشكل جيد.', status: 'under_review', attachmentName: '', replies: [], createdAt: isoOffsetHours(-50), updatedAt: isoOffsetHours(-50)},
      {id: 8002, customerId: 3, orderId: 1013, type: 'أخرى', details: 'أحتاج فاتورة تفصيلية لطلب تركيب الإضاءة.', status: 'under_review', attachmentName: '', replies: [{id: 1, authorId: 99, authorRole: 'Admin', authorName: 'فريق كليك فني', message: 'أهلًا بك، فاتورة الطلب متاحة من صفحة تفاصيل الطلب، ويمكنك طباعتها أو حفظها في أي وقت.', attachmentName: '', attachmentData: '', createdAt: isoOffsetHours(-96)}], createdAt: isoOffsetHours(-100), updatedAt: isoOffsetHours(-96)}
    ];
    db.reviews = [
      {id: 11001, orderId: 1005, customerId: 1, technicianId: 11, rating: 5, tags: ['جودة العمل', 'نظافة المكان'], comment: 'خدمة ممتازة والتكييف أصبح أفضل بكثير.', createdAt: isoOffsetHours(-160)},
      {id: 11002, orderId: 1012, customerId: 5, technicianId: 2, rating: 5, tags: ['سرعة الاستجابة', 'جودة العمل'], comment: 'وصل في الموعد وأصلح التسريب بسرعة ونظافة.', createdAt: isoOffsetHours(-48)},
      {id: 11003, orderId: 1013, customerId: 3, technicianId: 10, rating: 5, tags: ['دقة في المواعيد'], comment: 'تركيب نظيف وشرح واضح قبل التنفيذ.', createdAt: isoOffsetHours(-120)},
      {id: 11004, orderId: null, customerId: 4, technicianId: 2, rating: 5, tags: ['أمانة وأخلاق'], comment: 'تعامل محترم وسعر واضح من البداية.', createdAt: isoOffsetHours(-240)},
      {id: 11005, orderId: null, customerId: 6, technicianId: 15, rating: 5, tags: ['نظافة المكان'], comment: 'التنظيف كان دقيقًا جدًا والنتيجة ممتازة.', createdAt: isoOffsetHours(-300)}
    ];
    db.transactions = [
      {id: 9001, technicianId: 2, title: 'أرباح طلب صيانة', amount: 332, method: 'cash', status: 'completed', type: 'earning', orderId: 1003, date: isoOffsetHours(-26), createdAt: isoOffsetHours(-26)},
      {id: 9002, technicianId: 2, title: 'أرباح طلب صيانة', amount: 332, method: 'vodafone_cash', status: 'completed', type: 'earning', orderId: 1012, date: isoOffsetHours(-50), createdAt: isoOffsetHours(-50)},
      {id: 9003, technicianId: 2, title: 'أرباح طلب صيانة', amount: 510, method: 'instapay', status: 'completed', type: 'earning', orderId: null, date: isoOffsetHours(-96), createdAt: isoOffsetHours(-96)},
      {id: 9004, technicianId: 2, title: 'سحب أرباح', amount: -700, method: 'vodafone_cash', status: 'completed', type: 'withdrawal', orderId: null, date: isoOffsetHours(-120), createdAt: isoOffsetHours(-120)},
      {id: 9005, technicianId: 2, title: 'أرباح طلب صيانة', amount: 425, method: 'cash', status: 'completed', type: 'earning', orderId: null, date: isoOffsetHours(-170), createdAt: isoOffsetHours(-170)},
      {id: 9006, technicianId: 10, title: 'أرباح طلب صيانة', amount: 212, method: 'cash', status: 'completed', type: 'earning', orderId: 1013, date: isoOffsetHours(-120), createdAt: isoOffsetHours(-120)},
      {id: 9007, technicianId: 11, title: 'أرباح طلب صيانة', amount: 374, method: 'vodafone_cash', status: 'completed', type: 'earning', orderId: 1005, date: isoOffsetHours(-160), createdAt: isoOffsetHours(-160)}
    ];
    db.withdrawals = [{
      id: 13001, technicianId: 2, transactionId: 9004, amount: 700,
      method: 'vodafone_cash', status: 'transferred',
      payoutDetails: {walletPhone: '01000000002'}, accountHolderName: 'فني العرض التجريبي',
      note: '', createdAt: isoOffsetHours(-124), updatedAt: isoOffsetHours(-120)
    }];
    db.transactions.forEach(function (item) {
      if (item.id === 9004) { item.withdrawalId = 13001; item.status = 'transferred'; }
    });
    db.withdrawals.push({
      id: 13002, technicianId: 2, transactionId: 9008, amount: 250,
      method: 'vodafone_cash', status: 'pending',
      payoutDetails: {walletPhone: '01000000002'}, accountHolderName: 'فني العرض التجريبي',
      note: '', createdAt: isoOffsetHours(-6), updatedAt: isoOffsetHours(-6),
      demoExampleKey: 'admin-pending-withdrawal-v1'
    });
    db.transactions.push({
      id: 9008, withdrawalId: 13002, technicianId: 2, title: 'طلب سحب أرباح',
      amount: -250, method: 'vodafone_cash', status: 'pending', type: 'withdrawal',
      orderId: null, date: isoOffsetHours(-6), createdAt: isoOffsetHours(-6),
      demoExampleKey: 'admin-pending-withdrawal-v1'
    });
    db.payments = db.orders.filter(function (order) { return order.paymentStatus === 'paid'; }).map(function (order, index) {
      return {id: 10001 + index, orderId: order.id, customerId: order.customerId, paymentMethod: order.paymentMethod, amount: order.total, status: 'paid', createdAt: order.updatedAt};
    });
    db.savedLocations = [{userId: 1, locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', latitude: '', longitude: '', updatedAt: isoOffsetHours(-24)}];
    return db;
  }

  function defaultPayoutMethods(user) {
    return {
      vodafoneCash: user.phone || '', orangeCash: '', etisalatCash: '', wePay: '', instapay: user.phone || '',
      bankName: '', bankAccount: '', accountHolderName: user.fullName || user.name || ''
    };
  }

  function uniqueDemoId(db, collection, sequenceKey, preferredId) {
    var items = Array.isArray(db[collection]) ? db[collection] : [];
    var used = {};
    var maxId = 0;
    items.forEach(function (item) {
      used[String(item.id)] = true;
      maxId = Math.max(maxId, numberValue(item.id));
    });
    db.sequences = db.sequences || {};
    if (numberValue(db.sequences[sequenceKey]) < maxId) db.sequences[sequenceKey] = maxId;
    var id = preferredId && !used[String(preferredId)] ? preferredId : nextId(db, sequenceKey);
    while (used[String(id)]) id = nextId(db, sequenceKey);
    if (numberValue(db.sequences[sequenceKey]) < id) db.sequences[sequenceKey] = id;
    return id;
  }
  function ensureDispatchExamples(db) {
    if (numberValue(db.dispatchExamplesVersion) >= 1) return false;
    db.users = Array.isArray(db.users) ? db.users : [];
    db.services = Array.isArray(db.services) ? db.services : [];
    db.orders = Array.isArray(db.orders) ? db.orders : [];
    db.offers = Array.isArray(db.offers) ? db.offers : [];
    db.notifications = Array.isArray(db.notifications) ? db.notifications : [];

    function userByEmail(email) {
      return db.users.find(function (user) { return lower(user.email) === lower(email); }) || null;
    }
    function ensureUser(preferredId, data) {
      var existing = userByEmail(data.email);
      if (existing) return existing;
      data.id = uniqueDemoId(db, 'users', 'user', preferredId);
      var user = seedUser(data);
      db.users.push(user);
      return user;
    }
    function ensureService(preferredId, name, desc, icon, basePrice, rating, duration, ordersCount, locationId, includes) {
      var existing = db.services.find(function (service) {
        return String(service.id) === String(preferredId) && service.category === 'سباكة';
      }) || db.services.find(function (service) { return service.name === name; });
      if (existing) return existing;
      var service = seedService(uniqueDemoId(db, 'services', 'service', preferredId), name, 'سباكة', desc, icon,
        basePrice, rating, duration, ordersCount, locationId, includes);
      db.services.push(service);
      return service;
    }
    function ensureNotification(key, preferredId, userId, type, title, body, icon, orderId) {
      var existing = db.notifications.find(function (notification) {
        return notification.demoExampleKey === key ||
          (String(notification.userId) === String(userId) && notification.type === type &&
            notification.title === title &&
            (String(notification.orderId) === String(orderId) || type === 'nearby'));
      });
      if (existing) return existing;
      var createdAt = nowIso();
      var notification = {
        id: uniqueDemoId(db, 'notifications', 'notification', preferredId), userId: userId, type: type,
        title: title, body: body, icon: icon, read: false, createdAt: createdAt, time: createdAt,
        orderId: orderId, demoExampleKey: key
      };
      db.notifications.push(notification);
      return notification;
    }

    var customer = ensureUser(1, {role: 'Customer', fullName: 'عميل العرض التجريبي', email: ACCOUNTS.customer.email,
      phone: '01000000001', locationId: 'university-district',
      address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', customerRating: 4.9});
    var technician = ensureUser(2, {role: 'Technician', fullName: 'فني العرض التجريبي', email: ACCOUNTS.technician.email,
      phone: '01000000002', locationId: 'university-district', address: 'حي الجامعة، المنصورة',
      nationalId: '00000000000002', specialization: 'سباكة', experience: 8,
      skills: 'إصلاح التسريبات وتسليك الصرف وتركيب الخلاطات والسخانات.',
      desc: 'فني سباكة بخبرة عملية في إصلاح التسريبات وتسليك الصرف وتركيب الخلاطات.',
      serviceAreaIds: ['university-district', 'upper-mashaya', 'lower-mashaya', 'al-gomhoria-street', 'al-galaa',
        'ahmed-maher', 'samia-al-gamal', 'sandub', 'new-toriel', 'gedila', 'talkha'],
      radiusKm: 18, basePrice: 250, price: 250, rating: 4.9, reviews: 86, jobs: 128,
      verified: true, available: true, isAvailable: true, distance: 1.8, workHours: 640,
      historicalEarnings: 84500, acceptanceRate: 94, idCardImageName: 'demo-id-card.jpg'});
    var otherTechnician = userByEmail('islam.plumbing@clickfanni.demo') || db.users.find(function (user) {
      return user.role === 'Technician' && String(user.id) !== String(technician.id) &&
        user.specialization === 'سباكة' && (user.available || user.isAvailable);
    }) || ensureUser(16, {role: 'Technician', fullName: 'إسلام فتحي', email: 'islam.plumbing@clickfanni.demo',
      phone: '01000000016', locationId: 'talkha', address: 'طلخا، الدقهلية', nationalId: '00000000000016',
      specialization: 'سباكة', experience: 4, skills: 'تركيب الأدوات الصحية وإصلاح التسريبات وتسليك الصرف.',
      desc: 'فني سباكة لتركيب الأدوات الصحية وإصلاح التسريبات.',
      serviceAreaIds: ['talkha', 'university-district', 'sandub', 'nabaroh', 'mahalla-damana'],
      radiusKm: 20, basePrice: 230, price: 230, rating: 4.7, reviews: 39, jobs: 72,
      verified: true, available: true, isAvailable: true, distance: 6.1, workHours: 410,
      historicalEarnings: 43800, acceptanceRate: 91, idCardImageName: 'demo-id-card.jpg'});
    var directCustomer = userByEmail('sara.customer@clickfanni.demo') || ensureUser(3, {
      role: 'Customer', fullName: 'سارة محمود', email: 'sara.customer@clickfanni.demo', phone: '01000000003',
      locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 3', customerRating: 4.8});
    var newDirectCustomer = userByEmail('omar.customer@clickfanni.demo') || ensureUser(6, {
      role: 'Customer', fullName: 'عمر فاروق', email: 'omar.customer@clickfanni.demo', phone: '01000000006',
      locationId: 'ahmed-maher', address: 'أحمد ماهر، عمارة تجريبية 6', customerRating: 4.6});
    var leakService = ensureService(101, 'إصلاح تسريب المياه',
      'فحص مصدر التسريب وإصلاح الوصلات والخلاطات مع اختبار نهائي.', 'ri-drop-line', 300, 4.9,
      '60–90 دقيقة', 420, 'university-district', ['فحص التسريب', 'إصلاح الوصلات', 'اختبار المياه']);
    var drainService = ensureService(102, 'تسليك صرف الحمام والمطبخ',
      'تسليك الانسداد وتنظيف الصرف وفحص الروائح والتسريبات.', 'ri-water-flash-line', 350, 4.8,
      '45–75 دقيقة', 365, 'new-toriel', ['تسليك الصرف', 'تنظيف البالوعات', 'فحص التسريب']);

    var publicOrder = db.orders.find(function (order) {
      return order.demoExampleKey === 'dispatch-public-offers-v1' ||
        (String(order.id) === '1018' && String(order.customerId) === String(customer.id) &&
          order.requestType === 'public' && order.category === 'سباكة');
    });
    if (!publicOrder) {
      publicOrder = seedOrder(db, {
        id: uniqueDemoId(db, 'orders', 'order', 1018), customerId: customer.id, technicianId: null,
        requestType: 'public', serviceId: leakService.id,
        desc: 'تسريب واضح من وصلة الغسالة وأحتاج فني سباكة قريبًا.',
        locationId: 'university-district', address: customer.address || 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني',
        date: dateOffset(1), time: '11:00', paymentMethod: 'cash', status: 'pending', distance: 1.8,
        customerRating: customer.customerRating || 4.9, createdAt: isoOffsetHours(-0.75)
      });
      publicOrder.demoExampleKey = 'dispatch-public-offers-v1';
      db.orders.push(publicOrder);
    }

    var publicOffers = db.offers.filter(function (offer) {
      return String(offer.orderId) === String(publicOrder.id);
    });
    function ensureOffer(key, preferredId, offerTechnician, price, arrivalTime, etaMinutes, message, hoursAgo) {
      var existing = publicOffers.find(function (offer) {
        return offer.demoExampleKey === key || String(offer.technicianId) === String(offerTechnician.id);
      });
      if (existing) return existing;
      var offer = {
        id: uniqueDemoId(db, 'offers', 'offer', preferredId), orderId: publicOrder.id,
        technicianId: offerTechnician.id, price: price, arrivalDate: publicOrder.date || dateOffset(1),
        arrivalTime: arrivalTime, etaMinutes: etaMinutes, message: message, status: 'pending',
        createdAt: isoOffsetHours(-hoursAgo), updatedAt: isoOffsetHours(-hoursAgo), decidedAt: '',
        demoExampleKey: key
      };
      db.offers.push(offer);
      publicOffers.push(offer);
      return offer;
    }
    ensureOffer('dispatch-public-offer-other-v1', 3001, otherTechnician, 320, '12:00', 60,
      'أستطيع الحضور في الموعد وفحص الوصلة واستبدالها عند الحاجة.', 0.5);
    ensureOffer('dispatch-public-offer-demo-v1', 3002, technician, 300, '11:00', 45,
      'قريب منك وسأفحص التسريب وأختبر التشغيل بعد الإصلاح.', 0.35);

    function ensureDirectOrder(key, preferredId, orderCustomer, service, desc, locationId, address, days, time,
        paymentMethod, distance, hoursAgo) {
      var existing = db.orders.find(function (order) {
        return order.demoExampleKey === key ||
          (String(order.id) === String(preferredId) && String(order.customerId) === String(orderCustomer.id) &&
            String(order.directTechnicianId || order.technicianId) === String(technician.id) &&
            order.category === 'سباكة');
      });
      if (existing) return existing;
      var order = seedOrder(db, {
        id: uniqueDemoId(db, 'orders', 'order', preferredId), customerId: orderCustomer.id,
        technicianId: technician.id, requestType: 'direct', serviceId: service.id, desc: desc,
        locationId: locationId, address: address, date: dateOffset(days), time: time,
        paymentMethod: paymentMethod, status: 'pending', distance: distance,
        customerRating: orderCustomer.customerRating || 4.8, createdAt: isoOffsetHours(-hoursAgo)
      });
      order.demoExampleKey = key;
      db.orders.push(order);
      return order;
    }
    var existingDirect = ensureDirectOrder('dispatch-direct-existing-v1', 1007, directCustomer, leakService,
      'تسريب من وصلة السخان في الحمام.', 'new-toriel', directCustomer.address || 'توريل الجديدة، عمارة تجريبية 3',
      1, '14:00', 'cash', 3.4, 1);
    var newDirect = ensureDirectOrder('dispatch-direct-new-v1', 1019, newDirectCustomer, drainService,
      'انسداد صرف المطبخ، وأطلب الفني مباشرة لخبرته السابقة.', 'ahmed-maher',
      newDirectCustomer.address || 'أحمد ماهر، عمارة تجريبية 6', 2, '15:00', 'instapay', 3.1, 0.4);

    ensureNotification('dispatch-direct-existing-notification-v1', 5005, technician.id, 'direct',
      'طلب مباشر جديد لك', 'وصلك طلب مباشر جديد بانتظار قبولك أو رفضك.',
      'ri-user-received-line', existingDirect.id);
    ensureNotification('dispatch-public-offer-notification-v1', 5009, customer.id, 'offer',
      'وصلك عرض جديد', 'أرسل فني قريب عرضًا على طلبك العام. راجع السعر وموعد الوصول ثم اقبل أو ارفض.',
      'ri-price-tag-3-line', publicOrder.id);
    ensureNotification('dispatch-public-nearby-notification-v1', 5010, technician.id, 'nearby',
      'طلب عام قريب منك', 'يوجد طلب عام مناسب لتخصصك ومنطقتك، ويمكنك إرسال عرض للعميل.',
      'ri-map-pin-line', publicOrder.id);
    ensureNotification('dispatch-direct-new-notification-v1', 5011, technician.id, 'direct',
      'طلب مباشر جديد لك', 'اختارك عميل مباشرة لطلب صيانة جديد، ويمكنك قبوله أو رفضه.',
      'ri-user-received-line', newDirect.id);

    db.dispatchExamplesVersion = 1;
    return true;
  }
  function migrateDb(db) {
    var changed = false;
    db.sequences = db.sequences || {};
    if (!db.sequences.withdrawal) { db.sequences.withdrawal = 13000; changed = true; }
    if (!db.sequences.reschedule) { db.sequences.reschedule = 14000; changed = true; }
    if (!db.sequences.offer) { db.sequences.offer = 3000; changed = true; }
    if (!Array.isArray(db.rescheduleRequests)) { db.rescheduleRequests = []; changed = true; }
    if (!Array.isArray(db.offers)) { db.offers = []; changed = true; }
    if (ensureDispatchExamples(db)) changed = true;
    if (ensureAdminExamples(db)) changed = true;
    (db.orders || []).forEach(function (order) {
      if (!order.requestType) {
        order.requestType = order.technicianId ? 'direct' : 'public';
        changed = true;
      }
      if (order.directTechnicianId === undefined) {
        order.directTechnicianId = order.requestType === 'direct' ? (order.technicianId || null) : null;
        changed = true;
      }
      if (order.acceptedOfferId === undefined) { order.acceptedOfferId = null; changed = true; }
      if (!Array.isArray(order.rejectedBy)) { order.rejectedBy = []; changed = true; }
      if (order.status === ['in', 'progress'].join('_')) { order.status = 'on_the_way'; changed = true; }
      if (['accepted', 'on_the_way', 'completed'].indexOf(order.status) !== -1 && !order.acceptedAt) {
        order.acceptedAt = order.updatedAt || order.createdAt || nowIso(); changed = true;
      }
      if (['on_the_way', 'completed'].indexOf(order.status) !== -1 && !order.onTheWayAt) {
        order.onTheWayAt = order.updatedAt || order.createdAt || nowIso(); changed = true;
      }
      if (order.status === 'cancelled') {
        if (!order.cancelledAt) { order.cancelledAt = order.updatedAt || order.createdAt || nowIso(); changed = true; }
        if (!order.cancelledFromStatus) {
          order.cancelledFromStatus = order.completedAt ? 'completed' : order.onTheWayAt ? 'on_the_way' :
            order.acceptedAt || order.technicianId ? 'accepted' : 'pending';
          changed = true;
        }
        if (order.cancellationReason === undefined) { order.cancellationReason = ''; changed = true; }
      }
      if (order.status === 'completed' && !order.completedAt) {
        order.completedAt = order.updatedAt || order.createdAt || nowIso(); changed = true;
      }
    });
    ['orders', 'savedLocations'].forEach(function (key) {
      (db[key] || []).forEach(function (item) {
        if (Object.prototype.hasOwnProperty.call(item, ['place', 'Type'].join(''))) {
          delete item[['place', 'Type'].join('')]; changed = true;
        }
      });
    });
    if (!db.settings || typeof db.settings !== 'object') {
      db.settings = {platformCommissionRate: 0.05, paymentMethods: PAYMENT_METHODS.slice(), updatedAt: nowIso()};
      changed = true;
    }
    if (!(Number(db.settings.platformCommissionRate) >= 0 && Number(db.settings.platformCommissionRate) < 1)) {
      db.settings.platformCommissionRate = 0.05; changed = true;
    }
    (db.services || []).forEach(function (service) {
      if (service.isActive === undefined) { service.isActive = true; changed = true; }
    });
    (db.complaints || []).forEach(function (complaint) {
      var legacy = {'جديدة': 'new', 'قيد المراجعة': 'under_review', 'تم الرد': 'under_review', 'تم الحل': 'resolved', 'مرفوضة': 'rejected'};
      if (legacy[complaint.status]) { complaint.status = legacy[complaint.status]; changed = true; }
      if (!Array.isArray(complaint.replies)) { complaint.replies = []; changed = true; }
      if (!complaint.updatedAt) { complaint.updatedAt = complaint.createdAt || nowIso(); changed = true; }
    });
    [['user', db.users], ['order', db.orders], ['offer', db.offers], ['notification', db.notifications],
      ['message', db.messages], ['complaint', db.complaints], ['transaction', db.transactions],
      ['payment', db.payments], ['review', db.reviews], ['contact', db.contacts],
      ['withdrawal', db.withdrawals], ['reschedule', db.rescheduleRequests], ['service', db.services]].forEach(function (pair) {
      var maxId = (pair[1] || []).reduce(function (max, item) {
        return Math.max(max, numberValue(item.id));
      }, 0);
      if (numberValue(db.sequences[pair[0]]) < maxId) {
        db.sequences[pair[0]] = maxId; changed = true;
      }
    });
    ['orders', 'payments'].forEach(function (key) {
      (db[key] || []).forEach(function (item) {
        if (item.paymentMethod === LEGACY_PAYMENT_METHOD) { item.paymentMethod = 'instapay'; changed = true; }
      });
    });
    (db.transactions || []).forEach(function (item) {
      if (item.method === LEGACY_PAYMENT_METHOD) { item.method = 'instapay'; changed = true; }
    });
    if (!Array.isArray(db.withdrawals)) {
      db.withdrawals = (db.transactions || []).filter(function (item) { return item.type === 'withdrawal'; })
        .map(function (item) {
          var withdrawal = {
            id: nextId(db, 'withdrawal'), technicianId: item.technicianId,
            transactionId: item.id, amount: Math.abs(numberValue(item.amount)),
            method: item.method === LEGACY_PAYMENT_METHOD ? 'instapay' : item.method,
            status: item.status === 'completed' ? 'transferred' : (item.status || 'pending'),
            payoutDetails: item.payoutDetails || {account: item.account || ''},
            accountHolderName: item.accountHolderName || '', note: item.note || '',
            createdAt: item.createdAt || item.date || nowIso(), updatedAt: item.updatedAt || item.createdAt || item.date || nowIso()
          };
          item.withdrawalId = withdrawal.id;
          if (item.status === 'completed') item.status = 'transferred';
          return withdrawal;
        });
      changed = true;
    }
    db.withdrawals.forEach(function (item) {
      if (item.method === LEGACY_PAYMENT_METHOD) { item.method = 'instapay'; changed = true; }
    });
    (db.users || []).forEach(function (user) {
      if (user.role === 'Technician') {
        var defaults = defaultPayoutMethods(user);
        if (!user.payoutMethods) { user.payoutMethods = defaults; changed = true; }
        else {
          Object.keys(defaults).forEach(function (key) {
            if (user.payoutMethods[key] === undefined) {
              user.payoutMethods[key] = defaults[key]; changed = true;
            }
          });
        }
      }
    });
    (db.transactions || []).forEach(function (item) {
      if (item.type !== 'earning') return;
      var linkedOrder = item.orderId ? db.orders.find(function (order) { return String(order.id) === String(item.orderId); }) : null;
      var rate = commissionRate(db);
      var gross = linkedOrder ? Math.round(numberValue(linkedOrder.total)) : Math.round(numberValue(item.amount) / (1 - rate || 0.95));
      var fee = Math.round(gross * rate);
      if (item.amount !== gross - fee || item.platformFee !== fee) changed = true;
      item.orderTotal = gross;
      item.platformRate = rate;
      item.platformFee = fee;
      item.netEarnings = gross - fee;
      item.amount = gross - fee;
    });
    if (changed) saveDb(db);
    return db;
  }
  function loadDb() {
    if (!isEnabled()) fail('وضع العرض التجريبي غير مفعّل.', 404);
    try {
      var raw = window.localStorage.getItem(DB_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === DB_VERSION && Array.isArray(parsed.users) && Array.isArray(parsed.orders)) return migrateDb(parsed);
      }
    } catch (error) { /* fall through to a clean seed */ }
    var db = migrateDb(createSeed());
    saveDb(db);
    return db;
  }
  function saveDb(db) {
    try {
      window.localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (error) {
      // If image thumbnails filled storage, retry without thumbnails.
      db.orders.forEach(function (order) { order.photoThumb = ''; order.beforePhotoThumb = ''; order.afterPhotoThumb = ''; });
      db.users.forEach(function (user) { user.avatarThumb = ''; });
      try { window.localStorage.setItem(DB_KEY, JSON.stringify(db)); }
      catch (retryError) { fail('مساحة التخزين المحلية ممتلئة. أعد ضبط بيانات العرض ثم حاول مرة أخرى.', 507); }
    }
  }
  function reset() {
    if (!isEnabled()) return false;
    var db = createSeed();
    saveDb(db);
    return true;
  }
  function nextId(db, key) {
    db.sequences[key] = Number(db.sequences[key] || 1) + 1;
    return db.sequences[key];
  }
  function findUser(db, id) {
    return db.users.find(function (user) { return String(user.id) === String(id); }) || null;
  }
  function publicUser(user) {
    if (!user) return null;
    var result = clone(user);
    delete result.passwordHash;
    result.nationalIdMasked = maskedNationalId(result.nationalId);
    delete result.nationalId;
    result.name = result.fullName;
    result.accountStatus = result.accountStatus || 'active';
    result.avatarUrl = result.avatarUrl || result.avatarThumb || '';
    if (result.role === 'Technician') {
      result.identityStatus = result.identityStatus || (result.verified ? 'verified' : 'pending');
      result.bio = result.bio || result.desc || result.skills || '';
    }
    result.available = result.available === true || result.isAvailable === true;
    result.isAvailable = result.available;
    return result;
  }
  function maskedAccount(value) {
    var raw = text(value);
    if (!raw) return '';
    if (raw.indexOf('@') !== -1) return raw.charAt(0) + '***' + raw.slice(raw.indexOf('@'));
    var compact = raw.replace(/\s/g, '');
    return compact.length <= 4 ? '****' : '****' + compact.slice(-4);
  }
  function payoutMethodsMasked(methods) {
    methods = methods || {};
    return {
      vodafoneCash: maskedAccount(methods.vodafoneCash),
      orangeCash: maskedAccount(methods.orangeCash),
      etisalatCash: maskedAccount(methods.etisalatCash),
      wePay: maskedAccount(methods.wePay),
      instapay: maskedAccount(methods.instapay),
      bankName: methods.bankName || '',
      bankAccount: maskedAccount(methods.bankAccount),
      accountHolderName: methods.accountHolderName || ''
    };
  }
  function withdrawalView(item) {
    var result = clone(item);
    var details = result.payoutDetails || {};
    result.payoutDetailsMasked = {
      walletPhone: maskedAccount(details.walletPhone),
      instapayAccount: maskedAccount(details.instapayAccount),
      bankName: details.bankName || '',
      bankAccount: maskedAccount(details.bankAccount),
      account: maskedAccount(details.account)
    };
    delete result.payoutDetails;
    result.statusAr = {
      pending: 'قيد المراجعة', approved: 'تمت الموافقة', transferred: 'تم التحويل',
      completed: 'تم التحويل', rejected: 'مرفوض', cancelled: 'ملغي'
    }[result.status] || result.status;
    return result;
  }
  function customerProfileView(db, user) {
    var result = publicUser(user);
    var orders = db.orders.filter(function (order) { return String(order.customerId) === String(user.id); });
    var activeStatuses = ['pending', 'new', 'accepted', 'on_the_way'];
    result.stats = {
      totalOrders: orders.length,
      activeOrders: orders.filter(function (order) { return activeStatuses.indexOf(order.status) !== -1; }).length,
      completedOrders: orders.filter(function (order) { return order.status === 'completed'; }).length,
      cancelledOrders: orders.filter(function (order) { return order.status === 'cancelled'; }).length,
      totalSpent: Math.round(orders.filter(function (order) {
        return order.paymentStatus === 'paid' || order.status === 'completed';
      }).reduce(function (sum, order) { return sum + numberValue(order.total); }, 0)),
      unreadNotifications: db.notifications.filter(function (item) {
        return String(item.userId) === String(user.id) && !item.read;
      }).length,
      openComplaints: db.complaints.filter(function (item) {
        return String(item.customerId) === String(user.id) &&
          ['new', 'under_review'].indexOf(item.status) !== -1;
      }).length
    };
    return result;
  }
  function technicianView(db, user) {
    var result = publicUser(user);
    if (!result) return null;
    result.desc = result.desc || result.skills || '';
    result.price = result.price || result.basePrice || 0;
    result.basePrice = result.basePrice || result.price || 0;
    result.services = db.services.filter(function (service) { return service.category === user.specialization; })
      .map(function (service) { return {id: service.id, name: service.name, category: service.category, price: service.basePrice, basePrice: service.basePrice}; });
    result.reviewsList = db.reviews.filter(function (review) { return String(review.technicianId) === String(user.id); })
      .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
      .map(function (review) {
        var customer = findUser(db, review.customerId);
        return {id: review.id, customer: customer ? customer.fullName : 'عميل', name: customer ? customer.fullName : 'عميل', rating: review.rating, comment: review.comment, tags: review.tags || [], createdAt: review.createdAt};
      });
    var active = db.orders.filter(function (order) {
      return String(order.technicianId) === String(user.id) && ['pending', 'accepted', 'on_the_way'].indexOf(order.status) !== -1;
    }).length;
    result.activeOrders = active;
    var financials = technicianFinancials(db, user);
var nearby = db.orders.filter(function (order) { return isNearbyOrder(db, user, order); }).length;
    var directPending = db.orders.filter(function (order) { return isDirectOrder(user, order); }).length;
    var completedInDemo = db.orders.filter(function (order) {
      return String(order.technicianId) === String(user.id) && order.status === 'completed';
    }).length;
    result.stats = {
      nearbyOrders: nearby,
      directOrders: directPending,
      publicNearbyOrders: nearby,
      activeOrders: active,
      completedOrders: Math.max(numberValue(user.jobs), completedInDemo),
      cancelledOrders: db.orders.filter(function (order) { return String(order.technicianId) === String(user.id) && order.status === 'cancelled'; }).length,
      rating: user.rating || 0,
      reviews: user.reviews || 0,
      availableBalance: financials.availableBalance,
      balance: financials.balance,
      totalEarnings: financials.totalEarnings,
      pendingWithdrawal: financials.pendingWithdrawal,
      totalWithdrawn: financials.totalWithdrawn,
      transactions: db.transactions.filter(function (item) {
        return String(item.technicianId) === String(user.id);
      }).length,
      unreadNotifications: db.notifications.filter(function (item) {
        return String(item.userId) === String(user.id) && !item.read;
      }).length
    };
    result.pendingWithdrawal = financials.pendingWithdrawal;
    result.totalWithdrawn = financials.totalWithdrawn;
    result.payoutMethods = clone(user.payoutMethods || defaultPayoutMethods(user));
    result.payoutMethodsMasked = payoutMethodsMasked(result.payoutMethods);
    result.availableBalance = financials.availableBalance;
    result.balance = financials.balance;
    result.totalEarnings = financials.totalEarnings;
    return result;
  }
  function isDirectOrder(technician, order) {
    return order.status === 'pending' && order.requestType === 'direct' &&
      String(order.directTechnicianId || order.technicianId) === String(technician.id);
  }
  function publicDistance(db, technician, order) {
    return distanceFor(order.locationId, technician);
  }
  function isNearbyOrder(db, technician, order) {
    if (technician.accountStatus === 'suspended' || technician.identityStatus === 'pending' ||
        technician.identityStatus === 'rejected') return false;
    if (order.status !== 'pending' || order.requestType !== 'public' || order.technicianId) return false;
    if ((order.rejectedBy || []).map(String).indexOf(String(technician.id)) !== -1) return false;
    if (order.category !== technician.specialization) return false;
    var areas = technician.serviceAreaIds || [];
    var distance = publicDistance(db, technician, order);
    var radius = numberValue(technician.radiusKm, 15);
    return areas.indexOf(order.locationId) !== -1 || order.locationId === technician.locationId || distance <= radius;
  }
  function eligibleTechnicians(db, order) {
    return db.users.filter(function (user) {
      return user.role === 'Technician' && (user.available || user.isAvailable) && isNearbyOrder(db, user, order);
    }).sort(function (a, b) {
      return publicDistance(db, a, order) - publicDistance(db, b, order) || numberValue(b.rating) - numberValue(a.rating);
    });
  }
  function offerView(db, offer, order, viewer) {
    var technician = findUser(db, offer.technicianId);
    var result = clone(offer);
    result.technicianName = technician ? technician.fullName : '';
    result.technicianRating = technician ? technician.rating : '';
    result.technicianReviews = technician ? technician.reviews : '';
    result.technicianSpecialization = technician ? technician.specialization : '';
    result.distance = technician && order ? publicDistance(db, technician, order) : '';
    var customerView = viewer && viewer.role === 'Customer';
    result.statusAr = customerView
      ? {pending: 'بانتظار قرارك', accepted: 'تم قبول العرض', rejected: 'رفضت العرض', withdrawn: 'سحب الفني العرض', closed: 'أُغلق العرض'}[offer.status]
      : {pending: 'بانتظار قرار العميل', accepted: 'قبل العميل عرضك', rejected: 'رفض العميل عرضك', withdrawn: 'سحبت عرضك', closed: 'اختار العميل عرضًا آخر'}[offer.status];
    result.statusAr = result.statusAr || offer.status;
    return result;
  }
  function complaintView(db, complaint) {
    var view = clone(complaint);
    var order = db.orders.find(function (item) { return String(item.id) === String(complaint.orderId); });
    var service = order ? db.services.find(function (item) { return String(item.id) === String(order.serviceId); }) : null;
    var tech = order && order.technicianId ? findUser(db, order.technicianId) : null;
    var customer = findUser(db, complaint.customerId);
    view.service = service ? service.name : '';
    view.technicianId = order ? order.technicianId : null;
    view.technician = tech ? tech.fullName : '';
    view.customer = customer ? customer.fullName : '';
    view.statusLabel = {new: 'جديدة', under_review: 'قيد المراجعة', resolved: 'تم الحل', rejected: 'مرفوضة'}[view.status] || view.status;
    return view;
  }

  function orderView(db, order, viewer) {
    var result = clone(order);
    var customer = findUser(db, order.customerId);
    var technician = findUser(db, order.technicianId);
    result.customer = customer ? customer.fullName : '';
    result.customerName = result.customer;
    result.technician = technician ? technician.fullName : '';
    result.technicianName = result.technician;
    result.technicianPhone = technician ? technician.phone : '';
    var isCustomerOwner = viewer && viewer.role === 'Customer' && String(order.customerId) === String(viewer.id);
    var isAssignedTechnician = viewer && viewer.role === 'Technician' &&
      String(order.technicianId) === String(viewer.id) && ['accepted', 'on_the_way', 'completed'].indexOf(order.status) !== -1;
    if (viewer && viewer.role === 'Technician' && !isAssignedTechnician) {
      result.address = '';
      result.detailedAddress = '';
    }
    result.customerPhone = isAssignedTechnician ? (customer ? customer.phone : '') : '';
    result.technicianPhone = isCustomerOwner && order.technicianId && ['accepted', 'on_the_way', 'completed'].indexOf(order.status) !== -1
      ? (technician ? technician.phone : '') : (viewer && viewer.role === 'Technician' ? result.technicianPhone : '');
    result.customerRating = customer ? customer.customerRating : order.rating;
    result.TechnicianId = order.technicianId || null;
    result.title = order.service;
    result.statusAr = STATUS_AR[order.status] || order.status;
    result.amount = order.total;
    var history = (db.rescheduleRequests || []).filter(function (item) {
      return String(item.orderId) === String(order.id);
    }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    result.rescheduleHistory = clone(history);
    result.pendingReschedule = clone(history.find(function (item) { return item.status === 'pending'; }) || null);
    var review = (db.reviews || []).find(function (item) { return String(item.orderId) === String(order.id); });
    var breakdown = earningBreakdown(result.total, db);
    result.platformRate = breakdown.platformRate;
    result.platformFee = breakdown.platformFee;
    result.netEarnings = breakdown.netEarnings;
    result.review = review ? clone(review) : null;
    result.price = order.total;
    var offers = (db.offers || []).filter(function (offer) { return String(offer.orderId) === String(order.id); });
    result.offersCount = offers.filter(function (offer) { return offer.status === 'pending'; }).length;
    if (isCustomerOwner) {
      result.offers = offers.slice().sort(function (a, b) {
        return String(b.createdAt).localeCompare(String(a.createdAt));
      }).map(function (offer) { return offerView(db, offer, order, viewer); });
    } else if (viewer && viewer.role === 'Technician') {
      var own = offers.filter(function (offer) { return String(offer.technicianId) === String(viewer.id); })
        .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })[0];
      result.myOffer = own ? offerView(db, own, order, viewer) : null;
      result.offers = result.myOffer ? [result.myOffer] : [];
      result.distance = publicDistance(db, viewer, order);
    } else {
      result.offers = [];
    }
    return result;
  }
  function notify(db, userId, type, title, body, icon, orderId) {
    if (!userId) return;
    var createdAt = nowIso();
    db.notifications.push({
      id: nextId(db, 'notification'), userId: Number(userId), type: type || 'order',
      title: title, body: body, icon: icon || 'ri-notification-3-line',
      read: false, createdAt: createdAt, time: createdAt, orderId: orderId || null
    });
  }
  function currentUser(db) {
    var token = '';
    try { token = window.localStorage.getItem(cfg.TOKEN_KEY) || ''; } catch (error) { token = ''; }
    var userId = token && db.sessions ? db.sessions[token] : null;
    return userId ? findUser(db, userId) : null;
  }
  function requireUser(db) {
    var user = currentUser(db);
    if (!user) fail('انتهت الجلسة. سجّل الدخول مرة أخرى.', 401);
    return user;
  }
  function requireRole(db, role) {
    var user = requireUser(db);
    if (user.role !== role) fail('هذا الإجراء غير متاح لنوع حسابك.', 403);
    return user;
  }
  function sessionResult(db, user, message) {
    var token = 'demo-token-' + user.id + '-' + Date.now().toString(36) + '-' + Math.random().toString(16).slice(2);
    db.sessions[token] = user.id;
    return {token: token, user: publicUser(user), message: message};
  }
  function validateLocationId(id) {
    if (!validLocation(id)) fail('اختر منطقة خدمة صحيحة من القائمة.', 400);
    return id;
  }
  function validateAreas(values) {
    var areas = asArray(values).map(text).filter(Boolean);
    if (!areas.length) fail('اختر منطقة عمل واحدة على الأقل.', 400);
    areas.forEach(validateLocationId);
    return Array.from(new Set(areas));
  }
  function distanceFor(locationId, technician) {
    var ids = locationIds();
    var a = ids.indexOf(locationId);
    var b = technician ? ids.indexOf(technician.locationId) : 0;
    if (a < 0) a = 0;
    if (b < 0) b = 0;
    return Math.round((1.5 + Math.abs(a - b) * 0.45) * 10) / 10;
  }
  function recalculateOrder(order) {
    order.total = numberValue(order.servicePrice) + numberValue(order.extraCost);
    order.updatedAt = nowIso();
  }
  function commissionRate(db) {
    var fromSettings = db && db.settings ? Number(db.settings.platformCommissionRate) : NaN;
    if (isFinite(fromSettings) && fromSettings >= 0 && fromSettings < 1) return fromSettings;
    var rate = window.APP_CONFIG && Number(window.APP_CONFIG.PLATFORM_COMMISSION_RATE);
    return rate > 0 && rate < 1 ? rate : 0.05;
  }
  function earningBreakdown(total, db) {
    var gross = Math.round(numberValue(total));
    var rate = commissionRate(db);
    var fee = Math.round(gross * rate);
    return {orderTotal: gross, platformRate: rate, platformFee: fee, netEarnings: gross - fee};
  }
  function recordEarning(db, order) {
    if (!order.technicianId || order.status !== 'completed') return;
    var breakdown = earningBreakdown(order.total, db);
    var amount = breakdown.netEarnings;
    var existing = db.transactions.find(function (item) {
      return item.type === 'earning' && String(item.orderId) === String(order.id);
    });
    if (existing) {
      existing.amount = amount;
      existing.orderTotal = breakdown.orderTotal;
      existing.platformRate = breakdown.platformRate;
      existing.platformFee = breakdown.platformFee;
      existing.netEarnings = breakdown.netEarnings;
      existing.method = order.paymentMethod;
      existing.status = 'completed';
    } else {
      db.transactions.push({
        id: nextId(db, 'transaction'), technicianId: order.technicianId,
        title: 'أرباح طلب صيانة', amount: amount, orderTotal: breakdown.orderTotal, platformRate: breakdown.platformRate, platformFee: breakdown.platformFee, netEarnings: breakdown.netEarnings, method: order.paymentMethod,
        status: 'completed', type: 'earning', orderId: order.id,
        date: nowIso(), createdAt: nowIso()
      });
    }
    order.earningRecorded = true;
  }
  function technicianFinancials(db, technician) {
    var transactions = db.transactions.filter(function (item) { return String(item.technicianId) === String(technician.id); });
    var available = transactions.reduce(function (sum, item) {
      if (item.status === 'completed' || item.status === 'transferred') return sum + numberValue(item.amount);
      if (item.type === 'withdrawal' && ['pending', 'approved'].indexOf(item.status) !== -1) {
        return sum + numberValue(item.amount);
      }
      return sum;
    }, 0);
    var withdrawals = (db.withdrawals || []).filter(function (item) {
      return String(item.technicianId) === String(technician.id);
    });
    var pendingWithdrawal = withdrawals.filter(function (item) {
      return ['pending', 'approved'].indexOf(item.status) !== -1;
    }).reduce(function (sum, item) { return sum + numberValue(item.amount); }, 0);
    var totalWithdrawn = withdrawals.filter(function (item) {
      return ['transferred', 'completed'].indexOf(item.status) !== -1;
    }).reduce(function (sum, item) { return sum + numberValue(item.amount); }, 0);
    var positive = transactions.filter(function (item) { return item.status === 'completed' && item.amount > 0; })
      .reduce(function (sum, item) { return sum + numberValue(item.amount); }, 0);
    var monthStart = new Date();
    monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    var monthTotal = transactions.filter(function (item) {
      return item.status === 'completed' && item.amount > 0 && new Date(item.createdAt || item.date) >= monthStart;
    }).reduce(function (sum, item) { return sum + numberValue(item.amount); }, 0);
    return {
      availableBalance: Math.max(0, Math.round(available)),
      balance: Math.max(0, Math.round(available)),
      walletBalance: Math.max(0, Math.round(available)),
      totalEarnings: Math.round(numberValue(technician.historicalEarnings) + positive),
      pendingWithdrawal: Math.round(pendingWithdrawal),
      totalWithdrawn: Math.round(totalWithdrawn),
      monthTotal: Math.round(monthTotal),
      pendingEarnings: Math.round(transactions.filter(function (item) { return item.type === 'earning' && item.status === 'pending'; }).reduce(function (sum, item) { return sum + numberValue(item.amount); }, 0)),
      earningsToday: Math.round(transactions.filter(function (item) { return item.type === 'earning' && String(item.createdAt || item.date).slice(0, 10) === todayKey(); }).reduce(function (sum, item) { return sum + numberValue(item.amount); }, 0)),
      earningsWeek: Math.round(transactions.filter(function (item) { return item.type === 'earning' && new Date(item.createdAt || item.date).getTime() >= Date.now() - 7 * 86400000; }).reduce(function (sum, item) { return sum + numberValue(item.amount); }, 0)),
      earningsMonth: Math.round(monthTotal),
      earningsPeriods: [5, 4, 3, 2, 1, 0].map(function (back) {
        var start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0); start.setMonth(start.getMonth() - back);
        var end = new Date(start); end.setMonth(end.getMonth() + 1);
        return {label: start.toISOString().slice(0, 7), amount: Math.round(transactions.filter(function (item) {
          var when = new Date(item.createdAt || item.date).getTime();
          return item.type === 'earning' && when >= start.getTime() && when < end.getTime();
        }).reduce(function (sum, item) { return sum + numberValue(item.amount); }, 0))};
      }),
      totalOrders: numberValue(technician.jobs),
      completedOrders: numberValue(technician.jobs),
      rating: technician.rating || 0,
      workHours: technician.workHours || 0,
      acceptanceRate: technician.acceptanceRate || 0
    };
  }

  function fileMeta(file) {
    if (!file) return null;
    return {name: file.name || 'ملف مرفق', size: file.size || 0, type: file.type || ''};
  }
  function makeThumbnail(file) {
    return new Promise(function (resolve) {
      if (!file || !/^image\//.test(file.type || '') || !window.URL || !window.Image || !document.createElement) {
        resolve('');
        return;
      }
      var url = '';
      try { url = URL.createObjectURL(file); } catch (error) { resolve(''); return; }
      var image = new Image();
      image.onload = function () {
        try {
          var scale = Math.min(1, 360 / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round((image.naturalWidth || 1) * scale));
          canvas.height = Math.max(1, Math.round((image.naturalHeight || 1) * scale));
          var context = canvas.getContext('2d');
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          var dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          URL.revokeObjectURL(url);
          resolve(dataUrl.length <= 180000 ? dataUrl : '');
        } catch (error) {
          try { URL.revokeObjectURL(url); } catch (ignored) {}
          resolve('');
        }
      };
      image.onerror = function () {
        try { URL.revokeObjectURL(url); } catch (ignored) {}
        resolve('');
      };
      image.src = url;
    });
  }
  function parseBody(body) {
    if (!body) return Promise.resolve({data: {}, files: {}});
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      var data = {};
      var files = {};
      var jobs = [];
      body.forEach(function (value, key) {
        var isFile = typeof File !== 'undefined' && value instanceof File;
        var isBlob = typeof Blob !== 'undefined' && value instanceof Blob && value.size > 0;
        if (isFile || isBlob) {
          files[key] = fileMeta(value);
          if (['photo', 'avatar', 'beforePhoto', 'afterPhoto'].indexOf(key) !== -1) {
            jobs.push(makeThumbnail(value).then(function (thumb) { files[key].thumb = thumb; }));
          }
          return;
        }
        if (data[key] !== undefined) {
          if (!Array.isArray(data[key])) data[key] = [data[key]];
          data[key].push(value);
        } else data[key] = value;
      });
      return Promise.all(jobs).then(function () { return {data: data, files: files}; });
    }
    return Promise.resolve({data: clone(body) || {}, files: {}});
  }

  function ensureUniqueIdentity(db, email, phone, exceptId) {
    var duplicateEmail = db.users.some(function (user) {
      return String(user.id) !== String(exceptId || '') && lower(user.email) === lower(email);
    });
    if (duplicateEmail) fail('هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول أو استخدم بريدًا آخر.', 409);
    var duplicatePhone = db.users.some(function (user) {
      return String(user.id) !== String(exceptId || '') && digits(user.phone) === digits(phone);
    });
    if (duplicatePhone) fail('رقم الهاتف مسجل بالفعل. سجّل الدخول أو استخدم رقمًا آخر.', 409);
  }
  function validateRegistration(data, role) {
    if (data.role && data.role !== role) fail('نوع الحساب غير صحيح.', 400);
    if (!text(data.fullName)) fail('أدخل الاسم بالكامل.', 400);
    if (!/^01[0-9]{9}$/.test(digits(data.phone))) fail('رقم الهاتف يجب أن يكون 11 رقمًا ويبدأ بـ 01.', 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(data.email))) fail('أدخل بريدًا إلكترونيًا صحيحًا.', 400);
    if (String(data.password || '').length < 6) fail('كلمة المرور يجب ألا تقل عن 6 أحرف في وضع العرض التجريبي.', 400);
    validateLocationId(data.locationId);
    if (!text(data.address)) fail('أدخل العنوان التفصيلي.', 400);
  }
  function register(db, data, files, role) {
    validateRegistration(data, role);
    ensureUniqueIdentity(db, data.email, data.phone, null);
    var user = {
      id: nextId(db, 'user'), role: role, fullName: text(data.fullName), name: text(data.fullName),
      email: lower(data.email), phone: digits(data.phone),
      passwordHash: passwordHashFor(data.password),
      locationId: data.locationId, address: text(data.address), customerRating: 5,
      settings: {orderNotifications: true, smsNotifications: false, language: 'ar', defaultLocationId: data.locationId},
      accountStatus: 'active', createdAt: nowIso()
    };
    if (role === 'Technician') {
      if (!/^[0-9]{14}$/.test(digits(data.nationalId))) fail('الرقم القومي يجب أن يكون 14 رقمًا.', 400);
      if (CATEGORIES.indexOf(data.specialization) === -1) fail('اختر تخصصًا صحيحًا.', 400);
      var experience = Number(data.experience);
      if (EXPERIENCE_VALUES.indexOf(experience) === -1) fail('اختر سنوات الخبرة من القائمة.', 400);
      if (!files.idCardImage) fail('ارفع صورة البطاقة أو الصورة الشخصية لإتمام التسجيل.', 400);
      user.nationalId = digits(data.nationalId);
      user.specialization = data.specialization;
      user.experience = experience;
      user.skills = text(data.skills);
      user.desc = text(data.skills);
      user.bio = text(data.skills);
      user.identityStatus = 'verified';
      user.payoutMethods = defaultPayoutMethods(user);
      user.serviceAreaIds = validateAreas(data.serviceAreaIds);
      user.radiusKm = 15;
      user.basePrice = 250;
      user.price = 250;
      user.rating = 5;
      user.reviews = 0;
      user.jobs = 0;
      user.verified = true;
      user.available = true;
      user.isAvailable = true;
      user.distance = 2;
      user.workHours = 0;
      user.historicalEarnings = 0;
      user.acceptanceRate = 100;
      user.idCardImageName = files.idCardImage.name;
      user.idCardImageSize = files.idCardImage.size;
    }
    db.users.push(user);
    notify(db, user.id, 'order', 'مرحبًا بك في كليك فني', 'تم إنشاء حسابك بنجاح ويمكنك الآن استخدام المنصة.', 'ri-user-add-line', null);
    var result = sessionResult(db, user, role === 'Customer' ? 'تم إنشاء حساب العميل بنجاح' : 'تم إنشاء حساب الفني بنجاح');
    saveDb(db);
    return result;
  }
  function login(db, data) {
    var identifier = lower(data.email || data.phone || data.identifier);
    var user = db.users.find(function (item) {
      return lower(item.email) === identifier || digits(item.phone) === digits(identifier);
    });
    if (!user || !verifyPassword(user, data.password || '')) {
      fail('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 401);
    }
    if (user.role !== 'Customer' && user.role !== 'Technician') {
      fail('حساب الإدارة لا يدخل من هنا. استخدم لوحة الإدارة المنفصلة.', 403);
    }
    if (user.accountStatus === 'suspended') {
      fail('حسابك موقوف حاليًا. تواصل مع فريق الدعم لمراجعة الحساب.', 403);
    }
    if (user.role === 'Technician' && user.identityStatus === 'pending') {
      fail('حسابك قيد مراجعة الإدارة. سنعلمك فور اعتماد حسابك.', 403);
    }
    if (user.role === 'Technician' && user.identityStatus === 'rejected') {
      fail('لم يتم اعتماد حسابك. تواصل مع فريق الدعم لمراجعة البيانات.', 403);
    }
    user.passwordHash = passwordHashFor(data.password || '');
    var result = sessionResult(db, user, 'تم تسجيل الدخول بنجاح');
    saveDb(db);
    return result;
  }
  function updateProfile(db, user, data, files) {
    var email = data.email ? lower(data.email) : user.email;
    var phone = data.phone ? digits(data.phone) : user.phone;
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('أدخل بريدًا إلكترونيًا صحيحًا.', 400);
    if (data.phone && !/^01[0-9]{9}$/.test(phone)) fail('رقم الهاتف يجب أن يكون 11 رقمًا ويبدأ بـ 01.', 400);
    ensureUniqueIdentity(db, email, phone, user.id);
    if (data.fullName) { user.fullName = text(data.fullName); user.name = user.fullName; }
    user.email = email;
    user.phone = phone;
    if (data.locationId) user.locationId = validateLocationId(data.locationId);
    if (data.address !== undefined) user.address = text(data.address);
    if (files.avatar) {
      user.avatarName = files.avatar.name;
      if (files.avatar.thumb) user.avatarThumb = files.avatar.thumb;
    }
    if (user.settings && data.locationId) user.settings.defaultLocationId = user.locationId;
    user.updatedAt = nowIso();
    saveDb(db);
    return user.role === 'Customer' ? customerProfileView(db, user) : technicianView(db, user);
  }
  function changePassword(db, user, data) {
    if (!verifyPassword(user, data.currentPassword || '')) {
      fail('كلمة المرور الحالية غير صحيحة.', 400);
    }
    if (String(data.newPassword || '').length < 6) {
      fail('كلمة المرور يجب ألا تقل عن 6 أحرف في وضع العرض التجريبي.', 400);
    }
    if (data.confirmPassword !== undefined && data.confirmPassword !== data.newPassword) {
      fail('كلمتا المرور غير متطابقتين.', 400);
    }
    user.passwordHash = passwordHashFor(data.newPassword);
    user.updatedAt = nowIso();
    saveDb(db);
    return {message: 'تم تغيير كلمة المرور بنجاح'};
  }
  function updateSettings(db, user, data) {
    user.createdAt = user.createdAt || isoOffsetHours(-24 * (90 + Number(user.id || 1) * 7));
    user.accountStatus = user.accountStatus || 'active';
    if (user.role === 'Technician') {
      user.identityStatus = user.identityStatus || (user.verified ? 'verified' : 'pending');
      user.bio = user.bio || user.desc || user.skills || '';
      user.payoutMethods = user.payoutMethods || {
        vodafoneCash: user.phone || '', orangeCash: '', etisalatCash: '', wePay: '', instapay: user.phone || '',
        bankName: '', bankAccount: '', accountHolderName: user.fullName || ''
      };
    }
    user.settings = user.settings || {};
    if (data.orderNotifications !== undefined) user.settings.orderNotifications = boolValue(data.orderNotifications);
    if (data.smsNotifications !== undefined) user.settings.smsNotifications = boolValue(data.smsNotifications);
    if (data.language) {
      if (['ar', 'en'].indexOf(data.language) === -1) fail('اختر لغة صحيحة.', 400);
      user.settings.language = data.language;
    }
    if (data.defaultLocationId) user.settings.defaultLocationId = validateLocationId(data.defaultLocationId);
    if (text(data.newPassword)) {
      if (String(data.newPassword).length < 6) fail('كلمة المرور يجب ألا تقل عن 6 أحرف في وضع العرض التجريبي.', 400);
      user.passwordHash = passwordHashFor(data.newPassword);
    }
    saveDb(db);
    return clone(user.settings);
  }
  function validatePayoutMethods(methods) {
    methods = methods || {};
    var result = {
      vodafoneCash: digits(methods.vodafoneCash),
      orangeCash: digits(methods.orangeCash),
      etisalatCash: digits(methods.etisalatCash),
      wePay: digits(methods.wePay),
      instapay: text(methods.instapay),
      bankName: text(methods.bankName),
      bankAccount: text(methods.bankAccount).replace(/\s/g, ''),
      accountHolderName: text(methods.accountHolderName)
    };
    ['vodafoneCash', 'orangeCash', 'etisalatCash', 'wePay'].forEach(function (key) {
      if (result[key] && !/^01[0-9]{9}$/.test(result[key])) {
        fail('أدخل رقم محفظة إلكترونية صحيحًا من 11 رقمًا يبدأ بـ 01.', 400);
      }
    });
    if (result.instapay && !(/^01[0-9]{9}$/.test(digits(result.instapay)) ||
        /^[A-Za-z0-9._-]{3,}(@[A-Za-z0-9._-]+)?$/.test(result.instapay))) {
      fail('أدخل رقم هاتف أو عنوان إنستا باي صحيحًا.', 400);
    }
    if (result.bankAccount && !/^[A-Za-z0-9-]{6,34}$/.test(result.bankAccount)) {
      fail('أدخل رقم حساب بنكي أو IBAN صحيحًا.', 400);
    }
    if (result.bankAccount && !result.bankName) fail('أدخل اسم البنك مع رقم الحساب أو IBAN.', 400);
    return result;
  }
  function updateTechnician(db, user, data, files) {
    if (data.specialization !== undefined && text(data.specialization) !== text(user.specialization)) {
      fail('لا يمكن تعديل التخصص والرقم القومي من الملف الشخصي.', 403);
    }
    if (data.nationalId !== undefined && digits(data.nationalId) !== digits(user.nationalId)) {
      fail('لا يمكن تعديل التخصص والرقم القومي من الملف الشخصي.', 403);
    }
    var experience;
    if (data.experience !== undefined && data.experience !== '') {
      var experienceMap = {'أقل من سنة': 0, '1–3 سنوات': 1, '4–7 سنوات': 4, '8–12 سنة': 8, 'أكثر من 12 سنة': 13};
      experience = experienceMap[data.experience] !== undefined ? experienceMap[data.experience] : Number(data.experience);
      if (EXPERIENCE_VALUES.indexOf(experience) === -1) fail('اختر سنوات الخبرة من القائمة.', 400);
    }
    var areas = data.serviceAreaIds !== undefined ? validateAreas(data.serviceAreaIds) : undefined;
    var payoutMethods = data.payoutMethods !== undefined ? validatePayoutMethods(data.payoutMethods) : undefined;
    if (data.locationId) validateLocationId(data.locationId);
    updateProfile(db, user, {
      fullName: data.fullName, phone: data.phone, email: data.email,
      locationId: data.locationId, address: data.address
    }, files);
    if (experience !== undefined) user.experience = experience;
    if (areas !== undefined) user.serviceAreaIds = areas;
    if (data.radiusKm !== undefined && data.radiusKm !== '') user.radiusKm = Math.max(1, numberValue(data.radiusKm, 15));
    if (data.basePrice !== undefined && data.basePrice !== '') {
      user.basePrice = Math.max(0, numberValue(data.basePrice, user.basePrice || 250));
      user.price = user.basePrice;
    }
    if (data.bio !== undefined) user.bio = text(data.bio);
    if (data.skills !== undefined) user.skills = text(data.skills);
    user.desc = user.bio || user.skills || '';
    if (payoutMethods !== undefined) user.payoutMethods = payoutMethods;
    if (data.isAvailable !== undefined) {
      user.available = boolValue(data.isAvailable);
      user.isAvailable = user.available;
    }
    user.updatedAt = nowIso();
    saveDb(db);
    return technicianView(db, user);
  }

  function createOrder(db, customer, data, files) {
    var service = data.serviceId ? db.services.find(function (item) { return String(item.id) === String(data.serviceId); }) : null;
    if (data.serviceId && (!service || service.isActive === false)) fail('الخدمة المختارة غير متاحة حاليًا.', 404);
    var category = data.category || (service && service.category);
    if (CATEGORIES.indexOf(category) === -1) fail('اختر نوع خدمة صحيحًا.', 400);
    var technicianId = data.TechnicianId;
    if (technicianId === '' || technicianId === undefined) technicianId = null;
    var requestType = text(data.requestType || (technicianId ? 'direct' : 'public')).toLowerCase();
    if (['public', 'direct'].indexOf(requestType) === -1) fail('اختر نوع الطلب: عام لأقرب الفنيين أو مباشر لفني محدد.', 400);
    if (requestType === 'public') technicianId = null;
    if (requestType === 'direct' && !technicianId) fail('اختر الفني الذي سيصله الطلب المباشر.', 400);
    var technician = technicianId ? findUser(db, technicianId) : null;
    if (technicianId && (!technician || technician.role !== 'Technician' ||
        technician.accountStatus === 'suspended' || technician.identityStatus === 'pending' ||
        technician.identityStatus === 'rejected')) fail('الفني المختار غير متاح حاليًا.', 404);
    if (technician && technician.specialization !== category) fail('الفني المختار لا يقدم نوع الخدمة المحدد. اختر فنيًا مناسبًا أو انشر الطلب عامًا.', 400);
    if (!text(data.description)) fail('اكتب وصف العطل أو الخدمة المطلوبة.', 400);
    validateLocationId(data.locationId);
    if (!text(data.address)) fail('أدخل العنوان التفصيلي.', 400);
    if (!data.date || !data.time) fail('اختر تاريخ ووقت الموعد.', 400);
    var paymentMethod = data.paymentMethod || 'cash';
    if (PAYMENT_METHODS.indexOf(paymentMethod) === -1) fail('اختر طريقة دفع صحيحة.', 400);
    var servicePrice = service ? service.basePrice : (technician ? technician.basePrice : 300);
    var order = {
      id: nextId(db, 'order'), customerId: customer.id, requestType: requestType,
      directTechnicianId: technician ? technician.id : null,
      technicianId: technician ? technician.id : null, TechnicianId: technician ? technician.id : null,
      acceptedOfferId: null,
      serviceId: service ? service.id : '', service: service ? service.name : category,
      category: category, desc: text(data.description), description: text(data.description),
      preferredTimeNote: text(data.preferredTimeNote),
      photoName: files.photo ? files.photo.name : '', photoThumb: files.photo ? (files.photo.thumb || '') : '',
      locationId: data.locationId, address: text(data.address),
      date: data.date, time: data.time, paymentMethod: paymentMethod, paymentStatus: 'pending', walletPhone: '',
      servicePrice: servicePrice, extraCost: 0, extraDesc: '',
      total: servicePrice,
      minPrice: Math.round(servicePrice * 0.85),
      maxPrice: Math.round(servicePrice * 1.2),
      distance: distanceFor(data.locationId, technician), rating: customer.customerRating || 5,
      urgent: data.date === dateOffset(0), status: 'pending', checklist: checklistFor(category),
      executionReport: '', beforePhotoName: '', afterPhotoName: '', beforePhotoThumb: '', afterPhotoThumb: '',
      reviewed: false, confirmed: false, earningRecorded: false, rejectedBy: [],
      createdAt: nowIso(), acceptedAt: '', onTheWayAt: '', completedAt: '', cancelledAt: '', cancellationReason: '', cancelledFromStatus: '', updatedAt: nowIso()
    };
    db.orders.push(order);
    notify(db, customer.id, 'order', 'تم إرسال الطلب',
      technician ? 'تم إرسال طلبك المباشر إلى الفني المختار بانتظار قبوله أو رفضه.' :
        'تم نشر طلبك العام لأقرب الفنيين المناسبين، وستصلك عروضهم لتختار منها.',
      'ri-file-list-3-line', order.id);
    if (technician) {
      notify(db, technician.id, 'direct', 'طلب مباشر جديد لك', 'وصلك طلب مباشر جديد بانتظار قبولك أو رفضك.', 'ri-user-received-line', order.id);
    } else {
      eligibleTechnicians(db, order).slice(0, 10).forEach(function (user) {
        notify(db, user.id, 'nearby', 'طلب عام قريب منك', 'يوجد طلب عام مناسب لتخصصك ومنطقتك، ويمكنك إرسال عرض للعميل.', 'ri-map-pin-line', order.id);
      });
    }
    saveDb(db);
    return orderView(db, order, customer);
  }
  function accessibleOrder(db, user, id) {
    var order = db.orders.find(function (item) { return String(item.id) === String(id); });
    if (!order) fail('الطلب غير موجود أو لم يعد متاحًا.', 404);
    var allowed = false;
    if (user.role === 'Customer') allowed = String(order.customerId) === String(user.id);
    if (user.role === 'Technician') {
      allowed = String(order.technicianId) === String(user.id) || isDirectOrder(user, order) ||
        isNearbyOrder(db, user, order) ||
        (db.offers || []).some(function (offer) {
          return String(offer.orderId) === String(order.id) && String(offer.technicianId) === String(user.id);
        });
    }
    if (!allowed) fail('لا يمكنك عرض هذا الطلب من حسابك الحالي.', 403);
    return order;
  }
  function updateOrderStatus(db, user, order, requestedStatus, data) {
    var status = text(requestedStatus).toLowerCase();
    if (status === 'new') status = 'pending';
    if (!STATUS_AR[status]) fail('حالة الطلب غير صحيحة.', 400);
    if (user.role === 'Customer') {
      if (String(order.customerId) !== String(user.id)) fail('لا يمكنك تعديل هذا الطلب.', 403);
      if (status !== 'cancelled') fail('هذا الإجراء غير متاح للعميل.', 403);
      if (['pending', 'accepted', 'on_the_way'].indexOf(order.status) === -1) {
        fail('لا يمكن إلغاء الطلب في حالته الحالية.', 409);
      }
      order.cancelledFromStatus = order.status;
      order.status = 'cancelled';
      order.cancelledAt = nowIso();
      order.cancellationReason = text(data && (data.cancellationReason || data.reason));
      (db.offers || []).forEach(function (offer) {
        if (String(offer.orderId) === String(order.id) && offer.status === 'pending') {
          offer.status = 'closed'; offer.updatedAt = nowIso(); offer.decidedAt = nowIso();
          notify(db, offer.technicianId, 'offer', 'أُلغي الطلب العام', 'ألغى العميل الطلب العام وأُغلق عرضك.', 'ri-close-circle-line', order.id);
        }
      });
      notify(db, order.technicianId, 'order', 'الطلب ملغي', 'الطلب ملغي من العميل.', 'ri-close-circle-line', order.id);
      notify(db, order.customerId, 'order', 'الطلب ملغي', 'الطلب ملغي، وتوقفت متابعة مراحله عند آخر مرحلة وصل إليها.', 'ri-close-circle-line', order.id);
    } else if (user.role === 'Technician') {
      if (status === 'accepted') {
        if (order.status !== 'pending') fail('هذا الطلب لم يعد متاحًا للقبول.', 409);
        if (order.requestType === 'public') fail('الطلب العام لا يُقبل مباشرة. أرسل عرضًا وسيختار العميل العرض المناسب.', 409);
        if (!isDirectOrder(user, order)) fail('هذا الطلب المباشر موجه لفني آخر.', 403);
        if (!(user.available || user.isAvailable)) fail('فعّل استقبال الطلبات أولًا قبل قبول طلب جديد.', 409);
        order.technicianId = user.id;
        order.TechnicianId = user.id;
        order.status = 'accepted';
        order.acceptedAt = nowIso();
        order.rejectedBy = (order.rejectedBy || []).filter(function (id) { return String(id) !== String(user.id); });
        notify(db, order.customerId, 'order', 'تم قبول الطلب', 'تم قبول الطلب وسيتواصل معك الفني قبل الموعد.', 'ri-checkbox-circle-line', order.id);
      } else if (status === 'rejected') {
        if (order.status !== 'pending') fail('لا يمكن رفض الطلب في حالته الحالية.', 409);
        order.rejectionReason = text(data && (data.rejectionReason || data.reason));
        if (isDirectOrder(user, order)) {
          order.status = 'rejected';
          notify(db, order.customerId, 'order', 'تعذر قبول طلبك',
            'اعتذر الفني عن تنفيذ الطلب' + (order.rejectionReason ? ': ' + order.rejectionReason : '') + '، ويمكنك اختيار فني آخر.',
            'ri-close-circle-line', order.id);
        } else if (order.requestType === 'public' && isNearbyOrder(db, user, order)) {
          order.rejectedBy = order.rejectedBy || [];
          if (order.rejectedBy.map(String).indexOf(String(user.id)) === -1) order.rejectedBy.push(user.id);
          (db.offers || []).forEach(function (offer) {
            if (String(offer.orderId) === String(order.id) && String(offer.technicianId) === String(user.id) && offer.status === 'pending') {
              offer.status = 'withdrawn'; offer.updatedAt = nowIso(); offer.decidedAt = nowIso();
            }
          });
          notify(db, user.id, 'nearby', 'تم إخفاء الطلب العام', 'أخفي الطلب العام من قائمتك دون إلغائه على العميل.', 'ri-close-circle-line', order.id);
        } else fail('هذا الطلب موجه لفني آخر.', 403);
      } else if (status === 'on_the_way') {
        if (String(order.technicianId) !== String(user.id)) fail('اقبل الطلب أولًا قبل بدء التحرك.', 409);
        if (order.status !== 'accepted') fail('لا يمكن بدء التحرك إلا بعد قبول الطلب.', 409);
        order.status = 'on_the_way';
        order.onTheWayAt = nowIso();
        notify(db, order.customerId, 'order', 'الفني في الطريق', 'الفني في الطريق إليك الآن، ويمكنك متابعة حالة الطلب.', 'ri-route-line', order.id);
      } else if (status === 'completed') {
        if (String(order.technicianId) !== String(user.id)) fail('هذا الطلب غير مسند إليك.', 403);
        if (order.status !== 'on_the_way') fail('لا يمكن إكمال الصيانة إلا بعد بدء تحرك الفني.', 409);
        order.status = 'completed';
        order.completedAt = nowIso();
        recordEarning(db, order);
        notify(db, order.customerId, 'order', 'اكتملت الصيانة', 'اكتملت الصيانة ويمكنك تأكيد الإتمام وتقييم الفني.', 'ri-check-double-line', order.id);
      } else fail('هذا الإجراء غير متاح للفني.', 403);
    }
    order.updatedAt = nowIso();
    saveDb(db);
    return orderView(db, order, user);
  }
  function createOrUpdateOffer(db, technician, order, data) {
    if (order.requestType !== 'public' || order.status !== 'pending' || order.technicianId) {
      fail('إرسال العروض متاح للطلبات العامة التي لم تُسند بعد فقط.', 409);
    }
    if (!isNearbyOrder(db, technician, order)) fail('هذا الطلب العام غير مناسب لتخصصك أو خارج نطاق عملك.', 403);
    if (!(technician.available || technician.isAvailable)) fail('فعّل استقبال الطلبات أولًا قبل إرسال عرض.', 409);
    var price = Math.round(numberValue(data.price, 0));
    if (!price || price <= 0) fail('أدخل سعرًا صحيحًا للعرض.', 400);
    var arrivalDate = text(data.arrivalDate || data.date || order.date);
    var arrivalTime = text(data.arrivalTime || data.time || order.time);
    var arrival = new Date(arrivalDate + 'T' + arrivalTime + ':00');
    if (!arrivalDate || !arrivalTime || !isFinite(arrival.getTime())) fail('اختر تاريخ ووقت وصول صحيحين للعرض.', 400);
    if (arrival.getTime() <= Date.now()) fail('لا يمكن اختيار موعد وصول في الماضي.', 400);
    var etaMinutes = Math.max(0, Math.round(numberValue(data.etaMinutes, 0)));
    db.offers = db.offers || [];
    var existing = db.offers.filter(function (offer) {
      return String(offer.orderId) === String(order.id) && String(offer.technicianId) === String(technician.id);
    }).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })[0];
    if (existing && existing.status === 'rejected') fail('رفض العميل عرضك السابق على هذا الطلب.', 409);
    var offer = existing && ['pending', 'withdrawn'].indexOf(existing.status) !== -1 ? existing : {
      id: nextId(db, 'offer'), orderId: order.id, technicianId: technician.id, createdAt: nowIso()
    };
    var isNew = offer !== existing || existing.status === 'withdrawn';
    offer.price = price;
    offer.arrivalDate = arrivalDate;
    offer.arrivalTime = arrivalTime;
    offer.etaMinutes = etaMinutes;
    offer.message = text(data.message).slice(0, 500);
    offer.status = 'pending';
    offer.updatedAt = nowIso();
    offer.decidedAt = '';
    if (offer !== existing) db.offers.push(offer);
    order.updatedAt = nowIso();
    notify(db, order.customerId, 'offer', isNew ? 'وصلك عرض جديد' : 'تم تحديث عرض فني',
      'أرسل ' + technician.fullName + ' عرضًا بسعر ' + price + ' ج.م وموعد وصول ' + arrivalDate + ' ' + arrivalTime + '. راجع العرض ثم اقبل أو ارفض.',
      'ri-price-tag-3-line', order.id);
    saveDb(db);
    var result = offerView(db, offer, order, technician);
    result.order = orderView(db, order, technician);
    result.message = isNew ? 'تم إرسال عرضك إلى العميل' : 'تم تحديث عرضك';
    return result;
  }
  function decideOffer(db, user, order, offerId, data) {
    var offer = (db.offers || []).find(function (item) {
      return String(item.id) === String(offerId) && String(item.orderId) === String(order.id);
    });
    if (!offer) fail('العرض غير موجود أو لم يعد متاحًا.', 404);
    var decision = text(data.decision || data.action || data.status).toLowerCase();
    if (decision === 'withdraw') {
      if (user.role !== 'Technician' || String(offer.technicianId) !== String(user.id)) fail('صاحب العرض فقط يستطيع سحبه.', 403);
      if (offer.status !== 'pending') fail('لا يمكن سحب العرض في حالته الحالية.', 409);
      offer.status = 'withdrawn';
      offer.updatedAt = nowIso(); offer.decidedAt = nowIso(); order.updatedAt = nowIso();
      notify(db, order.customerId, 'offer', 'سحب فني عرضه', 'سحب أحد الفنيين عرضه على طلبك العام، وما زال الطلب متاحًا لبقية الفنيين.', 'ri-price-tag-3-line', order.id);
      saveDb(db);
      var withdrawn = offerView(db, offer, order, user);
      withdrawn.order = orderView(db, order, user);
      withdrawn.message = 'تم سحب عرضك';
      return withdrawn;
    }
    if (user.role !== 'Customer' || String(order.customerId) !== String(user.id)) fail('قرار قبول أو رفض العرض متاح لصاحب الطلب فقط.', 403);
    if (order.requestType !== 'public' || order.status !== 'pending' || order.technicianId) {
      fail('هذا الطلب لم يعد متاحًا لقبول العروض.', 409);
    }
    if (offer.status !== 'pending') fail('تم البت في هذا العرض بالفعل.', 409);
    if (decision === 'reject' || decision === 'rejected') {
      offer.status = 'rejected'; offer.updatedAt = nowIso(); offer.decidedAt = nowIso(); order.updatedAt = nowIso();
      notify(db, offer.technicianId, 'offer', 'تم رفض عرضك', 'رفض العميل عرضك، وما زال طلبه العام متاحًا لبقية الفنيين المناسبين.', 'ri-close-circle-line', order.id);
      saveDb(db);
      var rejected = offerView(db, offer, order, user);
      rejected.order = orderView(db, order, user);
      rejected.message = 'تم رفض العرض وما زال الطلب عامًا';
      return rejected;
    }
    if (decision !== 'accept' && decision !== 'accepted') fail('اختر قبول العرض أو رفضه.', 400);
    var technician = findUser(db, offer.technicianId);
    if (!technician || technician.role !== 'Technician') fail('الفني صاحب العرض غير متاح حاليًا.', 404);
    if (!(technician.available || technician.isAvailable)) fail('الفني صاحب العرض غير متاح حاليًا. اختر عرضًا آخر أو انتظر عروضًا جديدة.', 409);
    if (new Date(offer.arrivalDate + 'T' + offer.arrivalTime + ':00').getTime() <= Date.now()) {
      fail('موعد وصول هذا العرض أصبح في الماضي. اطلب عرضًا محدثًا أو اختر عرضًا آخر.', 409);
    }
    offer.status = 'accepted'; offer.updatedAt = nowIso(); offer.decidedAt = nowIso();
    (db.offers || []).forEach(function (item) {
      if (String(item.orderId) === String(order.id) && String(item.id) !== String(offer.id) && item.status === 'pending') {
        item.status = 'closed'; item.updatedAt = nowIso(); item.decidedAt = nowIso();
        notify(db, item.technicianId, 'offer', 'أُغلق الطلب العام', 'اختار العميل عرض فني آخر وأُغلق هذا الطلب العام.', 'ri-checkbox-circle-line', order.id);
      }
    });
    order.technicianId = technician.id;
    order.TechnicianId = technician.id;
    order.acceptedOfferId = offer.id;
    order.status = 'accepted';
    order.acceptedAt = nowIso();
    order.servicePrice = offer.price;
    order.extraCost = 0;
    order.extraDesc = '';
    order.total = offer.price;
    order.minPrice = offer.price;
    order.maxPrice = offer.price;
    order.date = offer.arrivalDate;
    order.time = offer.arrivalTime;
    order.distance = publicDistance(db, technician, order);
    order.updatedAt = nowIso();
    notify(db, technician.id, 'offer', 'تم قبول عرضك', 'قبل العميل عرضك وأصبح الطلب مسندًا إليك. راجع الموعد وتفاصيل الطلب.', 'ri-checkbox-circle-line', order.id);
    notify(db, order.customerId, 'order', 'تم قبول العرض', 'تم إسناد الطلب إلى ' + technician.fullName + ' بسعر العرض المتفق عليه.', 'ri-checkbox-circle-line', order.id);
    saveDb(db);
    var accepted = offerView(db, offer, order, user);
    accepted.order = orderView(db, order, user);
    accepted.message = 'تم قبول العرض وإسناد الطلب إلى الفني';
    return accepted;
  }
  function republishPublic(db, customer, order) {
    if (String(order.customerId) !== String(customer.id)) fail('إعادة نشر الطلب متاحة لصاحبه فقط.', 403);
    if (order.requestType !== 'direct' || order.status !== 'rejected') {
      fail('يمكن إعادة نشر الطلب عامًا بعد رفض الفني المباشر فقط.', 409);
    }
    order.requestType = 'public';
    order.directTechnicianId = null;
    order.technicianId = null;
    order.TechnicianId = null;
    order.acceptedOfferId = null;
    order.status = 'pending';
    order.rejectedBy = [];
    order.rejectionReason = '';
    order.createdAt = nowIso();
    order.updatedAt = nowIso();
    eligibleTechnicians(db, order).slice(0, 10).forEach(function (user) {
      notify(db, user.id, 'nearby', 'طلب عام قريب منك', 'يوجد طلب عام مناسب لتخصصك ومنطقتك، ويمكنك إرسال عرض للعميل.', 'ri-map-pin-line', order.id);
    });
    notify(db, customer.id, 'order', 'أُعيد نشر الطلب عامًا', 'أصبح طلبك متاحًا لأقرب الفنيين المناسبين وستصلك عروضهم.', 'ri-map-pin-line', order.id);
    saveDb(db);
    var result = orderView(db, order, customer);
    result.message = 'تمت إعادة نشر الطلب عامًا لأقرب الفنيين';
    return result;
  }

  function rescheduleConflict(db, order, date, time) {
    if (!order.technicianId) return null;
    var target = new Date(date + 'T' + time + ':00').getTime();
    return db.orders.find(function (item) {
      if (String(item.id) === String(order.id) || String(item.technicianId) !== String(order.technicianId)) return false;
      if (['accepted', 'on_the_way'].indexOf(item.status) === -1) return false;
      var other = new Date(item.date + 'T' + item.time + ':00').getTime();
      return isFinite(other) && Math.abs(other - target) < 2 * 3600000;
    }) || null;
  }
  function createReschedule(db, user, order, data) {
    if (['pending', 'accepted'].indexOf(order.status) === -1) {
      fail('لا يمكن إعادة جدولة الموعد في حالة الطلب الحالية.', 409);
    }
    var isCustomer = user.role === 'Customer' && String(order.customerId) === String(user.id);
    var isTechnician = user.role === 'Technician' && String(order.technicianId) === String(user.id);
    if (!isCustomer && !isTechnician) fail('إعادة الجدولة متاحة لصاحب الطلب أو الفني المسند إليه فقط.', 403);
    var date = text(data.date || data.newDate);
    var time = text(data.time || data.newTime);
    var target = new Date(date + 'T' + time + ':00');
    if (!date || !time || !isFinite(target.getTime())) fail('اختر تاريخ ووقت الموعد الجديد.', 400);
    if (target.getTime() <= Date.now()) fail('لا يمكن اختيار موعد في الماضي.', 400);
    if (date === order.date && time === order.time) fail('اختر موعدًا مختلفًا عن الموعد الحالي.', 400);
    db.rescheduleRequests = db.rescheduleRequests || [];
    if (db.rescheduleRequests.some(function (item) {
      return String(item.orderId) === String(order.id) && item.status === 'pending';
    })) fail('يوجد طلب إعادة جدولة قيد الانتظار لهذا الطلب.', 409);
    var direct = isCustomer && order.status === 'pending' && !order.technicianId;
    var conflict = rescheduleConflict(db, order, date, time);
    var request = {
      id: nextId(db, 'reschedule'), orderId: order.id,
      requestedBy: user.id, requestedByRole: user.role,
      oldDate: order.date, oldTime: order.time, newDate: date, newTime: time,
      reason: text(data.reason), status: direct ? 'approved' : 'pending',
      conflictWarning: conflict ? 'يوجد تعارض محتمل مع موعد آخر للفني في الوقت نفسه.' : '',
      createdAt: nowIso(), decidedAt: direct ? nowIso() : '', decidedBy: direct ? user.id : null
    };
    db.rescheduleRequests.push(request);
    if (direct) {
      order.date = date; order.time = time; order.updatedAt = nowIso();
      notify(db, order.customerId, 'order', 'تمت إعادة جدولة الموعد', 'تم تغيير موعد الطلب إلى ' + date + ' ' + time + '.', 'ri-calendar-line', order.id);
    } else {
      var otherId = isCustomer ? order.technicianId : order.customerId;
      notify(db, otherId, 'order', 'طلب إعادة جدولة الموعد',
        'طلب الطرف الآخر تغيير الموعد من ' + request.oldDate + ' ' + request.oldTime + ' إلى ' + date + ' ' + time + '.',
        'ri-calendar-line', order.id);
    }
    saveDb(db);
    var result = clone(request);
    result.order = orderView(db, order, user);
    result.message = direct ? 'تمت إعادة جدولة الموعد بنجاح' : 'تم إرسال طلب إعادة جدولة الموعد وبانتظار موافقة الطرف الآخر';
    return result;
  }
  function decideReschedule(db, user, order, requestId, data) {
    var request = (db.rescheduleRequests || []).find(function (item) {
      return String(item.id) === String(requestId) && String(item.orderId) === String(order.id);
    });
    if (!request) fail('طلب إعادة الجدولة غير موجود.', 404);
    if (request.status !== 'pending') fail('تم البت في طلب إعادة الجدولة بالفعل.', 409);
    var decision = text(data.decision || data.action).toLowerCase();
    if (decision === 'cancel') {
      if (String(request.requestedBy) !== String(user.id)) fail('صاحب طلب إعادة الجدولة فقط يستطيع إلغاءه.', 403);
      request.status = 'cancelled';
    } else if (decision === 'accept' || decision === 'approved') {
      if (String(request.requestedBy) === String(user.id)) fail('موافقة الطرف الآخر مطلوبة لإعادة الجدولة.', 403);
      var isParticipant = String(order.customerId) === String(user.id) || String(order.technicianId) === String(user.id);
      if (!isParticipant) fail('هذا الإجراء غير متاح لحسابك.', 403);
      if (['pending', 'accepted'].indexOf(order.status) === -1) fail('لا يمكن إعادة جدولة الموعد في حالة الطلب الحالية.', 409);
      if (new Date(request.newDate + 'T' + request.newTime + ':00').getTime() <= Date.now()) {
        fail('الموعد المطلوب أصبح في الماضي.', 409);
      }
      if (rescheduleConflict(db, order, request.newDate, request.newTime)) {
        fail('يوجد تعارض مع موعد آخر للفني، اختر موعدًا مختلفًا.', 409);
      }
      request.status = 'approved';
      order.date = request.newDate; order.time = request.newTime; order.updatedAt = nowIso();
    } else if (decision === 'reject' || decision === 'rejected') {
      if (String(request.requestedBy) === String(user.id)) fail('رفض الطرف الآخر مطلوب لإعادة الجدولة.', 403);
      var participant = String(order.customerId) === String(user.id) || String(order.technicianId) === String(user.id);
      if (!participant) fail('هذا الإجراء غير متاح لحسابك.', 403);
      request.status = 'rejected';
    } else fail('اختر قرارًا صحيحًا لطلب إعادة الجدولة.', 400);
    request.decidedAt = nowIso();
    request.decidedBy = user.id;
    var titles = {approved: 'تمت إعادة جدولة الموعد', rejected: 'تم رفض إعادة جدولة الموعد', cancelled: 'تم إلغاء طلب إعادة الجدولة'};
    var bodies = {
      approved: 'أصبح موعد الطلب ' + order.date + ' ' + order.time + '.',
      rejected: 'يبقى موعد الطلب كما هو ' + order.date + ' ' + order.time + '.',
      cancelled: 'يبقى موعد الطلب كما هو ' + order.date + ' ' + order.time + '.'
    };
    [order.customerId, order.technicianId].forEach(function (userId) {
      notify(db, userId, 'order', titles[request.status], bodies[request.status], 'ri-calendar-line', order.id);
    });
    saveDb(db);
    var result = clone(request);
    result.order = orderView(db, order, user);
    result.message = titles[request.status];
    return result;
  }
  function scheduleSimulatedReply(db, originalMessage, recipient) {
    var instanceId = db.instanceId;
    var order = originalMessage.orderId
      ? db.orders.find(function (item) { return String(item.id) === String(originalMessage.orderId); }) : null;
    var replyText = recipient.role === 'Technician'
      ? (order && order.status === 'pending'
        ? 'تمام، وصلتني رسالتك. سأراجع تفاصيل الطلب وأرد عليك هنا.'
        : 'تمام، وصلتني رسالتك وسأكون جاهزًا في الموعد المتفق عليه.')
      : 'تمام، شكرًا لك. سأكون موجودًا في الموعد المتفق عليه.';
    setTimeout(function () {
      try {
        if (!isEnabled()) return;
        var fresh = loadDb();
        if (fresh.instanceId !== instanceId) return;
        if (!fresh.messages.some(function (item) { return item.id === originalMessage.id; })) return;
        var sender = findUser(fresh, recipient.id);
        if (!sender) return;
        var reply = {
          id: nextId(fresh, 'message'), orderId: originalMessage.orderId || null,
          customerId: originalMessage.customerId, technicianId: originalMessage.technicianId,
          senderId: sender.id, senderRole: sender.role, body: replyText, text: replyText,
          createdAt: nowIso(), simulated: true
        };
        fresh.messages.push(reply);
        notify(fresh, originalMessage.senderId, 'order', 'رسالة جديدة', 'وصلتك رسالة جديدة في المحادثة.', 'ri-chat-3-line', originalMessage.orderId || null);
        saveDb(fresh);
      } catch (error) { /* simulated reply is best-effort in demo mode */ }
    }, 900);
  }

  /* ============================================================
     Admin dashboard layer (separate dashboard app only).
     Same shared demo database and collections as the public site;
     every route below requires the Admin role. The public site
     copy of this file does not contain these routes, and its
     login rejects the Admin role, so the dashboard stays fully
     separate while sharing the exact same data.
     ============================================================ */
  var ADMIN_ACCOUNT = {email: 'admin@clickfanni.demo', password: '123456', role: 'Admin'};
  var ORDER_STATUSES = ['pending', 'accepted', 'on_the_way', 'completed', 'cancelled', 'rejected'];
  var COMPLAINT_STATUSES = ['new', 'under_review', 'resolved', 'rejected'];

  function ensureAdminExamples(db) {
    var changed = false;
    if (!db.settings || typeof db.settings !== 'object') {
      db.settings = {platformCommissionRate: 0.05, paymentMethods: PAYMENT_METHODS.slice(), updatedAt: nowIso()};
      changed = true;
    }
    var admin = db.users.find(function (user) { return lower(user.email) === ADMIN_ACCOUNT.email; });
    if (!admin) {
      var adminId = db.users.some(function (user) { return Number(user.id) === 99; })
        ? nextId(db, 'user') : 99;
      db.users.push(seedUser({
        id: adminId, role: 'Admin', fullName: 'مدير كليك فني',
        email: ADMIN_ACCOUNT.email, phone: '01000000099',
        locationId: 'university-district', address: 'المنصورة، الدقهلية'
      }));
      changed = true;
    }
    if (!db.adminExamplesVersion) {
      db.adminExamplesVersion = 1;
      changed = true;
      if (!db.users.some(function (user) { return lower(user.email) === 'ahmed.pending@clickfanni.demo'; })) {
        db.users.push(seedUser({
          id: uniqueDemoId(db, 'users', 'user', 17), role: 'Technician',
          fullName: 'أحمد سامي', email: 'ahmed.pending@clickfanni.demo', phone: '01000000017',
          locationId: 'gedila', address: 'جديلة، المنصورة', nationalId: '00000000000017',
          specialization: 'كهرباء', experience: 4,
          skills: 'إصلاح أعطال الكهرباء وتركيب الإضاءة والمفاتيح.',
          desc: 'فني كهرباء بانتظار اعتماد الإدارة لبدء استقبال الطلبات.',
          serviceAreaIds: ['gedila', 'new-toriel', 'old-toriel', 'al-derasat'],
          radiusKm: 15, basePrice: 200, price: 200, rating: 5, reviews: 0, jobs: 0,
          verified: false, identityStatus: 'pending', available: false, isAvailable: false,
          distance: 3.6, workHours: 0, historicalEarnings: 0, acceptanceRate: 100,
          idCardImageName: 'demo-id-card.jpg', demoExampleKey: 'admin-pending-technician-v1'
        }));
      }
      var demoTech = db.users.find(function (user) { return lower(user.email) === ACCOUNTS.technician.email; });
      var hasPendingWithdrawal = (db.withdrawals || []).some(function (item) {
        return item.demoExampleKey === 'admin-pending-withdrawal-v1';
      });
      if (demoTech && !hasPendingWithdrawal) {
        var withdrawalId = nextId(db, 'withdrawal');
        var transactionId = nextId(db, 'transaction');
        db.withdrawals = db.withdrawals || [];
        db.withdrawals.push({
          id: withdrawalId, technicianId: demoTech.id, transactionId: transactionId,
          amount: 250, method: 'vodafone_cash', status: 'pending',
          payoutDetails: {walletPhone: demoTech.phone || '01000000002'},
          accountHolderName: demoTech.fullName, note: '',
          createdAt: isoOffsetHours(-6), updatedAt: isoOffsetHours(-6),
          demoExampleKey: 'admin-pending-withdrawal-v1'
        });
        db.transactions.push({
          id: transactionId, withdrawalId: withdrawalId, technicianId: demoTech.id,
          title: 'طلب سحب أرباح', amount: -250, method: 'vodafone_cash',
          payoutDetailsMasked: {walletPhone: maskedAccount(demoTech.phone || '')},
          accountHolderName: demoTech.fullName, status: 'pending', type: 'withdrawal',
          orderId: null, date: isoOffsetHours(-6), createdAt: isoOffsetHours(-6),
          demoExampleKey: 'admin-pending-withdrawal-v1'
        });
      }
    }
    return changed;
  }

  function requireAdmin(db) {
    var user = requireUser(db);
    if (user.role !== 'Admin') fail('لوحة الإدارة متاحة لحساب المدير فقط.', 403);
    if (user.accountStatus === 'suspended') fail('حساب المدير موقوف حاليًا.', 403);
    return user;
  }
  function locationName(id) {
    var location = window.Locations && window.Locations.find ? window.Locations.find(id) : null;
    return location ? location.nameAr : (id || '');
  }
  function adminUserView(db, user) {
    var result = publicUser(user);
    delete result.passwordHash;
    /* Admin-only view: the dashboard shows the full national ID.
       Public/customer/technician views keep it masked or hidden. */
    result.nationalId = user.nationalId || '';
    result.locationName = locationName(user.locationId);
    var orders = db.orders.filter(function (order) {
      return user.role === 'Customer'
        ? String(order.customerId) === String(user.id)
        : String(order.technicianId) === String(user.id);
    });
    result.ordersCount = orders.length;
    result.completedOrders = orders.filter(function (o) { return o.status === 'completed'; }).length;
    result.activeOrders = orders.filter(function (o) {
      return ['pending', 'accepted', 'on_the_way'].indexOf(o.status) !== -1;
    }).length;
    result.cancelledOrders = orders.filter(function (o) { return o.status === 'cancelled'; }).length;
    result.openComplaints = db.complaints.filter(function (item) {
      return String(item.customerId) === String(user.id) &&
        ['new', 'under_review'].indexOf(item.status) !== -1;
    }).length;
    result.totalSpent = Math.round(db.orders.filter(function (order) {
      return String(order.customerId) === String(user.id) &&
        (order.paymentStatus === 'paid' || order.status === 'completed');
    }).reduce(function (sum, order) { return sum + numberValue(order.total); }, 0));
    if (user.role === 'Technician') {
      var financials = technicianFinancials(db, user);
      result.availableBalance = financials.availableBalance;
      result.totalEarnings = financials.totalEarnings;
      result.pendingWithdrawal = financials.pendingWithdrawal;
      result.totalWithdrawn = financials.totalWithdrawn;
      result.payoutMethodsMasked = payoutMethodsMasked(user.payoutMethods || defaultPayoutMethods(user));
      delete result.payoutMethods;
      result.reviewsCount = db.reviews.filter(function (r) {
        return String(r.technicianId) === String(user.id);
      }).length;
    }
    return result;
  }
  function adminOrderView(db, order) {
    var result = clone(order);
    var customer = findUser(db, order.customerId);
    var technician = findUser(db, order.technicianId);
    var service = db.services.find(function (item) { return String(item.id) === String(order.serviceId); });
    result.customerName = customer ? customer.fullName : '';
    result.customerPhone = customer ? customer.phone : '';
    result.customerEmail = customer ? customer.email : '';
    result.technicianName = technician ? technician.fullName : '';
    result.technicianPhone = technician ? technician.phone : '';
    result.technicianSpecialization = technician ? technician.specialization : '';
    result.serviceName = service ? service.name : (order.service || '');
    result.locationName = locationName(order.locationId);
    result.statusAr = STATUS_AR[order.status] || order.status;
    result.requestTypeAr = order.requestType === 'direct' ? 'طلب مباشر' : 'طلب عام';
    var breakdown = earningBreakdown(order.total, db);
    result.platformRate = breakdown.platformRate;
    result.platformFee = breakdown.platformFee;
    result.netEarnings = breakdown.netEarnings;
    result.offers = (db.offers || []).filter(function (offer) {
      return String(offer.orderId) === String(order.id);
    }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
      .map(function (offer) { return offerView(db, offer, order, {role: 'Admin'}); });
    result.offersCount = result.offers.filter(function (o) { return o.status === 'pending'; }).length;
    var review = (db.reviews || []).find(function (item) { return String(item.orderId) === String(order.id); });
    result.review = review ? clone(review) : null;
    result.complaints = db.complaints.filter(function (item) {
      return String(item.orderId) === String(order.id);
    }).map(function (item) { return complaintView(db, item); });
    result.messagesCount = db.messages.filter(function (m) {
      return String(m.orderId) === String(order.id);
    }).length;
    delete result.photoThumb;
    delete result.beforePhotoThumb;
    delete result.afterPhotoThumb;
    return result;
  }
  function adminLogin(db, data) {
    var identifier = lower(data.email || data.phone || data.identifier);
    var user = db.users.find(function (item) {
      return lower(item.email) === identifier || digits(item.phone) === digits(identifier);
    });
    if (!user || !verifyPassword(user, data.password || '')) {
      fail('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 401);
    }
    if (user.role !== 'Admin') {
      fail('لوحة الإدارة متاحة لحساب المدير فقط. حسابات العملاء والفنيين تدخل من الموقع الرئيسي.', 403);
    }
    if (user.accountStatus === 'suspended') fail('حساب المدير موقوف حاليًا.', 403);
    user.passwordHash = passwordHashFor(data.password || '');
    var result = sessionResult(db, user, 'تم تسجيل الدخول إلى لوحة الإدارة بنجاح');
    saveDb(db);
    return result;
  }
  function inDateRange(value, from, to) {
    var day = String(value || '').slice(0, 10);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  }
  function matchesQuery(haystack, query) {
    return !query || lower(haystack).indexOf(lower(query)) !== -1;
  }
  function adminOverview(db) {
    var customers = db.users.filter(function (u) { return u.role === 'Customer'; });
    var technicians = db.users.filter(function (u) { return u.role === 'Technician'; });
    var today = todayKey();
    var completed = db.orders.filter(function (o) { return o.status === 'completed'; });
    var gross = completed.reduce(function (sum, o) { return sum + numberValue(o.total); }, 0);
    var rate = commissionRate(db);
    var platformRevenue = completed.reduce(function (sum, o) {
      return sum + earningBreakdown(o.total, db).platformFee;
    }, 0);
    var paidOrders = db.orders.filter(function (o) { return o.paymentStatus === 'paid'; });
    var byStatus = {};
    ORDER_STATUSES.forEach(function (status) {
      byStatus[status] = db.orders.filter(function (o) { return o.status === status; }).length;
    });
    var last7 = [];
    for (var back = 6; back >= 0; back -= 1) {
      var day = dateOffset(-back);
      var dayOrders = db.orders.filter(function (o) { return String(o.createdAt).slice(0, 10) === day; });
      last7.push({
        date: day, orders: dayOrders.length,
        revenue: Math.round(dayOrders.filter(function (o) { return o.status === 'completed'; })
          .reduce(function (sum, o) { return sum + numberValue(o.total); }, 0))
      });
    }
    var byCategory = CATEGORIES.map(function (category) {
      var list = db.orders.filter(function (o) { return o.category === category; });
      return {
        category: category, orders: list.length,
        completed: list.filter(function (o) { return o.status === 'completed'; }).length,
        revenue: Math.round(list.filter(function (o) { return o.status === 'completed'; })
          .reduce(function (sum, o) { return sum + numberValue(o.total); }, 0))
      };
    }).sort(function (a, b) { return b.orders - a.orders; });
    var activity = [];
    db.orders.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
      .slice(0, 8).forEach(function (order) {
        activity.push({type: 'order', icon: 'ri-file-list-3-line', at: order.createdAt,
          title: 'طلب رقم ' + order.id + ' — ' + (order.service || order.category || ''),
          body: (STATUS_AR[order.status] || order.status) + ' · ' + locationName(order.locationId),
          orderId: order.id});
      });
    db.complaints.slice().sort(function (a, b) {
      return String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt));
    }).slice(0, 4).forEach(function (complaint) {
      activity.push({type: 'complaint', icon: 'ri-customer-service-2-line',
        at: complaint.updatedAt || complaint.createdAt,
        title: 'شكوى رقم ' + complaint.id + ' — ' + (complaint.type || ''),
        body: complaintView(db, complaint).statusLabel, complaintId: complaint.id});
    });
    (db.withdrawals || []).slice().sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    }).slice(0, 4).forEach(function (item) {
      var tech = findUser(db, item.technicianId);
      activity.push({type: 'withdrawal', icon: 'ri-wallet-3-line', at: item.createdAt,
        title: 'طلب سحب أرباح — ' + (tech ? tech.fullName : ''),
        body: Math.round(numberValue(item.amount)) + ' ج.م · ' + withdrawalView(item).statusAr,
        withdrawalId: item.id});
    });
    activity.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    return {
      kpis: {
        customers: customers.length,
        technicians: technicians.length,
        availableTechnicians: technicians.filter(function (u) { return u.available || u.isAvailable; }).length,
        pendingTechnicians: technicians.filter(function (u) { return u.identityStatus === 'pending'; }).length,
        ordersTotal: db.orders.length,
        ordersToday: db.orders.filter(function (o) { return String(o.createdAt).slice(0, 10) === today; }).length,
        pendingOrders: byStatus.pending || 0,
        activeOrders: (byStatus.accepted || 0) + (byStatus.on_the_way || 0),
        completedOrders: completed.length,
        cancelledOrders: byStatus.cancelled || 0,
        grossRevenue: Math.round(gross),
        platformRevenue: Math.round(platformRevenue),
        techniciansNet: Math.round(gross - platformRevenue),
        platformRate: rate,
        paidAmount: Math.round(paidOrders.reduce(function (sum, o) { return sum + numberValue(o.total); }, 0)),
        openComplaints: db.complaints.filter(function (c) {
          return ['new', 'under_review'].indexOf(c.status) !== -1;
        }).length,
        pendingWithdrawals: (db.withdrawals || []).filter(function (w) {
          return ['pending', 'approved'].indexOf(w.status) !== -1;
        }).length,
        pendingWithdrawalAmount: Math.round((db.withdrawals || []).filter(function (w) {
          return ['pending', 'approved'].indexOf(w.status) !== -1;
        }).reduce(function (sum, w) { return sum + numberValue(w.amount); }, 0)),
        pendingOffers: (db.offers || []).filter(function (o) { return o.status === 'pending'; }).length,
        services: db.services.length,
        activeServices: db.services.filter(function (s) { return s.isActive !== false; }).length,
        reviews: db.reviews.length,
        averageRating: db.reviews.length
          ? Math.round(db.reviews.reduce(function (sum, r) { return sum + numberValue(r.rating); }, 0) / db.reviews.length * 10) / 10
          : 0
      },
      byStatus: byStatus,
      last7Days: last7,
      byCategory: byCategory,
      recentOrders: db.orders.slice()
        .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .slice(0, 8).map(function (order) { return adminOrderView(db, order); }),
      activity: activity.slice(0, 10)
    };
  }
  function adminSetOrderStatus(db, order, status, reason) {
    if (ORDER_STATUSES.indexOf(status) === -1 || status === 'rejected') {
      fail('اختر حالة صحيحة للطلب.', 400);
    }
    if (order.status === status) fail('الطلب في هذه الحالة بالفعل.', 409);
    if (['accepted', 'on_the_way', 'completed'].indexOf(status) !== -1 && !order.technicianId) {
      fail('أسند الطلب إلى فني أولًا قبل تغيير حالته إلى هذه المرحلة.', 409);
    }
    var previous = order.status;
    order.status = status;
    order.updatedAt = nowIso();
    if (status === 'pending') {
      order.acceptedAt = ''; order.onTheWayAt = ''; order.completedAt = '';
      order.cancelledAt = ''; order.cancellationReason = ''; order.cancelledFromStatus = '';
    }
    if (status === 'accepted') {
      order.acceptedAt = order.acceptedAt || nowIso();
      order.onTheWayAt = ''; order.completedAt = ''; order.cancelledAt = '';
    }
    if (status === 'on_the_way') {
      order.acceptedAt = order.acceptedAt || nowIso();
      order.onTheWayAt = nowIso(); order.completedAt = ''; order.cancelledAt = '';
    }
    if (status === 'completed') {
      order.acceptedAt = order.acceptedAt || nowIso();
      order.onTheWayAt = order.onTheWayAt || nowIso();
      order.completedAt = nowIso(); order.cancelledAt = '';
      recordEarning(db, order);
    }
    if (status === 'cancelled') {
      order.cancelledFromStatus = previous;
      order.cancelledAt = nowIso();
      order.cancellationReason = text(reason) || order.cancellationReason || 'أُلغي من الإدارة';
      (db.offers || []).forEach(function (offer) {
        if (String(offer.orderId) === String(order.id) && offer.status === 'pending') {
          offer.status = 'closed'; offer.updatedAt = nowIso(); offer.decidedAt = nowIso();
          notify(db, offer.technicianId, 'offer', 'أُلغي الطلب العام',
            'أُلغي الطلب العام رقم ' + order.id + ' وأُغلق عرضك.', 'ri-close-circle-line', order.id);
        }
      });
    }
    var label = STATUS_AR[status] || status;
    notify(db, order.customerId, 'order', label,
      'حدّثت الإدارة حالة طلبك رقم ' + order.id + ' إلى: ' + label + '.', 'ri-file-list-3-line', order.id);
    if (order.technicianId) {
      notify(db, order.technicianId, 'order', label,
        'حدّثت الإدارة حالة الطلب رقم ' + order.id + ' إلى: ' + label + '.', 'ri-file-list-3-line', order.id);
    }
    saveDb(db);
    var view = adminOrderView(db, order);
    view.message = 'تم تحديث حالة الطلب إلى: ' + label;
    return view;
  }
  function adminAssignOrder(db, order, technicianId) {
    if (['completed', 'cancelled'].indexOf(order.status) !== -1) {
      fail('لا يمكن إسناد طلب مكتمل أو ملغي. غيّر حالته أولًا عند الحاجة.', 409);
    }
    if (technicianId === null || technicianId === '' || technicianId === undefined) {
      var previousTech = order.technicianId;
      order.technicianId = null; order.TechnicianId = null;
      order.directTechnicianId = null; order.acceptedOfferId = null;
      order.requestType = 'public'; order.status = 'pending';
      order.acceptedAt = ''; order.onTheWayAt = ''; order.rejectedBy = [];
      order.updatedAt = nowIso();
      notify(db, order.customerId, 'order', 'أُعيد نشر طلبك عامًا',
        'أعادت الإدارة نشر طلبك رقم ' + order.id + ' عامًا لأقرب الفنيين المناسبين.', 'ri-map-pin-line', order.id);
      if (previousTech) notify(db, previousTech, 'order', 'تغيّر إسناد طلب',
        'لم يعد الطلب رقم ' + order.id + ' مسندًا إليك.', 'ri-file-list-3-line', order.id);
      eligibleTechnicians(db, order).slice(0, 10).forEach(function (user) {
        notify(db, user.id, 'nearby', 'طلب عام قريب منك',
          'يوجد طلب عام مناسب لتخصصك ومنطقتك، ويمكنك إرسال عرض للعميل.', 'ri-map-pin-line', order.id);
      });
      saveDb(db);
      var unassigned = adminOrderView(db, order);
      unassigned.message = 'أُلغي إسناد الفني وأصبح الطلب عامًا بانتظار العروض';
      return unassigned;
    }
    var technician = findUser(db, technicianId);
    if (!technician || technician.role !== 'Technician') fail('اختر فنيًا صحيحًا.', 404);
    if (technician.accountStatus === 'suspended') fail('هذا الفني موقوف حاليًا ولا يمكن إسناد طلبات إليه.', 409);
    if (technician.identityStatus === 'pending' || technician.identityStatus === 'rejected') {
      fail('هذا الفني غير معتمد بعد ولا يمكن إسناد طلبات إليه.', 409);
    }
    if (technician.specialization !== order.category) {
      fail('تخصص الفني لا يناسب نوع خدمة الطلب (' + order.category + ').', 400);
    }
    var oldTech = order.technicianId;
    order.technicianId = technician.id; order.TechnicianId = technician.id;
    order.requestType = 'direct'; order.directTechnicianId = technician.id;
    order.acceptedOfferId = null;
    order.status = 'accepted';
    order.acceptedAt = nowIso(); order.onTheWayAt = ''; order.completedAt = '';
    order.cancelledAt = ''; order.cancellationReason = '';
    order.rejectedBy = (order.rejectedBy || []).filter(function (id) {
      return String(id) !== String(technician.id);
    });
    order.updatedAt = nowIso();
    (db.offers || []).forEach(function (offer) {
      if (String(offer.orderId) === String(order.id) && offer.status === 'pending') {
        offer.status = 'closed'; offer.updatedAt = nowIso(); offer.decidedAt = nowIso();
        notify(db, offer.technicianId, 'offer', 'أُسند الطلب العام',
          'أسندت الإدارة الطلب رقم ' + order.id + ' إلى فني آخر وأُغلق عرضك.', 'ri-price-tag-3-line', order.id);
      }
    });
    notify(db, technician.id, 'direct', 'أُسند إليك طلب جديد',
      'أسندت الإدارة إليك الطلب رقم ' + order.id + ' (' + (order.service || order.category) + '). راجع الموعد وتفاصيل الطلب.',
      'ri-user-received-line', order.id);
    notify(db, order.customerId, 'order', 'تم قبول الطلب',
      'أسندت الإدارة طلبك رقم ' + order.id + ' إلى ' + technician.fullName + ' وسيتواصل معك قبل الموعد.',
      'ri-checkbox-circle-line', order.id);
    if (oldTech && String(oldTech) !== String(technician.id)) {
      notify(db, oldTech, 'order', 'تغيّر إسناد طلب',
        'لم يعد الطلب رقم ' + order.id + ' مسندًا إليك.', 'ri-file-list-3-line', order.id);
    }
    saveDb(db);
    var view = adminOrderView(db, order);
    view.message = 'تم إسناد الطلب إلى ' + technician.fullName;
    return view;
  }
  function adminRoute(db, method, pathname, query, data) {
    var segments = pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (method === 'POST' && pathname === '/admin/auth/login') return adminLogin(db, data);
    var admin = requireAdmin(db);

    if (method === 'POST' && pathname === '/admin/auth/logout') {
      var token = '';
      try { token = window.localStorage.getItem(cfg.TOKEN_KEY) || ''; } catch (error) { token = ''; }
      if (token && db.sessions) delete db.sessions[token];
      saveDb(db);
      return {message: 'تم تسجيل الخروج من لوحة الإدارة'};
    }
    if (method === 'GET' && pathname === '/admin/me') return adminUserView(db, admin);
    if (method === 'GET' && pathname === '/admin/overview') return adminOverview(db);

    /* ---- Orders ---- */
    if (method === 'GET' && pathname === '/admin/orders') {
      return db.orders.filter(function (order) {
        var customer = findUser(db, order.customerId);
        var technician = findUser(db, order.technicianId);
        return matchesQuery([order.id, order.service, order.category, order.desc,
            customer && customer.fullName, customer && customer.phone,
            technician && technician.fullName, locationName(order.locationId)].join(' '), query.get('q')) &&
          (!query.get('status') || order.status === query.get('status')) &&
          (!query.get('type') || order.requestType === query.get('type')) &&
          (!query.get('category') || order.category === query.get('category')) &&
          (!query.get('serviceId') || String(order.serviceId) === query.get('serviceId')) &&
          (!query.get('locationId') || order.locationId === query.get('locationId')) &&
          (!query.get('technicianId') || String(order.technicianId) === query.get('technicianId')) &&
          (!query.get('customerId') || String(order.customerId) === query.get('customerId')) &&
          inDateRange(order.createdAt, query.get('from'), query.get('to'));
      }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(function (order) { return adminOrderView(db, order); });
    }
    if (segments[1] === 'orders' && segments[2]) {
      var order = db.orders.find(function (item) { return String(item.id) === segments[2]; });
      if (!order) fail('الطلب غير موجود.', 404);
      if (method === 'GET' && segments.length === 3) return adminOrderView(db, order);
      if (method === 'PATCH' && segments[3] === 'status') {
        return adminSetOrderStatus(db, order, text(data.status).toLowerCase(), data.reason);
      }
      if (method === 'PATCH' && segments[3] === 'assign') {
        return adminAssignOrder(db, order, data.technicianId);
      }
      if (method === 'POST' && segments[3] === 'cancel') {
        return adminSetOrderStatus(db, order, 'cancelled', data.reason);
      }
    }

    /* ---- Customers & technicians ---- */
    if (method === 'GET' && (pathname === '/admin/customers' || pathname === '/admin/technicians')) {
      var role = pathname === '/admin/customers' ? 'Customer' : 'Technician';
      return db.users.filter(function (user) { return user.role === role; })
        .filter(function (user) {
          return matchesQuery([user.id, user.fullName, user.email, user.phone,
              user.specialization, locationName(user.locationId)].join(' '), query.get('q')) &&
            (!query.get('status') || (user.accountStatus || 'active') === query.get('status')) &&
            (!query.get('specialization') || user.specialization === query.get('specialization')) &&
            (!query.get('identityStatus') || (user.identityStatus || 'verified') === query.get('identityStatus')) &&
            (!query.get('availability') ||
              (query.get('availability') === 'available') === Boolean(user.available || user.isAvailable)) &&
            (!query.get('minRating') || numberValue(user.rating) >= numberValue(query.get('minRating'))) &&
            (!query.get('locationId') || user.locationId === query.get('locationId'));
        })
        .slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(function (user) { return adminUserView(db, user); });
    }
    if ((segments[1] === 'customers' || segments[1] === 'technicians') && segments[2]) {
      var wantedRole = segments[1] === 'customers' ? 'Customer' : 'Technician';
      var target = findUser(db, segments[2]);
      if (!target || target.role !== wantedRole) fail('الحساب غير موجود.', 404);
      if (method === 'GET' && segments.length === 3) {
        var detail = adminUserView(db, target);
        detail.orders = db.orders.filter(function (o) {
          return wantedRole === 'Customer'
            ? String(o.customerId) === String(target.id)
            : String(o.technicianId) === String(target.id);
        }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
          .map(function (o) { return adminOrderView(db, o); });
        detail.complaints = db.complaints.filter(function (c) {
          var linked = db.orders.find(function (o) { return String(o.id) === String(c.orderId); });
          return wantedRole === 'Customer'
            ? String(c.customerId) === String(target.id)
            : linked && String(linked.technicianId) === String(target.id);
        }).map(function (c) { return complaintView(db, c); });
        detail.reviews = db.reviews.filter(function (r) {
          return wantedRole === 'Customer'
            ? String(r.customerId) === String(target.id)
            : String(r.technicianId) === String(target.id);
        }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
          .map(function (r) { return adminReviewView(db, r); });
        if (wantedRole === 'Technician') {
          detail.withdrawals = (db.withdrawals || []).filter(function (w) {
            return String(w.technicianId) === String(target.id);
          }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
            .map(withdrawalView);
          detail.transactions = db.transactions.filter(function (tx) {
            return String(tx.technicianId) === String(target.id);
          }).slice().sort(function (a, b) {
            return String(b.createdAt || b.date).localeCompare(String(a.createdAt || a.date));
          }).map(clone);
        }
        return detail;
      }
      if (method === 'PATCH' && segments[3] === 'status') {
        var accountStatus = text(data.accountStatus || data.status).toLowerCase();
        if (['active', 'suspended'].indexOf(accountStatus) === -1) fail('اختر حالة حساب صحيحة.', 400);
        target.accountStatus = accountStatus;
        target.updatedAt = nowIso();
        if (accountStatus === 'suspended' && target.role === 'Technician') {
          target.available = false; target.isAvailable = false;
        }
        notify(db, target.id, 'support',
          accountStatus === 'suspended' ? 'تم إيقاف حسابك مؤقتًا' : 'تم تفعيل حسابك',
          accountStatus === 'suspended'
            ? 'أوقفت الإدارة حسابك مؤقتًا. تواصل مع فريق الدعم لمراجعة الحساب.'
            : 'فعّلت الإدارة حسابك ويمكنك استخدام المنصة من جديد.',
          'ri-shield-check-line', null);
        saveDb(db);
        var statusView = adminUserView(db, target);
        statusView.message = accountStatus === 'suspended' ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب';
        return statusView;
      }
      if (method === 'PATCH' && segments[3] === 'identity' && wantedRole === 'Technician') {
        var identityStatus = text(data.identityStatus || data.status).toLowerCase();
        if (['verified', 'pending', 'rejected'].indexOf(identityStatus) === -1) {
          fail('اختر حالة اعتماد صحيحة.', 400);
        }
        target.identityStatus = identityStatus;
        target.verified = identityStatus === 'verified';
        target.updatedAt = nowIso();
        if (identityStatus !== 'verified') { target.available = false; target.isAvailable = false; }
        notify(db, target.id, 'support',
          identityStatus === 'verified' ? 'تم اعتماد حسابك' : 'تحديث حالة اعتماد حسابك',
          identityStatus === 'verified'
            ? 'اعتمدت الإدارة حسابك ويمكنك الآن استقبال طلبات الصيانة.'
            : identityStatus === 'rejected'
              ? 'لم تعتمد الإدارة حسابك بعد مراجعة البيانات. تواصل مع فريق الدعم.'
              : 'حسابك قيد مراجعة الإدارة وسنعلمك فور الاعتماد.',
          'ri-shield-check-line', null);
        saveDb(db);
        var identityView = adminUserView(db, target);
        identityView.message = identityStatus === 'verified' ? 'تم اعتماد الفني' :
          identityStatus === 'rejected' ? 'تم رفض اعتماد الفني' : 'أصبح حساب الفني قيد المراجعة';
        return identityView;
      }
      if (method === 'PATCH' && segments[3] === 'availability' && wantedRole === 'Technician') {
        target.available = boolValue(data.isAvailable);
        target.isAvailable = target.available;
        target.updatedAt = nowIso();
        saveDb(db);
        var availabilityView = adminUserView(db, target);
        availabilityView.message = target.available ? 'أصبح الفني متاحًا لاستقبال الطلبات' : 'أصبح الفني غير متاح حاليًا';
        return availabilityView;
      }
    }

    /* ---- Services ---- */
    if (method === 'GET' && pathname === '/admin/services') {
      return db.services.filter(function (service) {
        return matchesQuery([service.id, service.name, service.category, service.desc].join(' '), query.get('q')) &&
          (!query.get('category') || service.category === query.get('category')) &&
          (!query.get('status') ||
            (query.get('status') === 'active') === (service.isActive !== false));
      }).map(function (service) {
        var view = clone(service);
        view.ordersCount = db.orders.filter(function (o) {
          return String(o.serviceId) === String(service.id);
        }).length;
        return view;
      });
    }
    if (method === 'POST' && pathname === '/admin/services') {
      return adminSaveService(db, null, data);
    }
    if (segments[1] === 'services' && segments[2]) {
      var service = db.services.find(function (item) { return String(item.id) === segments[2]; });
      if (!service) fail('الخدمة غير موجودة.', 404);
      if (method === 'PATCH' && segments.length === 3) return adminSaveService(db, service, data);
      if (method === 'DELETE' && segments.length === 3) {
        var referenced = db.orders.some(function (o) { return String(o.serviceId) === String(service.id); });
        if (referenced) {
          fail('لا يمكن حذف خدمة مرتبطة بطلبات سابقة. أوقف الخدمة بدلًا من حذفها حتى لا تظهر للعملاء.', 409);
        }
        db.services = db.services.filter(function (item) { return String(item.id) !== String(service.id); });
        saveDb(db);
        return {id: service.id, message: 'تم حذف الخدمة'};
      }
    }

    /* ---- Offers ---- */
    if (method === 'GET' && pathname === '/admin/offers') {
      return (db.offers || []).filter(function (offer) {
        var offerOrder = db.orders.find(function (o) { return String(o.id) === String(offer.orderId); });
        var offerTech = findUser(db, offer.technicianId);
        return matchesQuery([offer.id, offer.orderId, offerTech && offerTech.fullName,
            offerOrder && offerOrder.service, offer.message].join(' '), query.get('q')) &&
          (!query.get('status') || offer.status === query.get('status')) &&
          inDateRange(offer.createdAt, query.get('from'), query.get('to'));
      }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(function (offer) {
          var offerOrder = db.orders.find(function (o) { return String(o.id) === String(offer.orderId); });
          var view = offerView(db, offer, offerOrder, {role: 'Admin'});
          var customer = offerOrder ? findUser(db, offerOrder.customerId) : null;
          view.customerName = customer ? customer.fullName : '';
          view.serviceName = offerOrder ? (offerOrder.service || offerOrder.category) : '';
          view.orderStatus = offerOrder ? offerOrder.status : '';
          view.locationName = offerOrder ? locationName(offerOrder.locationId) : '';
          return view;
        });
    }

    /* ---- Payments & transactions ---- */
    if (method === 'GET' && pathname === '/admin/payments') {
      var payments = db.payments.filter(function (payment) {
        var payOrder = db.orders.find(function (o) { return String(o.id) === String(payment.orderId); });
        var payCustomer = findUser(db, payment.customerId);
        return matchesQuery([payment.id, payment.orderId, payCustomer && payCustomer.fullName,
            payOrder && payOrder.service].join(' '), query.get('q')) &&
          (!query.get('method') || payment.paymentMethod === query.get('method')) &&
          (!query.get('status') || payment.status === query.get('status')) &&
          inDateRange(payment.createdAt, query.get('from'), query.get('to'));
      }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(function (payment) {
          var payOrder = db.orders.find(function (o) { return String(o.id) === String(payment.orderId); });
          var payCustomer = findUser(db, payment.customerId);
          var payTech = payOrder ? findUser(db, payOrder.technicianId) : null;
          var breakdown = earningBreakdown(payment.amount, db);
          return {
            id: payment.id, orderId: payment.orderId, customerId: payment.customerId,
            customerName: payCustomer ? payCustomer.fullName : '',
            technicianName: payTech ? payTech.fullName : '',
            serviceName: payOrder ? (payOrder.service || payOrder.category) : '',
            paymentMethod: payment.paymentMethod, amount: payment.amount,
            platformRate: breakdown.platformRate, platformFee: breakdown.platformFee,
            netEarnings: breakdown.netEarnings, status: payment.status,
            createdAt: payment.createdAt
          };
        });
      return {
        items: payments,
        summary: {
          count: payments.length,
          total: Math.round(payments.reduce(function (s, p) { return s + numberValue(p.amount); }, 0)),
          platformFees: Math.round(payments.reduce(function (s, p) { return s + numberValue(p.platformFee); }, 0)),
          techniciansNet: Math.round(payments.reduce(function (s, p) { return s + numberValue(p.netEarnings); }, 0)),
          byMethod: PAYMENT_METHODS.map(function (methodName) {
            var list = payments.filter(function (p) { return p.paymentMethod === methodName; });
            return {method: methodName, count: list.length,
              total: Math.round(list.reduce(function (s, p) { return s + numberValue(p.amount); }, 0))};
          })
        }
      };
    }
    if (method === 'GET' && pathname === '/admin/transactions') {
      return db.transactions.filter(function (tx) {
        var txTech = findUser(db, tx.technicianId);
        return matchesQuery([tx.id, tx.orderId, tx.title, txTech && txTech.fullName].join(' '), query.get('q')) &&
          (!query.get('type') || tx.type === query.get('type')) &&
          (!query.get('method') || tx.method === query.get('method')) &&
          (!query.get('status') || tx.status === query.get('status')) &&
          inDateRange(tx.createdAt || tx.date, query.get('from'), query.get('to'));
      }).slice().sort(function (a, b) {
        return String(b.createdAt || b.date).localeCompare(String(a.createdAt || a.date));
      }).map(function (tx) {
        var view = clone(tx);
        var txTech = findUser(db, tx.technicianId);
        view.technicianName = txTech ? txTech.fullName : '';
        return view;
      });
    }

    /* ---- Withdrawals ---- */
    if (method === 'GET' && pathname === '/admin/withdrawals') {
      return (db.withdrawals || []).filter(function (item) {
        var tech = findUser(db, item.technicianId);
        return matchesQuery([item.id, tech && tech.fullName, tech && tech.phone,
            item.accountHolderName].join(' '), query.get('q')) &&
          (!query.get('status') || item.status === query.get('status')) &&
          (!query.get('method') || item.method === query.get('method')) &&
          inDateRange(item.createdAt, query.get('from'), query.get('to'));
      }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(function (item) {
          var view = withdrawalView(item);
          var tech = findUser(db, item.technicianId);
          view.technicianName = tech ? tech.fullName : '';
          view.technicianPhone = tech ? tech.phone : '';
          view.availableBalance = tech ? technicianFinancials(db, tech).availableBalance : 0;
          return view;
        });
    }
    if (method === 'PATCH' && segments[1] === 'withdrawals' && segments[2] && segments.length === 3) {
      var withdrawal = (db.withdrawals || []).find(function (item) {
        return String(item.id) === segments[2];
      });
      if (!withdrawal) fail('طلب السحب غير موجود.', 404);
      var decision = text(data.decision || data.status).toLowerCase();
      if (['approved', 'transferred', 'rejected'].indexOf(decision) === -1) {
        fail('اختر قرارًا صحيحًا لطلب السحب.', 400);
      }
      if (['transferred', 'completed', 'rejected', 'cancelled'].indexOf(withdrawal.status) !== -1) {
        fail('تم البت في طلب السحب هذا بالفعل.', 409);
      }
      if (decision === 'approved' && withdrawal.status !== 'pending') {
        fail('يمكن اعتماد طلب السحب وهو قيد المراجعة فقط.', 409);
      }
      withdrawal.status = decision;
      withdrawal.updatedAt = nowIso();
      if (text(data.note)) withdrawal.note = text(data.note);
      var linkedTx = db.transactions.find(function (tx) {
        return String(tx.withdrawalId) === String(withdrawal.id);
      }) || db.transactions.find(function (tx) {
        return String(tx.id) === String(withdrawal.transactionId) && tx.type === 'withdrawal';
      });
      if (linkedTx) linkedTx.status = decision;
      var amountLabel = Math.round(numberValue(withdrawal.amount)) + ' ج.م';
      notify(db, withdrawal.technicianId, 'order',
        decision === 'approved' ? 'تم اعتماد طلب السحب' :
          decision === 'transferred' ? 'تم تحويل أرباحك' : 'تم رفض طلب السحب',
        decision === 'approved'
          ? 'اعتمدت الإدارة طلب سحب الأرباح بقيمة ' + amountLabel + ' وسيتم التحويل قريبًا.'
          : decision === 'transferred'
            ? 'حوّلت الإدارة أرباحك بقيمة ' + amountLabel + ' إلى وسيلة الاستلام المختارة.'
            : 'رفضت الإدارة طلب سحب الأرباح بقيمة ' + amountLabel + ' وعاد المبلغ إلى رصيدك المتاح.',
        'ri-wallet-3-line', null);
      saveDb(db);
      var withdrawalResult = withdrawalView(withdrawal);
      var resultTech = findUser(db, withdrawal.technicianId);
      withdrawalResult.technicianName = resultTech ? resultTech.fullName : '';
      withdrawalResult.availableBalance = resultTech
        ? technicianFinancials(db, resultTech).availableBalance : 0;
      withdrawalResult.message = decision === 'approved' ? 'تم اعتماد طلب السحب' :
        decision === 'transferred' ? 'تم تسجيل تحويل الأرباح إلى الفني' :
        'تم رفض طلب السحب وعاد المبلغ إلى رصيد الفني';
      return withdrawalResult;
    }

    /* ---- Complaints ---- */
    if (method === 'GET' && pathname === '/admin/complaints') {
      return db.complaints.filter(function (complaint) {
        var view = complaintView(db, complaint);
        return matchesQuery([complaint.id, complaint.type, complaint.details,
            view.customer, view.technician, view.service].join(' '), query.get('q')) &&
          (!query.get('status') || complaint.status === query.get('status')) &&
          inDateRange(complaint.createdAt, query.get('from'), query.get('to'));
      }).slice().sort(function (a, b) {
        return String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt));
      }).map(function (complaint) {
        var view = complaintView(db, complaint);
        var customer = findUser(db, complaint.customerId);
        view.customerName = customer ? customer.fullName : '';
        view.customerPhone = customer ? customer.phone : '';
        view.technicianName = view.technician || '';
        view.serviceName = view.service || '';
        return view;
      });
    }
    if (segments[1] === 'complaints' && segments[2]) {
      var complaint = db.complaints.find(function (item) { return String(item.id) === segments[2]; });
      if (!complaint) fail('الشكوى غير موجودة.', 404);
      if (method === 'POST' && segments[3] === 'replies') {
        if (!text(data.message)) fail('اكتب رد الإدارة أولًا.', 400);
        complaint.replies = Array.isArray(complaint.replies) ? complaint.replies : [];
        complaint.replies.push({
          id: complaint.replies.length + 1, authorId: admin.id, authorRole: 'Admin',
          authorName: 'فريق كليك فني', message: text(data.message),
          attachmentName: '', attachmentData: '', createdAt: nowIso()
        });
        var nextStatus = text(data.status).toLowerCase();
        complaint.status = COMPLAINT_STATUSES.indexOf(nextStatus) !== -1 ? nextStatus : 'under_review';
        complaint.updatedAt = nowIso();
        notify(db, complaint.customerId, 'support', 'رد جديد على شكواك',
          'رد فريق كليك فني على الشكوى رقم ' + complaint.id + '. راجع صفحة الشكاوى والدعم.',
          'ri-customer-service-2-line', complaint.orderId);
        saveDb(db);
        var replyView = complaintView(db, complaint);
        replyView.message = 'تم إرسال رد الإدارة إلى العميل';
        return replyView;
      }
      if (method === 'PATCH' && segments[3] === 'status') {
        var complaintStatus = text(data.status).toLowerCase();
        if (COMPLAINT_STATUSES.indexOf(complaintStatus) === -1) fail('اختر حالة صحيحة للشكوى.', 400);
        complaint.status = complaintStatus;
        complaint.updatedAt = nowIso();
        notify(db, complaint.customerId, 'support', 'تحديث حالة شكواك',
          'حدّثت الإدارة حالة الشكوى رقم ' + complaint.id + ' إلى: ' +
            complaintView(db, complaint).statusLabel + '.',
          'ri-customer-service-2-line', complaint.orderId);
        saveDb(db);
        var complaintResult = complaintView(db, complaint);
        complaintResult.message = 'تم تحديث حالة الشكوى';
        return complaintResult;
      }
    }

    /* ---- Reviews ---- */
    if (method === 'GET' && pathname === '/admin/reviews') {
      return db.reviews.filter(function (review) {
        var view = adminReviewView(db, review);
        return matchesQuery([review.id, review.comment, view.customerName,
            view.technicianName, view.serviceName].join(' '), query.get('q')) &&
          (!query.get('rating') || String(review.rating) === query.get('rating')) &&
          inDateRange(review.createdAt, query.get('from'), query.get('to'));
      }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(function (review) { return adminReviewView(db, review); });
    }
    if (method === 'DELETE' && segments[1] === 'reviews' && segments[2]) {
      var reviewIndex = db.reviews.findIndex(function (item) { return String(item.id) === segments[2]; });
      if (reviewIndex === -1) fail('التقييم غير موجود.', 404);
      var removedReview = db.reviews[reviewIndex];
      db.reviews.splice(reviewIndex, 1);
      var reviewedTech = findUser(db, removedReview.technicianId);
      if (reviewedTech && numberValue(reviewedTech.reviews) > 0) {
        var remaining = Math.max(0, numberValue(reviewedTech.reviews) - 1);
        reviewedTech.rating = remaining
          ? Math.round(((numberValue(reviewedTech.rating, 5) * numberValue(reviewedTech.reviews) -
              numberValue(removedReview.rating)) / remaining) * 10) / 10
          : 5;
        reviewedTech.reviews = remaining;
      }
      var reviewOrder = db.orders.find(function (o) { return String(o.id) === String(removedReview.orderId); });
      if (reviewOrder) reviewOrder.reviewed = false;
      saveDb(db);
      return {id: removedReview.id, message: 'تم حذف التقييم'};
    }

    /* ---- Notifications ---- */
    if (method === 'GET' && pathname === '/admin/notifications') {
      return db.notifications.filter(function (item) {
        var recipient = findUser(db, item.userId);
        return matchesQuery([item.id, item.title, item.body,
            recipient && recipient.fullName].join(' '), query.get('q')) &&
          (!query.get('audience') ||
            (recipient && lower(recipient.role) === query.get('audience')));
      }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .slice(0, 200).map(function (item) {
          var view = clone(item);
          var recipient = findUser(db, item.userId);
          view.recipientName = recipient ? recipient.fullName : '';
          view.recipientRole = recipient ? recipient.role : '';
          return view;
        });
    }
    if (method === 'POST' && pathname === '/admin/notifications') {
      if (!text(data.title) || !text(data.body)) fail('اكتب عنوان الإشعار ونصه أولًا.', 400);
      var audience = text(data.audience || 'all').toLowerCase();
      var recipients;
      if (audience === 'user') {
        var single = findUser(db, data.userId);
        if (!single || single.role === 'Admin') fail('اختر مستخدمًا صحيحًا لإرسال الإشعار إليه.', 400);
        recipients = [single];
      } else if (audience === 'customers') {
        recipients = db.users.filter(function (u) { return u.role === 'Customer'; });
      } else if (audience === 'technicians') {
        recipients = db.users.filter(function (u) { return u.role === 'Technician'; });
      } else if (audience === 'all') {
        recipients = db.users.filter(function (u) { return u.role !== 'Admin'; });
      } else fail('اختر جمهور الإشعار أولًا.', 400);
      recipients.forEach(function (user) {
        notify(db, user.id, 'support', text(data.title), text(data.body),
          'ri-notification-3-line', null);
      });
      saveDb(db);
      return {sent: recipients.length, message: 'تم إرسال الإشعار إلى ' + recipients.length + ' مستخدم'};
    }

    /* ---- Reports & settings ---- */
    if (method === 'GET' && pathname === '/admin/reports') {
      return adminReports(db, query.get('from'), query.get('to'));
    }
    if (method === 'GET' && pathname === '/admin/settings') {
      return {
        platformCommissionRate: commissionRate(db),
        technicianRate: Math.round((1 - commissionRate(db)) * 10000) / 10000,
        paymentMethods: PAYMENT_METHODS.slice(),
        payoutMethods: PAYOUT_METHODS.slice(),
        categories: CATEGORIES.slice(),
        updatedAt: db.settings ? db.settings.updatedAt || '' : ''
      };
    }
    if (method === 'PATCH' && pathname === '/admin/settings') {
      var newRate = Number(data.platformCommissionRate);
      if (!isFinite(newRate) || newRate < 0 || newRate > 0.5) {
        fail('نسبة المنصة يجب أن تكون بين 0% و50%.', 400);
      }
      db.settings = db.settings || {};
      db.settings.platformCommissionRate = Math.round(newRate * 10000) / 10000;
      db.settings.paymentMethods = PAYMENT_METHODS.slice();
      db.settings.updatedAt = nowIso();
      db.transactions.forEach(function (item) {
        if (item.type !== 'earning') return;
        var linked = item.orderId
          ? db.orders.find(function (o) { return String(o.id) === String(item.orderId); }) : null;
        var gross = linked ? Math.round(numberValue(linked.total))
          : Math.round(numberValue(item.orderTotal) || numberValue(item.amount) / (1 - newRate || 0.95));
        var fee = Math.round(gross * newRate);
        item.orderTotal = gross;
        item.platformRate = db.settings.platformCommissionRate;
        item.platformFee = fee;
        item.netEarnings = gross - fee;
        item.amount = gross - fee;
      });
      saveDb(db);
      return {
        platformCommissionRate: db.settings.platformCommissionRate,
        technicianRate: Math.round((1 - db.settings.platformCommissionRate) * 10000) / 10000,
        paymentMethods: PAYMENT_METHODS.slice(),
        message: 'تم حفظ إعدادات المنصة وتحديث حسابات الأرباح'
      };
    }

    fail('هذا القسم غير متاح في لوحة الإدارة.', 404);
  }
  function adminReviewView(db, review) {
    var view = clone(review);
    var customer = findUser(db, review.customerId);
    var technician = findUser(db, review.technicianId);
    var order = db.orders.find(function (o) { return String(o.id) === String(review.orderId); });
    view.customerName = customer ? customer.fullName : '';
    view.technicianName = technician ? technician.fullName : '';
    view.serviceName = order ? (order.service || order.category) : '';
    return view;
  }
  function adminSaveService(db, service, data) {
    var name = data.name !== undefined ? text(data.name) : (service ? service.name : '');
    var category = data.category !== undefined ? text(data.category) : (service ? service.category : '');
    var desc = data.desc !== undefined ? text(data.desc) : (service ? service.desc : '');
    var basePrice = data.basePrice !== undefined
      ? Math.round(numberValue(data.basePrice)) : (service ? service.basePrice : 0);
    if (!name) fail('اكتب اسم الخدمة.', 400);
    if (CATEGORIES.indexOf(category) === -1) fail('اختر تصنيف خدمة صحيحًا.', 400);
    if (!desc) fail('اكتب وصف الخدمة.', 400);
    if (!basePrice || basePrice <= 0) fail('أدخل سعرًا أساسيًا صحيحًا أكبر من صفر.', 400);
    var duplicate = db.services.some(function (item) {
      return lower(item.name) === lower(name) && (!service || String(item.id) !== String(service.id));
    });
    if (duplicate) fail('توجد خدمة بهذا الاسم بالفعل.', 409);
    var icon = text(data.icon) || (service ? service.icon : 'ri-tools-line');
    if (!/^ri-[a-z0-9-]+$/.test(icon)) icon = 'ri-tools-line';
    var duration = text(data.duration) || (service ? service.duration : '60 دقيقة');
    var locationId = text(data.locationId) || (service ? service.locationId : 'university-district');
    if (!validLocation(locationId)) fail('اختر منطقة خدمة صحيحة من القائمة.', 400);
    var includes = data.includes !== undefined
      ? asArray(data.includes).map(text).filter(Boolean)
      : (service ? service.includes : []);
    if (!service) {
      service = {
        id: nextId(db, 'service'), name: name, category: category, desc: desc, icon: icon,
        basePrice: basePrice, price: basePrice, rating: 5, duration: duration, orders: 0,
        locationId: locationId, serviceAreaIds: locationIds(), includes: includes,
        isActive: data.isActive === undefined ? true : boolValue(data.isActive),
        createdAt: nowIso(), updatedAt: nowIso()
      };
      db.services.push(service);
    } else {
      service.name = name; service.category = category; service.desc = desc;
      service.basePrice = basePrice; service.price = basePrice;
      service.icon = icon; service.duration = duration; service.locationId = locationId;
      service.includes = includes;
      if (data.isActive !== undefined) service.isActive = boolValue(data.isActive);
      service.updatedAt = nowIso();
    }
    saveDb(db);
    var view = clone(service);
    view.ordersCount = db.orders.filter(function (o) {
      return String(o.serviceId) === String(service.id);
    }).length;
    view.message = data.isActive !== undefined && data.name === undefined
      ? (service.isActive ? 'تم تفعيل الخدمة وأصبحت ظاهرة للعملاء' : 'تم إيقاف الخدمة ولن تظهر للعملاء')
      : 'تم حفظ الخدمة بنجاح';
    return view;
  }
  function adminReports(db, from, to) {
    var orders = db.orders.filter(function (o) { return inDateRange(o.createdAt, from, to); });
    var completed = orders.filter(function (o) { return o.status === 'completed'; });
    var gross = completed.reduce(function (s, o) { return s + numberValue(o.total); }, 0);
    var fees = completed.reduce(function (s, o) { return s + earningBreakdown(o.total, db).platformFee; }, 0);
    function groupBy(keyFn, labelFn) {
      var map = {};
      orders.forEach(function (order) {
        var key = keyFn(order);
        if (!key) return;
        map[key] = map[key] || {key: key, label: labelFn(order, key), orders: 0, completed: 0,
          cancelled: 0, revenue: 0, platformFees: 0};
        map[key].orders += 1;
        if (order.status === 'completed') {
          map[key].completed += 1;
          map[key].revenue += numberValue(order.total);
          map[key].platformFees += earningBreakdown(order.total, db).platformFee;
        }
        if (order.status === 'cancelled') map[key].cancelled += 1;
      });
      return Object.keys(map).map(function (key) {
        var row = map[key];
        row.revenue = Math.round(row.revenue);
        row.platformFees = Math.round(row.platformFees);
        row.techniciansNet = row.revenue - row.platformFees;
        row.completionRate = row.orders ? Math.round(row.completed / row.orders * 100) : 0;
        return row;
      }).sort(function (a, b) { return b.orders - a.orders || b.revenue - a.revenue; });
    }
    var payments = db.payments.filter(function (p) { return inDateRange(p.createdAt, from, to); });
    return {
      from: from || '', to: to || '',
      totals: {
        orders: orders.length, completed: completed.length,
        cancelled: orders.filter(function (o) { return o.status === 'cancelled'; }).length,
        pending: orders.filter(function (o) { return o.status === 'pending'; }).length,
        completionRate: orders.length ? Math.round(completed.length / orders.length * 100) : 0,
        cancellationRate: orders.length
          ? Math.round(orders.filter(function (o) { return o.status === 'cancelled'; }).length / orders.length * 100) : 0,
        grossRevenue: Math.round(gross), platformRevenue: Math.round(fees),
        techniciansNet: Math.round(gross - fees), platformRate: commissionRate(db),
        averageOrderValue: completed.length ? Math.round(gross / completed.length) : 0
      },
      byCategory: groupBy(function (o) { return o.category; }, function (o) { return o.category; }),
      byService: groupBy(function (o) { return o.service || o.category; },
        function (o) { return o.service || o.category; }),
      byLocation: groupBy(function (o) { return o.locationId; },
        function (o) { return locationName(o.locationId); }),
      byTechnician: groupBy(function (o) { return o.technicianId ? String(o.technicianId) : ''; },
        function (o) { var t = findUser(db, o.technicianId); return t ? t.fullName : ''; }),
      byStatus: ORDER_STATUSES.map(function (status) {
        return {status: status, label: STATUS_AR[status],
          orders: orders.filter(function (o) { return o.status === status; }).length};
      }),
      byPaymentMethod: PAYMENT_METHODS.map(function (methodName) {
        var list = payments.filter(function (p) { return p.paymentMethod === methodName; });
        return {method: methodName, count: list.length,
          total: Math.round(list.reduce(function (s, p) { return s + numberValue(p.amount); }, 0))};
      })
    };
  }

  function route(db, method, pathname, query, data, files) {
    var segments = pathname.split('/').filter(Boolean).map(decodeURIComponent);

    if (segments[0] === 'admin') return adminRoute(db, method, pathname, query, data);
    if (method === 'POST' && pathname === '/auth/register/customer') return register(db, data, files, 'Customer');
    if (method === 'POST' && pathname === '/auth/register/technician') return register(db, data, files, 'Technician');
    if (method === 'POST' && pathname === '/auth/login') return login(db, data);
    if (method === 'POST' && pathname === '/auth/logout') {
      var token = '';
      try { token = window.localStorage.getItem(cfg.TOKEN_KEY) || ''; } catch (error) { token = ''; }
      if (token && db.sessions) delete db.sessions[token];
      saveDb(db);
      return {message: 'تم تسجيل الخروج'};
    }
    if (method === 'POST' && pathname === '/auth/forgot-password') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(data.email))) fail('أدخل بريدًا إلكترونيًا صحيحًا.', 400);
      return {message: 'إذا كان البريد مسجلًا، ستصلك رسالة الاستعادة'};
    }
    if (method === 'POST' && pathname === '/contact') {
      if (!text(data.name) || !text(data.phone) || !text(data.email) || !text(data.subject) || !text(data.message)) {
        fail('أكمل بيانات التواصل المطلوبة.', 400);
      }
      var contact = {id: nextId(db, 'contact'), name: text(data.name), phone: text(data.phone), email: lower(data.email), subject: text(data.subject), message: text(data.message), createdAt: nowIso()};
      db.contacts.push(contact);
      saveDb(db);
      return {id: contact.id, message: 'تم إرسال رسالتك بنجاح'};
    }
    if (method === 'GET' && pathname === '/locations') {
      return (window.Locations ? window.Locations.all : []).map(function (location) { return clone(location); });
    }

    if (pathname === '/users/me' && method === 'GET') {
      var profileUser = requireUser(db);
      return profileUser.role === 'Customer' ? customerProfileView(db, profileUser) : technicianView(db, profileUser);
    }
    if (pathname === '/users/me/change-password' && method === 'POST') {
      return changePassword(db, requireUser(db), data);
    }
    if (pathname === '/users/me' && method === 'PATCH') return updateProfile(db, requireUser(db), data, files);
    if (pathname === '/users/me/settings' && method === 'GET') {
      var settingsUser = requireUser(db);
      return clone(settingsUser.settings || {orderNotifications: true, smsNotifications: false, language: 'ar', defaultLocationId: settingsUser.locationId});
    }
    if (pathname === '/users/me/settings' && method === 'PATCH') return updateSettings(db, requireUser(db), data);

    if (method === 'GET' && pathname === '/services') {
      requireRole(db, 'Customer');
      var category = query.get('category') || '';
      var search = lower(query.get('q') || '');
      var location = query.get('location') || '';
      return db.services.filter(function (service) {
        if (service.isActive === false) return false;
        var haystack = lower(service.name + ' ' + service.category + ' ' + service.desc);
        return (!category || service.category === category) &&
          (!search || haystack.indexOf(search) !== -1) &&
          (!location || service.locationId === location || (service.serviceAreaIds || []).indexOf(location) !== -1);
      }).map(clone);
    }
    if (method === 'GET' && segments[0] === 'services' && segments[1]) {
      requireRole(db, 'Customer');
      var service = db.services.find(function (item) { return String(item.id) === segments[1]; });
      if (!service || service.isActive === false) fail('الخدمة غير موجودة أو لم تعد متاحة.', 404);
      return clone(service);
    }

    if (method === 'GET' && pathname === '/technicians/me') return technicianView(db, requireRole(db, 'Technician'));
    if (method === 'PATCH' && pathname === '/technicians/me') return updateTechnician(db, requireRole(db, 'Technician'), data, files);
    if (method === 'PATCH' && pathname === '/technicians/me/availability') {
      var availabilityUser = requireRole(db, 'Technician');
      availabilityUser.available = boolValue(data.isAvailable);
      availabilityUser.isAvailable = availabilityUser.available;
      saveDb(db);
      return technicianView(db, availabilityUser);
    }
    if (method === 'GET' && pathname === '/technicians') {
      requireRole(db, 'Customer');
      var specialization = query.get('specialization') || query.get('category') || '';
      var techLocation = query.get('location') || '';
      var serviceId = query.get('serviceId') || '';
      var serviceForTech = serviceId ? db.services.find(function (item) { return String(item.id) === serviceId; }) : null;
      return db.users.filter(function (user) {
          return user.role === 'Technician' && user.accountStatus !== 'suspended' &&
            user.identityStatus !== 'pending' && user.identityStatus !== 'rejected';
        })
        .filter(function (user) {
          return (!specialization || user.specialization === specialization) &&
            (!serviceForTech || user.specialization === serviceForTech.category) &&
            (!techLocation || user.locationId === techLocation || (user.serviceAreaIds || []).indexOf(techLocation) !== -1);
        })
        .sort(function (a, b) { return Number(b.available) - Number(a.available) || b.rating - a.rating; })
        .map(function (user) { var view = technicianView(db, user); delete view.nationalIdMasked; delete view.email; delete view.phone; delete view.address; delete view.payoutMethods; delete view.payoutMethodsMasked; return view; });
    }
    if (method === 'GET' && segments[0] === 'technicians' && segments[1]) {
      var technicianViewer = requireUser(db);
      if (technicianViewer.role !== 'Customer' &&
          !(technicianViewer.role === 'Technician' && String(technicianViewer.id) === segments[1])) {
        fail('هذا الإجراء غير متاح لنوع حسابك.', 403);
      }
      var technician = findUser(db, segments[1]);
      if (!technician || technician.role !== 'Technician' ||
          (String(technicianViewer.id) !== segments[1] &&
            (technician.accountStatus === 'suspended' || technician.identityStatus === 'pending' ||
             technician.identityStatus === 'rejected'))) fail('الفني غير موجود أو لم يعد متاحًا.', 404);
      var publicTechnician = technicianView(db, technician);
      delete publicTechnician.nationalIdMasked;
      delete publicTechnician.email;
      delete publicTechnician.phone;
      delete publicTechnician.address;
      delete publicTechnician.payoutMethods;
      delete publicTechnician.payoutMethodsMasked;
      return publicTechnician;
    }

    if (method === 'POST' && pathname === '/locations') {
      var locationUser = requireRole(db, 'Customer');
      validateLocationId(data.locationId);
      if (!text(data.address)) fail('أدخل العنوان التفصيلي.', 400);
      var saved = {
        userId: locationUser.id, locationId: data.locationId, address: text(data.address),
        latitude: data.latitude || '', longitude: data.longitude || '',
        updatedAt: nowIso()
      };
      db.savedLocations = db.savedLocations.filter(function (item) { return String(item.userId) !== String(locationUser.id); });
      db.savedLocations.push(saved);
      locationUser.locationId = data.locationId;
      locationUser.address = saved.address;
      if (locationUser.settings) locationUser.settings.defaultLocationId = data.locationId;
      saveDb(db);
      return clone(saved);
    }

    if (method === 'POST' && pathname === '/service-requests') {
      return createOrder(db, requireRole(db, 'Customer'), data, files);
    }
    if (method === 'GET' && pathname === '/service-requests') {
      var listUser = requireUser(db);
      var orders;
      if (listUser.role === 'Customer') {
        orders = db.orders.filter(function (order) { return String(order.customerId) === String(listUser.id); });
      } else if (query.get('scope') === 'nearby' || query.get('scope') === 'public') {
        orders = db.orders.filter(function (order) { return isNearbyOrder(db, listUser, order); })
          .sort(function (a, b) { return publicDistance(db, listUser, a) - publicDistance(db, listUser, b); });
        return orders.map(function (order) { return orderView(db, order, listUser); });
      } else if (query.get('scope') === 'direct') {
        orders = db.orders.filter(function (order) { return isDirectOrder(listUser, order); });
      } else {
        orders = db.orders.filter(function (order) { return String(order.technicianId) === String(listUser.id); });
      }
      return orders.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(function (order) { return orderView(db, order, listUser); });
    }
    if (segments[0] === 'service-requests' && segments[1]) {
      var orderUser = requireUser(db);
      var order = accessibleOrder(db, orderUser, segments[1]);
      if (method === 'GET' && segments.length === 2) return orderView(db, order, orderUser);
      if (method === 'PATCH' && segments.length === 2) return updateOrderStatus(db, orderUser, order, data.status, data);
      if (method === 'GET' && segments[2] === 'invoice') {
        var invoiceOrder = orderView(db, order, orderUser);
        return {
          id: order.id, order: invoiceOrder, service: order.service,
          paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus,
          servicePrice: order.servicePrice,
          extraCost: order.extraCost, extraDesc: order.extraDesc, total: order.total, amount: order.total, platformRate: invoiceOrder.platformRate, platformFee: invoiceOrder.platformFee, netEarnings: invoiceOrder.netEarnings
        };
      }
      if (method === 'GET' && segments[2] === 'tracking') {
        var messages = {
          pending: 'تم إرسال الطلب وسيظهر للفنيين المناسبين لقبوله.',
          accepted: 'تم قبول الطلب وسيتواصل معك الفني قبل الموعد.',
          on_the_way: 'الفني في الطريق إليك الآن.',
          completed: 'اكتملت الصيانة بنجاح.',
          rejected: 'تعذر قبول هذا الطلب، ويمكنك إنشاء طلب جديد أو اختيار فني آخر.',
          cancelled: 'الطلب ملغي، وتوقفت متابعة مراحله عند آخر مرحلة وصل إليها.'
        };
        var trackingOrder = orderView(db, order, orderUser);
        if (order.status === 'pending') {
          messages.pending = order.requestType === 'direct'
            ? 'تم إرسال طلبك المباشر إلى الفني المختار بانتظار قبوله أو رفضه.'
            : 'طلبك العام متاح لأقرب الفنيين المناسبين، وستصلك عروضهم لتختار منها.';
        }
        return {
          id: order.id, status: order.status, statusAr: STATUS_AR[order.status],
          message: messages[order.status] || '', technicianName: trackingOrder.technicianName, technicianPhone: trackingOrder.technicianPhone,
          createdAt: order.createdAt, acceptedAt: order.acceptedAt || '', onTheWayAt: order.onTheWayAt || '', completedAt: order.completedAt || '',
          cancelledAt: order.cancelledAt || '', cancellationReason: order.cancellationReason || '', cancelledFromStatus: order.cancelledFromStatus || '',
          updatedAt: order.updatedAt, order: trackingOrder
        };
      }
      if (method === 'POST' && segments[2] === 'offers' && segments.length === 3) {
        return createOrUpdateOffer(db, requireRole(db, 'Technician'), order, data);
      }
      if (method === 'PATCH' && segments[2] === 'offers' && segments[3]) {
        return decideOffer(db, orderUser, order, segments[3], data);
      }
      if (method === 'POST' && segments[2] === 'republish-public') {
        return republishPublic(db, requireRole(db, 'Customer'), order);
      }
      if (method === 'POST' && segments[2] === 'confirm') {
        if (orderUser.role !== 'Customer' || String(order.customerId) !== String(orderUser.id)) {
          fail('تأكيد الإتمام متاح لصاحب الطلب فقط.', 403);
        }
        if (order.status !== 'completed') fail('لا يمكن تأكيد إتمام الطلب قبل تنفيذ الفني للمهمة.', 409);
        order.confirmed = true;
        order.updatedAt = nowIso();
        notify(db, order.technicianId, 'order', 'أكد العميل إتمام الطلب', 'أكد العميل إتمام طلب الصيانة بنجاح.', 'ri-check-double-line', order.id);
        saveDb(db);
        return orderView(db, order, orderUser);
      }
      if (method === 'POST' && segments[2] === 'reschedule' && segments.length === 3) {
        return createReschedule(db, orderUser, order, data);
      }
      if (method === 'PATCH' && segments[2] === 'reschedule' && segments[3]) {
        return decideReschedule(db, orderUser, order, segments[3], data);
      }
      if (method === 'POST' && segments[2] === 'execution') {
        if (orderUser.role !== 'Technician' || String(order.technicianId) !== String(orderUser.id)) {
          fail('تنفيذ المهمة متاح للفني المسند إليه الطلب فقط.', 403);
        }
        if (['on_the_way', 'completed'].indexOf(order.status) === -1) {
          fail('ابدأ التحرك أولًا قبل إكمال الصيانة.', 409);
        }
        if (!text(data.report)) fail('اكتب تقرير تنفيذ المهمة.', 400);
        var wasCompleted = order.status === 'completed';
        order.executionReport = text(data.report);
        order.checklist = asArray(data.checklist).map(text).filter(Boolean).length
          ? asArray(data.checklist).map(text).filter(Boolean) : order.checklist;
        order.extraCost = Math.max(0, numberValue(data.extraCost, 0));
        order.extraDesc = text(data.extraDesc);
        if (files.beforePhoto) {
          order.beforePhotoName = files.beforePhoto.name;
          order.beforePhotoThumb = files.beforePhoto.thumb || '';
        }
        if (files.afterPhoto) {
          order.afterPhotoName = files.afterPhoto.name;
          order.afterPhotoThumb = files.afterPhoto.thumb || '';
        }
        order.status = 'completed';
        if (!wasCompleted) order.completedAt = nowIso();
        recalculateOrder(order);
        recordEarning(db, order);
        if (!wasCompleted) {
          orderUser.jobs = numberValue(orderUser.jobs) + 1;
          orderUser.workHours = numberValue(orderUser.workHours) + 2;
          notify(db, order.customerId, 'order', 'اكتملت الصيانة', 'اكتملت الصيانة ويمكنك تأكيد الإتمام وتقييم الفني.', 'ri-check-double-line', order.id);
        }
        saveDb(db);
        return orderView(db, order, orderUser);
      }
    }

    if (method === 'POST' && pathname === '/payments') {
      var paymentCustomer = requireRole(db, 'Customer');
      var paymentOrder = accessibleOrder(db, paymentCustomer, data.orderId);
      if (String(paymentOrder.customerId) !== String(paymentCustomer.id)) fail('لا يمكنك دفع هذا الطلب من حسابك.', 403);
      if (['accepted', 'on_the_way', 'completed'].indexOf(paymentOrder.status) === -1) {
        fail(paymentOrder.requestType === 'public'
          ? 'اقبل عرض فني أولًا حتى يثبت السعر النهائي قبل الدفع.'
          : 'انتظر قبول الفني للطلب المباشر قبل الدفع.', 409);
      }
      if (paymentOrder.paymentStatus === 'paid') fail('تم دفع هذا الطلب بالفعل.', 409);
      if (PAYMENT_METHODS.indexOf(data.paymentMethod) === -1) fail('اختر طريقة دفع صحيحة.', 400);
      var paymentAccount = text(data.walletPhone || data.paymentAccount);
      if (WALLET_METHODS.indexOf(data.paymentMethod) !== -1 && !/^01[0-9]{9}$/.test(digits(paymentAccount))) {
        fail('أدخل رقم محفظة إلكترونية صحيحًا من 11 رقمًا يبدأ بـ 01.', 400);
      }
      if (data.paymentMethod === 'instapay' && !(/^01[0-9]{9}$/.test(digits(paymentAccount)) ||
          /^[A-Za-z0-9._-]{3,}(@[A-Za-z0-9._-]+)?$/.test(paymentAccount))) {
        fail('أدخل رقم هاتف أو عنوان إنستا باي صحيحًا.', 400);
      }
      paymentOrder.paymentMethod = data.paymentMethod;
      paymentOrder.walletPhone = data.paymentMethod === 'cash' ? '' : paymentAccount;
      paymentOrder.paymentStatus = data.paymentMethod === 'cash' ? 'cash_on_delivery' : 'paid';
      paymentOrder.updatedAt = nowIso();
      var payment = {
        id: nextId(db, 'payment'), orderId: paymentOrder.id, customerId: paymentCustomer.id,
        paymentMethod: data.paymentMethod, walletPhone: paymentOrder.walletPhone,
        amount: paymentOrder.total, status: paymentOrder.paymentStatus, createdAt: nowIso()
      };
      db.payments.push(payment);
      notify(db, paymentOrder.technicianId, 'order', 'تم تسجيل وسيلة الدفع', 'سجل العميل وسيلة دفع طلب الصيانة.', 'ri-bank-card-line', paymentOrder.id);
      saveDb(db);
      return {id: paymentOrder.id, paymentId: payment.id, orderId: paymentOrder.id, paymentMethod: paymentOrder.paymentMethod, paymentStatus: paymentOrder.paymentStatus, total: paymentOrder.total, message: 'تم تسجيل وسيلة الدفع بنجاح'};
    }

    if (method === 'POST' && pathname === '/reviews') {
      var reviewCustomer = requireRole(db, 'Customer');
      var reviewOrder = accessibleOrder(db, reviewCustomer, data.orderId);
      if (String(reviewOrder.customerId) !== String(reviewCustomer.id)) fail('لا يمكنك تقييم هذا الطلب من حسابك.', 403);
      if (reviewOrder.status !== 'completed' || !reviewOrder.technicianId) fail('يمكن تقييم الفني بعد اكتمال الطلب.', 409);
      if (reviewOrder.reviewed) fail('تم إرسال تقييم لهذا الطلب بالفعل.', 409);
      var rating = Number(data.rating);
      if (!rating || rating < 1 || rating > 5) fail('اختر تقييمًا بالنجوم أولًا.', 400);
      var review = {
        id: nextId(db, 'review'), orderId: reviewOrder.id, customerId: reviewCustomer.id,
        technicianId: reviewOrder.technicianId, rating: rating,
        qualityRating: Math.min(5, Math.max(1, Number(data.qualityRating) || rating)), punctualityRating: Math.min(5, Math.max(1, Number(data.punctualityRating) || rating)), cleanlinessRating: Math.min(5, Math.max(1, Number(data.cleanlinessRating) || rating)), valueRating: Math.min(5, Math.max(1, Number(data.valueRating) || rating)), tags: asArray(data.tags).map(text).filter(Boolean), comment: text(data.comment), createdAt: nowIso(), updatedAt: nowIso()
      };
      db.reviews.push(review);
      reviewOrder.reviewed = true;
      reviewOrder.customerRatingGiven = rating;
      var reviewedTech = findUser(db, reviewOrder.technicianId);
      if (reviewedTech) {
        var oldCount = numberValue(reviewedTech.reviews);
        reviewedTech.rating = Math.round(((numberValue(reviewedTech.rating, 5) * oldCount + rating) / (oldCount + 1)) * 10) / 10;
        reviewedTech.reviews = oldCount + 1;
        notify(db, reviewedTech.id, 'order', 'تقييم جديد', 'حصلت على تقييم جديد من أحد العملاء.', 'ri-star-line', reviewOrder.id);
      }
      saveDb(db);
      return clone(review);
    }

    var reviewMatch = pathname.match(/^\/reviews\/(\d+)$/);
    if (method === 'PATCH' && reviewMatch) {
      var editCustomer = requireRole(db, 'Customer');
      var editReview = db.reviews.find(function (item) { return String(item.id) === reviewMatch[1]; });
      if (!editReview || String(editReview.customerId) !== String(editCustomer.id)) fail('التقييم غير موجود.', 404);
      var newRating = Number(data.rating);
      if (!newRating || newRating < 1 || newRating > 5) fail('اختر تقييمًا بالنجوم أولًا.', 400);
      var editTech = findUser(db, editReview.technicianId);
      if (editTech && numberValue(editTech.reviews)) {
        editTech.rating = Math.round(((numberValue(editTech.rating, 5) * numberValue(editTech.reviews) - numberValue(editReview.rating) + newRating) / numberValue(editTech.reviews)) * 10) / 10;
      }
      editReview.rating = newRating;
      ['qualityRating', 'punctualityRating', 'cleanlinessRating', 'valueRating'].forEach(function (key) {
        editReview[key] = Math.min(5, Math.max(1, Number(data[key]) || newRating));
      });
      editReview.tags = asArray(data.tags).map(text).filter(Boolean);
      editReview.comment = text(data.comment);
      editReview.updatedAt = nowIso();
      var editOrder = db.orders.find(function (item) { return String(item.id) === String(editReview.orderId); });
      if (editOrder) editOrder.customerRatingGiven = newRating;
      saveDb(db);
      return clone(editReview);
    }

    if (method === 'GET' && pathname === '/notifications') {
      var notificationUser = requireUser(db);
      return db.notifications.filter(function (item) { return String(item.userId) === String(notificationUser.id); })
        .slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).map(clone);
    }
    if (method === 'GET' && pathname === '/notifications/unread-count') {
      var countUser = requireUser(db);
      var count = db.notifications.filter(function (item) {
        return String(item.userId) === String(countUser.id) && !item.read;
      }).length;
      return {count: count, unreadCount: count};
    }
    if (method === 'PATCH' && pathname === '/notifications/read-all') {
      var readUser = requireUser(db);
      db.notifications.forEach(function (item) {
        if (String(item.userId) === String(readUser.id)) item.read = true;
      });
      saveDb(db);
      return {count: 0, unreadCount: 0, message: 'تم تحديد كل الإشعارات كمقروءة'};
    }

    if (method === 'GET' && pathname === '/complaints') {
      var complaintViewer = requireUser(db);
      return db.complaints.filter(function (item) {
        if (complaintViewer.role === 'Customer') return String(item.customerId) === String(complaintViewer.id);
        var linked = db.orders.find(function (order) { return String(order.id) === String(item.orderId); });
        return linked && String(linked.technicianId) === String(complaintViewer.id);
      }).slice().sort(function (a, b) { return String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)); })
        .map(function (item) { return complaintView(db, item); });
    }
    if (method === 'POST' && pathname === '/complaints') {
      var complaintUser = requireRole(db, 'Customer');
      var complaintOrder = accessibleOrder(db, complaintUser, data.orderId);
      if (String(complaintOrder.customerId) !== String(complaintUser.id)) fail('اختر طلبًا من طلباتك.', 403);
      if (!text(data.type) || !text(data.details)) fail('اختر نوع المشكلة واكتب تفاصيل الشكوى.', 400);
      var complaint = {
        id: nextId(db, 'complaint'), customerId: complaintUser.id, orderId: complaintOrder.id,
        type: text(data.type), title: text(data.title) || text(data.type), details: text(data.details),
        contactPreference: text(data.contactPreference) || 'phone', status: 'new',
        attachmentName: files.attachment ? files.attachment.name : text(data.attachmentName),
        attachmentData: (files.attachment && files.attachment.thumb) || (text(data.attachmentData).indexOf('data:image/') === 0 ? text(data.attachmentData) : ''),
        replies: [], createdAt: nowIso(), updatedAt: nowIso()
      };
      db.complaints.push(complaint);
      notify(db, complaintUser.id, 'support', 'تم استلام شكواك', 'استلم فريق الدعم شكواك رقم ' + complaint.id + ' وسيتابع معك قريبًا.', 'ri-customer-service-2-line', complaintOrder.id);
      if (complaintOrder.technicianId) notify(db, complaintOrder.technicianId, 'support', 'شكوى جديدة مرتبطة بطلب', 'وصلت شكوى جديدة مرتبطة بالطلب رقم ' + complaintOrder.id + '.', 'ri-customer-service-2-line', complaintOrder.id);
      saveDb(db);
      return complaintView(db, complaint);
    }
    var complaintReplyMatch = pathname.match(/^\/complaints\/(\d+)\/replies$/);
    if (method === 'POST' && complaintReplyMatch) {
      var replyUser = requireUser(db);
      var replyComplaint = db.complaints.find(function (item) { return String(item.id) === complaintReplyMatch[1]; });
      if (!replyComplaint) fail('الشكوى غير موجودة.', 404);
      var replyOrder = db.orders.find(function (order) { return String(order.id) === String(replyComplaint.orderId); });
      var canReply = String(replyComplaint.customerId) === String(replyUser.id) ||
        (replyOrder && String(replyOrder.technicianId) === String(replyUser.id));
      if (!canReply) fail('لا يمكنك الرد على هذه الشكوى.', 403);
      if (['resolved', 'rejected'].indexOf(replyComplaint.status) !== -1) fail('هذه الشكوى مغلقة.', 409);
      if (!text(data.message)) fail('اكتب ردك أولًا.', 400);
      replyComplaint.replies = Array.isArray(replyComplaint.replies) ? replyComplaint.replies : [];
      replyComplaint.replies.push({
        id: replyComplaint.replies.length + 1, authorId: replyUser.id, authorRole: replyUser.role,
        authorName: replyUser.fullName, message: text(data.message),
        attachmentName: files.attachment ? files.attachment.name : '',
        attachmentData: (files.attachment && files.attachment.thumb) || (text(data.attachmentData).indexOf('data:image/') === 0 ? text(data.attachmentData) : ''),
        createdAt: nowIso()
      });
      replyComplaint.status = 'under_review';
      replyComplaint.updatedAt = nowIso();
      var otherId = String(replyUser.id) === String(replyComplaint.customerId)
        ? (replyOrder ? replyOrder.technicianId : null) : replyComplaint.customerId;
      if (otherId) notify(db, otherId, 'support', 'رد جديد على شكوى', 'وصل رد جديد على الشكوى رقم ' + replyComplaint.id + '.', 'ri-customer-service-2-line', replyComplaint.orderId);
      saveDb(db);
      return complaintView(db, replyComplaint);
    }

    if (method === 'GET' && pathname === '/appointments') {
      var appointmentTech = requireRole(db, 'Technician');
      return db.orders.filter(function (order) {
        return String(order.technicianId) === String(appointmentTech.id) &&
          ['accepted', 'on_the_way', 'completed'].indexOf(order.status) !== -1;
      }).slice().sort(function (a, b) { return String(a.date + a.time).localeCompare(String(b.date + b.time)); })
        .map(function (order) {
          var view = orderView(db, order, appointmentTech);
          view.orderId = order.id;
          return view;
        });
    }
    if (method === 'GET' && (pathname === '/technician/earnings' || pathname === '/technicians/me/earnings')) {
      return technicianFinancials(db, requireRole(db, 'Technician'));
    }
    if (method === 'GET' && (pathname === '/technician/stats' || pathname === '/technicians/me/stats')) {
      return technicianFinancials(db, requireRole(db, 'Technician'));
    }
    if (method === 'GET' && pathname === '/transactions') {
      var transactionTech = requireRole(db, 'Technician');
      var txBalance = 0;
      var txChronological = db.transactions.filter(function (item) { return String(item.technicianId) === String(transactionTech.id); })
        .slice().sort(function (a, b) { return String(a.createdAt || a.date).localeCompare(String(b.createdAt || b.date)); });
      txChronological.forEach(function (item) {
        if (item.status !== 'cancelled' && item.status !== 'rejected') txBalance += numberValue(item.amount);
        item.balanceAfter = txBalance;
      });
      return txChronological.slice().reverse().map(clone);
    }
    if (method === 'GET' && pathname === '/transactions/summary') {
      return technicianFinancials(db, requireRole(db, 'Technician'));
    }
    if (method === 'GET' && pathname === '/withdrawals') {
      var withdrawalListTech = requireRole(db, 'Technician');
      return (db.withdrawals || []).filter(function (item) {
        return String(item.technicianId) === String(withdrawalListTech.id);
      }).slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(withdrawalView);
    }
    if (method === 'POST' && pathname === '/withdrawals') {
      var withdrawalTech = requireRole(db, 'Technician');
      var amount = Math.round(numberValue(data.amount, 0) * 100) / 100;
      if (!amount || amount <= 0) fail('أدخل مبلغ سحب صحيحًا أكبر من صفر.', 400);
      if (PAYOUT_METHODS.indexOf(data.method) === -1) fail('اختر وسيلة سحب صحيحة.', 400);
      var details = data.payoutDetails || {};
      var payoutDetails = {};
      if (WALLET_METHODS.indexOf(data.method) !== -1) {
        payoutDetails.walletPhone = digits(details.walletPhone || data.account);
        if (!/^01[0-9]{9}$/.test(payoutDetails.walletPhone)) {
          fail('أدخل رقم محفظة إلكترونية صحيحًا من 11 رقمًا يبدأ بـ 01.', 400);
        }
      } else if (data.method === 'instapay') {
        payoutDetails.instapayAccount = text(details.instapayAccount || data.account);
        if (!(/^01[0-9]{9}$/.test(digits(payoutDetails.instapayAccount)) ||
            /^[A-Za-z0-9._-]{3,}(@[A-Za-z0-9._-]+)?$/.test(payoutDetails.instapayAccount))) {
          fail('أدخل رقم هاتف أو عنوان إنستا باي صحيحًا.', 400);
        }
      } else {
        payoutDetails.bankName = text(details.bankName);
        payoutDetails.bankAccount = text(details.bankAccount || data.account).replace(/\s/g, '');
        if (!payoutDetails.bankName) fail('أدخل اسم البنك.', 400);
        if (!/^[A-Za-z0-9-]{6,34}$/.test(payoutDetails.bankAccount)) {
          fail('أدخل رقم حساب بنكي أو IBAN صحيحًا.', 400);
        }
      }
      var accountHolderName = text(data.accountHolderName);
      if (!accountHolderName) fail('أدخل اسم صاحب الحساب.', 400);
      var financials = technicianFinancials(db, withdrawalTech);
      if (amount > financials.availableBalance) fail('مبلغ السحب أكبر من الرصيد المتاح للسحب.', 409);
      var withdrawalId = nextId(db, 'withdrawal');
      var transactionId = nextId(db, 'transaction');
      var withdrawal = {
        id: withdrawalId, technicianId: withdrawalTech.id, transactionId: transactionId,
        amount: amount, method: data.method, status: 'pending',
        payoutDetails: payoutDetails, accountHolderName: accountHolderName,
        note: text(data.note), createdAt: nowIso(), updatedAt: nowIso()
      };
      db.withdrawals = db.withdrawals || [];
      db.withdrawals.push(withdrawal);
      db.transactions.push({
        id: transactionId, withdrawalId: withdrawalId, technicianId: withdrawalTech.id,
        title: 'طلب سحب أرباح', amount: -amount, method: data.method,
        payoutDetailsMasked: withdrawalView(withdrawal).payoutDetailsMasked,
        accountHolderName: accountHolderName, status: 'pending', type: 'withdrawal',
        orderId: null, date: nowIso(), createdAt: nowIso()
      });
      withdrawalTech.payoutMethods = withdrawalTech.payoutMethods || defaultPayoutMethods(withdrawalTech);
      var payoutField = {vodafone_cash: 'vodafoneCash', orange_cash: 'orangeCash',
        etisalat_cash: 'etisalatCash', we_pay: 'wePay'}[data.method];
      if (payoutField) withdrawalTech.payoutMethods[payoutField] = payoutDetails.walletPhone;
      if (data.method === 'instapay') withdrawalTech.payoutMethods.instapay = payoutDetails.instapayAccount;
      if (data.method === 'bank_transfer') {
        withdrawalTech.payoutMethods.bankName = payoutDetails.bankName;
        withdrawalTech.payoutMethods.bankAccount = payoutDetails.bankAccount;
      }
      withdrawalTech.payoutMethods.accountHolderName = accountHolderName;
      notify(db, withdrawalTech.id, 'order', 'تم استلام طلب السحب', 'تم استلام طلب سحب الأرباح وهو قيد المراجعة.', 'ri-wallet-3-line', null);
      saveDb(db);
      var created = withdrawalView(withdrawal);
      created.message = 'تم إرسال طلب سحب الأرباح وهو قيد المراجعة';
      return created;
    }
    if (method === 'PATCH' && segments[0] === 'withdrawals' && segments[1] && segments[2] === 'cancel') {
      var cancelTech = requireRole(db, 'Technician');
      var cancelWithdrawal = (db.withdrawals || []).find(function (item) {
        return String(item.id) === segments[1] && String(item.technicianId) === String(cancelTech.id);
      });
      if (!cancelWithdrawal) fail('طلب السحب غير موجود.', 404);
      if (cancelWithdrawal.status !== 'pending') fail('يمكن إلغاء طلب السحب وهو قيد المراجعة فقط.', 409);
      cancelWithdrawal.status = 'cancelled';
      cancelWithdrawal.updatedAt = nowIso();
      var cancelTransaction = db.transactions.find(function (item) {
        return String(item.withdrawalId) === String(cancelWithdrawal.id);
      }) || db.transactions.find(function (item) {
        return String(item.id) === String(cancelWithdrawal.transactionId) && item.type === 'withdrawal';
      });
      if (cancelTransaction) cancelTransaction.status = 'cancelled';
      notify(db, cancelTech.id, 'order', 'تم إلغاء طلب السحب', 'أُلغي طلب سحب الأرباح وعاد المبلغ إلى رصيدك المتاح.', 'ri-wallet-3-line', null);
      saveDb(db);
      var cancelled = withdrawalView(cancelWithdrawal);
      cancelled.message = 'تم إلغاء طلب السحب وعاد المبلغ إلى رصيدك المتاح';
      return cancelled;
    }

    if (method === 'GET' && pathname === '/messages') {
      var messageUser = requireUser(db);
      var orderId = query.get('orderId') || '';
      var technicianId = query.get('technicianId') || '';
      var conversationOrder = null;
      if (orderId) conversationOrder = accessibleOrder(db, messageUser, orderId);
      var messages = db.messages.filter(function (message) {
        if (orderId) return String(message.orderId) === String(orderId);
        if (technicianId) {
          return !message.orderId && String(message.technicianId) === String(technicianId) &&
            (String(message.customerId) === String(messageUser.id) || String(message.technicianId) === String(messageUser.id));
        }
        return String(message.customerId) === String(messageUser.id) || String(message.technicianId) === String(messageUser.id);
      });
      return messages.slice().sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); })
        .map(function (message) {
          var view = clone(message);
          view.mine = String(message.senderId) === String(messageUser.id);
          view.fromCurrentUser = view.mine;
          return view;
        });
    }
    if (method === 'POST' && pathname === '/messages') {
      var sender = requireUser(db);
      var bodyText = text(data.body || data.text);
      if (!bodyText) fail('اكتب رسالة قبل الإرسال.', 400);
      var messageOrder = data.orderId ? accessibleOrder(db, sender, data.orderId) : null;
      var customerId;
      var techId;
      var recipient;
      if (messageOrder) {
        customerId = messageOrder.customerId;
        techId = messageOrder.technicianId || data.technicianId || 2;
        recipient = sender.role === 'Customer' ? findUser(db, techId) : findUser(db, customerId);
      } else if (sender.role === 'Customer') {
        customerId = sender.id;
        techId = data.technicianId;
        recipient = findUser(db, techId);
        if (!recipient || recipient.role !== 'Technician') fail('اختر فنيًا صحيحًا لبدء المحادثة.', 404);
      } else {
        techId = sender.id;
        customerId = data.customerId || 1;
        recipient = findUser(db, customerId);
        if (!recipient || recipient.role !== 'Customer') fail('اختر عميلًا صحيحًا لبدء المحادثة.', 404);
      }
      if (!recipient) recipient = findUser(db, 2);
      var message = {
        id: nextId(db, 'message'), orderId: messageOrder ? messageOrder.id : null,
        customerId: Number(customerId), technicianId: Number(techId),
        senderId: sender.id, senderRole: sender.role, body: bodyText, text: bodyText,
        createdAt: nowIso()
      };
      db.messages.push(message);
      notify(db, recipient.id, 'order', 'رسالة جديدة', 'وصلتك رسالة جديدة في المحادثة.', 'ri-chat-3-line', message.orderId);
      saveDb(db);
      scheduleSimulatedReply(db, message, recipient);
      var messageView = clone(message);
      messageView.mine = true;
      messageView.fromCurrentUser = true;
      return messageView;
    }

    fail('هذه الخدمة غير متاحة في وضع العرض التجريبي.', 404);
  }

  function request(path, options) {
    options = options || {};
    if (!isEnabled()) return Promise.reject(new Error('وضع العرض التجريبي غير مفعّل.'));
    var method = String(options.method || 'GET').toUpperCase();
    return parseBody(options.body).then(function (parsed) {
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          try {
            var url = new URL(path, 'https://click-fanni.demo');
            var db = loadDb();
            resolve(clone(route(db, method, url.pathname, url.searchParams, parsed.data || {}, parsed.files || {})));
          } catch (error) {
            reject(error);
          }
        }, 70);
      });
    });
  }

  window.DemoData = {
    isEnabled: isEnabled,
    request: request,
    reset: reset,
    accounts: clone(ACCOUNTS),
    storageKey: DB_KEY
  };
})();
