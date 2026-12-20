# سجل استكمال وتحسين SkyLens Yemen

## النسخة الأساسية

- النسخة المستخدمة: `SkyLens-Yemen-Final-Reviewed.zip` المرفقة في هذه المحادثة.
- تم التحقق من سلامة الأرشيف الأصلي قبل فكّه؛ احتوى على 201 مدخلاً.
- حافظت التعديلات على بنية المشروع الحالية React/CRACO وFastAPI وMongoDB وSupabase وVercel.
- لم يتم الاتصال بقاعدة بيانات إنتاجية أو تنفيذ استعادة أو حذف على خدمة فعلية.

## Backend والنسخ الاحتياطي

- `backend/app/services/backup_service.py`: أضيف إنشاء ZIP كامل يضم Extended JSON لبيانات المجموعات، جميع ملفات المعاينة من `skylens-media`، و`manifest.json` مع SHA-256 وأعداد السجلات وأحجام الملفات. أضيف التحقق من سلامة الأرشيف، مسارات ZIP الآمنة، رفض الروابط الرمزية، التحقق من التواقيع والأحجام والملفات المسجلة. الاستعادة تنشئ ZIP أمان أولاً، وتحافظ على `admin_profiles` الحالية، وتمسح `login_attempts` بعد النجاح، وتنفذ تراجعاً تعويضياً لبيانات MongoDB وملفات المعاينة عند الفشل. لا تحذف الملفات الإضافية غير الموجودة في النسخة.
- `backend/app/api/routes/backups.py`: أبقي `POST /admin/backups` على سلوك JSON القديم، وأضيف `POST /admin/backups/complete` للنسخ ZIP. تنزيل JSON وZIP والاستعادة والحذف تعمل من المسارات الحالية.
- `backend/app/services/media_service.py`: أُبقي رابط المنشور الأصلي والمنصة اختياريين ومستقلين، وحُفظ اختيار المنصة حتى عند عدم وجود رابط. أضيف حفظ `poster_url` اختياري بشرط أن يشير إلى `skylens-media`.

## الواجهة العامة والوسائط

- `frontend/src/App.js`: تحويل `/projects` إلى صفحة `/portfolio?type=project` مع الإبقاء على `/projects/:slug` للتوافق.
- `frontend/src/components/Navbar.js` و`frontend/src/components/Footer.js`: توحيد رابط التنقل العام إلى «أعمالنا»، وإزالة تكرار عرض WhatsApp في قسم معلومات التواصل، وإزالة روابط التواصل الاجتماعية المكررة.
- `frontend/src/features/portfolio/pages/Portfolio.js`: إبقاء دمج الأعمال والمشاريع في صفحة واحدة مع دعم فلتر المشاريع عبر query string.
- `frontend/src/app/providers/LanguageContext.jsx`: تحديث تسمية «أعمالنا» ووصف الصفحة بالعربية والإنجليزية.
- `frontend/src/components/ImageLightboxButton.jsx`: إعادة تفعيل زر العارض وجعل مساحة الغلاف قابلة للنقر، مع إغلاق Escape والنقر خارج الصورة وقفل تمرير الخلفية.
- `frontend/src/shared/lib/imageFallback.js` (جديد): صورة بديلة محلية مضمّنة ومعالج فشل تحميل يمنع حلقات الخطأ.
- `frontend/src/features/company/pages/About.js`: قراءة `intro_image` و`gallery_images` بالأشكال المدعومة من لوحة الإدارة، مع صورة بديلة.
- `frontend/src/features/home/pages/Home.js` و`frontend/src/components/PortfolioCard.js`: معالجة فشل صور Home وبطاقات الأعمال، وجعل صورة Hero ذات أولوية تحميل عالية.
- `frontend/src/features/portfolio/pages/PortfolioDetail.js` و`frontend/src/features/projects/pages/ProjectDetail.js` و`frontend/src/features/locations/pages/CityDetail.js` و`frontend/src/features/locations/pages/CountryDetail.js`: معالجة فشل صور الأغلفة وإظهار البديل.
- `frontend/src/features/media/components/MediaItem.jsx`: تشغيل الفيديو فقط بعد نقر الزائر، واستخدام `poster_url` عند توفره، وإظهار حالة فشل، وعدم استدعاء مسار `signed-url` من الواجهة. يبقى زر المنشور الأصلي مشروطاً برابط صالح.
- `frontend/src/features/admin/pages/BackupsPage.jsx`: استخدام endpoint ZIP الجديد، عرض صيغة النسخة، وتوضيح أن حسابات الإدارة الحالية لا تستبدل بعد الاستعادة.

