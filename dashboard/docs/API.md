# عقد ربط لوحة الإدارة بالباك إند — Click Fanni Admin API

هذا المستند خارج الواجهة الظاهرة. الداشبورد تستخدم نفس عقد الموقع الرئيسي
(انظر `docs/API.md` في مشروع الموقع) مع مسارات إدارة إضافية تحت `/admin`.
في وضع العرض الحالي (`DEMO_MODE: true`) تُحاكى هذه المسارات محليًا داخل
`assets/js/demo-data.js` على نفس قاعدة البيانات المشتركة
(`clickFanniDemoDB_v1`)؛ وعند ضبط `DEMO_MODE: false` تذهب الطلبات نفسها
إلى الباك إند الحقيقي دون أي تغيير في الواجهة.

## الأساسيات

- **Base URL**: `API_BASE_URL` في `assets/js/config.js`، وقيمته الحالية
  `../api` لأن الداشبورد منشورة تحت `/click-fanni/dashboard/` فيشير إلى
  نفس API الموقع الرئيسي (`/click-fanni/api`). إذا نُشرت الداشبورد على
  نطاق مستقل، ضع الرابط الكامل للـAPI.
- **المصادقة**: JWT في ترويسة `Authorization: Bearer <token>`، يُحفظ في
  `localStorage` بمفتاح منفصل عن الموقع الرئيسي:
  `clickFanniAdminToken` (والمستخدم في `clickFanniAdminUser`) حتى لا
  تتعارض جلسة المدير مع جلسة العميل/الفني في نفس المتصفح.
- **الدور**: `Admin` فقط لكل مسارات `/admin/*`. حسابات `Customer` و
  `Technician` تُرفض من دخول الداشبورد (403)، وحساب `Admin` يُرفض من
  دخول موقع العميل/الفني (403) كما هو مطبق حاليًا.
- **اللغة**: ترويسة `Accept-Language: ar|en` حسب لغة الواجهة.
- **الردود**: JSON؛ يُقبل غلاف `{data, message, meta, success}` أو الرد
  المباشر. الأخطاء بصيغة `{message}` مع كود HTTP مناسب
  (400 تحقق، 401 جلسة منتهية، 403 صلاحية، 404 غير موجود، 409 تعارض حالة).
  عند 401 في أي مسار غير الدخول، تُمسح جلسة المدير ويُعاد توجيهه لصفحة
  دخول الداشبورد.
- **CORS**: إذا كان API على نطاق مختلف عن الداشبورد، اسمح بأصل الداشبورد
  وبترويسات `Authorization` و`Content-Type` و`Accept-Language`.
- **الترقيم/الفلترة**: كل قوائم الإدارة تقبل `q` للبحث النصي وفلاتر
  مذكورة بجانب كل مسار؛ القيم الفارغة تُهمل.

## المصادقة

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| POST | `/admin/auth/login` | دخول المدير فقط. الجسم `{email, password}` والرد `{token, user, message}` حيث `user.role = "Admin"`. حسابات العملاء/الفنيين ترد 403. |
| POST | `/admin/auth/logout` | إبطال جلسة المدير الحالية. |
| GET | `/admin/me` | بيانات المدير الحالي. |

حساب العرض التجريبي: `admin@clickfanni.demo` / `123456` (يوجد في بيانات
Demo فقط؛ في الإنتاج يُنشأ حساب المدير من الباك إند ولا يُقبل أي حساب
تجريبي).

## نظرة عامة

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| GET | `/admin/overview` | KPIs المنصة، توزيع الطلبات حسب الحالة ونوع الخدمة، طلبات ونشاط آخر 7 أيام، أحدث الطلبات والنشاط. |

## الطلبات

