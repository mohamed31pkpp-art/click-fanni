# عقد API — كليك فني

الفرونت الحالي يطلب المسارات التالية من `assets/js/api.js`. قيمة `API_BASE_URL` الافتراضية في `assets/js/config.js` هي المسار النسبي `api`، فتعمل الواجهة دون تعديل عندما يُنشر الباك إند على نفس النطاق/المسار (ومن أي مجلد فرعي مثل GitHub Pages). حاليًا `DEMO_MODE: true` للعرض المؤقت، فيفوّض `api.js` نفس المسارات والعقود إلى `assets/js/demo-data.js` المحلي. عند تغييره إلى `false` تتوقف البيانات الوهمية تمامًا وتذهب الطلبات بـ`fetch` الحقيقي إلى `API_BASE_URL` دون fallback؛ وعند فشل أي طلب تعرض الواجهة حالة Empty/Error عامة دون تعليمات تطوير.

## قواعد عامة

- `DEMO_MODE` مفعّل حاليًا للعرض. إيقافه بسطر واحد `DEMO_MODE: false` يعيد الربط الحقيقي. `API_BASE_URL` افتراضيًا `api` (نسبي)؛ غيّره فقط إذا كان API على نطاق مختلف، مثال الشكل: `https://api.your-domain.example/api`.
- JSON في الطلب والرد، وترميز UTF-8. النماذج التي تحتوي ملفات تُرسل `multipart/form-data`.
- المصادقة: `Authorization: Bearer <token>` ما عدا التسجيل والدخول واستعادة كلمة المرور ورسالة التواصل العامة. قوائم الخدمات والفنيين وتفاصيلهما للعميل المسجل فقط في هذا الموقع.
- يرسل الفرونت `Accept-Language: ar` أو `Accept-Language: en` حسب لغة الواجهة.
- الأدوار المرسلة في التسجيل: `Customer` للعميل و`Technician` للفني بالضبط. إذا رد تسجيل الدخول بدور `Admin` أو دور غير معروف ترفض الواجهة الدخول وتمسح أي جلسة؛ الداشبورد تطبيق منفصل.
- حالات الطلب: `pending` (تم إرسال الطلب؛ تقبل الواجهة أيضًا `new` كمرادف قديم) ← `accepted` (تم قبول الطلب) ← `on_the_way` (الفني في الطريق) ← `completed` (اكتملت الصيانة)، مع `rejected` و`cancelled` (الطلب ملغي) كحالتين نهائيتين بديلتين. لا يمكن تخطي المراحل أو الرجوع بها، ويجب على الباك إند التحقق من الانتقالات خادميًا.
- طرق الدفع الموحدة فقط: `cash` دفع نقدي وهو الافتراضي، والمحافظ الإلكترونية `vodafone_cash` فودافون كاش و`orange_cash` أورانج كاش و`etisalat_cash` اتصالات كاش و`we_pay` وي باي، و`instapay` إنستا باي.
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

## المناطق المتاحة

النطاق ثابت في محافظة الدقهلية فقط. لا تعرض الواجهة حقل اختيار محافظة ولا ترسل قيمة محافظة؛ يعتمد العقد على `locationId` من القائمة التالية.

مصدر الأماكن في الفرونت هو `assets/js/locations.js`، ويحتوي على 44 قيمة `locationId` فقط:

| المجموعة | قيم `locationId` |
|---|---|
| حي غرب المنصورة | `university-district`, `upper-mashaya`, `lower-mashaya`, `al-gomhoria-street`, `al-galaa`, `ahmed-maher`, `samia-al-gamal`, `sandub`, `al-magzar`, `masaken-mashaal`, `al-abbasi`, `al-tamihi`, `meet-hadar` |
| حي شرق المنصورة | `old-toriel`, `new-toriel`, `gedila`, `qolongil`, `suez-canal-street`, `al-derasat`, `ezbet-al-shal`, `kafr-al-badamas`, `al-mokhtalat`, `courts-complex`, `new-bus-station` |
| المراكز والمدن الأقرب للمنصورة مباشرة | `talkha`, `mahalla-damana`, `nabaroh`, `aga`, `sherbin`, `dekernes`, `el-senbellawein` |
| باقي مراكز ومدن محافظة الدقهلية | `meet-ghamr`, `belqas`, `el-stamoni`, `gamasa`, `new-mansoura`, `monyet-el-nasr`, `bani-obeid`, `el-kordi`, `tamy-el-amdid`, `meet-salsil`, `el-gamaleya`, `el-manzala`, `el-matareya` |

الأسماء العربية المقابلة موثقة في `README.md` وفي `assets/js/locations.js`. يجب أن يتحقق الباك إند من `locationId` و`serviceAreaIds` ويرفض أي قيمة خارج القائمة. حقل `address` مخصص فقط للعنوان التفصيلي بعد اختيار المنطقة: الشارع والعمارة والدور والشقة.

