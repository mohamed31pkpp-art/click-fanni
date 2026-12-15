# عقد API — كليك فني

الفرونت الحالي يطلب المسارات التالية من `assets/js/api.js`. قيمة `API_BASE_URL` الافتراضية في `assets/js/config.js` هي المسار النسبي `api`، فتعمل الواجهة دون تعديل عندما يُنشر الباك إند على نفس النطاق/المسار (ومن أي مجلد فرعي مثل GitHub Pages). لا توجد بيانات محلية بديلة؛ عند فشل أي طلب تعرض الواجهة حالة Empty/Error عامة دون تعليمات تطوير.

## قواعد عامة

- `API_BASE_URL` افتراضيًا `api` (نسبي). غيّره فقط إذا كان API على نطاق مختلف، مثال الشكل: `https://api.your-domain.example/api`.
- JSON في الطلب والرد، وترميز UTF-8. النماذج التي تحتوي ملفات تُرسل `multipart/form-data`.
- المصادقة: `Authorization: Bearer <token>` ما عدا التسجيل والدخول واستعادة كلمة المرور والقوائم العامة.
- يرسل الفرونت `Accept-Language: ar` أو `Accept-Language: en` حسب لغة الواجهة.
- الأدوار: `customer` و`technician` و`admin`.
- حالات الطلب: `new` و`accepted` و`rejected` و`in_progress` و`completed` و`cancelled`.
- طرق الدفع: `cash` وهو الافتراضي، و`visa`، و`vodafone_cash`، و`fawry`.
- تصنيفات الخدمة العامة: `سباكة` و`كهرباء` و`تكييف` و`نجارة` و`أجهزة منزلية` و`دهانات` و`تنظيف`.
- يمكن أن يعيد الباك إند القائمة مباشرة كمصفوفة، أو داخل `data`، أو داخل `items`/`results`. يمكن أن يعيد التفاصيل مباشرة أو داخل `data`.
- الخطأ الموحد المقترح:

```json
{
  "message": "<رسالة خطأ واضحة للمستخدم>",
  "errors": {
    "phone": ["<سبب رفض الحقل>"]
  }
}
```

## مناطق الخدمة

المحافظة الوحيدة هي الدقهلية: `governorate: "dakahlia"`.

مصدر الأماكن في الفرونت هو `assets/js/locations.js`، ويحتوي على 44 قيمة `locationId` فقط:

| المجموعة | قيم `locationId` |
|---|---|
| حي غرب المنصورة | `university-district`, `upper-mashaya`, `lower-mashaya`, `al-gomhoria-street`, `al-galaa`, `ahmed-maher`, `samia-al-gamal`, `sandub`, `al-magzar`, `masaken-mashaal`, `al-abbasi`, `al-tamihi`, `meet-hadar` |
| حي شرق المنصورة | `old-toriel`, `new-toriel`, `gedila`, `qolongil`, `suez-canal-street`, `al-derasat`, `ezbet-al-shal`, `kafr-al-badamas`, `al-mokhtalat`, `courts-complex`, `new-bus-station` |
| المراكز والمدن الأقرب للمنصورة مباشرة | `talkha`, `mahalla-damana`, `nabaroh`, `aga`, `sherbin`, `dekernes`, `el-senbellawein` |
| باقي مراكز ومدن محافظة الدقهلية | `meet-ghamr`, `belqas`, `el-stamoni`, `gamasa`, `new-mansoura`, `monyet-el-nasr`, `bani-obeid`, `el-kordi`, `tamy-el-amdid`, `meet-salsil`, `el-gamaleya`, `el-manzala`, `el-matareya` |

الأسماء العربية المقابلة موثقة في `README.md` وفي `assets/js/locations.js`. يجب أن يتحقق الباك إند من `governorate` و`locationId` و`serviceAreaIds` ويرفض أي قيمة خارج القائمة. حقل `address` مخصص فقط للعنوان التفصيلي بعد اختيار المنطقة: الشارع والعمارة والدور والشقة.

## Endpoints المستخدمة في الفرونت