حالات الطلب المعتمدة فقط: `pending` (تم إرسال الطلب)، `accepted`
(تم قبول الطلب)، `on_the_way` (الفني في الطريق)، `completed`
(اكتملت الصيانة)، `cancelled` (الطلب ملغي)، و`rejected` للعرض فقط.
نوع الطلب `requestType`: `public` (عام لأقرب الفنيين مع عروض) أو
`direct` (مباشر لفني محدد في `directTechnicianId`/`TechnicianId`).

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| GET | `/admin/orders?q&status&type&category&serviceId&locationId&technicianId&customerId&from&to` | كل الطلبات مع العميل والفني والخدمة والمنطقة والعروض وعمولة المنصة وصافي الفني. |
| GET | `/admin/orders/{id}` | تفاصيل طلب كاملة مع العروض والتقييم والشكاوى المرتبطة. |
| PATCH | `/admin/orders/{id}/status` | `{status, reason?}` ضمن الحالات المعتمدة. `accepted/on_the_way/completed` تتطلب فنيًا مسندًا. الإكمال يسجل أرباح الفني (الإجمالي − عمولة المنصة) مرة واحدة، والإلغاء يغلق العروض المعلقة. يُشعر العميل والفني. |
| PATCH | `/admin/orders/{id}/assign` | `{technicianId}` للإسناد/إعادة الإسناد (فني معتمد وغير موقوف وبنفس تخصص الخدمة، تصبح الحالة `accepted` وتُغلق العروض المعلقة)، أو `{technicianId: null}` لإلغاء الإسناد وإعادة نشر الطلب عامًا. |
| POST | `/admin/orders/{id}/cancel` | `{reason?}` إلغاء من الإدارة مع إشعار الطرفين وإغلاق العروض المعلقة. |

## العملاء والفنيون

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| GET | `/admin/customers?q&status&locationId` | العملاء مع عدد الطلبات والمكتمل وإجمالي المدفوع وحالة الحساب. |
| GET | `/admin/customers/{id}` | تفاصيل عميل مع طلباته وشكاواه وتقييماته. |
| PATCH | `/admin/customers/{id}/status` | `{accountStatus: "active" \| "suspended"}`. الموقوف لا يستطيع الدخول للموقع الرئيسي. |
| GET | `/admin/technicians?q&specialization&availability&identityStatus&status&minRating&locationId` | الفنيون مع التقييم والتوفر والرصيد وحالة الاعتماد والحساب. الرقم القومي مقنّع دائمًا (`nationalIdMasked`) ولا يرجع كاملًا أبدًا. |
| GET | `/admin/technicians/{id}` | تفاصيل فني كاملة: مناطق العمل، وسائل الاستلام مقنّعة، الأرصدة، الطلبات، التقييمات، السحوبات والمعاملات. |
| PATCH | `/admin/technicians/{id}/status` | `{accountStatus}` تفعيل/إيقاف؛ الإيقاف يجعله غير متاح ولا يظهر للعملاء. |
| PATCH | `/admin/technicians/{id}/identity` | `{identityStatus: "verified" \| "pending" \| "rejected"}` اعتماد/رفض. غير المعتمد لا يظهر للعملاء ولا يدخل الموقع ولا تُسند إليه طلبات. |
| PATCH | `/admin/technicians/{id}/availability` | `{isAvailable}` تغيير التوفر من الإدارة. |

سنوات خبرة الفني قيم رقمية `0, 1, 4, 8, 13` كما في عقد الموقع الرئيسي،
والتخصص والرقم القومي لا يُعدّلان من الملف الشخصي.

## الخدمات والعروض

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| GET | `/admin/services?q&category&status` | كل الخدمات (بما فيها الموقوفة `isActive: false`) مع عدد الطلبات المرتبطة. |
| POST | `/admin/services` | `{name, category, desc, basePrice, duration, locationId, icon, includes[], isActive}`. التصنيف من القائمة المعتمدة فقط: سباكة، كهرباء، تكييف، نجارة، أجهزة منزلية، دهانات، تنظيف. |
| PATCH | `/admin/services/{id}` | تعديل خدمة، أو `{isActive}` فقط للإيقاف/التفعيل. الموقوفة تختفي من موقع العميل. |
| DELETE | `/admin/services/{id}` | حذف خدمة غير مرتبطة بطلبات؛ المرتبطة بطلبات ترد 409 ويُقترح إيقافها بدلًا من حذفها. |
| GET | `/admin/offers?q&status&from&to` | عروض الفنيين على الطلبات العامة مع العميل والخدمة والمنطقة وحالة العرض (`pending/accepted/rejected/withdrawn/closed`). |

## المدفوعات والمعاملات والسحوبات

