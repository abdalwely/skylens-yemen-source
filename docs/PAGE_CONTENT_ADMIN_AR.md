# دليل إدارة محتوى صفحات SkyLens Yemen

هذا الدليل مستخرج من مسارات React ومصادر البيانات وحقول `RESOURCES` في نسخة المشروع التي تمت مراجعتها.

## سجلات محتوى الصفحات (`pages`)

| الصفحة | `slug` | الحقول التي تقرؤها الصفحة فعلياً |
|---|---|---|
| الرئيسية — المقدمة | `home_intro` | `title_ar`, `title_en`, `body_ar`, `body_en` |
| من نحن | `about` | `body_ar`, `body_en`, `intro_image`, `gallery_images` |

يجب أن تكون السجلات منشورة (`published: true`) حتى يعيدها المسار العام `GET /pages/{slug}`. لا تستخدم صفحة About حقلي `title_ar/title_en` في العرض الحالي؛ لذلك لا تظهر هذه الحقول عند تحرير سجل `about`.

## مصادر الأقسام الأخرى

- الرئيسية Hero: `site_settings` عبر `hero_image`, `hero_title_ar`, `hero_title_en`, `hero_sub_ar`, `hero_sub_en`.
- الرئيسية الأعمال المميزة: سجلات `portfolio_items` و`projects`؛ يتم اختيار `featured` ثم fallback لأول خمسة عناصر.
- الرئيسية المواقع والخدمات: مجموعتا `countries` و`services`.
- معرض الأعمال: `portfolio_items` مع المشاريع من `projects`.
- الدول والمدن والتفاصيل: `countries`, `cities`, `portfolio_items`, `projects` عبر العلاقات بواسطة `country_slug` و`city_slug`.
- الخدمات: `services`.
- المشاريع: `projects`؛ `/projects` يحوّل إلى `/portfolio?type=project` وتفاصيل المشروع في `/projects/{slug}`.
- التواصل: `site_settings.contact.email`, `whatsapp`, `whatsapp_label`, و`socials[]`.
- التذييل: `logo_image`, `copyright_ar`, `copyright_en`, وبيانات التواصل/الشبكات الاجتماعية.
- الألوان والحركة واللغة: `colors`, `animations`, `default_lang`.

## حقول الموارد في لوحة الإدارة

- الدول: `name_ar`, `name_en`, `slug`, `desc_ar`, `desc_en`, `cover_image`, `coordinates.lat`, `coordinates.lng`, `sort_order`, `is_primary`, `published`, `is_demo`.
- المدن: `name_ar`, `name_en`, `slug`, `country_slug`, `desc_ar`, `desc_en`, `cover_image`, `coordinates.lat`, `coordinates.lng`, `sort_order`, `published`, `is_demo`.
- الأعمال: `title_ar`, `title_en`, `slug`, `type`, `country_slug`, `city_slug`, `desc_ar`, `desc_en`, `cover_image`, `specs.drone`, `specs.lens`, `specs.altitude_m`, `specs.fps`, `coordinates.lat`, `coordinates.lng`, `featured`, `sort_order`, `published`, `is_demo`, والوسائط المرفقة.
- الخدمات: `title_ar`, `title_en`, `slug`, `icon`, `desc_ar`, `desc_en`, `features_ar`, `features_en`, `cover_image`, `sort_order`, `published`, `is_demo`.
- المشاريع: `title_ar`, `title_en`, `slug`, `category_ar`, `category_en`, `year`, `country_slug`, `city_slug`, `desc_ar`, `desc_en`, `cover_image`, `sort_order`, `published`, `is_demo`, والوسائط المرفقة.

## أقسام ثابتة أو محسوبة حالياً

- قيم صفحة من نحن الأربع مكتوبة في `About.js`.
- نصوص الأقسام والعناوين والأزرار العامة مأخوذة من `LanguageContext.jsx`.
- قسم Camera Descent في الرئيسية يستخدم نصوصاً ثابتة وصورة عمل محدد أو أول عمل.
- إحصائيات الرئيسية ومن نحن تُحسب من قاعدة البيانات.
- عناوين التواصل وموقع صنعاء وإحداثيات التذييل ثابتة.
- `brand_ar`, `brand_en`, `tagline_ar`, `tagline_en` تظهر في نموذج الإعدادات، لكن لا توجد مراجع استخدام لها في واجهة الموقع العامة في النسخة المراجعة.

هذا الإصدار يوضح نطاق التحرير الحالي ولا يحول النصوص الثابتة تلقائياً إلى حقول قاعدة بيانات.