## التوثيق والاختبارات

- `docs/API.md`: توثيق endpoint ZIP مع الحفاظ على endpoint JSON القديم.
- `README_AR.md`: تحديث وصف سياسة الوسائط والنسخ الاحتياطي والاستعادة ونتائج الاختبارات.
- `backend/tests/api_route_contract.json`: إضافة endpoint ZIP الجديد مع إبقاء المسارات القديمة.
- `backend/tests/test_regression_fixes.py` و`backend/tests/test_security_media_contract.py`: تحديث عقود الاستعادة لحفظ المدير الحالي، وإضافة اختبارات بنيوية لZIP والواجهة الموحدة والعارض والفيديو.

## نتائج الفحص الفعلية

- `python -m compileall -q backend`: نجح.
- `python -m pytest -q -o addopts='' -o required_plugins=''`: **88 اختباراً ناجحاً**. تم تعطيل إعداد xdist الخاص بالمشروع في هذا التشغيل فقط لأن إضافة `pytest-xdist` غير مثبتة في بيئة الفحص.
- فحص استيرادات `@/` المحلية للواجهة: صفر استيرادات محلية مفقودة.
- لم يتوفر `node_modules` أو Yarn، وفشلت محاولة `npm install --offline` لعدم وجود حزم في الـcache؛ لذلك لم يُنفذ React production build.
- تعذر استيراد FastAPI وتشغيل اختبارات تكامل حقيقية لأن `motor` و`pymongo` غير مثبتتين، ولم تتوفر شبكة لتثبيتهما.
- لم يُختبر اتصال MongoDB Atlas أو Supabase، ولم تُنفذ عمليات رفع/تنزيل/استعادة حقيقية. لا يُعد نجاح الاختبارات البنيوية إثباتاً لاكتمال تكامل ZIP مع خدمات Supabase الفعلية.

## حدود معروفة قبل الإنتاج

- يلزم اختبار ZIP على قاعدة بيانات اختبار ومخزن Supabase اختبار منفصلين: إنشاء ZIP فعلي، التحقق من جميع الوسائط، استعادة كاملة، ثم اختبار التراجع عند فشل رفع ملف أو إدخال سجل.
- يعتمد إنشاء ZIP على إعداد `SUPABASE_SERVICE_ROLE_KEY` في Backend فقط، وعلى وجود مخزن `skylens-backups` الخاص. لا يُنشأ أي مخزن تلقائياً.
- لا تحذف الاستعادة كائنات `skylens-media` الموجودة حالياً وغير الموجودة في النسخة؛ قد تبقى كائنات يتيمة غير مرتبطة بعد الاستعادة، وهذا اختيار محافظ لتجنب فقدان ملفات.
- لم يتم اختبار واجهة المستخدم في متصفح فعلي أو على هاتف؛ يلزم فحص التجاوب والتشغيل الفعلي للفيديو والصور بعد تثبيت الاعتماديات.

## Stage 5.8 — إصلاح اكتشاف فهارس slug

- `backend/app/api/routes/lifecycle.py`: فحص جميع فهارس `slug` قبل إعلان التعارض، مع إعطاء الأولوية للفهرس الفريد غير الجزئي الموجود.
- `backend/scripts/migrate_slug_indexes.py`: توضيح الفرق بين الفهرس الفريد المتفرق وغير المتفرق، وإزالة الوصف غير الدقيق بأنه يغطي جميع المستندات.
- `backend/tests/test_regression_fixes.py`: إضافة اختبارين انحداريين لترتيب الفهارس ووصف sparse unique.
- `STAGE5.8_SLUG_INDEX_FIX_AR.md`: توثيق السبب والتغييرات وحدود التحقق.