## Endpoints المستخدمة في الفرونت

| Method | Endpoint | الوصف | الدور |
|---|---|---|---|
| POST | `/auth/register/customer` | تسجيل عميل | عام |
| POST | `/auth/register/technician` | تسجيل فني بانتظار مراجعة الإدارة | عام |
| POST | `/auth/login` | تسجيل دخول وإرجاع token وuser وrole | عام |
| POST | `/auth/logout` | تسجيل خروج | مسجل |
| POST | `/auth/forgot-password` | طلب استعادة كلمة المرور | عام |
| GET | `/users/me` | بيانات وملخص الملف الشخصي للمستخدم الحالي | مسجل |
| PATCH | `/users/me` | تحديث الملف الشخصي للعميل | عميل |
| POST | `/users/me/change-password` | تغيير كلمة المرور الحالية | مسجل |
| GET | `/users/me/settings` | إعدادات المستخدم | مسجل |
| PATCH | `/users/me/settings` | تحديث الإعدادات | مسجل |
| GET | `/services?category=&q=&location=` | قائمة وبحث وفلترة الخدمات | عميل |
| GET | `/services/{id}` | تفاصيل خدمة | عميل |
| GET | `/technicians?specialization=&location=&serviceId=` | قائمة وفلترة الفنيين | عميل |
| GET | `/technicians/{id}` | ملف فني وخدماته وتقييماته | عميل |
| GET | `/technicians/me` | الملف الشخصي الكامل للفني وملخصه | فني |
| PATCH | `/technicians/me` | تحديث ملف الفني ومناطق عمله | فني |
| PATCH | `/technicians/me/availability` | تحديث التوافر | فني |
| POST | `/locations` | حفظ موقع خدمة | عميل |
| POST | `/service-requests` | إنشاء طلب صيانة | عميل |
| GET | `/service-requests` | طلبات العميل أو الفني حسب الدور | عميل/فني |
| GET | `/service-requests?scope=direct` | الطلبات المباشرة الموجهة للفني فقط | فني |
| GET | `/service-requests?scope=nearby` | الطلبات العامة القريبة المناسبة للفني فقط | فني |
| POST | `/service-requests/{id}/offers` | إرسال أو تعديل عرض فني على طلب عام | فني |
| PATCH | `/service-requests/{id}/offers/{offerId}` | قبول/رفض عرض من العميل أو سحبه من الفني | عميل/فني |
| POST | `/service-requests/{id}/republish-public` | إعادة نشر طلب مباشر مرفوض كطلب عام | عميل |
| GET | `/service-requests/{id}` | تفاصيل طلب | صاحب الطلب/الفني المعني |
| PATCH | `/service-requests/{id}` | قبول/رفض/إلغاء/تحديث حالة | حسب الصلاحية |
| GET | `/service-requests/{id}/invoice` | فاتورة الطلب | صاحب الطلب/الفني المعني للعرض |
| POST | `/service-requests/{id}/confirm` | تأكيد وإتمام الطلب | عميل |
| GET | `/service-requests/{id}/tracking` | حالة الطلب لعرض Timeline المراحل | صاحب الطلب |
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
    "role": "Customer"
  }
}
```

### إنشاء طلب صيانة

```json
POST /service-requests
{
  "category": "سباكة",
  "serviceId": "<service-id-or-empty>",
  "TechnicianId": null,
  "description": "<fault-description>",
  "locationId": "university-district",
  "address": "<street, building, floor, apartment>",
  "date": "<yyyy-mm-dd>",
  "time": "<hh:mm>",
  "paymentMethod": "cash"
}
```

Response:

```json
{
  "id": "<created-order-id>",
  "status": "pending",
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
  "walletPhone": "<optional-wallet-phone>"
}
```

لا يرسل الفرونت تكلفة خدمة أو رسوم انتقال أو إجماليًا من عنده. يحسب الباك إند المبالغ من الطلب، ويؤكد الدفع الإلكتروني من Webhook أو Callback بوابة الدفع.

### حقول العرض المتوقعة

- الخدمة: `id`, `name`, `category`, `desc`, `icon`, `basePrice`, `rating`, `duration`, `orders`, `locationId`, `includes`.
- العميل في ملفه: `id`, `name`/`fullName`, `email`, `phone`, `locationId`, `address`, `avatarUrl` أو `avatarThumb`, `customerRating`, `accountStatus`, `createdAt`, و`stats` اختياريًا (`totalOrders`, `activeOrders`, `completedOrders`, `totalSpent`, `unreadNotifications`, `openComplaints`). إذا غاب `stats` تحسب الواجهة ما تستطيع من الطلبات والإشعارات والشكاوى.
- الفني في ملفه الخاص: `id`, `name`/`fullName`, `email`, `phone`, `specialization`, `nationalIdMasked` فقط (آخر 4 أرقام، دون `nationalId` كامل)، `locationId`, `address`, `serviceAreaIds`, `radiusKm`, `basePrice`, `bio`, `skills`, `rating`, `reviews`, `experience`, `jobs`, `available`/`isAvailable`, `verified`, `identityStatus`, `accountStatus`, `createdAt`, `avatarUrl` أو `avatarThumb`, `services`, `reviewsList`، و`stats` اختياريًا (`nearbyOrders`, `activeOrders`, `completedOrders`, `rating`, `availableBalance`, `totalEarnings`).
- الفني في القائمة والملف العام: الحقول المهنية العامة فقط مثل `id`, `name`, `specialization`, `locationId`, `serviceAreaIds`, `rating`, `reviews`, `experience`, `jobs`, `available`, `verified`, `price`/`basePrice`, `bio`/`desc`, `skills`, `radiusKm`, `avatarUrl`, `services`, `reviewsList`. لا تُرجع `nationalId` أو `nationalIdMasked` أو البريد أو الهاتف أو العنوان التفصيلي في الردود العامة.
- الطلب: `id`, `service`, `category`, `customer`, `technician`, `status`, `statusAr`, `locationId`, `address`, `date`, `time`, `desc`, `paymentMethod`, `servicePrice`, `extraCost`, `total`.
- الفاتورة: حقول الطلب نفسها أو كائن `order`، مع `servicePrice`, `extraCost`, `total`, `paymentMethod`.
- متابعة حالة الطلب: `status`, `statusAr`, `technicianName`, `updatedAt`, `message`، ويمكن تضمين كائن `order`. لا تحتاج الواجهة إحداثيات GPS؛ تعرض Timeline للحالات فقط.
- الإشعار: `id`, `type`, `title`, `body`, `time` أو `createdAt`, `read`, `icon`.
- المعاملة: `id`, `title`, `amount`, `method`, `status`, `type`, `date`, `orderId`.

الحقول الاختيارية إذا غابت لا تُعرض في الواجهة؛ لا تُستبدل بقيم جاهزة.

## روابط المتاجر ومسارات الواجهة

- صفحة تحميل التطبيق هي `download-app.html`، وزر «حمّل البرنامج الآن» يذهب إليها من النافبار وقائمة الموبايل والفوتر.
- روابط التحميل ليست Endpoints؛ تُضبط في `assets/js/config.js` عبر `APK_DOWNLOAD_URL` و`GOOGLE_PLAY_URL` و`APP_STORE_URL`. الأزرار الثلاثة ظاهرة دائمًا، وعند غياب الرابط تعرض الواجهة رسالة للمستخدم بدل زر ميت.
- اللوجو ثابت وغير قابل للضغط؛ العودة للرئيسية من رابط «الرئيسية».
- رحلة الزائر: `index` ← `account-type` ← تسجيل عميل/فني أو `login` ← رئيسية الدور. الصفحة العامة لا تعرض بحثًا أو خدمات أو فنيين أو طلبًا مباشرًا.
- رحلة العميل: `client-home` ← الخدمات/تفاصيل الخدمة أو الفنيون/ملف الفني ← الحجز (عام/مباشر) ← الموقع ← الموعد والدفع ← المراجعة ← التتبع/العروض ← الدفع بعد الإسناد ← الفاتورة ← المحادثة/التقييم/الشكوى.
- رحلة الفني: `technician-home` ← طلبات مباشرة لي/طلبات قريبة عامة ← تفاصيل الطلب ← قبول/رفض للمباشر أو إرسال عرض للعام ← تنفيذ المهمة ← الفاتورة/الأرباح، مع المواعيد والتاريخ والمعاملات والإحصائيات والإعدادات.
- تصنيف الصفحات في `assets/js/auth.js`: عامة، عميل فقط وتشمل `profile`، فني فقط وتشمل `technician-settings` كملفه الشخصي، ومشتركة بعد الدخول (`chat` و`notifications` و`settings` و`invoice` للعرض للفني والتأكيد للعميل بعد الاكتمال). الحارس يعمل في `head` قبل عرض المحتوى المحمي، و`next` لا يُقبل إلا كمسار داخلي مناسب للدور.
- عند `401` من أي endpoint غير الدخول/التسجيل تمسح الواجهة الجلسة وتعود لتسجيل الدخول. حماية الفرونت للتنقل فقط؛ يجب أن يفرض الباك إند JWT وRBAC وملكية البيانات على كل endpoint.


## تسجيل العميل والفني

- `POST /auth/register/customer` يرسل `role: "Customer"` بالضبط.
- `POST /auth/register/technician` يرسل `role: "Technician"` بالضبط، ويُرسل دائمًا `multipart/form-data`.
- سنوات خبرة الفني حقل `experience` بقيم عددية صحيحة فقط: `0` أو `1` أو `4` أو `8` أو `13`. في JSON تكون رقمًا، وفي FormData تكون القيمة الرقمية نفسها كنص رقمي ليتولى ربط النموذج في ASP.NET Core تحويلها إلى `int`.
- صورة البطاقة/الصورة الشخصية تُرسل في حقل ملف اسمه `idCardImage` مع `accept="image/*"` في الواجهة. بقية حقول التسجيل، بما فيها `serviceAreaIds` متعددة القيم، تُرسل في نفس FormData.
- لا يوجد حقل محافظة في نماذج التسجيل أو الحجز؛ النطاق ثابت في الدقهلية ويُحدد المكان بـ `locationId`.

## عقود الملفين الشخصيين

- `GET /users/me` للعميل و`GET /technicians/me` للفني يغذيان بطاقة الهوية والإحصائيات ونموذج التعديل. النشاط الحديث يأتي من endpoints الحالية: الطلبات والإشعارات والشكاوى للعميل، والطلبات والمواعيد والمعاملات وتقييمات `reviewsList` للفني.
- `PATCH /users/me` يقبل `fullName`, `phone`, `email`, `locationId`, `address`، وملف `avatar` اختياريًا. عند وجود صورة يُرسل الطلب `multipart/form-data`، وإلا JSON.
- `PATCH /technicians/me` يقبل `fullName`, `phone`, `email`, `experience` بقيم `0/1/4/8/13`، `locationId`, `address`, `serviceAreaIds` متعددة، `radiusKm`, `basePrice`, `bio`, `skills`, `isAvailable`، وملف `avatar` اختياريًا. **لا يقبل العقد `specialization` أو `nationalId`**؛ هما مقفلان بعد التسجيل والاعتماد، ويجب أن يرفض الباك إند أي محاولة لتغييرهما خادميًا حتى لو أُرسلت يدويًا. Demo Adapter يرفضهما بنفس القاعدة.
- التوفر الفوري يستخدم `PATCH /technicians/me/availability` بالحقل `isAvailable`، ويجب أن ينعكس في رئيسية الفني وقائمة الفنيين وملفه العام.
- `POST /users/me/change-password` يقبل `currentPassword`, `newPassword`, `confirmPassword`، ويتحقق الخادم من كلمة المرور الحالية وتطابق الجديدة وسياسة كلمات المرور.
- يجب أن يمنع الباك إند تكرار البريد والهاتف بين الحسابات، وأن يتحقق من ملكية الجلسة لكل طلب ملف شخصي.

## اختيار فني معين عند الحجز

- رابط الحجز من قائمة الفنيين أو ملف الفني: `booking.html?technicianId=<id>`.
- عند إنشاء الطلب يرسل الفرونت الحقل باسم `TechnicianId` كما طلب فريق الباك إند: رقمًا إذا كان المعرف رقميًا، أو `null` صراحة في الحجز المباشر دون اختيار فني. بقية حقول payload الحالية camelCase مثل `serviceId` و`locationId` و`paymentMethod`.
- إذا أُرسل الحجز كـ FormData بسبب صورة العطل، لا تستطيع FormData تمثيل `null`؛ يرسل الفرونت `TechnicianId` فارغًا في هذه الحالة فقط، ويجب أن يربطه الباك إند كقيمة null.

## الشات والإشعارات Real-time (SignalR)

- طبقة الاتصال في `assets/js/realtime.js`، وإعداد الرابط `SIGNALR_HUB_URL` في `assets/js/config.js` فارغ افتراضيًا حتى يرسل فريق الباك إند رابط Hub الرسمي. لا يوجد رابط مخترع في المشروع.
- عند ضبط الرابط، تحمّل الواجهة مكتبة `@microsoft/signalr` الرسمية عبر CDN، وتنشئ الاتصال مع `accessTokenFactory` من توكن الجلسة و`withAutomaticReconnect()`.
- أسماء الأحداث المتفق عليها: `ReceiveMessage` للرسائل و`ReceiveNotification` للإشعارات.
- شكل payload المقترح لرسالة: `{ "id": "<message-id>", "orderId": "<order-id>", "body": "<text>", "senderRole": "Customer|Technician", "fromCurrentUser": false, "createdAt": "<iso-date>" }`.
- شكل payload المقترح لإشعار: `{ "id": "<notification-id>", "type": "orders", "title": "<title>", "body": "<text>", "createdAt": "<iso-date>", "read": false }`.
- عند غياب رابط Hub لا تحاول الواجهة الاتصال ولا تعرض أي تعليمات؛ تبقى الشات والإشعارات معتمدة على REST endpoints الحالية. أثناء Demo لا يتصل SignalR حتى لو ضُبط الرابط، ويُحاكى رد الشات محليًا بعد لحظة.

## وضع العرض التجريبي المؤقت (Demo Adapter)

- التفعيل الحالي: `DEMO_MODE: true` في `assets/js/config.js`. يظهر مؤشر «وضع العرض التجريبي» في الواجهة، وتظهر حسابات العرض في صفحة الدخول فقط أثناء التفعيل.
- حساب العميل: `customer@clickfanni.demo` / `123456`. حساب الفني: `technician@clickfanni.demo` / `123456`.
- `assets/js/demo-data.js` طبقة منفصلة عن DOM وعن `pages.js`، تحاكي كل endpoints الجدول أعلاه بنفس أسماء الحقول والحالات وطرق الدفع، وتحفظ قاعدة واحدة مترابطة في `localStorage` بالمفتاح `clickFanniDemoDB_v1`. لذلك يعمل التسجيل والدخول والحجز وصورة العطل والدفع والفاتورة والتتبع والشات والتقييم والشكوى وقبول/تنفيذ الفني والأرباح والإشعارات بعد تحديث الصفحة وتبديل الحساب في نفس المتصفح.
- إعادة الضبط من صفحة الدخول أو الإعدادات أو قسم الأمان في الملف الشخصي تعيد seed نظيفًا وتسجل الخروج دون حذف اللغة.
- صورة العطل قد تُحفظ كصورة مصغرة صغيرة محليًا؛ صورة بطاقة الفني تُحفظ كاسم/حجم ملف فقط. كلمات مرور Demo محاكاة محلية ولا تُرسل لخادم، ولا يجب استخدام كلمات مرور حقيقية أثناء العرض.
- **الإيقاف والربط الحقيقي:** غيّر `DEMO_MODE` إلى `false` فقط، واضبط `API_BASE_URL` إذا كان API على نطاق مختلف. بعدها لا تُنشأ قاعدة Demo ولا تُستخدم، ولا يوجد fallback وهمي عند فشل `fetch`. اختياريًا يمكن لاحقًا حذف `demo-data.js` وسطر تحميله من الصفحات ومسح `clickFanniDemoDB_v1`، لكن ذلك غير مطلوب لعمل الباك إند.

## الداشبورد المنفصلة

هذا الفرونت لا يحتوي صفحات أو روابط أو endpoints إدارة. الداشبورد المقترحة تطبيق منفصل على نطاق/مسار مستقل يستخدم نفس API وقاعدة البيانات:

- دور `Admin` وصلاحيات RBAC تُفرض في الخادم، مع 2FA وسجل تدقيق Audit Log وRate Limit وCORS مقيد بنطاق الداشبورد.
- اعتماد/رفض الفنيين ومراجعة `idCardImage`، وإدارة المستخدمين والخدمات والتخصصات والمناطق الـ44.
- مراقبة الطلبات والشكاوى والمدفوعات والسحوبات والتقارير وإعدادات المنصة.
- لا توضع روابط أو أسماء مسارات الإدارة في موقع العميل والفني، ولا يُعتمد على إخفاء الروابط كوسيلة حماية.


## عقود الدفع وسحب الأرباح

- طرق دفع العميل فقط: `cash` دفع نقدي، والمحافظ الإلكترونية `vodafone_cash` و`orange_cash` و`etisalat_cash` و`we_pay`، و`instapay` إنستا باي. عند `vodafone_cash` يرسل الفرونت رقم المحفظة في `walletPhone`، وعند `instapay` يرسل رقم الهاتف أو عنوان/اسم مستخدم إنستا باي في الحقل نفسه.
- وسائل سحب الفني فقط: المحافظ الإلكترونية `vodafone_cash` و`orange_cash` و`etisalat_cash` و`we_pay`، و`instapay`، و`bank_transfer`.
- `POST /withdrawals` يستقبل `amount` و`method` و`payoutDetails` و`accountHolderName` و`note` اختيارية. `payoutDetails` حسب الوسيلة: `walletPhone` لأي محفظة إلكترونية، أو `instapayAccount` لإنستا باي، أو `bankName` مع `bankAccount` (رقم حساب أو IBAN) للتحويل البنكي.
- يجب على الباك إند التحقق خادميًا من أن المبلغ أكبر من صفر ولا يتجاوز الرصيد المتاح، وحجز المبلغ ذريًا عند إنشاء طلب `pending` حتى لا يُسحب الرصيد نفسه مرتين، وإنشاء معاملة مرتبطة وإشعار للفني.
- `GET /withdrawals` يرجع طلبات سحب الفني الحالي فقط مع `id`, `amount`, `method`, `status`, `accountHolderName`, `payoutDetailsMasked`, `createdAt`, `updatedAt`. لا تُرجع بيانات الاستلام كاملة في القوائم أو أي رد عام.
- `PATCH /withdrawals/{id}/cancel` يلغي طلب الفني الحالي وهو `pending` فقط، ويعيد المبلغ للمتاح ويحدّث المعاملة المرتبطة ويرسل إشعارًا.
- حالات السحب: `pending` قيد المراجعة، `approved` تمت الموافقة، `transferred` تم التحويل، `rejected` مرفوض، `cancelled` الطلب ملغي. الانتقال إلى `approved` أو `transferred` أو `rejected` من الداشبورد المنفصلة والباك إند فقط، مع إعادة الحجز عند الرفض.
- وسائل الاستلام المفضلة تُحفظ ضمن `PATCH /technicians/me` في `payoutMethods`: `vodafoneCash`, `orangeCash`, `etisalatCash`, `wePay`, `instapay`, `bankName`, `bankAccount`, `accountHolderName`. تظهر للفني نفسه فقط في `GET /technicians/me` مع `payoutMethodsMasked` للعرض المقنّع، ولا تظهر في قائمة الفنيين أو الملف العام.
- `GET /technicians/me` وملخصات الأرباح ترجع `availableBalance` و`pendingWithdrawal` و`totalWithdrawn` و`totalEarnings`.
- بيانات Demo المحفوظة سابقًا تُرحّل تلقائيًا عند التحميل: أي `paymentMethod` أو `method` بوسيلة الدفع السابقة المحذوفة يصبح `instapay`، مع الحفاظ على بقية البيانات وبناء سجل `withdrawals` من معاملات السحب القديمة.


## متابعة الطلب

- مراحل المتابعة الأربع بالترتيب: `pending` تم إرسال الطلب، `accepted` تم قبول الطلب، `on_the_way` الفني في الطريق، `completed` اكتملت الصيانة. `rejected` و`cancelled` حالتان نهائيتان بديلتان خارج المراحل.
- الانتقالات المسموحة للفني المسند إليه الطلب فقط: `pending → accepted → on_the_way → completed`. لا يمكن تخطي مرحلة أو الرجوع بها، وإكمال تنفيذ المهمة لا يُقبل قبل `on_the_way`.
- أوقات المراحل في رد الطلب و`GET /service-requests/{id}/tracking`: `createdAt` للإرسال، `acceptedAt` للقبول، `onTheWayAt` لبدء التحرك، `completedAt` لاكتمال الصيانة.
- إشعارات العميل عند القبول والتحرك والإتمام تحمل النصوص نفسها: «تم قبول الطلب»، «الفني في الطريق»، «اكتملت الصيانة».
- بيانات Demo القديمة بحالة التنفيذ السابقة تُرحّل تلقائيًا إلى `on_the_way` مع تعبئة أوقات المراحل الناقصة من آخر تحديث.
- «الطلب ملغي» `cancelled` حالة نهائية بديلة لا مرحلة خامسة بعد اكتمال الصيانة؛ تظهر مع `cancelledAt` و`cancellationReason` إن توفر و`cancelledFromStatus` لآخر مرحلة وصل إليها الطلب قبل الإلغاء، وتتوقف عندها متابعة المراحل ولا تظهر أزرار تحرك أو إتمام أو تقييم.


## طلبات الفني وإعادة جدولة الموعد

- `scope=direct` و`scope=nearby` منفصلان تمامًا كما هو موضح في قسم الطلب العام والمباشر والعروض أدناه.
- `POST /service-requests/{id}/reschedule` يستقبل `date`, `time`, `reason` اختيارية. العميل يغيّر مباشرة طلبًا `pending` غير مسند؛ غير ذلك يُنشأ طلب إعادة جدولة `pending` ويبقى الموعد الأصلي ساريًا حتى موافقة الطرف الآخر.
- `PATCH /service-requests/{id}/reschedule/{requestId}` يستقبل `decision`: `accept` أو `reject` من الطرف الآخر، أو `cancel` من صاحب الطلب. عند القبول يتحدث موعد الطلب وتصل إشعارات للطرفين؛ عند الرفض أو الإلغاء يبقى الموعد الأصلي.
- لا إعادة جدولة بعد `on_the_way` أو `completed` أو `cancelled` أو `rejected`، ولا موعد في الماضي. سجل إعادة الجدولة يحفظ `pending/approved/rejected/cancelled` ومن طلبها والموعدين القديم والجديد والسبب ووقت القرار، ويظهر `pendingReschedule` و`rescheduleHistory` في رد الطلب.
- إذا تعارض الموعد الجديد مع موعد مقبول آخر للفني خلال ساعتين، يظهر `conflictWarning` ويُمنع قبول إعادة الجدولة حتى اختيار موعد مختلف.


## عرض الطلب الجديد وجدول الفني

- `technician-order-details.html` يعرض للفني تفاصيل الطلب قبل القرار: الخدمة والتصنيف ووصف وصورة العطل والعميل وتقييمه والمنطقة العامة والمسافة التقديرية والموعد والسعر وطريقة وحالة الدفع والملاحظات وسجل إعادة الجدولة، مع تأكيد قبول وسبب رفض اختياري. **قبل الإسناد لا يظهر العنوان التفصيلي ولا هاتف العميل ولا إحداثيات دقيقة ولا أزرار اتصال/واتساب/خريطة** (انظر عقد الخصوصية أدناه).
- فتح `technician-order-details.html` أو `client-order-details.html` دون `?id=` أو برقم غير موجود/غير متاح من الحساب الحالي (`404`/`403`) يعرض كارت «الطلب غير موجود أو تم إلغاؤه» مع زر رجوع لقائمة طلبات الدور، بدل شاشة فارغة. أخطاء الشبكة/الخادم الأخرى تبقى حالة خطأ مع إعادة محاولة.
- قبل زر القرار يظهر للفني بوكس حسابي: إجمالي قيمة الخدمة، عمولة المنصة (5%) بالسالب، صافي ربحك (مثال: 200، ‎-10، 190). يظهر في الطلب المباشر قبل القبول/الرفض، وفي نافذة إرسال/تعديل عرض الطلب العام بسعر العرض الحالي ويتحدث أثناء الكتابة، وفي الطلب المسند. الحساب من `PLATFORM_COMMISSION_RATE = 0.05` مع تقريب لأقرب جنيه: `fee = round(gross × rate)` و`net = gross − fee`.
- على الهاتف يظهر شريط قرار ثابت أسفل شاشة تفاصيل الطلب المباشر `pending` (قبول/رفض متوازنان) فوق التنقل السفلي مع Safe Area ومساحة سفلية للمحتوى، وللطلب العام (إرسال/تعديل عرض مع إخفاء/سحب). على الديسكتوب تبقى الأزرار الطبيعية داخل الصفحة دون تكرار.
- رفض طلب عام يخفيه عن الفني الرافض فقط دون إلغائه على العميل، ورفض طلب موجه لفني محدد يجعله `rejected` مع `rejectionReason` وإشعار للعميل. لا يستطيع فني قبول طلب موجه لغيره أو طلب سبق قبوله أو إلغاؤه أو إكماله.
- `schedule.html` جدول مواعيد ومهام بملخص وتقويم أسبوعي وفلاتر اليوم/غدًا/الأسبوع/الكل والحالة والبحث، ويعرض طلبات إعادة الجدولة المعلقة وتنبيه تعارض المهام المقبولة المتداخلة.

- الشكاوى: `POST /complaints` (orderId/type/title/details/contactPreference/attachment)، `GET /complaints` للعميل أو الفني المرتبط، `POST /complaints/{id}/replies`. الحالات: `new` جديدة، `under_review` قيد المراجعة، `resolved` تم الحل، `rejected` مرفوضة؛ الحل النهائي من الداشبورد المنفصلة.
- تقييم الفني: `POST /reviews` بعد اكتمال الصيانة فقط مع rating وqualityRating/punctualityRating/cleanlinessRating/valueRating وtags/comment، و`PATCH /reviews/{id}` لتحديث تقييم العميل نفسه دون تكرار.
- أرباح الفني: `GET /technician/earnings` يرجع المتاح وقيد الانتظار/المراجعة والإجمالي والمسحوب وأرباح اليوم/الأسبوع/الشهر و`earningsPeriods`. `GET /transactions` يرجع النوع والحالة والوسيلة و`balanceAfter`، مع تصدير CSV وطباعة من الواجهة.
- نسبة المنصة **5%** (`PLATFORM_COMMISSION_RATE = 0.05`) تُخصم من مستحقات الفني فقط: العميل يدفع قيمة الطلب كاملة دون رسوم انتقال أو نسبة إضافية، والفني يحصل على 95%. ردود الطلب/الفاتورة/المعاملة تحمل `platformRate` و`platformFee` و`netEarnings`، والباك إند الحقيقي مصدر الحساب عند الربط.


## الطلب العام والمباشر وعروض الفنيين

- إنشاء الطلب يرسل `requestType`: إما `public` مع `TechnicianId: null`، أو `direct` مع `TechnicianId` برقم الفني المختار. في FormData يبقى `TechnicianId` فارغًا للعام ويُربط خادميًا كـ`null`. يرفض الباك إند أي تركيبة متناقضة أو فنيًا لا يطابق تخصصه نوع الخدمة.
- الرد يحتوي `requestType`, `directTechnicianId`, `technicianId`/`TechnicianId`, `acceptedOfferId`, `offersCount`. للعميل يحتوي `offers` كاملة؛ للفني يحتوي `myOffer` فقط حتى لا تتسرب عروض المنافسين.
- **عقد خصوصية العميل قبل الإسناد (إلزامي خادميًا):** في الطلب المباشر قبل قبول الفني، وفي الطلب العام قبل قبول العميل عرض الفني، يجب أن يرجع الباك إند للفني المنطقة العامة فقط (`locationId` و`generalArea` مثل «المنصورة - حي الجامعة»)، وأن يحذف أو يفرّغ `address`/`detailedAddress` و`customerPhone` و`latitude`/`longitude` وأي `mapUrl` و`walletPhone` وبيانات دفع العميل، في القوائم (`scope=direct`/`scope=nearby`) والتفاصيل والفاتورة والتتبع والمواعيد والإشعارات على حد سواء. الواجهة تطبق الحجب نفسه دفاعيًا حتى لو سرب الباك إند قيمة، لكن ذلك لا يغني عن الحجب الخادمي.
- **بعد الإسناد** (قبول المباشر أو قبول العرض، حالات `accepted`/`on_the_way`/`completed`) يرجع الباك إند للفني المسند إليه فقط `address` التفصيلي و`customerPhone` و`latitude`/`longitude` إن وُجدت؛ وتعرض الواجهة أزرار اتصال `tel:+20…` وواتساب `https://wa.me/20…` برقم مصري مطبّع (من `01…` أو `+20…` أو `0020…`) ورابط اتجاهات بالإحداثيات أو ببحث العنوان/المنطقة عند غيابها. عند الإلغاء/الرفض تعود البيانات الحساسة للحجب.
- إنشاء الطلب يقبل `latitude`/`longitude` اختيارية من صفحة تحديد الموقع/مسودة الحجز، وتُحفظ مع الطلب ولا تظهر للفني إلا بعد الإسناد كما أعلاه.
- **الطلب المباشر:** يظهر في `GET /service-requests?scope=direct` للفني المحدد فقط، ويقبل أو يرفض عبر `PATCH /service-requests/{id}`. رفضه يجعل الطلب `rejected` ولا يحوّله تلقائيًا لعام. يستطيع العميل بعدها استدعاء `POST /service-requests/{id}/republish-public` لنشره عامًا.
- **الطلب العام:** يظهر في `GET /service-requests?scope=nearby` للفنيين المتاحين المناسبين فقط: نفس التخصص، وداخل مناطق العمل أو `radiusKm`، ولم يخفوه. يرتب الباك إند النتائج بالأقرب ثم التقييم، ويرسل dispatch وإشعار SignalR لأقرب الفنيين المناسبين (الواجهة التجريبية تنبه أقرب 10). لا يقبل الفني الطلب العام مباشرة؛ إخفاؤه عبر حالة `rejected` يخفيه عنه فقط ولا يلغي الطلب.
- **العرض:** `POST /service-requests/{id}/offers` يستقبل `price`, `arrivalDate`, `arrivalTime`, `etaMinutes` اختيارية، و`message` اختيارية. عرض `pending` واحد لكل فني على الطلب؛ إعادة الإرسال تعدّله. `PATCH /service-requests/{id}/offers/{offerId}` يستقبل `decision`: `accept` أو `reject` من العميل، أو `withdraw` من صاحب العرض.
- قبول عرض يجب أن يكون ذريًا في Transaction واحدة مع قفل/optimistic concurrency: التحقق أن الطلب ما زال `pending` عامًا وغير مسند والعرض `pending` والفني متاح وموعد الوصول مستقبلي، ثم إسناد الفني، وتثبيت `total/servicePrice` بسعر العرض، وتحديث موعد الطلب لموعد وصول العرض، وإغلاق بقية العروض `closed`، وإرسال الإشعارات. أي قبول ثانٍ متزامن يرجع `409`.
- رفض عرض يجعله `rejected` ويبقي الطلب عامًا. سحب العرض يجعله `withdrawn` ويمكن للفني إرسال عرض جديد. إلغاء العميل للطلب يغلق العروض المعلقة. تنتهي العروض عند إسناد الطلب أو إلغائه أو مرور موعد الوصول، ويجب أن يمنع الباك إند قبول عرض منتهٍ.
- الدفع الإلكتروني أو تأكيد الدفع لا يتم قبل قبول الطلب المباشر أو قبول عرض، حتى يثبت السعر النهائي. `POST /payments` يرجع `409` للطلب `pending` أو المدفوع مسبقًا.
- أحداث SignalR المقترحة فوق `ReceiveNotification`: `ReceiveDirectRequest`, `ReceiveNearbyRequest`, `ReceiveOffer`, `OfferUpdated`, `OfferAccepted`, `OfferRejected`, `RequestAssigned`, `RequestClosed`. يجب إرسال كل حدث للمستخدمين المعنيين فقط، مع إعادة جلب REST عند إعادة الاتصال حتى لا تضيع حالة بسبب حدث فائت.
