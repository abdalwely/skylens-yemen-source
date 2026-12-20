# ملخص تعديلات Supabase Storage

## ما تغير

- استبدال تخزين الرفع المحلي بمسار رفع آمن من FastAPI إلى Supabase Storage.
- استخدام مفتاح Supabase السري داخل Backend فقط؛ لا توجد مفاتيح Supabase في React أو متغيرات `REACT_APP_*`.
- رفع صورة الغلاف والشعار وصورة Hero إلى Supabase من حقول الصور الحالية في لوحة الإدارة.
- إضافة رفع متعدد الصور إلى معرض الأعمال والمشاريع، ورفع متعدد الفيديوهات إلى حقول الفيديو.
- دعم JPG/JPEG/PNG/WebP/GIF للصور بحد 8MB، وMP4/WebM/MOV للفيديو بحد 50MB، مع فحص ترويسة الملف قبل الإرسال.
- حفظ روابط Supabase العامة في نفس حقول MongoDB الحالية، دون تغيير مخطط قاعدة البيانات.
- استمرار دعم الروابط الخارجية وروابط Instagram/Facebook القديمة.
- إضافة دليل عربي لإنشاء Bucket وإعداد متغيرات البيئة والاختبار.

## الملفات التي تم تعديلها أو إضافتها

- `backend/server.py`
- `backend/requirements.txt`
- `backend/requirements-local.txt`
- `frontend/src/admin/AdminUI.jsx`
- `frontend/src/admin/pages/ResourceManager.jsx`
- `frontend/src/admin/resources.js`
- `backend/.env.example` (جديد)
- `frontend/.env.example` (جديد)
- `SUPABASE_STORAGE_SETUP_AR.md` (جديد)
- `README.md` (تم توضيح التشغيل والإعداد)

## ما لم يتغير

- MongoDB وبنية مجموعاتها وحقول `cover_image`, `gallery`, `videos`, `hero_image`, و`logo_image`.
- المصادقة ولوحة الإدارة ومسارات المحتوى العام.
- روابط الوسائط الخارجية المسجلة مسبقاً.

## تحقق الاختبارات

- تم فحص صياغة جميع ملفات Python الموجودة في Backend باستخدام `py_compile`.
- تم التحقق من سلامة JSON في `frontend/package.json`.
- لم يُنفذ بناء React (`yarn build`) في بيئة إعداد الحزمة لعدم توفر Yarn أو `node_modules` فيها. يجب تنفيذ البناء بعد `yarn install` محلياً وقبل النشر.
- لم يتم اختبار اتصال Supabase الفعلي لعدم توفر مفاتيح المشروع، ويجب تنفيذ اختبار الرفع من لوحة التحكم بعد إعداد Bucket والمتغيرات.

## ملفات لم تُضمّن لأسباب أمنية

تم استبعاد ملفات `.env` الفعلية وملفات النسخ الاحتياطية التي تتضمن `password_hash` وملف بيانات اعتماد الاختبار. الحزمة تحتوي ملفات `.env.example` بدلاً منها. احتفظ بالأصل في مكان آمن ولا ترفع الأسرار إلى GitHub.