| Method | Endpoint | الوصف | الدور |
|---|---|---|---|
| POST | `/auth/register/customer` | تسجيل عميل | عام |
| POST | `/auth/register/technician` | تسجيل فني بانتظار مراجعة الإدارة | عام |
| POST | `/auth/login` | تسجيل دخول وإرجاع token وuser وrole | عام |
| POST | `/auth/logout` | تسجيل خروج | مسجل |
| POST | `/auth/forgot-password` | طلب استعادة كلمة المرور | عام |
| GET | `/users/me` | بيانات المستخدم الحالي | مسجل |
| PATCH | `/users/me` | تحديث الملف الشخصي | مسجل |
| GET | `/users/me/settings` | إعدادات المستخدم | مسجل |
| PATCH | `/users/me/settings` | تحديث الإعدادات | مسجل |
| GET | `/services?category=&q=&location=` | قائمة وبحث وفلترة الخدمات | عام |
| GET | `/services/{id}` | تفاصيل خدمة | عام |
| GET | `/technicians?specialization=&location=&serviceId=` | قائمة وفلترة الفنيين | عام |
| GET | `/technicians/{id}` | ملف فني وخدماته وتقييماته | عام |
| GET | `/technicians/me` | ملف الفني الحالي وملخصه | فني |
| PATCH | `/technicians/me` | تحديث ملف الفني ومناطق عمله | فني |
| PATCH | `/technicians/me/availability` | تحديث التوافر | فني |
| POST | `/locations` | حفظ موقع خدمة | عميل |
| POST | `/service-requests` | إنشاء طلب صيانة | عميل |
| GET | `/service-requests` | طلبات العميل أو الفني حسب الدور | عميل/فني |
| GET | `/service-requests?scope=nearby` | الطلبات المتاحة للفني | فني |
| GET | `/service-requests/{id}` | تفاصيل طلب | صاحب الطلب/الفني/إدارة |
| PATCH | `/service-requests/{id}` | قبول/رفض/إلغاء/تحديث حالة | حسب الصلاحية |
| GET | `/service-requests/{id}/invoice` | فاتورة الطلب | صاحب الطلب/إدارة |
| POST | `/service-requests/{id}/confirm` | تأكيد وإتمام الطلب | عميل |
| GET | `/service-requests/{id}/tracking` | حالة تتبع الطلب | صاحب الطلب/إدارة |
| POST | `/service-requests/{id}/execution` | تقرير تنفيذ ومصاريف وصور | فني |
| POST | `/payments` | إنشاء/تسجيل عملية دفع لطلب موجود | عميل |
| POST | `/reviews` | تقييم فني بعد اكتمال الطلب | عميل |
| GET | `/notifications` | إشعارات المستخدم | مسجل |
| GET | `/notifications/unread-count` | عدد الإشعارات غير المقروءة | مسجل |
| PATCH | `/notifications/read-all` | تحديد الكل كمقروء | مسجل |
| GET | `/complaints` | شكاوى المستخدم السابقة | عميل |
| POST | `/complaints` | تقديم شكوى مرتبطة بطلب | عميل |
| GET | `/appointments` | مواعيد الفني | فني |
| GET | `/technician/earnings` | ملخص أرباح الفني | فني |
| GET | `/technician/stats` | إحصائيات الفني | فني |
| GET | `/transactions` | معاملات وأرباح الفني | فني |
| GET | `/transactions/summary` | ملخص معاملات الفني | فني |
| POST | `/withdrawals` | طلب سحب أرباح | فني |
| GET | `/messages?orderId=` أو `?technicianId=` | رسائل محادثة | عميل/فني |
| POST | `/messages` | إرسال رسالة | عميل/فني |
| POST | `/contact` | رسالة تواصل | عام |
| GET | `/offers` | العروض المنشورة | عام |
| GET | `/admin/dashboard` | مؤشرات لوحة الإدارة | إدارة |
| GET | `/admin/technicians` | مراجعة الفنيين | إدارة |
| PATCH | `/admin/technicians/{id}` | اعتماد/رفض فني | إدارة |
| GET | `/admin/users` | إدارة المستخدمين | إدارة |
| PATCH | `/admin/users/{id}` | تفعيل/إيقاف مستخدم | إدارة |
| GET | `/admin/services` | إدارة الخدمات والتخصصات | إدارة |
| POST | `/admin/services` | إضافة خدمة | إدارة |
| GET | `/admin/orders` | مراقبة طلبات الصيانة | إدارة |
| GET | `/admin/complaints` | إدارة الشكاوى | إدارة |
| PATCH | `/admin/complaints/{id}` | حل/تحديث شكوى | إدارة |
| GET | `/admin/reports` | تقارير وإحصائيات | إدارة |
| GET | `/admin/reports/export` | تجهيز تقرير للتصدير وإرجاع `downloadUrl` عند توفره | إدارة |