طرق دفع العميل المعتمدة فقط: `cash`، `vodafone_cash`، `orange_cash`،
`etisalat_cash`، `we_pay`، `instapay` (لا توجد طريقة أخرى). وسائل سحب
الفني: المحافظ الإلكترونية و`instapay` و`bank_transfer`. عمولة المنصة
الافتراضية 5% تُخصم من أرباح الفني فقط (صافي الفني 95%)، ولا توجد رسوم
انتقال. كل مبلغ طلب مكتمل يُقسم إلى `platformFee` و`netEarnings` حسب
نسبة الإعدادات الحالية.

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| GET | `/admin/payments?q&method&status&from&to` | `{items, summary}`: مدفوعات العملاء مع العمولة والصافي، وملخص حسب طريقة الدفع. |
| GET | `/admin/transactions?q&type&method&status&from&to` | معاملات الفنيين (`earning`/`withdrawal`) مع اسم الفني. |
| GET | `/admin/withdrawals?q&status&method&from&to` | طلبات سحب الأرباح مع بيانات استلام مقنّعة ورصيد الفني المتاح. الحالات: `pending` قيد المراجعة، `approved` تمت الموافقة، `transferred` تم التحويل، `rejected` مرفوض، `cancelled` ملغي من الفني. |
| PATCH | `/admin/withdrawals/{id}` | `{decision: "approved" \| "transferred" \| "rejected"}`. الاعتماد يبقي المبلغ محجوزًا من الرصيد المتاح، والتحويل يثبّت الخصم، والرفض يعيد المبلغ لرصيد الفني. تُحدّث المعاملة المرتبطة ويُشعر الفني في كل قرار. |

## الشكاوى والتقييمات والإشعارات

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| GET | `/admin/complaints?q&status&from&to` | كل الشكاوى مع العميل والفني والخدمة والردود. الحالات: `new` جديدة، `under_review` قيد المراجعة، `resolved` تم الحل، `rejected` مرفوضة. |
| POST | `/admin/complaints/{id}/replies` | `{message, status?}` رد الإدارة (يظهر للعميل باسم «فريق كليك فني») مع تحديث الحالة وإشعار العميل. |
| PATCH | `/admin/complaints/{id}/status` | `{status}` تغيير حالة الشكوى مع إشعار العميل. |
| GET | `/admin/reviews?q&rating&from&to` | تقييمات العملاء مع العميل والفني والخدمة. |
| DELETE | `/admin/reviews/{id}` | حذف تقييم وتحديث متوسط تقييم الفني وعدد تقييماته. |
| GET | `/admin/notifications?q&audience` | أحدث الإشعارات مع اسم المستلم ودوره وحالة القراءة (`audience: customer\|technician`). |
| POST | `/admin/notifications` | `{audience: "all"\|"customers"\|"technicians"\|"user", userId?, title, body}` إرسال إشعار يظهر فورًا في إشعارات المستخدمين بالموقع الرئيسي. الرد `{sent, message}`. |

## التقارير والإعدادات

| الطريقة | المسار | الوصف |
| --- | --- | --- |
| GET | `/admin/reports?from&to` | إجماليات الفترة (طلبات، نسب إكمال/إلغاء، إيرادات، عمولة، صافي، متوسط قيمة الطلب) وتجميعات حسب نوع الخدمة والخدمة والمنطقة والفني والحالة وطريقة الدفع. |
| GET | `/admin/settings` | `{platformCommissionRate, technicianRate, paymentMethods, payoutMethods, categories}`. |
| PATCH | `/admin/settings` | `{platformCommissionRate}` بين 0 و0.5. تغييرها يعيد حساب عمولة وصافي كل معاملات الأرباح المسجلة وينعكس على الموقع الرئيسي والداشبورد معًا. طرق الدفع ثابتة على القائمة المعتمدة. |

## ملاحظات تنفيذ للباك إند

- تحقق في كل مسار `/admin/*` من JWT ودور `Admin` على الخادم؛ حماية
  الواجهة للتنقل فقط.
- لا تُرجع `passwordHash` أو الرقم القومي الكامل أو بيانات استلام كاملة
  في أي رد إدارة؛ المقنّع فقط.
- إشعارات الإدارة (تغيير حالة، إسناد، اعتماد، سحب، رد شكوى، إيقاف حساب)
  تُبث عبر SignalR بحدث `ReceiveNotification` مثل إشعارات الموقع الرئيسي،
  وتُحفظ في جدول الإشعارات نفسه.
- أماكن الخدمة هي أماكن الدقهلية الـ44 المعتمدة فقط (نفس قائمة
  `assets/js/locations.js`)، و`locationId` في كل الفلاتر والطلبات منها.
- حالات الطلب والشكوى والسحب والعرض هي القيم الإنجليزية المذكورة أعلاه
  فقط؛ التسميات العربية للعرض في الواجهة.
