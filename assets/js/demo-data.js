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
   ============================================================ */
(function () {
  'use strict';

  var cfg = window.APP_CONFIG || {};
  var DB_KEY = cfg.DEMO_DB_KEY || 'clickFanniDemoDB_v1';
  var DB_VERSION = 1;
  var CATEGORIES = ['سباكة', 'كهرباء', 'تكييف', 'نجارة', 'أجهزة منزلية', 'دهانات', 'تنظيف'];
  var PAYMENT_METHODS = ['cash', 'vodafone_cash', 'fawry'];
  var EXPERIENCE_VALUES = [0, 1, 4, 8, 13];
  var STATUS_AR = {
    pending: 'قيد الانتظار', accepted: 'مقبول', in_progress: 'جاري التنفيذ',
    completed: 'مكتمل', rejected: 'مرفوض', cancelled: 'ملغي'
  };
  var ACCOUNTS = {
    customer: {email: 'customer@clickfanni.demo', password: '123456', role: 'Customer'},
    technician: {email: 'technician@clickfanni.demo', password: '123456', role: 'Technician'}
  };

  function isEnabled() { return Boolean(cfg.DEMO_MODE); }
  function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
  function nowIso() { return new Date().toISOString(); }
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
    user.passwordHash = hashPassword(user.password || '123456', user.email);
    delete user.password;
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
      orders: orders, locationId: locationId, serviceAreaIds: locationIds(), includes: includes
    };
  }
  function seedOrder(db, data) {
    var service = db.services.find(function (item) { return item.id === data.serviceId; }) || {};
    var technician = db.users.find(function (item) { return item.id === data.technicianId; });
    var servicePrice = data.servicePrice || service.basePrice || (technician && technician.basePrice) || 300;
    var travelFee = data.travelFee === undefined ? 40 : data.travelFee;
    var extraCost = data.extraCost || 0;
    return {
      id: data.id,
      customerId: data.customerId,
      technicianId: data.technicianId || null,
      TechnicianId: data.technicianId || null,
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
      placeType: data.placeType || 'home',
      date: data.date,
      time: data.time,
      paymentMethod: data.paymentMethod || 'cash',
      paymentStatus: data.paymentStatus || 'pending',
      walletPhone: data.walletPhone || '',
      servicePrice: servicePrice,
      travelFee: travelFee,
      extraCost: extraCost,
      extraDesc: data.extraDesc || '',
      total: servicePrice + travelFee + extraCost,
      minPrice: Math.round((servicePrice + travelFee) * 0.85),
      maxPrice: Math.round((servicePrice + travelFee) * 1.2),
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
      updatedAt: data.updatedAt || data.createdAt || isoOffsetHours(-24)
    };
  }

  function createSeed() {
    var db = {
      version: DB_VERSION,
      instanceId: 'demo-' + Date.now() + '-' + Math.random().toString(16).slice(2),
      createdAt: nowIso(),
      sequences: {user: 100, order: 2000, notification: 5000, message: 7000, complaint: 8000, transaction: 9000, payment: 10000, review: 11000, contact: 12000},
      sessions: {},
      users: [],
      services: [],
      orders: [],
      notifications: [],
      messages: [],
      complaints: [],
      transactions: [],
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
      seedUser({id: 16, role: 'Technician', fullName: 'إسلام فتحي', email: 'islam.plumbing@clickfanni.demo', phone: '01000000016', locationId: 'talkha', address: 'طلخا، الدقهلية', nationalId: '00000000000016', specialization: 'سباكة', experience: 4, skills: 'تركيب الأدوات الصحية وإصلاح التسريبات وتسليك الصرف.', desc: 'فني سباكة لتركيب الأدوات الصحية وإصلاح التسريبات.', serviceAreaIds: ['talkha', 'university-district', 'sandub', 'nabaroh', 'mahalla-damana'], radiusKm: 20, basePrice: 230, price: 230, rating: 4.7, reviews: 39, jobs: 72, verified: true, available: true, isAvailable: true, distance: 6.1, workHours: 410, historicalEarnings: 43800, acceptanceRate: 91, idCardImageName: 'demo-id-card.jpg'})
    ];

    db.services = [
      seedService(101, 'إصلاح تسريب المياه', 'سباكة', 'فحص مصدر التسريب وإصلاح الوصلات والخلاطات مع اختبار نهائي.', 'ri-drop-line', 300, 4.9, '60–90 دقيقة', 420, 'university-district', ['فحص التسريب', 'إصلاح الوصلات', 'اختبار المياه']),
      seedService(102, 'تسليك صرف الحمام والمطبخ', 'سباكة', 'تسليك الانسداد وتنظيف الصرف وفحص الروائح والتسريبات.', 'ri-tools-line', 350, 4.8, '45–75 دقيقة', 365, 'new-toriel', ['تسليك الصرف', 'تنظيف البالوعات', 'فحص التسريب']),
      seedService(103, 'إصلاح أعطال الكهرباء', 'كهرباء', 'تشخيص فصل التيار والأحمال الزائدة وإصلاح الدوائر المنزلية بأمان.', 'ri-flashlight-line', 250, 4.8, '45–90 دقيقة', 510, 'gedila', ['فحص الدوائر', 'إصلاح القواطع', 'اختبار الأمان']),
      seedService(104, 'تركيب إضاءة ومراوح', 'كهرباء', 'تركيب النجف والإضاءة والمراوح والمفاتيح والبرايز.', 'ri-lightbulb-line', 200, 4.7, '30–60 دقيقة', 298, 'ahmed-maher', ['تركيب الإضاءة', 'تركيب المراوح', 'اختبار التشغيل']),
      seedService(105, 'صيانة وتنظيف التكييف', 'تكييف', 'تنظيف الفلاتر والوحدة وفحص التبريد والصرف.', 'ri-snowy-line', 400, 4.9, '60–90 دقيقة', 340, 'samia-al-gamal', ['تنظيف الفلاتر', 'فحص التبريد', 'تنظيف الصرف']),
      seedService(106, 'شحن فريون التكييف', 'تكييف', 'فحص التسريب وقياس الضغط وشحن الفريون المناسب.', 'ri-windy-line', 650, 4.8, '60–120 دقيقة', 214, 'talkha', ['فحص التسريب', 'قياس الضغط', 'شحن الفريون']),
      seedService(107, 'إصلاح الأبواب والكوالين', 'نجارة', 'ضبط الأبواب وإصلاح المفصلات والكوالين والمقابض.', 'ri-hammer-line', 280, 4.7, '45–90 دقيقة', 176, 'sandub', ['ضبط الباب', 'إصلاح الكالون', 'تغيير المفصلات']),
      seedService(108, 'تركيب وإصلاح الأثاث', 'نجارة', 'تجميع وتركيب الأثاث وإصلاح الدواليب والمطابخ.', 'ri-home-5-line', 450, 4.8, '90–180 دقيقة', 159, 'university-district', ['تجميع الأثاث', 'ضبط الدواليب', 'إصلاح الإكسسوارات']),
      seedService(109, 'صيانة الغسالات', 'أجهزة منزلية', 'تشخيص أعطال الغسالة والصرف والموتور ولوحة التحكم.', 'ri-settings-3-line', 400, 4.8, '60–120 دقيقة', 286, 'al-galaa', ['تشخيص العطل', 'فحص الصرف', 'اختبار الغسيل']),
      seedService(110, 'صيانة الثلاجات والسخانات', 'أجهزة منزلية', 'فحص التبريد والتسريب والثرموستات وعناصر التسخين.', 'ri-fridge-line', 420, 4.7, '60–120 دقيقة', 231, 'new-toriel', ['فحص التبريد', 'فحص التسريب', 'اختبار التشغيل']),
      seedService(111, 'دهان غرفة أو شقة', 'دهانات', 'دهانات داخلية بتشطيب نظيف وحماية للأثاث والأرضيات.', 'ri-paint-brush-line', 1200, 4.7, 'يوم أو أكثر', 143, 'al-derasat', ['حماية الأثاث', 'معالجة الشروخ', 'دهان نهائي']),
      seedService(112, 'معالجة الرطوبة والشروخ', 'دهانات', 'معالجة الرطوبة والشروخ وتجهيز الحائط للدهان.', 'ri-home-heart-line', 700, 4.6, '3–6 ساعات', 118, 'gedila', ['كشف الرطوبة', 'معالجة الشروخ', 'تجهيز الحائط']),
      seedService(113, 'تنظيف عميق للشقة', 'تنظيف', 'تنظيف عميق للغرف والمطبخ والحمامات والأسطح.', 'ri-brush-2-line', 800, 4.9, '3–5 ساعات', 390, 'upper-mashaya', ['تنظيف الغرف', 'تعقيم الحمامات', 'تنظيف المطبخ']),
      seedService(114, 'تنظيف بعد التشطيب', 'تنظيف', 'إزالة بقايا الدهانات والأتربة وتجهيز الشقة للسكن.', 'ri-home-smile-line', 1100, 4.8, '4–7 ساعات', 167, 'talkha', ['إزالة الأتربة', 'تنظيف الزجاج', 'تجهيز للسكن'])
    ];

    db.orders = [
      seedOrder(db, {id: 1001, customerId: 1, technicianId: 2, serviceId: 101, desc: 'يوجد تسريب بسيط أسفل حوض المطبخ ويزيد عند فتح المياه.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(1), time: '11:00', paymentMethod: 'vodafone_cash', paymentStatus: 'paid', status: 'accepted', createdAt: isoOffsetHours(-5)}),
      seedOrder(db, {id: 1002, customerId: 1, technicianId: 10, serviceId: 103, desc: 'الكهرباء تفصل عند تشغيل السخان والتكييف معًا.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(0), time: '16:00', paymentMethod: 'cash', paymentStatus: 'cash_on_delivery', status: 'in_progress', urgent: true, createdAt: isoOffsetHours(-3)}),
      seedOrder(db, {id: 1003, customerId: 1, technicianId: 2, serviceId: 102, desc: 'انسداد صرف الحمام وبطء تصريف المياه.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(-1), time: '12:00', paymentMethod: 'cash', paymentStatus: 'paid', status: 'completed', executionReport: 'تم تسليك الصرف وتنظيف البالوعة واختبار تصريف المياه بنجاح.', earningRecorded: true, createdAt: isoOffsetHours(-30), updatedAt: isoOffsetHours(-26)}),
      seedOrder(db, {id: 1004, customerId: 1, technicianId: null, serviceId: 113, desc: 'تنظيف عميق لشقة ثلاث غرف قبل استقبال ضيوف.', locationId: 'upper-mashaya', address: 'المشاية العلوية، عمارة تجريبية 8', date: dateOffset(2), time: '10:00', paymentMethod: 'fawry', status: 'pending', createdAt: isoOffsetHours(-2)}),
      seedOrder(db, {id: 1005, customerId: 1, technicianId: 11, serviceId: 105, desc: 'ضعف تبريد التكييف مع صوت بسيط في الوحدة الداخلية.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(-7), time: '13:00', paymentMethod: 'vodafone_cash', paymentStatus: 'paid', status: 'completed', reviewed: true, confirmed: true, executionReport: 'تم تنظيف الفلاتر والوحدة وفحص التبريد والصرف.', earningRecorded: true, createdAt: isoOffsetHours(-180)}),
      seedOrder(db, {id: 1006, customerId: 1, technicianId: 12, serviceId: 107, desc: 'باب الغرفة لا يغلق بإحكام.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(-3), time: '15:00', status: 'cancelled', createdAt: isoOffsetHours(-80)}),
      seedOrder(db, {id: 1007, customerId: 3, technicianId: 2, serviceId: 101, desc: 'تسريب من وصلة السخان في الحمام.', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 3', date: dateOffset(1), time: '14:00', paymentMethod: 'cash', status: 'pending', distance: 3.4, customerRating: 4.8, createdAt: isoOffsetHours(-1)}),
      seedOrder(db, {id: 1008, customerId: 4, technicianId: null, serviceId: 102, desc: 'انسداد حوض المطبخ ورجوع المياه.', locationId: 'talkha', address: 'طلخا، شارع تجريبي، عمارة 4', date: dateOffset(1), time: '17:00', paymentMethod: 'vodafone_cash', status: 'pending', distance: 5.2, customerRating: 4.7, createdAt: isoOffsetHours(-0.5)}),
      seedOrder(db, {id: 1009, customerId: 5, technicianId: null, serviceId: 103, desc: 'انقطاع الكهرباء عن غرفة واحدة بعد تشغيل الدفاية.', locationId: 'gedila', address: 'جديلة، عمارة تجريبية 5', date: dateOffset(0), time: '19:00', paymentMethod: 'cash', status: 'pending', urgent: true, distance: 4.4, customerRating: 5, createdAt: isoOffsetHours(-0.25)}),
      seedOrder(db, {id: 1010, customerId: 3, technicianId: 2, serviceId: 102, desc: 'تنظيف وتسليك صرف المطبخ قبل نقل السكن.', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 3', date: dateOffset(2), time: '12:00', paymentMethod: 'fawry', paymentStatus: 'paid', status: 'accepted', distance: 3.4, customerRating: 4.8, createdAt: isoOffsetHours(-20)}),
      seedOrder(db, {id: 1011, customerId: 4, technicianId: 2, serviceId: 101, desc: 'تسريب خلاط الحمام ويحتاج تغيير قلب الخلاط.', locationId: 'talkha', address: 'طلخا، شارع تجريبي، عمارة 4', date: dateOffset(0), time: '13:00', paymentMethod: 'cash', paymentStatus: 'cash_on_delivery', status: 'in_progress', distance: 5.2, customerRating: 4.7, createdAt: isoOffsetHours(-8)}),
      seedOrder(db, {id: 1012, customerId: 5, technicianId: 2, serviceId: 101, desc: 'إصلاح تسريب وصلة الغسالة.', locationId: 'gedila', address: 'جديلة، عمارة تجريبية 5', date: dateOffset(-2), time: '11:00', paymentMethod: 'vodafone_cash', paymentStatus: 'paid', status: 'completed', reviewed: true, confirmed: true, executionReport: 'تم تغيير الوصلة واختبار التشغيل دون تسريب.', earningRecorded: true, distance: 4.4, customerRating: 5, createdAt: isoOffsetHours(-55)}),
      seedOrder(db, {id: 1013, customerId: 3, technicianId: 10, serviceId: 104, desc: 'تركيب نجفة ومراوح في غرفتين.', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 3', date: dateOffset(-5), time: '16:00', paymentMethod: 'cash', paymentStatus: 'paid', status: 'completed', reviewed: true, confirmed: true, earningRecorded: true, createdAt: isoOffsetHours(-130)}),
      seedOrder(db, {id: 1014, customerId: 4, technicianId: null, serviceId: 106, desc: 'التكييف يعمل دون تبريد كافٍ.', locationId: 'new-toriel', address: 'توريل الجديدة، عمارة تجريبية 9', date: dateOffset(3), time: '12:00', paymentMethod: 'fawry', status: 'pending', distance: 3.8, customerRating: 4.7, createdAt: isoOffsetHours(-4)}),
      seedOrder(db, {id: 1015, customerId: 5, technicianId: 13, serviceId: 109, desc: 'الغسالة تتوقف قبل دورة العصر.', locationId: 'gedila', address: 'جديلة، عمارة تجريبية 5', date: dateOffset(1), time: '15:00', paymentMethod: 'cash', status: 'accepted', createdAt: isoOffsetHours(-12)}),
      seedOrder(db, {id: 1016, customerId: 1, technicianId: 14, serviceId: 112, desc: 'رطوبة وشروخ بسيطة في حائط غرفة النوم.', locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', date: dateOffset(4), time: '10:00', paymentMethod: 'cash', status: 'pending', createdAt: isoOffsetHours(-6)}),
      seedOrder(db, {id: 1017, customerId: 1, technicianId: 15, serviceId: 114, desc: 'تنظيف شقة بعد دهان غرفتين.', locationId: 'upper-mashaya', address: 'المشاية العلوية، عمارة تجريبية 8', date: dateOffset(-4), time: '09:00', status: 'rejected', createdAt: isoOffsetHours(-100)})
    ];

    function addNotification(id, userId, type, title, body, icon, read, hoursAgo, orderId) {
      db.notifications.push({id: id, userId: userId, type: type, title: title, body: body, icon: icon, read: read, createdAt: isoOffsetHours(-hoursAgo), time: isoOffsetHours(-hoursAgo), orderId: orderId || null});
    }
    addNotification(5001, 1, 'order', 'تم قبول طلبك', 'قبل الفني طلب الصيانة وسيتواصل معك قبل الموعد.', 'ri-checkbox-circle-line', false, 4, 1001);
    addNotification(5002, 1, 'order', 'الفني بدأ تنفيذ الطلب', 'بدأ تنفيذ طلب الصيانة ويمكنك متابعة الحالة من صفحة التتبع.', 'ri-tools-line', false, 2, 1002);
    addNotification(5003, 1, 'order', 'اكتمل طلب الصيانة', 'اكتمل طلب الصيانة ويمكنك تأكيد الإتمام وتقييم الفني.', 'ri-check-double-line', false, 26, 1003);
    addNotification(5004, 1, 'support', 'تم استلام شكواك', 'استلم فريق الدعم شكواك وسيتابع معك قريبًا.', 'ri-customer-service-2-line', true, 50, 1005);
    addNotification(5005, 2, 'order', 'طلب جديد بانتظار القبول', 'يوجد طلب صيانة جديد قريب منك بانتظار القبول.', 'ri-notification-3-line', false, 1, 1007);
    addNotification(5006, 2, 'order', 'موعد قادم', 'لديك موعد صيانة قادم، راجع جدول المواعيد للتفاصيل.', 'ri-calendar-line', false, 3, 1001);
    addNotification(5007, 2, 'order', 'تقييم جديد', 'حصلت على تقييم جديد من أحد العملاء.', 'ri-star-line', true, 48, 1012);
    addNotification(5008, 10, 'order', 'طلب كهرباء جديد', 'يوجد طلب كهرباء جديد بانتظار القبول.', 'ri-flashlight-line', false, 0.25, 1009);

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
      {id: 8001, customerId: 1, orderId: 1005, type: 'تأخير عن الموعد', details: 'وصل الفني بعد الموعد بنصف ساعة، لكن تم تنفيذ الخدمة بشكل جيد.', status: 'قيد المراجعة', attachmentName: '', createdAt: isoOffsetHours(-50)},
      {id: 8002, customerId: 3, orderId: 1013, type: 'أخرى', details: 'أحتاج فاتورة تفصيلية لطلب تركيب الإضاءة.', status: 'تم الرد', attachmentName: '', createdAt: isoOffsetHours(-100)}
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
      {id: 9003, technicianId: 2, title: 'أرباح طلب صيانة', amount: 510, method: 'fawry', status: 'completed', type: 'earning', orderId: null, date: isoOffsetHours(-96), createdAt: isoOffsetHours(-96)},
      {id: 9004, technicianId: 2, title: 'سحب أرباح', amount: -700, method: 'vodafone_cash', status: 'completed', type: 'withdrawal', orderId: null, date: isoOffsetHours(-120), createdAt: isoOffsetHours(-120)},
      {id: 9005, technicianId: 2, title: 'أرباح طلب صيانة', amount: 425, method: 'cash', status: 'completed', type: 'earning', orderId: null, date: isoOffsetHours(-170), createdAt: isoOffsetHours(-170)},
      {id: 9006, technicianId: 10, title: 'أرباح طلب صيانة', amount: 212, method: 'cash', status: 'completed', type: 'earning', orderId: 1013, date: isoOffsetHours(-120), createdAt: isoOffsetHours(-120)},
      {id: 9007, technicianId: 11, title: 'أرباح طلب صيانة', amount: 374, method: 'vodafone_cash', status: 'completed', type: 'earning', orderId: 1005, date: isoOffsetHours(-160), createdAt: isoOffsetHours(-160)}
    ];
    db.payments = db.orders.filter(function (order) { return order.paymentStatus === 'paid'; }).map(function (order, index) {
      return {id: 10001 + index, orderId: order.id, customerId: order.customerId, paymentMethod: order.paymentMethod, amount: order.total, status: 'paid', createdAt: order.updatedAt};
    });
    db.savedLocations = [{userId: 1, locationId: 'university-district', address: 'شارع الجمهورية، عمارة تجريبية 1، الدور الثاني', placeType: 'home', latitude: '', longitude: '', updatedAt: isoOffsetHours(-24)}];
    return db;
  }

  function loadDb() {
    if (!isEnabled()) fail('وضع العرض التجريبي غير مفعّل.', 404);
    try {
      var raw = window.localStorage.getItem(DB_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === DB_VERSION && Array.isArray(parsed.users) && Array.isArray(parsed.orders)) return parsed;
      }
    } catch (error) { /* fall through to a clean seed */ }
    var db = createSeed();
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
    delete result.nationalId;
    result.name = result.fullName;
    result.available = result.available === true || result.isAvailable === true;
    result.isAvailable = result.available;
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
      return String(order.technicianId) === String(user.id) && ['pending', 'accepted', 'in_progress'].indexOf(order.status) !== -1;
    }).length;
    result.activeOrders = active;
    return result;
  }
  function orderView(db, order) {
    var result = clone(order);
    var customer = findUser(db, order.customerId);
    var technician = findUser(db, order.technicianId);
    result.customer = customer ? customer.fullName : '';
    result.customerName = result.customer;
    result.technician = technician ? technician.fullName : '';
    result.technicianName = result.technician;
    result.TechnicianId = order.technicianId || null;
    result.title = order.service;
    result.statusAr = STATUS_AR[order.status] || order.status;
    result.amount = order.total;
    result.price = order.total;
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
  function travelFeeFor(locationId, technician) {
    if (technician && technician.locationId === locationId) return 25;
    var location = window.Locations && window.Locations.find(locationId);
    if (!location) return 50;
    if (location.groupId === 'west-mansoura' || location.groupId === 'east-mansoura') return 40;
    if (location.groupId === 'nearby-centers') return 60;
    return 90;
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
    order.total = numberValue(order.servicePrice) + numberValue(order.travelFee) + numberValue(order.extraCost);
    order.updatedAt = nowIso();
  }
  function recordEarning(db, order) {
    if (!order.technicianId || order.status !== 'completed') return;
    var amount = Math.round(order.total * 0.85);
    var existing = db.transactions.find(function (item) {
      return item.type === 'earning' && String(item.orderId) === String(order.id);
    });
    if (existing) {
      existing.amount = amount;
      existing.method = order.paymentMethod;
      existing.status = 'completed';
    } else {
      db.transactions.push({
        id: nextId(db, 'transaction'), technicianId: order.technicianId,
        title: 'أرباح طلب صيانة', amount: amount, method: order.paymentMethod,
        status: 'completed', type: 'earning', orderId: order.id,
        date: nowIso(), createdAt: nowIso()
      });
    }
    order.earningRecorded = true;
  }
  function technicianFinancials(db, technician) {
    var transactions = db.transactions.filter(function (item) { return String(item.technicianId) === String(technician.id); });
    var available = transactions.reduce(function (sum, item) {
      if (item.status === 'completed') return sum + numberValue(item.amount);
      if (item.type === 'withdrawal' && item.status === 'pending') return sum + numberValue(item.amount);
      return sum;
    }, 0);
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
      monthTotal: Math.round(monthTotal),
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
      passwordHash: hashPassword(data.password, lower(data.email)),
      locationId: data.locationId, address: text(data.address), customerRating: 5,
      settings: {orderNotifications: true, smsNotifications: false, language: 'ar', defaultLocationId: data.locationId},
      createdAt: nowIso()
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
    if (!user || user.passwordHash !== hashPassword(data.password || '', user.email)) {
      fail('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 401);
    }
    if (user.role !== 'Customer' && user.role !== 'Technician') {
      fail('حساب الإدارة لا يدخل من هنا. استخدم لوحة الإدارة المنفصلة.', 403);
    }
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
    user.updatedAt = nowIso();
    saveDb(db);
    return publicUser(user);
  }
  function updateSettings(db, user, data) {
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
      user.passwordHash = hashPassword(data.newPassword, user.email);
    }
    saveDb(db);
    return clone(user.settings);
  }
  function updateTechnician(db, user, data, files) {
    updateProfile(db, user, {
      fullName: data.fullName, phone: data.phone, email: data.email,
      locationId: data.locationId, address: data.address
    }, files);
    if (data.specialization) {
      if (CATEGORIES.indexOf(data.specialization) === -1) fail('اختر تخصصًا صحيحًا.', 400);
      user.specialization = data.specialization;
    }
    if (data.experience !== undefined && data.experience !== '') {
      var experienceMap = {'أقل من سنة': 0, '1–3 سنوات': 1, '4–7 سنوات': 4, '8–12 سنة': 8, 'أكثر من 12 سنة': 13};
      var experience = experienceMap[data.experience] !== undefined ? experienceMap[data.experience] : Number(data.experience);
      if (EXPERIENCE_VALUES.indexOf(experience) === -1) fail('اختر سنوات الخبرة من القائمة.', 400);
      user.experience = experience;
    }
    if (data.serviceAreaIds !== undefined) user.serviceAreaIds = validateAreas(data.serviceAreaIds);
    if (data.radiusKm !== undefined && data.radiusKm !== '') user.radiusKm = Math.max(1, numberValue(data.radiusKm, 15));
    if (data.basePrice !== undefined && data.basePrice !== '') {
      user.basePrice = Math.max(0, numberValue(data.basePrice, user.basePrice || 250));
      user.price = user.basePrice;
    }
    if (data.skills !== undefined) { user.skills = text(data.skills); user.desc = user.skills; }
    if (data.isAvailable !== undefined) {
      user.available = boolValue(data.isAvailable);
      user.isAvailable = user.available;
    }
    saveDb(db);
    return technicianView(db, user);
  }

  function createOrder(db, customer, data, files) {
    var service = data.serviceId ? db.services.find(function (item) { return String(item.id) === String(data.serviceId); }) : null;
    if (data.serviceId && !service) fail('الخدمة المختارة غير متاحة حاليًا.', 404);
    var category = data.category || (service && service.category);
    if (CATEGORIES.indexOf(category) === -1) fail('اختر نوع خدمة صحيحًا.', 400);
    var technicianId = data.TechnicianId;
    if (technicianId === '' || technicianId === undefined) technicianId = null;
    var technician = technicianId ? findUser(db, technicianId) : null;
    if (technicianId && (!technician || technician.role !== 'Technician')) fail('الفني المختار غير متاح حاليًا.', 404);
    if (!text(data.description)) fail('اكتب وصف العطل أو الخدمة المطلوبة.', 400);
    validateLocationId(data.locationId);
    if (!text(data.address)) fail('أدخل العنوان التفصيلي.', 400);
    if (!data.date || !data.time) fail('اختر تاريخ ووقت الموعد.', 400);
    var paymentMethod = data.paymentMethod || 'cash';
    if (PAYMENT_METHODS.indexOf(paymentMethod) === -1) fail('اختر طريقة دفع صحيحة.', 400);
    var servicePrice = service ? service.basePrice : (technician ? technician.basePrice : 300);
    var travelFee = travelFeeFor(data.locationId, technician);
    var order = {
      id: nextId(db, 'order'), customerId: customer.id,
      technicianId: technician ? technician.id : null, TechnicianId: technician ? technician.id : null,
      serviceId: service ? service.id : '', service: service ? service.name : category,
      category: category, desc: text(data.description), description: text(data.description),
      preferredTimeNote: text(data.preferredTimeNote),
      photoName: files.photo ? files.photo.name : '', photoThumb: files.photo ? (files.photo.thumb || '') : '',
      locationId: data.locationId, address: text(data.address), placeType: data.placeType || 'home',
      date: data.date, time: data.time, paymentMethod: paymentMethod, paymentStatus: 'pending', walletPhone: '',
      servicePrice: servicePrice, travelFee: travelFee, extraCost: 0, extraDesc: '',
      total: servicePrice + travelFee,
      minPrice: Math.round((servicePrice + travelFee) * 0.85),
      maxPrice: Math.round((servicePrice + travelFee) * 1.2),
      distance: distanceFor(data.locationId, technician), rating: customer.customerRating || 5,
      urgent: data.date === dateOffset(0), status: 'pending', checklist: checklistFor(category),
      executionReport: '', beforePhotoName: '', afterPhotoName: '', beforePhotoThumb: '', afterPhotoThumb: '',
      reviewed: false, confirmed: false, earningRecorded: false, rejectedBy: [],
      createdAt: nowIso(), updatedAt: nowIso()
    };
    db.orders.push(order);
    notify(db, customer.id, 'order', 'تم إنشاء طلب الصيانة', 'تم استلام طلبك وسيظهر للفنيين المناسبين لقبوله.', 'ri-file-list-3-line', order.id);
    if (technician) {
      notify(db, technician.id, 'order', 'طلب جديد بانتظار القبول', 'وصلك طلب صيانة جديد بانتظار القبول.', 'ri-notification-3-line', order.id);
    } else {
      db.users.filter(function (user) {
        return user.role === 'Technician' && (user.specialization === category || user.id === 2);
      }).forEach(function (user) {
        notify(db, user.id, 'order', 'طلب جديد قريب منك', 'يوجد طلب صيانة جديد بانتظار القبول.', 'ri-map-pin-line', order.id);
      });
    }
    saveDb(db);
    return orderView(db, order);
  }
  function accessibleOrder(db, user, id) {
    var order = db.orders.find(function (item) { return String(item.id) === String(id); });
    if (!order) fail('الطلب غير موجود أو لم يعد متاحًا.', 404);
    var allowed = false;
    if (user.role === 'Customer') allowed = String(order.customerId) === String(user.id);
    if (user.role === 'Technician') {
      allowed = String(order.technicianId) === String(user.id) ||
        (order.status === 'pending' && (!order.technicianId || String(order.technicianId) === String(user.id)));
    }
    if (!allowed) fail('لا يمكنك عرض هذا الطلب من حسابك الحالي.', 403);
    return order;
  }
  function updateOrderStatus(db, user, order, requestedStatus) {
    var status = text(requestedStatus).toLowerCase();
    if (status === 'new') status = 'pending';
    if (!STATUS_AR[status]) fail('حالة الطلب غير صحيحة.', 400);
    if (user.role === 'Customer') {
      if (String(order.customerId) !== String(user.id)) fail('لا يمكنك تعديل هذا الطلب.', 403);
      if (status !== 'cancelled') fail('هذا الإجراء غير متاح للعميل.', 403);
      if (['pending', 'accepted', 'in_progress'].indexOf(order.status) === -1) {
        fail('لا يمكن إلغاء الطلب في حالته الحالية.', 409);
      }
      order.status = 'cancelled';
      notify(db, order.technicianId, 'order', 'تم إلغاء طلب صيانة', 'ألغى العميل طلب الصيانة.', 'ri-close-circle-line', order.id);
    } else if (user.role === 'Technician') {
      if (status === 'accepted') {
        if (order.status !== 'pending') fail('هذا الطلب لم يعد متاحًا للقبول.', 409);
        if (order.technicianId && String(order.technicianId) !== String(user.id)) fail('هذا الطلب موجه لفني آخر.', 403);
        order.technicianId = user.id;
        order.TechnicianId = user.id;
        order.status = 'accepted';
        order.rejectedBy = (order.rejectedBy || []).filter(function (id) { return String(id) !== String(user.id); });
        notify(db, order.customerId, 'order', 'تم قبول طلبك', 'قبل الفني طلب الصيانة وسيتواصل معك قبل الموعد.', 'ri-checkbox-circle-line', order.id);
      } else if (status === 'rejected') {
        if (order.status !== 'pending') fail('لا يمكن رفض الطلب في حالته الحالية.', 409);
        if (order.technicianId && String(order.technicianId) === String(user.id)) {
          order.status = 'rejected';
          notify(db, order.customerId, 'order', 'تعذر قبول طلبك', 'اعتذر الفني عن تنفيذ الطلب، ويمكنك اختيار فني آخر.', 'ri-close-circle-line', order.id);
        } else if (!order.technicianId) {
          order.rejectedBy = order.rejectedBy || [];
          if (order.rejectedBy.indexOf(user.id) === -1) order.rejectedBy.push(user.id);
        } else fail('هذا الطلب موجه لفني آخر.', 403);
      } else if (status === 'in_progress') {
        if (String(order.technicianId) !== String(user.id)) fail('اقبل الطلب أولًا قبل بدء التنفيذ.', 409);
        if (order.status !== 'accepted') fail('لا يمكن بدء التنفيذ في حالة الطلب الحالية.', 409);
        order.status = 'in_progress';
        notify(db, order.customerId, 'order', 'الفني بدأ تنفيذ الطلب', 'بدأ تنفيذ طلب الصيانة ويمكنك متابعة الحالة من صفحة التتبع.', 'ri-tools-line', order.id);
      } else if (status === 'completed') {
        if (String(order.technicianId) !== String(user.id)) fail('هذا الطلب غير مسند إليك.', 403);
        if (['accepted', 'in_progress'].indexOf(order.status) === -1) fail('لا يمكن إتمام الطلب في حالته الحالية.', 409);
        order.status = 'completed';
        recordEarning(db, order);
        notify(db, order.customerId, 'order', 'اكتمل طلب الصيانة', 'اكتمل طلب الصيانة ويمكنك تأكيد الإتمام وتقييم الفني.', 'ri-check-double-line', order.id);
      } else fail('هذا الإجراء غير متاح للفني.', 403);
    }
    order.updatedAt = nowIso();
    saveDb(db);
    return orderView(db, order);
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

  function route(db, method, pathname, query, data, files) {
    var segments = pathname.split('/').filter(Boolean).map(decodeURIComponent);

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

    if (pathname === '/users/me' && method === 'GET') return publicUser(requireUser(db));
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
        var haystack = lower(service.name + ' ' + service.category + ' ' + service.desc);
        return (!category || service.category === category) &&
          (!search || haystack.indexOf(search) !== -1) &&
          (!location || service.locationId === location || (service.serviceAreaIds || []).indexOf(location) !== -1);
      }).map(clone);
    }
    if (method === 'GET' && segments[0] === 'services' && segments[1]) {
      requireRole(db, 'Customer');
      var service = db.services.find(function (item) { return String(item.id) === segments[1]; });
      if (!service) fail('الخدمة غير موجودة أو لم تعد متاحة.', 404);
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
      return db.users.filter(function (user) { return user.role === 'Technician'; })
        .filter(function (user) {
          return (!specialization || user.specialization === specialization) &&
            (!serviceForTech || user.specialization === serviceForTech.category) &&
            (!techLocation || user.locationId === techLocation || (user.serviceAreaIds || []).indexOf(techLocation) !== -1);
        })
        .sort(function (a, b) { return Number(b.available) - Number(a.available) || b.rating - a.rating; })
        .map(function (user) { return technicianView(db, user); });
    }
    if (method === 'GET' && segments[0] === 'technicians' && segments[1]) {
      requireRole(db, 'Customer');
      var technician = findUser(db, segments[1]);
      if (!technician || technician.role !== 'Technician') fail('الفني غير موجود أو لم يعد متاحًا.', 404);
      return technicianView(db, technician);
    }

    if (method === 'POST' && pathname === '/locations') {
      var locationUser = requireRole(db, 'Customer');
      validateLocationId(data.locationId);
      if (!text(data.address)) fail('أدخل العنوان التفصيلي.', 400);
      var saved = {
        userId: locationUser.id, locationId: data.locationId, address: text(data.address),
        placeType: data.placeType || 'home', latitude: data.latitude || '', longitude: data.longitude || '',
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
      } else if (query.get('scope') === 'nearby') {
        orders = db.orders.filter(function (order) {
          return order.status === 'pending' &&
            (!order.technicianId || String(order.technicianId) === String(listUser.id)) &&
            (order.rejectedBy || []).indexOf(listUser.id) === -1;
        });
      } else {
        orders = db.orders.filter(function (order) { return String(order.technicianId) === String(listUser.id); });
      }
      return orders.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
        .map(function (order) { return orderView(db, order); });
    }
    if (segments[0] === 'service-requests' && segments[1]) {
      var orderUser = requireUser(db);
      var order = accessibleOrder(db, orderUser, segments[1]);
      if (method === 'GET' && segments.length === 2) return orderView(db, order);
      if (method === 'PATCH' && segments.length === 2) return updateOrderStatus(db, orderUser, order, data.status);
      if (method === 'GET' && segments[2] === 'invoice') {
        var invoiceOrder = orderView(db, order);
        return {
          id: order.id, order: invoiceOrder, service: order.service,
          paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus,
          servicePrice: order.servicePrice, travelFee: order.travelFee,
          extraCost: order.extraCost, extraDesc: order.extraDesc, total: order.total, amount: order.total
        };
      }
      if (method === 'GET' && segments[2] === 'tracking') {
        var messages = {
          pending: 'طلبك قيد الانتظار وسيظهر للفنيين المناسبين لقبوله.',
          accepted: 'قبل الفني طلبك وسيتواصل معك قبل الموعد.',
          in_progress: 'الفني ينفذ طلبك الآن.',
          completed: 'اكتمل طلبك بنجاح.',
          rejected: 'تعذر قبول هذا الطلب، ويمكنك إنشاء طلب جديد أو اختيار فني آخر.',
          cancelled: 'تم إلغاء هذا الطلب.'
        };
        var trackingOrder = orderView(db, order);
        return {
          id: order.id, status: order.status, statusAr: STATUS_AR[order.status],
          message: messages[order.status] || '', technicianName: trackingOrder.technicianName,
          updatedAt: order.updatedAt, order: trackingOrder
        };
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
        return orderView(db, order);
      }
      if (method === 'POST' && segments[2] === 'execution') {
        if (orderUser.role !== 'Technician' || String(order.technicianId) !== String(orderUser.id)) {
          fail('تنفيذ المهمة متاح للفني المسند إليه الطلب فقط.', 403);
        }
        if (['accepted', 'in_progress', 'completed'].indexOf(order.status) === -1) {
          fail('اقبل الطلب أولًا قبل تنفيذ المهمة.', 409);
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
        recalculateOrder(order);
        recordEarning(db, order);
        if (!wasCompleted) {
          orderUser.jobs = numberValue(orderUser.jobs) + 1;
          orderUser.workHours = numberValue(orderUser.workHours) + 2;
          notify(db, order.customerId, 'order', 'اكتمل طلب الصيانة', 'اكتمل طلب الصيانة ويمكنك تأكيد الإتمام وتقييم الفني.', 'ri-check-double-line', order.id);
        }
        saveDb(db);
        return orderView(db, order);
      }
    }

    if (method === 'POST' && pathname === '/payments') {
      var paymentCustomer = requireRole(db, 'Customer');
      var paymentOrder = accessibleOrder(db, paymentCustomer, data.orderId);
      if (String(paymentOrder.customerId) !== String(paymentCustomer.id)) fail('لا يمكنك دفع هذا الطلب من حسابك.', 403);
      if (PAYMENT_METHODS.indexOf(data.paymentMethod) === -1) fail('اختر طريقة دفع صحيحة.', 400);
      paymentOrder.paymentMethod = data.paymentMethod;
      paymentOrder.walletPhone = text(data.walletPhone) || (data.paymentMethod === 'cash' ? '' : paymentCustomer.phone);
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
        tags: asArray(data.tags).map(text).filter(Boolean), comment: text(data.comment), createdAt: nowIso()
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
      var complaintCustomer = requireRole(db, 'Customer');
      return db.complaints.filter(function (item) { return String(item.customerId) === String(complaintCustomer.id); })
        .slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).map(clone);
    }
    if (method === 'POST' && pathname === '/complaints') {
      var complaintUser = requireRole(db, 'Customer');
      var complaintOrder = accessibleOrder(db, complaintUser, data.orderId);
      if (String(complaintOrder.customerId) !== String(complaintUser.id)) fail('اختر طلبًا من طلباتك.', 403);
      if (!text(data.type) || !text(data.details)) fail('اختر نوع المشكلة واكتب تفاصيل الشكوى.', 400);
      var complaint = {
        id: nextId(db, 'complaint'), customerId: complaintUser.id, orderId: complaintOrder.id,
        type: text(data.type), details: text(data.details), status: 'قيد المراجعة',
        attachmentName: files.attachment ? files.attachment.name : '', createdAt: nowIso()
      };
      db.complaints.push(complaint);
      notify(db, complaintUser.id, 'support', 'تم استلام شكواك', 'استلم فريق الدعم شكواك وسيتابع معك قريبًا.', 'ri-customer-service-2-line', complaintOrder.id);
      saveDb(db);
      return clone(complaint);
    }

    if (method === 'GET' && pathname === '/appointments') {
      var appointmentTech = requireRole(db, 'Technician');
      return db.orders.filter(function (order) {
        return String(order.technicianId) === String(appointmentTech.id) &&
          ['accepted', 'in_progress', 'completed'].indexOf(order.status) !== -1;
      }).slice().sort(function (a, b) { return String(a.date + a.time).localeCompare(String(b.date + b.time)); })
        .map(function (order) {
          var view = orderView(db, order);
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
      return db.transactions.filter(function (item) { return String(item.technicianId) === String(transactionTech.id); })
        .slice().sort(function (a, b) { return String(b.createdAt || b.date).localeCompare(String(a.createdAt || a.date)); }).map(clone);
    }
    if (method === 'GET' && pathname === '/transactions/summary') {
      return technicianFinancials(db, requireRole(db, 'Technician'));
    }
    if (method === 'POST' && pathname === '/withdrawals') {
      var withdrawalTech = requireRole(db, 'Technician');
      var amount = numberValue(data.amount, 0);
      if (!amount || amount <= 0) fail('أدخل مبلغ سحب صحيحًا.', 400);
      if (['vodafone_cash', 'bank_transfer', 'fawry'].indexOf(data.method) === -1) fail('اختر وسيلة سحب صحيحة.', 400);
      if (!text(data.account)) fail('أدخل رقم المحفظة أو الحساب.', 400);
      var financials = technicianFinancials(db, withdrawalTech);
      if (amount > financials.availableBalance) fail('مبلغ السحب أكبر من الرصيد المتاح للسحب.', 409);
      var withdrawal = {
        id: nextId(db, 'transaction'), technicianId: withdrawalTech.id, title: 'طلب سحب أرباح',
        amount: -amount, method: data.method, account: text(data.account), status: 'pending',
        type: 'withdrawal', orderId: null, date: nowIso(), createdAt: nowIso()
      };
      db.transactions.push(withdrawal);
      notify(db, withdrawalTech.id, 'order', 'تم استلام طلب السحب', 'تم استلام طلب سحب الأرباح وسيتم مراجعته.', 'ri-wallet-3-line', null);
      saveDb(db);
      return clone(withdrawal);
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