## أمثلة placeholders

الأمثلة التالية توضح شكل الحقول فقط، وليست أشخاصًا أو طلبات أو مبالغ حقيقية.

### تسجيل الدخول

Request:

```json
POST /auth/login
{
  "email": "<user-email>",
  "password": "<user-password>"
}
```

Response:

```json
{
  "token": "<token-from-server>",
  "user": {
    "id": "<user-id>",
    "name": "<user-name>",
    "role": "customer"
  }
}
```

### إنشاء طلب صيانة

```json
POST /service-requests
{
  "category": "سباكة",
  "serviceId": "<service-id-or-empty>",
  "technicianId": "<technician-id-or-empty>",
  "description": "<fault-description>",
  "governorate": "dakahlia",
  "locationId": "university-district",
  "address": "<street, building, floor, apartment>",
  "placeType": "home",
  "date": "<yyyy-mm-dd>",
  "time": "<hh:mm>",
  "paymentMethod": "cash",
  "coupon": "<optional-coupon>"
}
```

Response:

```json
{
  "id": "<created-order-id>",
  "status": "new",
  "message": "<success-message>"
}
```

يستخدم الفرونت `id` الراجع للانتقال إلى `payment.html?id=<created-order-id>`. إذا لم يعيد الباك إند معرّفًا، ستعرض صفحة الدفع حالة طلب غير مكتمل بدل اختراع طلب.

### تحديث حالة طلب

```json
PATCH /service-requests/{id}
{ "status": "accepted" }
```

يجب أن يتحقق السيرفر من انتقالات الحالة المسموحة ومن أن الطلب ما زال متاحًا قبل قبوله.

### الدفع

```json
POST /payments
{
  "orderId": "<existing-order-id>",
  "paymentMethod": "cash",
  "walletPhone": "<optional-wallet-phone>",
  "coupon": "<optional-coupon>"
}
```

لا يرسل الفرونت تكلفة خدمة أو رسوم انتقال أو إجماليًا من عنده. يحسب الباك إند المبالغ من الطلب، ويؤكد الدفع الإلكتروني من Webhook أو Callback بوابة الدفع.

### حقول العرض المتوقعة

- الخدمة: `id`, `name`, `category`, `desc`, `icon`, `basePrice`, `rating`, `duration`, `orders`, `locationId`, `includes`.
- الفني: `id`, `name`, `specialization`, `locationId`, `serviceAreaIds`, `rating`, `reviews`, `experience`, `jobs`, `available`, `verified`, `price`, `desc`, `services`, `reviewsList`.
- الطلب: `id`, `service`, `category`, `customer`, `technician`, `status`, `statusAr`, `governorate`, `locationId`, `address`, `date`, `time`, `desc`, `paymentMethod`, `servicePrice`, `travelFee`, `discount`, `total`.
- الفاتورة: حقول الطلب نفسها أو كائن `order`، مع `servicePrice`, `travelFee`, `discount`, `total`, `paymentMethod`.
- التتبع: `status`, `statusAr`, `technicianName`, `eta`, `updatedAt`, `latitude`, `longitude`, `message`.
- الإشعار: `id`, `type`, `title`, `body`, `time` أو `createdAt`, `read`, `icon`.
- المعاملة: `id`, `title`, `amount`, `method`, `status`, `type`, `date`, `orderId`.

الحقول الاختيارية إذا غابت لا تُعرض في الواجهة؛ لا تُستبدل بقيم جاهزة.

## روابط المتاجر ومسارات الواجهة

- صفحة تحميل التطبيق هي `download-app.html`، وزر «حمّل البرنامج الآن» يذهب إليها من النافبار وقائمة الموبايل والفوتر.
- روابط المتاجر ليست Endpoints؛ تُضبط في `assets/js/config.js` عبر `GOOGLE_PLAY_URL` و`APP_STORE_URL`.
- اللوجو ثابت وغير قابل للضغط؛ العودة للرئيسية من رابط «الرئيسية».
- مسار طلب الصيانة: الرئيسية ← الخدمات ← تفاصيل الخدمة ← الفنيون ← ملف الفني ← الحجز ← الموقع ← الدفع ← الفاتورة ← التتبع ← التقييم/الشكوى.
